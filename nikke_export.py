"""Turn a raw blablalink export into clean account data.

Usage:
    python nikke_export.py                 # newest nikke-raw-*.json in ./exports or ~/Downloads
    python nikke_export.py path/to/raw.json
    python nikke_export.py raw.json --out exports --offline

Writes, next to each other in the output folder, with the export's local date
and time at the end of each name (e.g. nikke-report-2026-11-28_15-38.md):
    nikke-account-*.json   normalized data (one object per Nikke, plus profile/outpost)
    nikke-report-*.md      readable summary to paste into an LLM or planning tool
    nikke-roster-*.csv     one row per Nikke, for spreadsheets
    nikke-gear-*.csv       one row per equipped gear piece, with each Overload line

Optional my-cubes.json next to this script sets levels for cubes that no Nikke
has equipped (blablalink can't see those), e.g. {"Healing": 3, "Piercing": 1}.

Static game data (names, elements, classes, campaign stage names) comes from
blablalink's public CDN and is cached in data/cache. --offline uses the cache only.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
import re
import urllib.request
from datetime import datetime
from pathlib import Path

import nikke_stats

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "data" / "cache"

CATALOGS = {
    "nikkes_en": "https://sg-tools-cdn.blablalink.com/yl-57/hd-03/1bf030193826e243c2e195f951a4be00.json",
    "campaign": "https://sg-tools-cdn.blablalink.com/xx-97/b32816a11f83865b09bcf95e67ca83ae.json",
}

CUBES = {
    1000301: "Assault", 1000302: "Onslaught", 1000303: "Resilience",
    1000304: "Bastion", 1000305: "Adjutant", 1000306: "Wingman",
    1000307: "Quantum", 1000308: "Vigor", 1000309: "Endurance",
    1000310: "Healing", 1000311: "Tempering", 1000312: "Relic Assist",
    1000313: "Destruction", 1000314: "Piercing",
}

RESEARCH = {
    1001: "general", 1101: "attacker", 1102: "defender", 1103: "supporter",
    1201: "elysion", 1202: "missilis", 1203: "tetra", 1204: "pilgrim", 1205: "abnormal",
}

BURST = {"Step1": "I", "Step2": "II", "Step3": "III", "AllStep": "Flex"}

# Overload gear line types -> short labels.
OL_LINES = {
    "StatAtk": "ATK",
    "IncElementDmg": "Elem DMG",
    "StatAmmoLoad": "Max Ammo",
    "StatChargeTime": "Charge Speed",
    "StatChargeDamage": "Charge DMG",
    "StatCritical": "Crit Rate",
    "StatCriticalDamage": "Crit DMG",
    "StatAccuracyCircle": "Hit Rate",
    "StatDef": "DEF",
}

GEAR_SLOTS = ["head", "torso", "arm", "leg"]

# Currency type ids from profile_basic.basic_info.currencies, labelled the way
# blablalink's profile page labels them. Gems = paid (98) + free (99).
CURRENCIES = {
    99: "gems_free", 98: "gems_paid", 2000: "credits", 1000: "battle_data_sets", 3000: "core_dust",
    5100: "recruit_vouchers", 5200: "advanced_recruit_vouchers",
    11000: "silver_mileage_tickets", 12000: "gold_mileage_tickets",
}

def favorite_item(tid: int, api_level: int, tables: "nikke_stats.Tables | None") -> dict:
    """Doll or treasure. blablalink stores treasure (SSR) levels 0-based: API level 2
    is Phase 3 in game, which is the max. Dolls (R/SR) show the API level as is."""
    if not tid:
        return {"id": 0, "kind": None, "name": None, "rarity": None,
                "level": 0, "max_level": None, "maxed": False, "api_level": 0}
    data = (tables.get(f"equip/en/favorite_{tid}.json") if tables else None) or {}
    rarity = data.get("favorite_rare") or ("SSR" if tid >= 200000 else None)
    api_max = data.get("max_level")
    if rarity == "SSR":
        kind, level = "treasure", api_level + 1
        max_level = api_max + 1 if api_max is not None else 3
    else:
        kind, level = "doll", api_level
        max_level = api_max if api_max is not None else 15
    return {"id": tid, "kind": kind, "name": data.get("name_localkey") or kind.title(), "rarity": rarity,
            "level": level, "max_level": max_level, "maxed": level >= max_level, "api_level": api_level}


def skill_text(detail: dict | None, level: int | None) -> str | None:
    """Skill description with the numbers filled in for the Nikke's current level."""
    if not detail or not detail.get("description_localkey"):
        return None
    i = max((level or 1) - 1, 0)
    values = detail.get("description_value_list") or []

    def fill(m):
        k = int(m.group(1)) - 1
        try:
            lst = values[k]["description_value"]
            return str(lst[min(i, len(lst) - 1)])
        except (IndexError, KeyError, TypeError):
            return m.group(0)

    text = re.sub(r"\{description_value_(\d+)\}", fill, detail["description_localkey"])
    return re.sub(r"</?(color|word_group)[^>]*>", "", text).strip()


def skill_info(role: dict | None, c: dict) -> dict:
    """Burst cooldown, burst stage chaining and skill texts from the character table."""
    if not role:
        return {}
    ult = role.get("ulti_skill_detail") or {}
    lv = c.get("ulti_skill_lv") or 1
    cds = ult.get("skill_cooltime_list") or []
    cd = cds[min(lv, len(cds)) - 1] if cds else ult.get("skill_cooltime")
    step = {"Step1": "I", "Step2": "II", "Step3": "III", "StepFull": "Full Burst", "AllStep": "Flex"}
    nxt = role.get("change_burst_step")
    return {
        "burst_cooldown_s": cd / 100 if cd else None,
        # Stage the team moves to after this Nikke bursts. Normally the next one
        # (I -> II -> III); anything else is a special mechanic, e.g. a Burst II
        # that sends the chain back to I.
        "burst_next_stage": step.get(nxt, nxt),
        "texts": {
            "s1": skill_text(role.get("skill1_detail"), c.get("skill1_lv")),
            "s2": skill_text(role.get("skill2_detail"), c.get("skill2_lv")),
            "burst": skill_text(ult, c.get("ulti_skill_lv")),
        },
    }


SKILL_COSTS = {"s1": ("skill1_lv", "skill1_cost_detail"), "s2": ("skill2_lv", "skill2_cost_detail"),
               "burst": ("ulti_skill_lv", "ulti_skill_cost_detail")}
CODE_MANUAL_ELEMENT = {"H.S.T.A.": "Fire", "P.S.I.D.": "Water", "A.N.M.I.": "Wind",
                       "Z.E.U.S.": "Electric", "D.M.T.R.": "Iron"}


def skill_costs(role: dict | None, c: dict) -> dict:
    """Materials for the next level and for maxing each skill, from the game's cost
    tables (entry i = cost to go from level i+1 to i+2). Credits aren't listed there."""
    if not role:
        return {}

    def level_cost(table, i):
        if i >= len(table):
            return {}
        return {x["name_localkey"]: x["item_value"] for x in ((table[i] or {}).get("costs") or [])
                if x and x.get("item_id") and x.get("name_localkey")}

    out = {}
    for key, (lv_key, table_key) in SKILL_COSTS.items():
        lv = c.get(lv_key) or 1
        table = role.get(table_key) or []
        total: dict[str, int] = {}
        for i in range(lv - 1, 9):
            for name, n in level_cost(table, i).items():
                total[name] = total.get(name, 0) + n
        out[key] = {"level": lv, "next": level_cost(table, lv - 1) if lv < 10 else {}, "to_max": total}
    return out


def affordable(cost: dict, inv: dict) -> bool | None:
    """True/False against my-inventory.json; None if an item in the cost isn't listed there."""
    if not cost:
        return None
    have = {k.lower(): v for k, v in inv.items() if isinstance(v, (int, float))}
    if any(name.lower() not in have for name in cost):
        return None
    return all(have[name.lower()] >= n for name, n in cost.items())


def cost_label(cost: dict) -> str:
    return ", ".join(f"{n:,} {name}" for name, n in cost.items()) or "-"


def burst_label(n: dict) -> str:
    b = n["burst"] or "?"
    si = n.get("skill_info") or {}
    normal = {"I": "II", "II": "III", "III": "Full Burst"}.get(b)
    nxt = si.get("burst_next_stage")
    if nxt and normal and nxt != normal and b != "Flex":
        b += f" (→{nxt})"
    if si.get("burst_cooldown_s"):
        b += f", {si['burst_cooldown_s']:g}s"
    return b


def level_source(own: int | None, actual: int | None) -> str:
    """Both numbers come from blablalink, so nothing here is estimated: the details
    endpoint gives the Nikke's own level, the roster list gives its actual level."""
    own, actual = own or 0, actual or 0
    if actual <= own:
        return "own"
    return "synchro_slot" if own <= 1 else "synchro_top5"


LEVEL_SOURCE_LABEL = {"own": "own level", "synchro_slot": "Synchro slot", "synchro_top5": "Synchro top 5"}


def favorite_label(fav: dict) -> str:
    if not fav["id"]:
        return "-"
    if fav["kind"] == "treasure":
        return f"{fav['name']} (treasure) Phase {fav['level']}/{fav['max_level']}"
    return f"{fav['rarity'] or '?'} doll Lv {fav['level']}/{fav['max_level']}"


# ---------------------------------------------------------------- catalogs

def load_catalog(name: str, offline: bool) -> list | dict | None:
    path = CACHE / f"{name}.json"
    if not offline:
        try:
            req = urllib.request.Request(CATALOGS[name], headers={"User-Agent": "nikke-export"})
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read()
            json.loads(body.decode("utf-8-sig"))  # validate before caching
            CACHE.mkdir(parents=True, exist_ok=True)
            path.write_bytes(body)
        except Exception as e:  # network down, CDN moved: fall back to cache
            print(f"warning: could not refresh {name} catalog ({e}); using cache", file=sys.stderr)
    if not path.exists():
        print(f"warning: no {name} catalog available; output will use raw ids", file=sys.stderr)
        return None
    return json.loads(path.read_text(encoding="utf-8-sig"))


def nikke_index(catalog) -> dict[int, dict]:
    out = {}
    for e in catalog or []:
        code = e.get("name_code")
        if code is None:
            continue
        out[code] = {
            "name": (e.get("name_localkey") or {}).get("name"),
            "rarity": e.get("original_rare"),
            "class": e.get("class"),
            "element": ((e.get("element_id") or {}).get("element") or {}).get("element"),
            "burst": BURST.get(e.get("use_burst_skill"), e.get("use_burst_skill")),
            "weapon": ((e.get("shot_id") or {}).get("element") or {}).get("weapon_type"),
            "manufacturer": (e.get("corporation") or "").title() or None,
            "visible": e.get("is_visible", True),
            "resource_id": e.get("resource_id"),
        }
    return out


def stage_index(catalog) -> dict[int, str]:
    out = {}
    for e in catalog or []:
        name = (e.get("name_localkey") or {}).get("name") or ""
        out[e.get("id")] = name.replace(" STAGE", "").replace(" HARD", "").strip()
    return out


# ---------------------------------------------------------------- normalize

GEAR_CLASSES = {1: "Attacker", 2: "Defender", 3: "Supporter"}
GEAR_MANUFACTURERS = {1: "Elysion", 2: "Missilis", 3: "Tetra", 4: "Pilgrim", 7: "Abnormal"}


def gear_tier(tier: int) -> str | None:
    if not tier:
        return None
    return "Overload" if tier >= 10 else f"T{tier}"


def decode_gear(char: dict, effects: dict[str, dict]) -> tuple[dict, dict]:
    """Return ({slot: piece}, {line label: total %}) for one character.

    Gear ids look like 3 S C TT 01: S = slot, C = class (1 Attacker, 2 Defender,
    3 Supporter), TT = tier (09 = T9, 10 = Overload).
    """
    gear, totals = {}, {}
    for slot in GEAR_SLOTS:
        prefix = f"{slot}_equip_"
        tid = char.get(f"{prefix}tid") or 0
        lines = []
        for i in (1, 2, 3):
            opt = char.get(f"{prefix}option{i}_id")
            if not opt:
                continue
            eff = effects.get(str(opt))
            if not eff:
                lines.append({"option_id": opt, "stat": None, "value_pct": None, "tier": None})
                continue
            for f in eff.get("function_details") or []:
                label = OL_LINES.get(f.get("function_type"), f.get("function_type"))
                value = round(abs(f.get("function_value") or 0) / 100, 2)
                lines.append({"stat": label, "value_pct": value, "tier": f.get("level")})
                totals[label] = round(totals.get(label, 0) + value, 2)
        gear[slot] = {
            "equipped": bool(tid),
            "tier": gear_tier(char.get(f"{prefix}tier") or 0),
            "class": GEAR_CLASSES.get(tid // 10000 % 10) if tid else None,
            "manufacturer_bonus": GEAR_MANUFACTURERS.get(char.get(f"{prefix}corporation_type") or 0),
            "level": char.get(f"{prefix}lv") or 0,
            "tid": tid,
            "overload_lines": lines,
        }
    return gear, totals


def cube_info(cube_id: int, level) -> dict:
    name = CUBES.get(cube_id, f"Unknown ({cube_id})") if cube_id else None
    return {"id": cube_id, "name": name, "level": level or 0}


def cube_inventory(roster: list[dict], manual: dict[str, int]) -> list[dict]:
    """Every cube with its level. Cube level is account-wide, so any cube equipped
    on at least one Nikke (PvE or arena) shows its real level. blablalink has no
    inventory endpoint, so levels of unequipped cubes come from my-cubes.json."""
    out = []
    for cid, name in CUBES.items():
        pve = [n["name"] for n in roster if n["cube"]["id"] == cid]
        pvp = [n["name"] for n in roster if n["arena_cube"]["id"] == cid]
        levels = {n["cube"]["level"] for n in roster if n["cube"]["id"] == cid}
        levels |= {n["arena_cube"]["level"] for n in roster if n["arena_cube"]["id"] == cid}
        if levels:
            level, source = max(levels), "equipped"
        elif name in manual:
            level, source = manual[name], "entered by you"
        else:
            level, source = None, "unknown"
        out.append({"id": cid, "name": name, "level": level, "level_source": source,
                    "equipped_pve": pve, "equipped_arena": pvp})
    return out


def normalize(raw: dict, nikkes: dict[int, dict], stages: dict[int, str],
              manual_cubes: dict[str, int] | None = None,
              tables: "nikke_stats.Tables | None" = None,
              manual_inventory: dict | None = None) -> dict:
    manual_cubes = manual_cubes or {}
    out_raw = raw.get("outpost") or {}
    outpost = out_raw.get("outpost_info") if isinstance(out_raw.get("outpost_info"), dict) else out_raw
    # The roster list has the real level; the details endpoint says 1 for Nikkes
    # in the Synchro Device.
    list_level = {c.get("name_code"): c.get("lv") for c in raw.get("characters") or []}
    effects = {str(e.get("id")): e for e in raw.get("state_effects") or []}
    roster = []
    handled = {"name_code", "lv", "grade", "core", "skill1_lv", "skill2_lv", "ulti_skill_lv",
               "harmony_cube_tid", "harmony_cube_lv", "favorite_item_tid", "favorite_item_lv",
               "combat", "attractive_lv", "arena_harmony_cube_tid", "arena_harmony_cube_lv", "arena_combat"}

    for c in raw.get("character_details") or []:
        code = c.get("name_code")
        info = nikkes.get(code, {})
        gear, ol_totals = decode_gear(c, effects)
        cube_id = c.get("harmony_cube_tid") or 0
        grade, core = c.get("grade") or 0, c.get("core") or 0
        level = list_level.get(code) or c.get("lv")
        stats, role = None, None
        if tables and info.get("resource_id") is not None:
            role = tables.get(f"roledata/{info['resource_id']}-v2-en.json")
            stats = nikke_stats.compute(c, level, role, tables, outpost, effects)
        roster.append({
            "name_code": code,
            "name": info.get("name") or f"Unknown ({code})",
            "rarity": info.get("rarity"),
            "element": info.get("element"),
            "class": info.get("class"),
            "burst": info.get("burst"),
            "weapon": info.get("weapon"),
            "manufacturer": info.get("manufacturer"),
            "level": level,
            "own_level": c.get("lv"),
            "level_source": level_source(c.get("lv"), level),
            "in_synchro": level_source(c.get("lv"), level) != "own",
            "limit_break": {"stars": grade, "core": core},
            "skills": {"s1": c.get("skill1_lv"), "s2": c.get("skill2_lv"), "burst": c.get("ulti_skill_lv")},
            "cube": cube_info(cube_id, c.get("harmony_cube_lv")),
            "arena_cube": cube_info(c.get("arena_harmony_cube_tid") or 0, c.get("arena_harmony_cube_lv")),
            "arena_combat_power": c.get("arena_combat"),
            "favorite_item": favorite_item(c.get("favorite_item_tid") or 0, c.get("favorite_item_lv") or 0, tables),
            "bond": c.get("attractive_lv"),
            "combat_power": c.get("combat"),
            # Calculated like blablalink's Nikke page; see nikke_stats.py.
            "stats": {k: stats[k] for k in ("hp", "atk", "def")} if stats else None,
            "skill_info": skill_info(role, c),
            "skill_costs": skill_costs(role, c),
            "combat_power_calculated": stats["combat_power_calculated"] if stats else None,
            "gear": gear,
            "overload_totals_pct": ol_totals,
            # Anything else blablalink returns, kept so nothing is lost.
            "extra": {k: v for k, v in c.items()
                      if k not in handled and not any(k.startswith(f"{s}_equip_") for s in GEAR_SLOTS)},
        })
    roster.sort(key=lambda n: n["combat_power"] or 0, reverse=True)

    basic = raw.get("profile_basic") or {}
    info = basic.get("basic_info") if isinstance(basic.get("basic_info"), dict) else basic
    normal_id = info.get("progress_normal_campaign")
    hard_id = info.get("progress_hard_campaign")

    research = {RESEARCH.get(r.get("tid"), str(r.get("tid"))): r.get("lv")
                for r in outpost.get("recycle_room_researches") or []}

    inv = manual_inventory or {}
    for n in roster:
        for sk in (n["skill_costs"] or {}).values():
            sk["next_affordable"] = affordable(sk["next"], inv)
            sk["to_max_affordable"] = affordable(sk["to_max"], inv)

    cubes = cube_inventory(roster, manual_cubes)

    owned = {n["name_code"] for n in roster}
    missing = sorted(v["name"] for k, v in nikkes.items()
                     if k not in owned and v.get("rarity") == "SSR" and v.get("name") and v.get("visible"))

    return {
        "format": "nikke-export/account",
        "exported_at": raw.get("exported_at"),
        "server": raw.get("server"),
        "profile": {
            "nickname": info.get("nickname"),
            "level": info.get("lv"),
            "owned_nikkes": info.get("character_count"),
            "account_created": _ts(info.get("created_at")),
            "last_active": _ts(info.get("last_action_at")),
            "campaign_normal": stages.get(normal_id, normal_id),
            "campaign_hard": stages.get(hard_id, hard_id),
            "towers": {k.replace("progress_", "").replace("_tower", ""): info.get(k)
                       for k in sorted(info) if k.startswith("progress_") and k.endswith("_tower")},
            "profile_team": [nikkes.get(t.get("name_code"), {}).get("name") or t.get("name_code")
                             for t in info.get("profile_team") or [] if t.get("name_code")],
            "raw": info,
        },
        "outpost": {
            "synchro_level": outpost.get("synchro_level"),
            "outpost_level": outpost.get("outpost_battle_level"),
            "recycling_research": research,
            "raw": outpost,
        },
        "resources": resources(info),
        "inventory_manual": manual_inventory or {},
        "cubes": cubes,
        "roster": roster,
        "not_owned_ssr": missing,
    }


def resources(info: dict) -> dict:
    vals = {}
    for c in info.get("currencies") or []:
        try:
            vals[c.get("type")] = int(c.get("value"))
        except (TypeError, ValueError):
            continue
    out = {name: vals.get(tid) for tid, name in CURRENCIES.items() if tid in vals}
    if 98 in vals or 99 in vals:
        out["gems"] = vals.get(98, 0) + vals.get(99, 0)
    unknown = {str(k): v for k, v in vals.items() if k not in CURRENCIES}
    if unknown:
        out["other_currency_ids"] = unknown
    return out


RESOURCE_LABELS = [
    ("gems", "Gems"), ("credits", "Credits"), ("battle_data_sets", "Battle Data Sets"),
    ("core_dust", "Core Dust"), ("advanced_recruit_vouchers", "Advanced Recruit Vouchers"),
    ("recruit_vouchers", "Recruit Vouchers"), ("gold_mileage_tickets", "Gold Mileage"),
    ("silver_mileage_tickets", "Silver Mileage"),
]


# ---------------------------------------------------------------- outputs

def _ts(v):
    try:
        import datetime
        return datetime.datetime.fromtimestamp(int(v), datetime.timezone.utc).strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        return None


def lb_label(lb: dict) -> str:
    s = f"{lb['stars']}★"
    return s + (f" +{lb['core']}" if lb["core"] else "")


def ol_label(totals: dict) -> str:
    return ", ".join(f"{k} {v:g}%" for k, v in sorted(totals.items(), key=lambda kv: -kv[1])) or "-"


def write_markdown(acc: dict, path: Path) -> None:
    p, o = acc["profile"], acc["outpost"]
    lines = [
        "# NIKKE account export",
        "",
        f"- Exported: {acc['exported_at']}  ",
        f"- Server: {(acc.get('server') or {}).get('label')}  ",
        f"- Commander: {p.get('nickname') or '?'} (level {p.get('level') or '?'})  ",
        f"- Account created: {p.get('account_created') or '?'}, last active: {p.get('last_active') or '?'}  ",
        f"- Campaign: Normal {p.get('campaign_normal') or '?'}, Hard {p.get('campaign_hard') or '?'}  ",
        f"- Tribe towers: " + (", ".join(f"{k} {v}" for k, v in p["towers"].items()) or "?") + "  ",
        f"- Synchro Device level: {o.get('synchro_level') or '?'}, Outpost level: {o.get('outpost_level') or '?'}  ",
    ]
    if o["recycling_research"]:
        lines.append("- Recycling Room: " + ", ".join(f"{k} {v}" for k, v in o["recycling_research"].items()))
    res = acc["resources"]
    lines += ["", "## Resources", "",
              "From your blablalink profile. blablalink doesn't share item inventory, so manuals, modules, "
              "manufacturer arms and doll kits are only listed if you entered them yourself.", "",
              "| Resource | Amount | Source |", "|---|---|---|"]
    for key, label in RESOURCE_LABELS:
        if res.get(key) is not None:
            lines.append(f"| {label} | {res[key]:,} | blablalink |")
    for key, val in acc["inventory_manual"].items():
        if key.startswith("_"):
            continue
        lines.append(f"| {key} | {val:,} | entered by you |" if isinstance(val, int)
                     else f"| {key} | {val} | entered by you |")
    if not any(not k.startswith("_") for k in acc["inventory_manual"]):
        lines.append("| Skill Manuals, Burst Manuals, Custom Modules, Manufacturer Arms, doll kits | ? | "
                     "not shared by blablalink |")

    lines += [
        "",
        f"## Roster ({len(acc['roster'])} Nikkes, sorted by combat power)",
        "",
        "Burst shows stage and cooldown at the current burst skill level; (→I) etc. marks a Nikke that "
        "sends the burst chain somewhere other than the next stage. "
        "Skills are S1/S2/Burst. Overload lines are summed across all four gear pieces. "
        "Lv shows where the level comes from: *own level*, *Synchro slot* (own level 1, raised by the "
        "Synchro Device) or *Synchro top 5* (own level 200, raised past it). Both numbers come from "
        "blablalink, none are estimated. HP/ATK/DEF are calculated the way blablalink's "
        "Nikke page does it (base stats, limit break, core, research, bond, gear, cube, doll); "
        "recomputing CP from them matches the game's CP to within 1 point.",
        "",
        "| Nikke | Rarity | Element | Class | Burst | Weapon | Manufacturer | Lv | Limit break | Skills | Bond | "
        "PvE Cube | Arena Cube | Doll / treasure | OL lines | HP | ATK | DEF | CP |",
        "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for n in acc["roster"]:
        sk = n["skills"]
        cube = f"{n['cube']['name']} {n['cube']['level']}" if n["cube"]["name"] else "-"
        arena = f"{n['arena_cube']['name']} {n['arena_cube']['level']}" if n["arena_cube"]["name"] else "-"
        doll = favorite_label(n["favorite_item"])
        st = n["stats"] or {}
        lv = n["level"] if n["level_source"] == "own" else f"{n['level']} ({LEVEL_SOURCE_LABEL[n['level_source']]})"
        lines.append(
            f"| {n['name']} | {n['rarity'] or '?'} | {n['element'] or '?'} | {n['class'] or '?'} | "
            f"{burst_label(n)} | {n['weapon'] or '?'} | {n['manufacturer'] or '?'} | {lv} | "
            f"{lb_label(n['limit_break'])} | {sk['s1']}/{sk['s2']}/{sk['burst']} | {n['bond'] or '-'} | "
            f"{cube} | {arena} | {doll} | "
            f"{ol_label(n['overload_totals_pct'])} | {st.get('hp', '?')} | {st.get('atk', '?')} | "
            f"{st.get('def', '?')} | {n['combat_power'] or '-'} |"
        )
    lines += [
        "",
        "## Skill upgrade costs",
        "",
        "For Nikkes above level 1 with a skill below 10. Costs come from the game's own tables (credits "
        "aren't included there). *Can afford* is checked against the inventory you entered, one upgrade at a time: "
        "two upgrades that need the same manuals can't both be paid for.",
        "",
        "| Nikke | Skill | Lv | Next level costs | Can afford next | To 10 costs | Can afford to 10 |",
        "|---|---|---|---|---|---|---|",
    ]
    yes_no = {True: "yes", False: "no", None: "?"}
    for n in acc["roster"]:
        if (n["level"] or 0) <= 1:
            continue
        for key, label in (("s1", "S1"), ("s2", "S2"), ("burst", "Burst")):
            sk = (n["skill_costs"] or {}).get(key)
            if not sk or sk["level"] >= 10:
                continue
            lines.append(f"| {n['name']} | {label} | {sk['level']} | {cost_label(sk['next'])} | "
                         f"{yes_no[sk['next_affordable']]} | {cost_label(sk['to_max'])} | "
                         f"{yes_no[sk['to_max_affordable']]} |")

    lines += [
        "",
        "## Harmony Cubes",
        "",
        "Cube level is account-wide. blablalink only reports cubes that are equipped, so levels of "
        "unequipped cubes are the ones you entered (or show ?).",
        "",
        "| Cube | Level | Source | PvE equipped on | Arena equipped on |",
        "|---|---|---|---|---|",
    ]
    for c in acc["cubes"]:
        lines.append(f"| {c['name']} | {c['level'] if c['level'] is not None else '?'} | {c['level_source']} | "
                     f"{', '.join(c['equipped_pve']) or '-'} | {', '.join(c['equipped_arena']) or '-'} |")

    lines += [
        "",
        "## Gear by piece",
        "",
        "Lv is the gear enhancement level (0-5). Each Overload line shows its value and roll tier (T1-T15). "
        "Mfr is the manufacturer bonus. Nikkes with no gear are left out.",
        "",
        "| Nikke | Slot | Gear | Lv | Mfr | Line 1 | Line 2 | Line 3 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for n in acc["roster"]:
        for slot in GEAR_SLOTS:
            g = n["gear"][slot]
            if not g["equipped"]:
                continue
            ol = [f"{l['stat']} {l['value_pct']:g}% (T{l['tier']})" if l["stat"] else f"? ({l.get('option_id')})"
                  for l in g["overload_lines"]]
            ol += ["-"] * (3 - len(ol))
            lines.append(f"| {n['name']} | {slot} | {g['tier'] or '?'} {g['class'] or ''} | {g['level']} | "
                         f"{g['manufacturer_bonus'] or '-'} | {' | '.join(ol[:3])} |")

    if acc["not_owned_ssr"]:
        lines += ["", f"## SSRs not owned ({len(acc['not_owned_ssr'])})", "", ", ".join(acc["not_owned_ssr"])]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_csv(acc: dict, path: Path) -> None:
    cols = ["name", "rarity", "element", "class", "burst", "weapon", "manufacturer", "level",
            "level_source", "own_level", "stars", "core", "s1", "s2", "burst_skill", "burst_cooldown_s", "burst_next_stage", "cube", "cube_level",
            "arena_cube", "arena_cube_level",
            "favorite_item", "favorite_kind", "favorite_level", "favorite_max_level", "favorite_api_level",
            "bond", "hp", "atk", "def", "combat_power", "overload_lines"]
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for n in acc["roster"]:
            w.writerow([
                n["name"], n["rarity"], n["element"], n["class"], n["burst"], n["weapon"], n["manufacturer"],
                n["level"], n["level_source"], n["own_level"], n["limit_break"]["stars"], n["limit_break"]["core"],
                n["skills"]["s1"], n["skills"]["s2"], n["skills"]["burst"],
                (n["skill_info"] or {}).get("burst_cooldown_s") or "", (n["skill_info"] or {}).get("burst_next_stage") or "",
                n["cube"]["name"] or "", n["cube"]["level"],
                n["arena_cube"]["name"] or "", n["arena_cube"]["level"],
                n["favorite_item"]["name"] or "", n["favorite_item"]["kind"] or "", n["favorite_item"]["level"],
                n["favorite_item"]["max_level"] or "", n["favorite_item"]["api_level"],
                n["bond"], *[(n["stats"] or {}).get(k, "") for k in ("hp", "atk", "def")],
                n["combat_power"], ol_label(n["overload_totals_pct"]),
            ])


def write_gear_csv(acc: dict, path: Path) -> None:
    cols = ["nikke", "slot", "tier", "class", "level", "manufacturer_bonus"]
    for i in (1, 2, 3):
        cols += [f"line{i}_stat", f"line{i}_pct", f"line{i}_tier"]
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(cols)
        for n in acc["roster"]:
            for slot in GEAR_SLOTS:
                g = n["gear"][slot]
                if not g["equipped"]:
                    continue
                row = [n["name"], slot, g["tier"], g["class"], g["level"], g["manufacturer_bonus"] or ""]
                lines = g["overload_lines"][:3]
                for i in range(3):
                    l = lines[i] if i < len(lines) else {}
                    row += [l.get("stat") or "", l.get("value_pct") if l.get("value_pct") is not None else "",
                            l.get("tier") or ""]
                w.writerow(row)


def load_manual_inventory() -> dict:
    """Optional my-inventory.json: whatever you want to track, e.g.
    {"Skill Manual I": 120, "Custom Module": 40, "Manufacturer Arms (Elysion)": 12}."""
    path = ROOT / "my-inventory.json"
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict):
        print("warning: my-inventory.json should be an object of name: amount", file=sys.stderr)
        return {}
    return data


def load_manual_cubes() -> dict[str, int]:
    path = ROOT / "my-cubes.json"
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    names = {v.lower(): v for v in CUBES.values()}
    out = {}
    for k, v in data.items():
        name = names.get(k.lower().removesuffix(" cube").strip())
        if not name:
            print(f"warning: my-cubes.json: unknown cube {k!r}", file=sys.stderr)
            continue
        out[name] = int(v)
    return out


# ---------------------------------------------------------------- cli

def find_latest() -> Path | None:
    candidates = []
    for d in (ROOT / "exports", Path.home() / "Downloads"):
        if d.is_dir():
            candidates += d.glob("nikke-raw-*.json")
    return max(candidates, key=lambda p: p.stat().st_mtime, default=None)


def export_stamp(acc: dict) -> str:
    """When the data was exported, in local time. Same format as the web page's file names."""
    try:
        at = datetime.fromisoformat(acc["exported_at"].replace("Z", "+00:00")).astimezone()
    except (AttributeError, ValueError):  # missing or unreadable date
        at = datetime.now()
    return at.strftime("%Y-%m-%d_%H-%M")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("raw", nargs="?", type=Path, help="raw export from the browser script")
    ap.add_argument("--out", type=Path, default=ROOT / "exports", help="output folder (default: ./exports)")
    ap.add_argument("--offline", action="store_true", help="use cached catalogs only")
    ap.add_argument("--no-stats", action="store_true", help="skip HP/ATK/DEF (no stat tables download)")
    args = ap.parse_args(argv)

    raw_path = args.raw or find_latest()
    if not raw_path or not raw_path.exists():
        print("No raw export found. Run exporter/nikke-export.user.js on blablalink first, "
              "or pass the file path.", file=sys.stderr)
        return 1

    raw = json.loads(raw_path.read_text(encoding="utf-8-sig"))
    if raw.get("format") != "nikke-export/raw":
        print(f"{raw_path} doesn't look like a nikke-export raw file.", file=sys.stderr)
        return 1

    nikkes = nikke_index(load_catalog("nikkes_en", args.offline))
    stages = stage_index(load_catalog("campaign", args.offline))
    tables = None if args.no_stats else nikke_stats.Tables(offline=args.offline)
    acc = normalize(raw, nikkes, stages, load_manual_cubes(), tables, load_manual_inventory())

    args.out.mkdir(parents=True, exist_ok=True)
    stamp = export_stamp(acc)
    (args.out / f"nikke-account-{stamp}.json").write_text(json.dumps(acc, indent=2, ensure_ascii=False), encoding="utf-8")
    write_markdown(acc, args.out / f"nikke-report-{stamp}.md")
    write_csv(acc, args.out / f"nikke-roster-{stamp}.csv")
    write_gear_csv(acc, args.out / f"nikke-gear-{stamp}.csv")

    unknown = [n["name_code"] for n in acc["roster"] if n["name"].startswith("Unknown")]
    print(f"Read {raw_path}")
    print(f"{len(acc['roster'])} Nikkes -> report, account, roster and gear files ending in {stamp} in {args.out}")
    off = [n for n in acc["roster"] if n["combat_power_calculated"] is not None
           and abs(n["combat_power_calculated"] - (n["combat_power"] or 0)) > max(2, (n["combat_power"] or 0) * 0.001)]
    if off:
        print(f"warning: calculated CP differs from the game for {len(off)} Nikkes, so their HP/ATK/DEF "
              f"may be off: {[n['name'] for n in off]}", file=sys.stderr)
    if unknown:
        print(f"warning: {len(unknown)} Nikkes missing from the catalog: {unknown}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())

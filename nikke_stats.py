"""HP / ATK / DEF and combat power, calculated the way blablalink's Nikke page does.

blablalink's API returns levels, gear, cubes and dolls but not final stats; its
site computes them in the browser from public game tables on sg-tools-cdn. This
module fetches the same tables (cached in data/cache/tables) and repeats that
calculation:

    character = floor(level_stat * (1 + stars * grade_ratio / 1e4) + stars * grade_flat)
    base      = character + floor(recycling research) + round(bond)
    with_core = round(base * (1 + core * core_ratio / 1e4))
    final     = with_core + gear + cube + doll/treasure

    gear piece = round(stat * (1 + 0.3 if manufacturer matches + 0.1 * enhancement level))

Combat power is then recomputed from those stats and compared with the CP the
game reports, which checks the whole calculation for every Nikke.
"""

from __future__ import annotations

import hashlib
import json
import sys
import urllib.request
from math import floor
from pathlib import Path

CDN = "https://sg-tools-cdn.blablalink.com/"
TABLE_CACHE = Path(__file__).resolve().parent / "data" / "cache" / "tables"

EQUIP_CORP_BONUS = 0.3      # gear from the Nikke's own manufacturer
EQUIP_LEVEL_BONUS = 0.1     # per enhancement level
CP_BASE = 1.3
CP_SKILL1 = CP_SKILL2 = 0.01
CP_BURST = 0.02
CP_SURVIVE = 0.7

RESEARCH_TID = {"Personal": 1001, "Attacker": 1101, "Defender": 1102, "Supporter": 1103,
                "ELYSION": 1201, "MISSILIS": 1202, "TETRA": 1203, "PILGRIM": 1204, "ABNORMAL": 1205}
GEAR_CORPS = {1: "elysion", 2: "missilis", 3: "tetra", 4: "pilgrim", 7: "abnormal"}
SLOTS = ["head", "torso", "arm", "leg"]
STAT_KEYS = {"hp": ("hp", "Hp", "hp"), "atk": ("attack", "Atk", "atk"), "def": ("defence", "Defence", "def")}

# ------------------------------------------------------------ CDN paths

_PRIMES = [224737, 1000639, 2654435761, 2654435769, 1000621, 4294967291]


def _int32(x: int) -> int:
    x &= 0xFFFFFFFF
    return x - (1 << 32) if x >= (1 << 31) else x


def _djb2(s: str, seed: int) -> int:
    h = seed
    for ch in s:
        h = _int32(h * 33 + ord(ch))
    return h


def _jsmod(a: int, m: int) -> int:
    r = abs(a) % m
    return -r if a < 0 else r


def _bucket(s: str, m: int) -> int:
    return _jsmod(_jsmod(_djb2(s, m), m) + m, m)


def cdn_url(path: str) -> str:
    """blablalink stores game tables under hashed paths: each folder becomes a
    two-letter + two-digit hash of the full path, the file becomes md5(path)."""
    path = path.lstrip("/")
    segs = [p for p in path.split("/") if p]
    out = []
    for i, seg in enumerate(segs):
        if i == len(segs) - 1:
            ext = ".".join(seg.split(".")[1:])
            out.append(f"{hashlib.md5(path.encode()).hexdigest()}.{ext}")
        else:
            r = _bucket(path, _PRIMES[i])
            out.append(chr(97 + (r // 26) % 26) + chr(97 + r % 26) + "-" + str(r % 99).zfill(2))
    return CDN + "/".join(out)


class Tables:
    def __init__(self, offline: bool = False):
        self.offline = offline
        self._mem: dict[str, object] = {}

    def get(self, path: str):
        if path in self._mem:
            return self._mem[path]
        file = TABLE_CACHE / path.replace("/", "__")
        data = None
        if not self.offline or not file.exists():
            try:
                req = urllib.request.Request(cdn_url(path), headers={"User-Agent": "nikke-export"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    body = r.read()
                data = json.loads(body.decode("utf-8-sig"))
                TABLE_CACHE.mkdir(parents=True, exist_ok=True)
                file.write_bytes(body)
            except Exception as e:
                if not file.exists():
                    print(f"warning: could not load {path}: {e}", file=sys.stderr)
        if data is None and file.exists():
            data = json.loads(file.read_text(encoding="utf-8-sig"))
        self._mem[path] = data
        return data

    def records(self, path: str) -> list:
        data = self.get(path) or {}
        return data.get("records", []) if isinstance(data, dict) else []


# ------------------------------------------------------------ calculation

def _research_levels(outpost: dict) -> dict[int, int]:
    return {r.get("tid"): max(r.get("lv") or 0, 0) for r in outpost.get("recycle_room_researches") or []}


def _at(lst, i, default=0):
    try:
        return lst[i] if i >= 0 else default
    except (IndexError, TypeError):
        return default


def _round(x: float) -> int:
    """Round half up, like the site's Math.round. Python's round() sends .5 to the even number."""
    return floor(x + 0.5)


def compute(char: dict, level: int, role: dict, t: Tables, outpost: dict,
            effects: dict[str, dict]) -> dict | None:
    """Final HP/ATK/DEF and recomputed CP for one Nikke, or None if data is missing."""
    if not role or not role.get("character_level_hp_list"):
        return None
    enh = role["stat_enhance_detail"]
    cls, corp = role["class"], role["corporation"]
    rare = (role.get("original_rare") or "").upper()
    max_grade, max_total = {"SSR": (3, 10), "SR": (2, 2)}.get(rare, (0, 0))
    total = min((char.get("grade") or 0) + (char.get("core") or 0), max_total)
    stars = min(total, max_grade)
    core = total - stars if total >= max_grade else 0

    research = _research_levels(outpost)
    recycle = {r.get("recycle_sub_type"): r for r in t.records("character/RecycleResearchStatTable.json")}
    bond_row = next((r for r in t.records("character/AttractiveLevelTable.json")
                     if r.get("attractive_level") == (char.get("attractive_lv") or 0)), None)
    equip_rows = {r["id"]: r for r in t.records("equip/ItemEquipTable-en.json")}
    cube_id = char.get("harmony_cube_tid") or 0
    cube = t.get(f"equip/en/cube_{cube_id}.json") if cube_id else None
    cube_i = (char.get("harmony_cube_lv") or 0) - 1
    fav_id = char.get("favorite_item_tid") or 0
    fav = t.get(f"equip/en/favorite_{fav_id}.json") if fav_id else None
    fav_i = char.get("favorite_item_lv") or 0

    out = {}
    for key, (role_key, equip_key, buff_key) in STAT_KEYS.items():
        level_stat = _at(role[f"character_level_{role_key}_list"], level - 1)
        character = floor(level_stat * (1 + stars * enh["grade_ratio"] * 1e-4) + stars * enh[f"grade_{role_key}"])

        rec = 0
        for sub, lv in ((cls, research.get(RESEARCH_TID.get(cls), 0)),
                        (corp.upper(), research.get(RESEARCH_TID.get(corp.upper()), 0)),
                        ("Personal", research.get(1001, 0))):
            row = recycle.get(sub)
            if row and lv:
                rec += (row.get(role_key) or 0) * lv
        bond = (bond_row or {}).get(f"{cls.lower()}_{role_key}_rate") or 0
        base = character + floor(rec) + _round(bond)
        with_core = _round(base * (1 + core * enh[f"core_{role_key}"] * 1e-4))

        gear = 0
        for slot in SLOTS:
            row = equip_rows.get(char.get(f"{slot}_equip_tid") or 0)
            if not row:
                continue
            stat = sum(s["stat_value"] for s in row.get("stat") or [] if s.get("stat_type") == equip_key)
            corp_match = GEAR_CORPS.get(char.get(f"{slot}_equip_corporation_type") or 0) == corp.lower()
            lv = max(char.get(f"{slot}_equip_lv") or 0, 0)
            gear += _round(stat * (1 + (EQUIP_CORP_BONUS if corp_match else 0) + lv * EQUIP_LEVEL_BONUS))

        cube_stat = _at((cube or {}).get(buff_key), cube_i) if cube else 0
        fav_stat = _at((fav or {}).get(buff_key), fav_i) if fav else 0
        out[key] = with_core + gear + cube_stat + fav_stat

    # Combat power, same formula as the game, to validate the stats above.
    crit = role.get("critical_ratio", 0) * 1e-4
    crit_dmg = role.get("critical_damage", 0) * 1e-4 - 1
    survive = floor((out["hp"] + out["def"] * 100) * CP_SURVIVE)
    attack = floor(out["atk"] * (1 + crit * crit_dmg) * 18)
    ol_power = 0.0
    for slot in SLOTS:
        for i in (1, 2, 3):
            eff = effects.get(str(char.get(f"{slot}_equip_option{i}_id") or 0))
            for f in (eff or {}).get("function_details") or []:
                bp = f.get("function_battlepower") or 0
                ol_power += bp / 1000 if bp > 0 else 0
    coef = (CP_BASE
            + (char.get("skill1_lv") or 0) * CP_SKILL1
            + (char.get("skill2_lv") or 0) * CP_SKILL2
            + (char.get("ulti_skill_lv") or 0) * CP_BURST
            + (round(_at((cube or {}).get("powers"), cube_i) * 1e-4, 8) if cube else 0)
            + (round(_at((fav or {}).get("powers"), fav_i) * 1e-4, 8) if fav else 0)
            + round(ol_power * 0.1, 8))
    out["combat_power_calculated"] = _round((survive + attack) * coef * 0.01)
    return out

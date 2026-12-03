// Turns a raw blablalink export into clean account data, in the browser.
// Same output as nikke_export.py + nikke_stats.py; tests/compare.mjs checks that.
// tools/build.mjs inlines this file into index.html.

const CDN = 'https://sg-tools-cdn.blablalink.com/';
export const NIKKE_LIST = 'character/en/nikke_list_en_v2.json';
export const STAGE_LIST = 'stage/stage_list.json';
const RESEARCH_TABLE = 'character/RecycleResearchStatTable.json';
const BOND_TABLE = 'character/AttractiveLevelTable.json';
const EQUIP_TABLE = 'equip/ItemEquipTable-en.json';
const SHARED_TABLES = [RESEARCH_TABLE, BOND_TABLE, EQUIP_TABLE];

export const CUBES = {
  1000301: 'Assault', 1000302: 'Onslaught', 1000303: 'Resilience', 1000304: 'Bastion',
  1000305: 'Adjutant', 1000306: 'Wingman', 1000307: 'Quantum', 1000308: 'Vigor',
  1000309: 'Endurance', 1000310: 'Healing', 1000311: 'Tempering', 1000312: 'Relic Assist',
  1000313: 'Destruction', 1000314: 'Piercing',
};
const RESEARCH = {
  1001: 'general', 1101: 'attacker', 1102: 'defender', 1103: 'supporter',
  1201: 'elysion', 1202: 'missilis', 1203: 'tetra', 1204: 'pilgrim', 1205: 'abnormal',
};
const RESEARCH_TID = {
  Personal: 1001, Attacker: 1101, Defender: 1102, Supporter: 1103,
  ELYSION: 1201, MISSILIS: 1202, TETRA: 1203, PILGRIM: 1204, ABNORMAL: 1205,
};
const BURST = { Step1: 'I', Step2: 'II', Step3: 'III', AllStep: 'Flex' };
const BURST_NEXT = { ...BURST, StepFull: 'Full Burst' };
const OL_LINES = {
  StatAtk: 'ATK', IncElementDmg: 'Elem DMG', StatAmmoLoad: 'Max Ammo', StatChargeTime: 'Charge Speed',
  StatChargeDamage: 'Charge DMG', StatCritical: 'Crit Rate', StatCriticalDamage: 'Crit DMG',
  StatAccuracyCircle: 'Hit Rate', StatDef: 'DEF',
};
const GEAR_SLOTS = ['head', 'torso', 'arm', 'leg'];
const GEAR_CLASSES = { 1: 'Attacker', 2: 'Defender', 3: 'Supporter' };
const GEAR_MANUFACTURERS = { 1: 'Elysion', 2: 'Missilis', 3: 'Tetra', 4: 'Pilgrim', 7: 'Abnormal' };
const CURRENCIES = {
  99: 'gems_free', 98: 'gems_paid', 2000: 'credits', 1000: 'battle_data_sets', 3000: 'core_dust',
  5100: 'recruit_vouchers', 5200: 'advanced_recruit_vouchers',
  11000: 'silver_mileage_tickets', 12000: 'gold_mileage_tickets',
};
const RESOURCE_LABELS = [
  ['gems', 'Gems'], ['credits', 'Credits'], ['battle_data_sets', 'Battle Data Sets'],
  ['core_dust', 'Core Dust'], ['advanced_recruit_vouchers', 'Advanced Recruit Vouchers'],
  ['recruit_vouchers', 'Recruit Vouchers'], ['gold_mileage_tickets', 'Gold Mileage'],
  ['silver_mileage_tickets', 'Silver Mileage'],
];
const SKILLS = [
  ['s1', 'S1', 'skill1_lv', 'skill1_cost_detail'],
  ['s2', 'S2', 'skill2_lv', 'skill2_cost_detail'],
  ['burst', 'Burst', 'ulti_skill_lv', 'ulti_skill_cost_detail'],
];
const LEVEL_SOURCE_LABEL = { own: 'own level', synchro_slot: 'Synchro slot', synchro_top5: 'Synchro top 5' };

// ------------------------------------------------------------ small helpers

const round2 = (v) => Math.round(v * 100) / 100;
const round8 = (v) => Math.round(v * 1e8) / 1e8;
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const isEmpty = (o) => Object.keys(o).length === 0;

// ------------------------------------------------------------ CDN paths

function md5(text) {
  const bytes = new TextEncoder().encode(text);
  const words = new Int32Array((((bytes.length + 8) >> 6) + 1) * 16);
  bytes.forEach((b, i) => { words[i >> 2] |= b << ((i % 4) * 8); });
  words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8);
  words[words.length - 2] = bytes.length * 8;
  const shifts = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
  const state = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let block = 0; block < words.length; block += 16) {
    let [a, b, c, d] = state;
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const k = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0;
      const sum = (a + f + k + words[block + g]) | 0;
      const s = shifts[i >> 4][i % 4];
      [a, d, c, b] = [d, c, b, (b + ((sum << s) | (sum >>> (32 - s)))) | 0];
    }
    state[0] = (state[0] + a) | 0; state[1] = (state[1] + b) | 0;
    state[2] = (state[2] + c) | 0; state[3] = (state[3] + d) | 0;
  }
  return state.map((w) => [0, 8, 16, 24].map((s) => ((w >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}

// blablalink stores game tables under hashed paths: each folder becomes a
// two-letter + two-digit hash of the full path, the file becomes md5(path).
const PRIMES = [224737, 1000639, 2654435761, 2654435769, 1000621, 4294967291];

export function cdnUrl(path) {
  const segs = path.split('/');
  return CDN + segs.map((seg, i) => {
    if (i === segs.length - 1) return `${md5(path)}.${seg.split('.').slice(1).join('.')}`;
    const m = PRIMES[i];
    let h = m;
    for (const ch of path) h = (h * 33 + ch.charCodeAt(0)) | 0;
    const r = ((h % m) + m) % m;
    return String.fromCharCode(97 + (Math.floor(r / 26) % 26), 97 + (r % 26)) + '-' + String(r % 99).padStart(2, '0');
  }).join('/');
}

// ------------------------------------------------------------ game data

function nikkeIndex(catalog) {
  const out = new Map();
  for (const e of catalog || []) {
    if (e.name_code == null) continue;
    const corp = e.corporation || '';
    out.set(e.name_code, {
      name: e.name_localkey?.name ?? null,
      rarity: e.original_rare ?? null,
      class: e.class ?? null,
      element: e.element_id?.element?.element ?? null,
      burst: BURST[e.use_burst_skill] ?? e.use_burst_skill ?? null,
      weapon: e.shot_id?.element?.weapon_type ?? null,
      manufacturer: corp ? corp[0].toUpperCase() + corp.slice(1).toLowerCase() : null,
      visible: e.is_visible ?? true,
      resource_id: e.resource_id ?? null,
    });
  }
  return out;
}

function stageIndex(catalog) {
  return new Map((catalog || []).map((e) =>
    [e.id, (e.name_localkey?.name || '').replaceAll(' STAGE', '').replaceAll(' HARD', '').trim()]));
}

// Download every table this export needs. getJson(path) does the actual loading.
export async function loadGameData(raw, getJson, onProgress = () => {}) {
  const [list, stages] = await Promise.all([getJson(NIKKE_LIST), getJson(STAGE_LIST).catch(() => null)]);
  const nikkes = nikkeIndex(list);
  const paths = new Set(SHARED_TABLES);
  for (const c of raw.character_details || []) {
    const id = nikkes.get(c.name_code)?.resource_id;
    if (id != null) paths.add(`roledata/${id}-v2-en.json`);
    if (c.harmony_cube_tid) paths.add(`equip/en/cube_${c.harmony_cube_tid}.json`);
    if (c.favorite_item_tid) paths.add(`equip/en/favorite_${c.favorite_item_tid}.json`);
  }
  const tables = new Map();
  const failed = [];
  const queue = [...paths];
  let done = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const path = queue.shift();
      try { tables.set(path, await getJson(path)); } catch { failed.push(path); }
      onProgress(++done, paths.size);
    }
  }));
  return { nikkes, stages: stageIndex(stages), tables, failed };
}

// ------------------------------------------------------------ HP / ATK / DEF and CP
// Repeats the calculation blablalink's Nikke page does. See nikke_stats.py.

const STAT_KEYS = { hp: ['hp', 'Hp', 'hp'], atk: ['attack', 'Atk', 'atk'], def: ['defence', 'Defence', 'def'] };

function computeStats(c, level, role, tables, outpost, effects) {
  if (!role?.character_level_hp_list) return null;
  const records = (path) => tables.get(path)?.records || [];
  if (SHARED_TABLES.some((p) => !tables.has(p))) return null; // a failed download would give wrong stats
  const enh = role.stat_enhance_detail;
  const cls = role.class;
  const corp = role.corporation;
  const [maxGrade, maxTotal] = { SSR: [3, 10], SR: [2, 2] }[(role.original_rare || '').toUpperCase()] || [0, 0];
  const total = Math.min((c.grade || 0) + (c.core || 0), maxTotal);
  const stars = Math.min(total, maxGrade);
  const core = total >= maxGrade ? total - stars : 0;

  const research = new Map((outpost.recycle_room_researches || []).map((r) => [r.tid, Math.max(r.lv || 0, 0)]));
  const recycle = new Map(records(RESEARCH_TABLE).map((r) => [r.recycle_sub_type, r]));
  const bondRow = records(BOND_TABLE).find((r) => r.attractive_level === (c.attractive_lv || 0));
  const equipRows = equipIndex(tables);
  const cubePath = `equip/en/cube_${c.harmony_cube_tid}.json`;
  const favPath = `equip/en/favorite_${c.favorite_item_tid}.json`;
  if ((c.harmony_cube_tid && !tables.has(cubePath)) || (c.favorite_item_tid && !tables.has(favPath))) return null;
  const cube = tables.get(cubePath);
  const fav = tables.get(favPath);
  const cubeAt = (key) => cube?.[key]?.[(c.harmony_cube_lv || 0) - 1] || 0;
  const favAt = (key) => fav?.[key]?.[c.favorite_item_lv || 0] || 0;

  const out = {};
  for (const [key, [roleKey, equipKey, buffKey]] of Object.entries(STAT_KEYS)) {
    const levelStat = role[`character_level_${roleKey}_list`]?.[level - 1] || 0;
    const character = Math.floor(levelStat * (1 + stars * enh.grade_ratio * 1e-4) + stars * enh[`grade_${roleKey}`]);
    let rec = 0;
    for (const sub of [cls, corp.toUpperCase(), 'Personal']) {
      rec += (recycle.get(sub)?.[roleKey] || 0) * (research.get(RESEARCH_TID[sub]) || 0);
    }
    const bond = bondRow?.[`${cls.toLowerCase()}_${roleKey}_rate`] || 0;
    const base = character + Math.floor(rec) + Math.round(bond);
    const withCore = Math.round(base * (1 + core * enh[`core_${roleKey}`] * 1e-4));

    let gear = 0;
    for (const slot of GEAR_SLOTS) {
      const row = equipRows.get(c[`${slot}_equip_tid`] || 0);
      if (!row) continue;
      const stat = (row.stat || []).filter((s) => s.stat_type === equipKey).reduce((sum, s) => sum + s.stat_value, 0);
      const maker = GEAR_MANUFACTURERS[c[`${slot}_equip_corporation_type`] || 0];
      const sameMaker = maker?.toLowerCase() === corp.toLowerCase();
      gear += Math.round(stat * (1 + (sameMaker ? 0.3 : 0) + Math.max(c[`${slot}_equip_lv`] || 0, 0) * 0.1));
    }
    out[key] = withCore + gear + cubeAt(buffKey) + favAt(buffKey);
  }

  // Combat power, same formula as the game, to check the stats above.
  const crit = (role.critical_ratio || 0) * 1e-4;
  const critDmg = (role.critical_damage || 0) * 1e-4 - 1;
  const survive = Math.floor((out.hp + out.def * 100) * 0.7);
  const attack = Math.floor(out.atk * (1 + crit * critDmg) * 18);
  let olPower = 0;
  for (const slot of GEAR_SLOTS) {
    for (const i of [1, 2, 3]) {
      for (const f of effects.get(String(c[`${slot}_equip_option${i}_id`] || 0))?.function_details || []) {
        olPower += Math.max(f.function_battlepower || 0, 0) / 1000;
      }
    }
  }
  const coef = 1.3 + (c.skill1_lv || 0) * 0.01 + (c.skill2_lv || 0) * 0.01 + (c.ulti_skill_lv || 0) * 0.02
    + round8(cubeAt('powers') * 1e-4) + round8(favAt('powers') * 1e-4) + round8(olPower * 0.1);
  out.combat_power_calculated = Math.round((survive + attack) * coef * 0.01);
  return out;
}

const equipCache = new WeakMap();
function equipIndex(tables) {
  if (!equipCache.has(tables)) {
    equipCache.set(tables, new Map((tables.get(EQUIP_TABLE)?.records || []).map((r) => [r.id, r])));
  }
  return equipCache.get(tables);
}

// ------------------------------------------------------------ one Nikke

// blablalink stores treasure (SSR) levels 0-based: API level 2 is Phase 3 in
// game, which is the max. Dolls (R/SR) show the API level as is.
function favoriteItem(tid, apiLevel, tables) {
  if (!tid) {
    return { id: 0, kind: null, name: null, rarity: null, level: 0, max_level: null, maxed: false, api_level: 0 };
  }
  const data = tables.get(`equip/en/favorite_${tid}.json`) || {};
  const rarity = data.favorite_rare || (tid >= 200000 ? 'SSR' : null);
  const treasure = rarity === 'SSR';
  const offset = treasure ? 1 : 0;
  const level = apiLevel + offset;
  const maxLevel = data.max_level != null ? data.max_level + offset : treasure ? 3 : 15;
  return {
    id: tid, kind: treasure ? 'treasure' : 'doll', name: data.name_localkey || (treasure ? 'Treasure' : 'Doll'),
    rarity, level, max_level: maxLevel, maxed: level >= maxLevel, api_level: apiLevel,
  };
}

function skillText(detail, level) {
  if (!detail?.description_localkey) return null;
  const i = Math.max((level || 1) - 1, 0);
  return detail.description_localkey
    .replace(/\{description_value_(\d+)\}/g, (all, k) => {
      const list = detail.description_value_list?.[k - 1]?.description_value;
      return list?.length ? String(list[Math.min(i, list.length - 1)]) : all;
    })
    .replace(/<\/?(color|word_group)[^>]*>/g, '')
    .trim();
}

function skillInfo(role, c) {
  if (!role) return {};
  const ult = role.ulti_skill_detail || {};
  const cds = ult.skill_cooltime_list || [];
  const cd = cds.length ? cds[Math.min(c.ulti_skill_lv || 1, cds.length) - 1] : ult.skill_cooltime;
  return {
    burst_cooldown_s: cd ? cd / 100 : null,
    burst_next_stage: BURST_NEXT[role.change_burst_step] ?? role.change_burst_step ?? null,
    texts: {
      s1: skillText(role.skill1_detail, c.skill1_lv),
      s2: skillText(role.skill2_detail, c.skill2_lv),
      burst: skillText(ult, c.ulti_skill_lv),
    },
  };
}

// Materials for the next level and for level 10. Entry i = cost from level i+1 to i+2.
function skillCosts(role, c, inventory) {
  const out = {};
  if (!role) return out;
  for (const [key, , lvKey, tableKey] of SKILLS) {
    const lv = c[lvKey] || 1;
    const costAt = (i) => Object.fromEntries((role[tableKey]?.[i]?.costs || [])
      .filter((x) => x?.item_id && x.name_localkey).map((x) => [x.name_localkey, x.item_value]));
    const toMax = {};
    for (let i = lv - 1; i < 9; i++) {
      for (const [name, n] of Object.entries(costAt(i))) toMax[name] = (toMax[name] || 0) + n;
    }
    const next = lv < 10 ? costAt(lv - 1) : {};
    out[key] = {
      level: lv, next, to_max: toMax,
      next_affordable: affordable(next, inventory), to_max_affordable: affordable(toMax, inventory),
    };
  }
  return out;
}

// true/false, or null when the inventory doesn't list one of the materials.
function affordable(cost, inventory) {
  if (isEmpty(cost)) return null;
  const have = new Map(Object.entries(inventory).filter(([, v]) => typeof v === 'number')
    .map(([k, v]) => [k.toLowerCase(), v]));
  const items = Object.entries(cost);
  if (items.some(([name]) => !have.has(name.toLowerCase()))) return null;
  return items.every(([name, n]) => have.get(name.toLowerCase()) >= n);
}

// Both levels come from blablalink: the details endpoint gives the Nikke's own
// level, the roster list gives its actual one.
function levelSource(own, actual) {
  if ((actual || 0) <= (own || 0)) return 'own';
  return (own || 0) <= 1 ? 'synchro_slot' : 'synchro_top5';
}

// Gear ids look like 3 S C TT 01: S = slot, C = class, TT = tier.
function decodeGear(c, effects) {
  const gear = {};
  const totals = {};
  for (const slot of GEAR_SLOTS) {
    const get = (key) => c[`${slot}_equip_${key}`] || 0;
    const tid = get('tid');
    const lines = [];
    for (const i of [1, 2, 3]) {
      const opt = get(`option${i}_id`);
      if (!opt) continue;
      const eff = effects.get(String(opt));
      if (!eff) {
        lines.push({ option_id: opt, stat: null, value_pct: null, tier: null });
        continue;
      }
      for (const f of eff.function_details || []) {
        const stat = OL_LINES[f.function_type] ?? f.function_type;
        const value = round2(Math.abs(f.function_value || 0) / 100);
        lines.push({ stat, value_pct: value, tier: f.level ?? null });
        totals[stat] = round2((totals[stat] || 0) + value);
      }
    }
    const tier = get('tier');
    gear[slot] = {
      equipped: Boolean(tid),
      tier: !tier ? null : tier >= 10 ? 'Overload' : `T${tier}`,
      class: GEAR_CLASSES[Math.floor(tid / 10000) % 10] ?? null,
      manufacturer_bonus: GEAR_MANUFACTURERS[get('corporation_type')] ?? null,
      level: get('lv'),
      tid,
      overload_lines: lines,
    };
  }
  return { gear, totals };
}

function cubeInfo(id, level) {
  return { id: id || 0, name: id ? CUBES[id] ?? `Unknown (${id})` : null, level: level || 0 };
}

// ------------------------------------------------------------ whole account

const HANDLED = new Set(['name_code', 'lv', 'grade', 'core', 'skill1_lv', 'skill2_lv', 'ulti_skill_lv',
  'harmony_cube_tid', 'harmony_cube_lv', 'favorite_item_tid', 'favorite_item_lv', 'combat', 'attractive_lv',
  'arena_harmony_cube_tid', 'arena_harmony_cube_lv', 'arena_combat']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function normalize(raw, { nikkes, stages, tables }, manual = {}) {
  const inventory = manual.inventory || {};
  const manualCubes = manual.cubes || {};
  const outRaw = raw.outpost || {};
  const outpost = isObject(outRaw.outpost_info) ? outRaw.outpost_info : outRaw;
  const basic = raw.profile_basic || {};
  const info = isObject(basic.basic_info) ? basic.basic_info : basic;
  const listLevel = new Map((raw.characters || []).map((c) => [c.name_code, c.lv]));
  const effects = new Map((raw.state_effects || []).map((e) => [String(e.id), e]));

  const roster = (raw.character_details || []).map((c) => {
    const who = nikkes.get(c.name_code) || {};
    const { gear, totals } = decodeGear(c, effects);
    const level = listLevel.get(c.name_code) || c.lv;
    const role = who.resource_id != null ? tables.get(`roledata/${who.resource_id}-v2-en.json`) : null;
    const stats = computeStats(c, level, role, tables, outpost, effects);
    const source = levelSource(c.lv, level);
    return {
      name_code: c.name_code,
      name: who.name || `Unknown (${c.name_code})`,
      rarity: who.rarity ?? null,
      element: who.element ?? null,
      class: who.class ?? null,
      burst: who.burst ?? null,
      weapon: who.weapon ?? null,
      manufacturer: who.manufacturer ?? null,
      level: level ?? null,
      own_level: c.lv ?? null,
      level_source: source,
      in_synchro: source !== 'own',
      limit_break: { stars: c.grade || 0, core: c.core || 0 },
      skills: { s1: c.skill1_lv ?? null, s2: c.skill2_lv ?? null, burst: c.ulti_skill_lv ?? null },
      cube: cubeInfo(c.harmony_cube_tid, c.harmony_cube_lv),
      arena_cube: cubeInfo(c.arena_harmony_cube_tid, c.arena_harmony_cube_lv),
      arena_combat_power: c.arena_combat ?? null,
      favorite_item: favoriteItem(c.favorite_item_tid || 0, c.favorite_item_lv || 0, tables),
      bond: c.attractive_lv ?? null,
      combat_power: c.combat ?? null,
      stats: stats && { hp: stats.hp, atk: stats.atk, def: stats.def },
      skill_info: skillInfo(role, c),
      skill_costs: skillCosts(role, c, inventory),
      combat_power_calculated: stats && stats.combat_power_calculated,
      gear,
      overload_totals_pct: totals,
      extra: Object.fromEntries(Object.entries(c)
        .filter(([k]) => !HANDLED.has(k) && !GEAR_SLOTS.some((s) => k.startsWith(`${s}_equip_`)))),
    };
  });
  roster.sort((a, b) => (b.combat_power || 0) - (a.combat_power || 0));

  const owned = new Set(roster.map((n) => n.name_code));
  return {
    format: 'nikke-export/account',
    exported_at: raw.exported_at ?? null,
    server: raw.server ?? null,
    profile: {
      nickname: info.nickname ?? null,
      level: info.lv ?? null,
      owned_nikkes: info.character_count ?? null,
      account_created: day(info.created_at),
      last_active: day(info.last_action_at),
      campaign_normal: stages.get(info.progress_normal_campaign) ?? info.progress_normal_campaign ?? null,
      campaign_hard: stages.get(info.progress_hard_campaign) ?? info.progress_hard_campaign ?? null,
      towers: Object.fromEntries(Object.keys(info).sort()
        .filter((k) => k.startsWith('progress_') && k.endsWith('_tower'))
        .map((k) => [k.replace('progress_', '').replace('_tower', ''), info[k]])),
      profile_team: (info.profile_team || []).filter((t) => t.name_code)
        .map((t) => nikkes.get(t.name_code)?.name || t.name_code),
      raw: info,
    },
    outpost: {
      synchro_level: outpost.synchro_level ?? null,
      outpost_level: outpost.outpost_battle_level ?? null,
      recycling_research: Object.fromEntries((outpost.recycle_room_researches || [])
        .map((r) => [RESEARCH[r.tid] ?? String(r.tid), r.lv ?? null])),
      raw: outpost,
    },
    resources: resources(info),
    inventory_manual: inventory,
    cubes: cubeInventory(roster, manualCubes),
    roster,
    not_owned_ssr: [...nikkes].filter(([code, v]) => !owned.has(code) && v.rarity === 'SSR' && v.name && v.visible)
      .map(([, v]) => v.name).sort(),
  };
}

// Cube level is account-wide, so any equipped cube shows its real level.
// blablalink can't see unequipped cubes, so those levels are entered by hand.
function cubeInventory(roster, manual) {
  return Object.entries(CUBES).map(([key, name]) => {
    const id = Number(key);
    const pve = roster.filter((n) => n.cube.id === id);
    const arena = roster.filter((n) => n.arena_cube.id === id);
    const levels = [...pve.map((n) => n.cube.level), ...arena.map((n) => n.arena_cube.level)];
    const [level, source] = levels.length ? [Math.max(...levels), 'equipped']
      : name in manual ? [manual[name], 'entered by you'] : [null, 'unknown'];
    return {
      id, name, level, level_source: source,
      equipped_pve: pve.map((n) => n.name), equipped_arena: arena.map((n) => n.name),
    };
  });
}

function resources(info) {
  const vals = new Map();
  for (const c of info.currencies || []) {
    const v = parseInt(c.value, 10);
    if (!Number.isNaN(v)) vals.set(c.type, v);
  }
  const out = {};
  const other = {};
  for (const [id, v] of vals) {
    if (CURRENCIES[id]) out[CURRENCIES[id]] = v;
    else other[id] = v;
  }
  if (vals.has(98) || vals.has(99)) out.gems = (vals.get(98) || 0) + (vals.get(99) || 0);
  if (!isEmpty(other)) out.other_currency_ids = other;
  return out;
}

function day(v) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) ? null : new Date(n * 1000).toISOString().slice(0, 10);
}

// ------------------------------------------------------------ outputs

export function limitBreakLabel(lb) {
  return `${lb.stars}★${lb.core ? ` +${lb.core}` : ''}`;
}

function burstLabel(n) {
  const normal = { I: 'II', II: 'III', III: 'Full Burst' }[n.burst];
  const { burst_next_stage: next, burst_cooldown_s: cd } = n.skill_info;
  return (n.burst || '?') + (next && normal && next !== normal ? ` (→${next})` : '') + (cd ? `, ${cd}s` : '');
}

function overloadLabel(totals) {
  return Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}%`).join(', ') || '-';
}

function favoriteLabel(fav) {
  if (!fav.id) return '-';
  if (fav.kind === 'treasure') return `${fav.name} (treasure) Phase ${fav.level}/${fav.max_level}`;
  return `${fav.rarity || '?'} doll Lv ${fav.level}/${fav.max_level}`;
}

const costLabel = (cost) => Object.entries(cost).map(([name, n]) => `${thousands(n)} ${name}`).join(', ') || '-';
const pairs = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
const row = (...cells) => `| ${cells.join(' | ')} |`;
const header = (...cells) => [row(...cells), `|${'---|'.repeat(cells.length)}`];

export function toMarkdown(acc) {
  const { profile: p, outpost: o, resources: res } = acc;
  const lines = [
    '# NIKKE account export', '',
    `- Exported: ${acc.exported_at}  `,
    `- Server: ${acc.server?.label}  `,
    `- Commander: ${p.nickname || '?'} (level ${p.level || '?'})  `,
    `- Account created: ${p.account_created || '?'}, last active: ${p.last_active || '?'}  `,
    `- Campaign: Normal ${p.campaign_normal || '?'}, Hard ${p.campaign_hard || '?'}  `,
    `- Tribe towers: ${pairs(p.towers) || '?'}  `,
    `- Synchro Device level: ${o.synchro_level || '?'}, Outpost level: ${o.outpost_level || '?'}  `,
  ];
  if (!isEmpty(o.recycling_research)) lines.push(`- Recycling Room: ${pairs(o.recycling_research)}`);

  lines.push('', '## Resources', '',
    "From your blablalink profile. blablalink doesn't share item inventory, so manuals, modules, "
    + 'manufacturer arms and doll kits are only listed if you entered them yourself.', '',
    ...header('Resource', 'Amount', 'Source'));
  for (const [key, label] of RESOURCE_LABELS) {
    if (res[key] != null) lines.push(row(label, thousands(res[key]), 'blablalink'));
  }
  const items = Object.entries(acc.inventory_manual).filter(([k]) => !k.startsWith('_'));
  for (const [k, v] of items) lines.push(row(k, Number.isInteger(v) ? thousands(v) : v, 'entered by you'));
  if (!items.length) {
    lines.push(row('Skill Manuals, Burst Manuals, Custom Modules, Manufacturer Arms, doll kits', '?', 'not shared by blablalink'));
  }

  lines.push('', `## Roster (${acc.roster.length} Nikkes, sorted by combat power)`, '',
    'Burst shows stage and cooldown at the current burst skill level; (→I) etc. marks a Nikke that '
    + 'sends the burst chain somewhere other than the next stage. '
    + 'Skills are S1/S2/Burst. Overload lines are summed across all four gear pieces. '
    + 'Lv shows where the level comes from: *own level*, *Synchro slot* (own level 1, raised by the '
    + 'Synchro Device) or *Synchro top 5* (own level 200, raised past it). Both numbers come from '
    + "blablalink, none are estimated. HP/ATK/DEF are calculated the way blablalink's "
    + 'Nikke page does it (base stats, limit break, core, research, bond, gear, cube, doll); '
    + "recomputing CP from them matches the game's CP to within 1 point.", '',
    ...header('Nikke', 'Rarity', 'Element', 'Class', 'Burst', 'Weapon', 'Manufacturer', 'Lv', 'Limit break', 'Skills',
      'Bond', 'PvE Cube', 'Arena Cube', 'Doll / treasure', 'OL lines', 'HP', 'ATK', 'DEF', 'CP'));
  const cubeLabel = (c) => (c.name ? `${c.name} ${c.level}` : '-');
  for (const n of acc.roster) {
    lines.push(row(n.name, n.rarity || '?', n.element || '?', n.class || '?', burstLabel(n), n.weapon || '?',
      n.manufacturer || '?',
      n.level_source === 'own' ? n.level : `${n.level} (${LEVEL_SOURCE_LABEL[n.level_source]})`,
      limitBreakLabel(n.limit_break), `${n.skills.s1}/${n.skills.s2}/${n.skills.burst}`, n.bond || '-',
      cubeLabel(n.cube), cubeLabel(n.arena_cube), favoriteLabel(n.favorite_item), overloadLabel(n.overload_totals_pct),
      n.stats?.hp ?? '?', n.stats?.atk ?? '?', n.stats?.def ?? '?', n.combat_power || '-'));
  }

  lines.push('', '## Skill upgrade costs', '',
    "For Nikkes above level 1 with a skill below 10. Costs come from the game's own tables (credits "
    + "aren't included there). *Can afford* is checked against the inventory you entered, one upgrade at a time: "
    + "two upgrades that need the same manuals can't both be paid for.", '',
    ...header('Nikke', 'Skill', 'Lv', 'Next level costs', 'Can afford next', 'To 10 costs', 'Can afford to 10'));
  const yesNo = (v) => (v === null ? '?' : v ? 'yes' : 'no');
  for (const n of acc.roster) {
    if ((n.level || 0) <= 1) continue;
    for (const [key, label] of SKILLS) {
      const sk = n.skill_costs[key];
      if (!sk || sk.level >= 10) continue;
      lines.push(row(n.name, label, sk.level, costLabel(sk.next), yesNo(sk.next_affordable),
        costLabel(sk.to_max), yesNo(sk.to_max_affordable)));
    }
  }

  lines.push('', '## Harmony Cubes', '',
    'Cube level is account-wide. blablalink only reports cubes that are equipped, so levels of '
    + 'unequipped cubes are the ones you entered (or show ?).', '',
    ...header('Cube', 'Level', 'Source', 'PvE equipped on', 'Arena equipped on'));
  for (const c of acc.cubes) {
    lines.push(row(c.name, c.level ?? '?', c.level_source, c.equipped_pve.join(', ') || '-', c.equipped_arena.join(', ') || '-'));
  }

  lines.push('', '## Gear by piece', '',
    'Lv is the gear enhancement level (0-5). Each Overload line shows its value and roll tier (T1-T15). '
    + 'Mfr is the manufacturer bonus. Nikkes with no gear are left out.', '',
    ...header('Nikke', 'Slot', 'Gear', 'Lv', 'Mfr', 'Line 1', 'Line 2', 'Line 3'));
  for (const n of acc.roster) {
    for (const slot of GEAR_SLOTS) {
      const g = n.gear[slot];
      if (!g.equipped) continue;
      const ol = g.overload_lines.map((l) => (l.stat ? `${l.stat} ${l.value_pct}% (T${l.tier})` : `? (${l.option_id})`));
      lines.push(row(n.name, slot, `${g.tier || '?'} ${g.class || ''}`, g.level, g.manufacturer_bonus || '-',
        ol[0] || '-', ol[1] || '-', ol[2] || '-'));
    }
  }

  if (acc.not_owned_ssr.length) {
    lines.push('', `## SSRs not owned (${acc.not_owned_ssr.length})`, '', acc.not_owned_ssr.join(', '));
  }
  return lines.join('\n') + '\n';
}

function csv(rows) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(',') + '\r\n').join('');
}

export function toRosterCsv(acc) {
  return csv([
    ['name', 'rarity', 'element', 'class', 'burst', 'weapon', 'manufacturer', 'level', 'level_source', 'own_level',
      'stars', 'core', 's1', 's2', 'burst_skill', 'burst_cooldown_s', 'burst_next_stage', 'cube', 'cube_level',
      'arena_cube', 'arena_cube_level', 'favorite_item', 'favorite_kind', 'favorite_level', 'favorite_max_level',
      'favorite_api_level', 'bond', 'hp', 'atk', 'def', 'combat_power', 'overload_lines'],
    ...acc.roster.map((n) => [
      n.name, n.rarity, n.element, n.class, n.burst, n.weapon, n.manufacturer, n.level, n.level_source, n.own_level,
      n.limit_break.stars, n.limit_break.core, n.skills.s1, n.skills.s2, n.skills.burst,
      n.skill_info.burst_cooldown_s, n.skill_info.burst_next_stage, n.cube.name, n.cube.level,
      n.arena_cube.name, n.arena_cube.level, n.favorite_item.name, n.favorite_item.kind, n.favorite_item.level,
      n.favorite_item.max_level, n.favorite_item.api_level, n.bond, n.stats?.hp, n.stats?.atk, n.stats?.def,
      n.combat_power, overloadLabel(n.overload_totals_pct)]),
  ]);
}

export function toGearCsv(acc) {
  const rows = [['nikke', 'slot', 'tier', 'class', 'level', 'manufacturer_bonus',
    ...[1, 2, 3].flatMap((i) => [`line${i}_stat`, `line${i}_pct`, `line${i}_tier`])]];
  for (const n of acc.roster) {
    for (const slot of GEAR_SLOTS) {
      const g = n.gear[slot];
      if (!g.equipped) continue;
      rows.push([n.name, slot, g.tier, g.class, g.level, g.manufacturer_bonus,
        ...[0, 1, 2].flatMap((i) => {
          const l = g.overload_lines[i] || {};
          return [l.stat, l.value_pct, l.tier];
        })]);
    }
  }
  return csv(rows);
}

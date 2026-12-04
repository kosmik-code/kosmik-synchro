// A made-up account in the same format as a real export, so people can see a report before making one.

// name_code, gear class (1 attacker, 2 defender, 3 supporter), limit break, core, skills, cube, Overload pieces.
const SAMPLE_NIKKES = [
  [5129, 1, 3, 2, [10, 10, 10], 1000302, 4], // Rapi: Red Hood
  [5101, 1, 3, 1, [10, 7, 10], 1000314, 4], // Red Hood
  [5105, 1, 3, 0, [8, 10, 8], 1000302, 3], // Scarlet: Black Shadow
  [5065, 2, 3, 3, [10, 10, 7], 1000303, 2], // Crown
  [5124, 2, 2, 0, [7, 7, 7], 1000314, 2], // Cinderella
  [5004, 1, 3, 0, [7, 10, 7], 1000307, 1], // Alice
  [5044, 1, 2, 0, [7, 4, 7], 1000301, 1], // Modernia
  [5011, 3, 3, 0, [7, 10, 5], 1000303, 0], // Liter
  [5137, 3, 1, 0, [7, 7, 7], 0, 0], // Little Mermaid
  [5125, 3, 1, 0, [5, 7, 5], 0, 0], // Grave
  [5099, 3, 2, 0, [4, 7, 5], 1000303, 0], // Naga
  [5100, 2, 1, 0, [4, 7, 4], 0, 0], // Tia
  [5066, 1, 1, 0, [4, 4, 5], 0, 0], // Helm
  [5007, 1, 2, 0, [4, 4, 7], 0, 0], // Privaty
  [5040, 3, 1, 0, [4, 4, 4], 0, 0], // Rapunzel
  [5061, 3, 0, 0, [4, 4, 4], 0, 0], // Dorothy
  [5001, 1, 1, 0, [4, 4, 4], 0, 0], // Maxwell
  [5008, 2, 0, 0, [4, 4, 4], 0, 0], // Blanc
  [5009, 1, 0, 0, [4, 4, 4], 0, 0], // Noir
  [3009, 3, 2, 0, [1, 4, 4], 0, 0], // N102
];
const SAMPLE_LINES = [['IncElementDmg', 1809, 7], ['StatAtk', 1040, 8], ['StatAmmoLoad', 5542, 6], ['StatCritical', 372, 5]];

export function sampleAccount() {
  const synchro = 320;
  const details = SAMPLE_NIKKES.map(([code, role, grade, core, skills, cube, overload], i) => {
    const c = {
      name_code: code, lv: i < 5 ? 200 : 1, grade, core, attractive_lv: 30 - i,
      skill1_lv: skills[0], skill2_lv: skills[1], ulti_skill_lv: skills[2],
      harmony_cube_tid: cube, harmony_cube_lv: cube ? 7 : 0,
    };
    GEAR_SLOTS.forEach((slot, s) => {
      const tier = s < overload ? 10 : 9;
      Object.assign(c, {
        [`${slot}_equip_tid`]: 3000000 + (s + 1) * 100000 + role * 10000 + tier * 100 + 1,
        [`${slot}_equip_tier`]: tier, [`${slot}_equip_lv`]: i < 8 ? 5 : 3,
      });
      if (tier === 10) for (const n of [1, 2]) c[`${slot}_equip_option${n}_id`] = 1 + ((i + s + n) % SAMPLE_LINES.length);
    });
    return c;
  });
  return {
    format: 'nikke-export/raw', sample: true, exported_at: new Date().toISOString(), server: { label: 'Global' },
    profile_basic: { basic_info: {
      nickname: 'Sample account', lv: 180, character_count: details.length,
      progress_normal_campaign: 6024012, progress_hard_campaign: 7012005,
      currencies: [[99, 18400], [2000, 42000000], [1000, 38000000], [3000, 61000], [5200, 12], [12000, 140]].map(([type, value]) => ({ type, value })),
    } },
    outpost: { outpost_info: {
      synchro_level: synchro, outpost_battle_level: 240,
      recycle_room_researches: [[1001, 180], [1101, 120], [1102, 110], [1103, 110]].map(([tid, lv]) => ({ tid, lv })),
    } },
    characters: details.map((c) => ({ name_code: c.name_code, lv: synchro })),
    character_details: details,
    state_effects: SAMPLE_LINES.map(([function_type, function_value, level], i) => ({ id: i + 1, function_details: [{ function_type, function_value, level }] })),
  };
}

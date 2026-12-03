// Checks that the browser formatter (web/formatter.js) gives the same output as
// the Python one. Run: node tests/compare.mjs [raw.json]
// Needs Python, and game tables in data/cache (run nikke_export.py once first).

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as f from '../web/formatter.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rawPath = resolve(process.argv[2] || join(root, 'tests/fixtures/sample-raw.json'));
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));

assert.equal(f.cdnUrl(f.NIKKE_LIST), 'https://sg-tools-cdn.blablalink.com/yl-57/hd-03/1bf030193826e243c2e195f951a4be00.json');
assert.equal(f.cdnUrl(f.STAGE_LIST), 'https://sg-tools-cdn.blablalink.com/xx-97/b32816a11f83865b09bcf95e67ca83ae.json');

const cache = join(root, 'data/cache');
const catalogs = { [f.NIKKE_LIST]: 'nikkes_en.json', [f.STAGE_LIST]: 'campaign.json' };
const getJson = async (path) => readJson(join(cache, catalogs[path] || `tables/${path.replaceAll('/', '__')}`));
const optional = (name) => (existsSync(join(root, name)) ? readJson(join(root, name)) : {});

const raw = readJson(rawPath);
const data = await f.loadGameData(raw, getJson);
const acc = f.normalize(raw, data, { inventory: optional('my-inventory.json'), cubes: optional('my-cubes.json') });

const out = mkdtempSync(join(tmpdir(), 'nikke-compare-'));
try {
  execFileSync('python', [join(root, 'nikke_export.py'), rawPath, '--offline', '--out', out]);
  const py = (kind) => readFileSync(join(out, readdirSync(out).find((name) => name.startsWith(`nikke-${kind}-`))), 'utf8');
  const noPointZero = (s) => s.replace(/(\d)\.0(?=,|\r)/g, '$1'); // Python writes 40.0, JavaScript 40
  assert.deepEqual(JSON.parse(JSON.stringify(acc)), JSON.parse(py('account')));
  assert.equal(f.toMarkdown(acc), py('report').replaceAll('\r\n', '\n'));
  assert.equal(f.toRosterCsv(acc), noPointZero(py('roster')));
  assert.equal(f.toGearCsv(acc), noPointZero(py('gear')));
} finally {
  rmSync(out, { recursive: true });
}
const exact = acc.roster.filter((n) => n.combat_power_calculated === n.combat_power).length;
console.log(`Same output as Python for ${acc.roster.length} Nikkes (CP matches exactly for ${exact}; ${data.failed.length} tables missing)`);

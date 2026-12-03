// Page behaviour for index.html. tools/build.mjs puts this after formatter.js.

const $ = (id) => document.getElementById(id);
const MATERIALS = [
  'Skill Manual I', 'Skill Manual II', 'Skill Manual III',
  'Burst Manual I', 'Burst Manual II', 'Burst Manual III',
  'H.S.T.A. Code Manual', 'P.S.I.D. Code Manual', 'A.N.M.I. Code Manual', 'Z.E.U.S. Code Manual', 'D.M.T.R. Code Manual',
];
const MATERIAL_HINT = {
  'H.S.T.A. Code Manual': 'Fire', 'P.S.I.D. Code Manual': 'Water', 'A.N.M.I. Code Manual': 'Wind',
  'Z.E.U.S. Code Manual': 'Electric', 'D.M.T.R. Code Manual': 'Iron',
};

let raw = null;
let data = null;
let account = null;
let manual = { inventory: {}, cubes: {} };
try { manual = { ...manual, ...JSON.parse(localStorage.getItem('nikke-export-manual') || '{}') }; } catch { /* storage blocked */ }

function status(text, isError = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', isError);
}

// ---------------------------------------------------------------- loading

const downloaded = new Map();
function getJson(path) {
  if (!downloaded.has(path)) {
    const request = fetch(cdnUrl(path), { signal: AbortSignal.timeout(30000) }).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
    request.catch(() => downloaded.delete(path)); // so opening the file again retries it
    downloaded.set(path, request);
  }
  return downloaded.get(path);
}

let latest = 0;
async function open(file) {
  const turn = ++latest;
  let json;
  try {
    json = JSON.parse((await file.text()).replace(/^﻿/, ''));
  } catch {
    return status(`${file.name} isn't a file this page can read. Choose the nikke-raw-…json file from step 1.`, true);
  }
  if (json?.format !== 'nikke-export/raw') {
    if (importManual(json)) return status('Added the amounts from that file to your materials.');
    return status(`${file.name} isn't an export from step 1. Choose the file that starts with nikke-raw.`, true);
  }
  status('Downloading game data…');
  try {
    const loaded = await loadGameData(json, getJson, (done, total) => {
      if (turn === latest) status(`Downloading game data… ${done} of ${total}`);
    });
    if (turn !== latest) return; // another file was opened meanwhile
    raw = json;
    data = loaded;
  } catch {
    if (turn === latest) status("Couldn't download the game data. Check your internet connection and open the file again.", true);
    return;
  }
  render();
  if (data.failed.length) {
    status(`Some game data didn't download (${data.failed.length} files), so a few stats are missing. Open the file again to retry.`, true);
  } else {
    status(`Loaded ${file.name}`);
  }
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function render() {
  account = normalize(raw, data, manual);
  const p = account.profile;
  $('summary').textContent = [
    p.nickname && `${p.nickname} (${account.server?.label || '?'})`,
    `${account.roster.length} Nikkes`,
    account.outpost.synchro_level && `Synchro level ${account.outpost.synchro_level}`,
    p.campaign_normal && `Campaign ${p.campaign_normal}`,
  ].filter(Boolean).join(' · ');
  $('roster').replaceChildren(...account.roster.map((n) => {
    const tr = document.createElement('tr');
    const cells = [n.name, n.element, n.burst, n.level, limitBreakLabel(n.limit_break),
      `${n.skills.s1}/${n.skills.s2}/${n.skills.burst}`, n.combat_power?.toLocaleString('en')];
    cells.forEach((text, i) => {
      const td = document.createElement('td');
      td.textContent = text ?? '-';
      if (i === 3 || i === 6) td.className = 'num';
      tr.append(td);
    });
    return tr;
  }));
  $('result').hidden = false;
  $('manual').hidden = false;
  renderManual();
}

// ---------------------------------------------------------------- materials and cubes

function numberField(label, value, onChange) {
  const el = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'number', min: 0, value: value ?? '' });
  input.addEventListener('input', () => onChange(input.value === '' ? null : Math.max(0, Math.floor(Number(input.value)))));
  el.append(label, input);
  return el;
}

function set(group, name, value) {
  if (value === null) delete manual[group][name];
  else manual[group][name] = value;
  saveManual();
}

function saveManual() {
  try { localStorage.setItem('nikke-export-manual', JSON.stringify(manual)); } catch { /* storage blocked */ }
  if (raw) account = normalize(raw, data, manual);
}

function renderManual() {
  $('items').replaceChildren(...MATERIALS.map((name) =>
    numberField(MATERIAL_HINT[name] ? `${name} (${MATERIAL_HINT[name]})` : name, manual.inventory[name],
      (v) => set('inventory', name, v))));
  $('other').value = Object.entries(manual.inventory).filter(([k]) => !MATERIALS.includes(k))
    .map(([k, v]) => `${k}: ${v}`).join('\n');
  const unseen = account.cubes.filter((c) => c.level_source !== 'equipped');
  $('cube-box').hidden = !unseen.length;
  $('cubes').replaceChildren(...unseen.map((c) =>
    numberField(c.name, manual.cubes[c.name], (v) => set('cubes', c.name, v))));
}

$('other').addEventListener('input', () => {
  const kept = Object.entries(manual.inventory).filter(([k]) => MATERIALS.includes(k));
  const typed = $('other').value.split('\n').map((line) => line.match(/^\s*(.+?)\s*[:=]\s*([\d.,\s]+)$/))
    .filter(Boolean).map(([, name, n]) => [name, Number(n.replace(/\D/g, ''))]);
  manual.inventory = Object.fromEntries([...kept, ...typed]);
  saveManual();
});

// A plain {"Skill Manual I": 120, "Piercing": 3} file fills in the form.
function importManual(json) {
  if (!json || typeof json !== 'object' || json.format) return false;
  const entries = Object.entries(json).filter(([k, v]) => !k.startsWith('_') && Number.isFinite(v));
  if (!entries.length) return false;
  const cubes = Object.values(CUBES);
  for (const [k, v] of entries) manual[cubes.includes(k) ? 'cubes' : 'inventory'][k] = v;
  saveManual();
  if (raw) renderManual();
  return true;
}

// ---------------------------------------------------------------- saving

const FILES = {
  md: ['nikke-report.md', 'text/markdown', toMarkdown],
  roster: ['nikke-roster.csv', 'text/csv', (a) => '﻿' + toRosterCsv(a)], // the BOM makes Excel read UTF-8
  gear: ['nikke-gear.csv', 'text/csv', (a) => '﻿' + toGearCsv(a)],
  json: ['nikke-account.json', 'application/json', (a) => JSON.stringify(a, null, 2)],
};
for (const btn of document.querySelectorAll('[data-save]')) {
  btn.addEventListener('click', () => {
    const [name, type, make] = FILES[btn.dataset.save];
    const url = URL.createObjectURL(new Blob([make(account)], { type }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });
}

// Browsers have no clipboard API on plain http:// pages, such as a home server.
function copyFallback(text) {
  const box = Object.assign(document.createElement('textarea'), { value: text });
  document.body.append(box);
  box.select();
  const copied = document.execCommand('copy');
  box.remove();
  return copied;
}

$('copy').addEventListener('click', async () => {
  const text = toMarkdown(account);
  const copied = await (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => true, () => copyFallback(text));
  $('copy').textContent = copied ? 'Copied' : "Couldn't copy. Use Save report";
  setTimeout(() => { $('copy').textContent = 'Copy for AI'; }, 2500);
});

// ---------------------------------------------------------------- opening files

$('file').addEventListener('change', () => {
  const [file] = $('file').files;
  if (file) open(file);
  $('file').value = ''; // so choosing the same file again works
});
// Accept drops anywhere, so a near miss doesn't navigate away to the file.
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', (e) => {
  e.preventDefault();
  $('drop').classList.remove('over');
  const [file] = e.dataTransfer.files;
  if (file) open(file);
});
$('bookmarklet').addEventListener('click', (e) => {
  e.preventDefault();
  $('drag-hint').textContent = "Don't click it here. Drag it to your bookmarks bar (Ctrl+Shift+B shows the bar), then click it on blablalink.com.";
});

// Page behaviour for index.html. tools/build.mjs puts this after formatter.js and i18n.js.

const $ = (id) => document.getElementById(id);
const MATERIALS = {
  'Skill Manual I': null, 'Skill Manual II': null, 'Skill Manual III': null,
  'Burst Manual I': null, 'Burst Manual II': null, 'Burst Manual III': null,
  'H.S.T.A. Code Manual': 'Fire', 'P.S.I.D. Code Manual': 'Water', 'A.N.M.I. Code Manual': 'Wind',
  'Z.E.U.S. Code Manual': 'Electronic', 'D.M.T.R. Code Manual': 'Iron',
};

let raw = null;
let data = null;
let account = null;
let manual = { inventory: {}, cubes: {} };
try { manual = { ...manual, ...JSON.parse(localStorage.getItem('nikke-export-manual') || '{}') }; } catch { /* storage blocked */ }

// ---------------------------------------------------------------- messages

function notice(text, tone) {
  $('notice').hidden = !text;
  $('notice').textContent = text;
  $('notice').className = tone === 'bad' ? 'errors' : 'notice';
}

let toastTimer;
function toast(text, tone = 'ok') {
  $('toast').textContent = text;
  $('toast').className = `toast tone-${tone}`;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}

// ---------------------------------------------------------------- start page and report

let onReport = false;
function setView(report) {
  onReport = report;
  $('steps').hidden = $('start').hidden = report;
  $('result').hidden = !report;
  $(report ? 'report' : 'contents').after($('raids'));
  render();
  scrollTo(0, 0);
}

// Each switch is a history entry, so the browser's Back button works too.
function goTo(report) {
  if (report !== onReport) history.pushState({ report }, '');
  setView(report);
}
history.replaceState(null, '');
addEventListener('popstate', (e) => setView(Boolean(e.state?.report && raw)));
$('view').addEventListener('click', () => goTo(!onReport));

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

async function open(file) {
  let json;
  try {
    json = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    return notice(t('load.unreadable', { name: file.name }), 'bad');
  }
  if (json?.format !== 'nikke-export/raw') {
    if (!importManual(json)) return notice(t('load.wrong', { name: file.name }), 'bad');
    notice('');
    return toast(t('items.added'));
  }
  show(json);
}

let latest = 0;
async function show(json) {
  const turn = ++latest;
  notice(t('load.start'));
  let loaded;
  try {
    loaded = await loadGameData(json, getJson, (done, total) => {
      if (turn === latest) notice(t('load.progress', { done, total }));
    });
  } catch {
    if (turn === latest) notice(t('load.offline'), 'bad');
    return;
  }
  if (turn !== latest) return; // another file was opened meanwhile
  raw = json;
  data = loaded;
  if (raw.sample) {
    const cp = new Map(normalize(raw, data).roster.map((n) => [n.name_code, n.combat_power_calculated]));
    for (const c of raw.character_details) c.combat = cp.get(c.name_code);
  }
  notice(data.failed.length ? t('load.partial', { n: data.failed.length }) : '');
  goTo(true);
}

function render() {
  $('view').hidden = !raw;
  $('view').textContent = t(onReport ? 'nav.start' : 'nav.report');
  renderRaids();
  if (!raw) {
    $('account').firstElementChild.textContent = t('account.none');
    return;
  }
  account = normalize(raw, data, manual);
  renderRaids();
  const { profile, outpost, server, roster } = account;
  $('account').className = `pill tone-${raw.sample ? 'warn' : 'ok'}`;
  $('account').firstElementChild.textContent = raw.sample ? t('sample.name') : [profile.nickname, server?.label].filter(Boolean).join(' · ');
  $('summary').textContent = [
    t('roster.count', { n: roster.length }),
    outpost.synchro_level && t('roster.synchro', { n: outpost.synchro_level }),
    profile.campaign_normal && t('roster.campaign', { n: profile.campaign_normal }),
  ].filter(Boolean).join(' · ');
  $('roster').replaceChildren(...roster.map((n) => {
    const tr = document.createElement('tr');
    const cells = [n.name, n.element && t(`el.${n.element}`), n.burst, n.level, limitBreakLabel(n.limit_break),
      `${n.skills.s1}/${n.skills.s2}/${n.skills.burst}`, n.combat_power?.toLocaleString(getLanguage())];
    cells.forEach((text, i) => {
      const td = document.createElement('td');
      td.textContent = text ?? '-';
      if (i === 3 || i === 6) td.className = 'num';
      tr.append(td);
    });
    return tr;
  }));
  renderManual();
}

// ---------------------------------------------------------------- raids

const WEAK_TO = { 100001: 'Water', 200001: 'Electronic', 300001: 'Fire', 400001: 'Iron', 500001: 'Wind' }; // by the boss's element
const RAID_KINDS = { SoloRaidCommon: 'Solo Raid', UnionRaid: 'Union Raid' };
let raids = [];

// The current or next season of each raid, or the last one if none is announced.
function pickRaids(waves) {
  const now = Date.now() / 1000;
  return Object.entries(RAID_KINDS).map(([type, kind]) => {
    const all = waves.filter((w) => w.type_name === type && w.season_start_ts && w.difficulty_type !== 'Hard');
    const open = all.filter((w) => w.season_end_ts > now).map((w) => w.season_start_ts);
    const start = open.length ? Math.min(...open) : Math.max(...all.map((w) => w.season_start_ts));
    const bosses = all.filter((w) => w.season_start_ts === start).sort((a, b) => a.wave_order - b.wave_order);
    return { kind, start: start * 1000, end: bosses[0]?.season_end_ts * 1000, bosses };
  }).filter((r) => r.bosses.length).sort((a, b) => a.start - b.start);
}

function make(tag, className, ...children) {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...children);
  return el;
}

function renderRaids() {
  $('raids').hidden = !raids.length;
  const now = Date.now();
  $('raid-list').replaceChildren(...raids.flatMap(({ kind, start, end, bosses }) => {
    const [key, at] = end < now ? ['ended', end] : start > now ? ['from', start] : ['until', end];
    const date = new Date(at).toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short' });
    return [
      make('div', 'raid', make('strong', '', kind), make('span', `badge${key === 'until' ? ' tone-ok' : ''}`, t(`raids.${key}`, { date }))),
      make('ul', 'bosses', ...bosses.map((w) => {
        const weak = WEAK_TO[w.bosses[0]?.element_id?.[0]];
        const li = make('li', '', make('span', '', w.wave_name.en), make('span', 'hint', weak ? t('raids.weak', { element: t(`el.${weak}`) }) : ''));
        const best = (account?.roster ?? []).filter((n) => n.class === 'Attacker' && n.element === weak).slice(0, 3);
        if (best.length) li.append(make('span', 'hint best', t('raids.best', { names: best.map((n) => n.name).join(', ') })));
        return li;
      })),
    ];
  }));
}

getJson('boss/ai_lineup_boss.json').then((waves) => {
  raids = pickRaids(waves);
  renderRaids();
}).catch(() => { /* offline: the card stays hidden */ });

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
  $('items').replaceChildren(...Object.entries(MATERIALS).map(([name, element]) =>
    numberField(element ? `${name} (${t(`el.${element}`)})` : name, manual.inventory[name], (v) => set('inventory', name, v))));
  $('other').value = Object.entries(manual.inventory).filter(([k]) => !(k in MATERIALS))
    .map(([k, v]) => `${k}: ${v}`).join('\n');
  const unseen = account.cubes.filter((c) => c.level_source !== 'equipped');
  $('cube-box').hidden = !unseen.length;
  $('cubes').replaceChildren(...unseen.map((c) =>
    numberField(c.name, manual.cubes[c.name], (v) => set('cubes', c.name, v))));
}

$('other').addEventListener('input', () => {
  const kept = Object.entries(manual.inventory).filter(([k]) => k in MATERIALS);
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

// When the data was exported, in local time, e.g. 2026-11-28_15-38. Matches the nikke-raw file's name.
function exportStamp() {
  let at = new Date(account.exported_at ?? NaN);
  if (Number.isNaN(at.getTime())) at = new Date();
  return new Date(at - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
}

const FILES = {
  md: ['report', 'md', 'text/markdown', toMarkdown],
  roster: ['roster', 'csv', 'text/csv', (a) => '\uFEFF' + toRosterCsv(a)], // the BOM makes Excel read UTF-8
  gear: ['gear', 'csv', 'text/csv', (a) => '\uFEFF' + toGearCsv(a)],
  json: ['account', 'json', 'application/json', (a) => JSON.stringify(a, null, 2)],
};
for (const btn of document.querySelectorAll('[data-save]')) {
  btn.addEventListener('click', () => {
    const [name, ext, type, make] = FILES[btn.dataset.save];
    const url = URL.createObjectURL(new Blob([make(account)], { type }));
    Object.assign(document.createElement('a'), { href: url, download: `nikke-${name}-${exportStamp()}.${ext}` }).click();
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
  toast(t(copied ? 'report.copied' : 'report.copyFailed'), copied ? 'ok' : 'bad');
});

// ---------------------------------------------------------------- opening files

$('file').addEventListener('change', () => {
  const [file] = $('file').files;
  if (file) open(file);
  $('file').value = ''; // so choosing the same file again works
});
$('sample').addEventListener('click', () => show(sampleAccount()));
$('another').addEventListener('click', () => $('file').click());
// Accept drops anywhere, so a near miss doesn't navigate away to the file.
const dropping = (on) => document.body.classList.toggle('dropping', on);
addEventListener('dragover', (e) => { e.preventDefault(); dropping(e.dataTransfer.types.includes('Files')); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) dropping(false); });
addEventListener('drop', (e) => {
  e.preventDefault();
  dropping(false);
  const [file] = e.dataTransfer.files;
  if (file) open(file);
});
$('bookmarklet').addEventListener('click', (e) => {
  e.preventDefault();
  toast(t('steps.dragMe'), 'warn');
});

// ---------------------------------------------------------------- language

function applyLanguage(next, remember) {
  setLanguage(next, remember);
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':');
      el.setAttribute(attr, t(key));
    }
  }
  for (const btn of document.querySelectorAll('[data-lang]')) {
    btn.classList.toggle('active', btn.dataset.lang === next);
    btn.setAttribute('aria-pressed', btn.dataset.lang === next);
    btn.onclick = () => applyLanguage(btn.dataset.lang, true);
  }
  KosmikUI.mountLooks($('looks'), Object.fromEntries(KosmikUI.looks.map((name) => [name, t(`look.${name}`)])));
  render();
}
applyLanguage(initialLanguage());

// ==UserScript==
// @name         Kosmik Synchro export
// @namespace    kosmik-synchro
// @version      1.2.1
// @description  Download your NIKKE roster, gear, cubes and progress from blablalink as JSON.
// @match        https://www.blablalink.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
//
// Ways to use this file (keep DevTools CLOSED: blablalink freezes itself with
// `debugger` pauses while DevTools is open):
//   1. Bookmarklet: open the tool's page (index.html) and drag the Synchro export button to your
//      bookmarks bar. Click it on any blablalink.com page while logged in.
//   2. Install it in Tampermonkey/Violentmonkey. A "Synchro export" button appears
//      at the bottom-right of every blablalink page.
//   3. Console paste works too, but only after Ctrl+F8 (Deactivate breakpoints)
//      in the DevTools Sources panel.
// Progress shows on the button at the bottom-right of the page.
//
// What it does: it calls the same api.blablalink.com endpoints that the site
// itself uses for your profile page. Your login cookies are HttpOnly and are
// attached by the browser automatically. The script never reads or prints them,
// and it sends nothing anywhere except api.blablalink.com. The result is saved
// locally as a file.

(function () {
  'use strict';

  const VERSION = '1.2.1';
  const API = 'https://api.blablalink.com/api/game/proxy/Game/';
  const PLAYER_INFO_URL = 'https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo';

  // nikke_area_id (body) / area_id (X-Common-Params) per server.
  const SERVERS = [
    { code: 84, name: 'global', label: 'Global' },
    { code: 82, name: 'na', label: 'NA' },
    { code: 81, name: 'japan', label: 'Japan' },
    { code: 83, name: 'korea', label: 'Korea' },
    { code: 85, name: 'sea', label: 'SEA' },
    { code: 91, name: 'hmt', label: 'HK/MO/TW' },
  ];
  const GAME_ID_INTL = '29080';
  const GAME_ID_HMT = '29157';
  const DETAILS_CHUNK = 50;
  const REQUEST_TIMEOUT_MS = 20000;

  const log = (...a) => console.log('%c[kosmik-synchro]', 'color:#f3b562;font-weight:bold', ...a);

  function readCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  function readOpenId() {
    for (const key of ['lip-user-info', '__ss_storage_ls_cache_login_meta__']) {
      try {
        const v = JSON.parse(localStorage.getItem(key) || 'null');
        if (v && v.openid) return String(v.openid);
      } catch (_) { /* not JSON, try the next key */ }
    }
    return null;
  }

  function gameIdFor(server) {
    return server.code === 91 ? GAME_ID_HMT : GAME_ID_INTL;
  }

  async function call(endpoint, server, body) {
    const url = endpoint.includes('://') ? endpoint : API + endpoint;
    endpoint = endpoint.split('/').pop();
    const common = {
      game_id: '16',
      area_id: server.name,
      source: 'pc_web',
      intl_game_id: gameIdFor(server),
      language: 'en',
      env: 'prod',
      data_statistics_scene: 'outer',
      data_statistics_page_id: location.href,
      data_statistics_client_type: 'pc_web',
      data_statistics_lang: 'en',
    };
    const init = {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Channel-Type': '2',
        'X-Common-Params': JSON.stringify(common),
        'X-Language': 'en',
      },
      body: JSON.stringify(body),
    };

    // The page's own window.fetch may be wrapped by the site and can stall.
    // Try it first with a timeout, then fall back to an unwrapped fetch.
    let lastErr;
    for (const [how, fn] of [['page fetch', window.fetch.bind(window)], ['clean fetch', cleanFetch()]]) {
      if (!fn) continue;
      try {
        const res = await withTimeout(fn(url, init), REQUEST_TIMEOUT_MS, `${endpoint} (${how})`);
        if (!res.ok) throw new Error(`${endpoint}: HTTP ${res.status}`);
        const json = await withTimeout(res.json(), REQUEST_TIMEOUT_MS, `${endpoint} body`);
        log(`${endpoint} [${server.label}, ${how}] code=${json && json.code} msg=${json && json.msg}`);
        return json;
      } catch (e) {
        lastErr = e;
        log(`${endpoint} [${server.label}, ${how}] failed: ${e.message}`);
        if (!/timed out/.test(e.message)) break; /* a real HTTP/CORS error won't change with another fetch */
      }
    }
    throw lastErr;
  }

  function withTimeout(promise, ms, label) {
    let t;
    return Promise.race([
      promise,
      new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${label} timed out after ${ms / 1000}s`)), ms); }),
    ]).finally(() => clearTimeout(t));
  }

  let clean;
  function cleanFetch() {
    if (clean !== undefined) return clean;
    try {
      const f = document.createElement('iframe');
      f.style.display = 'none';
      document.documentElement.appendChild(f);
      clean = f.contentWindow.fetch.bind(window);
    } catch (_) {
      clean = null;
    }
    return clean;
  }

  function ok(endpoint, res) {
    if (!res || res.code !== 0) {
      throw new Error(`${endpoint}: code=${res && res.code} msg=${res && res.msg}`);
    }
    return res.data || {};
  }

  // Which server is the game account linked on blablalink? (null if unknown)
  async function linkedServer() {
    try {
      const res = await call(PLAYER_INFO_URL, SERVERS[0], {});
      const d = (res && res.code === 0 && res.data) || {};
      const area = d.area_id;
      const server = SERVERS.find((s) => String(s.code) === String(area) || s.name === String(area).toLowerCase());
      log(`Linked game account: area_id=${area} -> ${server ? server.label : 'unknown'}`);
      return { server: server || null, area_id: area == null ? null : area };
    } catch (e) {
      log('GetUserGamePlayerInfo failed:', e.message);
      return { server: null, area_id: null, _error: e.message };
    }
  }

  async function listCharacters(server, body) {
    try {
      const res = await call('GetUserCharacters', server, body);
      return (res && res.code === 0 && res.data && res.data.characters) || [];
    } catch (_) {
      return [];
    }
  }

  // Ask every server, with and without the open id from localStorage (the API
  // may also identify you from your login cookie), and keep the biggest roster
  // per server. Then pick: the only one, or let the user choose.
  async function detectServer(openId, status) {
    const gameId = readCookie('__ss_storage_cookie_cache_game_id__');
    const candidates = SERVERS.filter((s) => !gameId || gameIdFor(s) === gameId);
    status('Looking up your linked game account...');
    const linked = await linkedServer();

    const found = [];
    for (const server of candidates) {
      status(`Checking ${server.label} server...`);
      const withId = openId ? await listCharacters(server, { intl_open_id: openId, nikke_area_id: server.code }) : [];
      const withoutId = await listCharacters(server, { nikke_area_id: server.code });
      const useOpenId = withId.length >= withoutId.length && withId.length > 0;
      const characters = useOpenId ? withId : withoutId;
      log(`${server.label}: ${withId.length} Nikkes with open id, ${withoutId.length} without`);
      if (characters.length) found.push({ server, characters, useOpenId });
    }
    const probe = {
      linked_area_id: linked.area_id,
      servers: found.map((f) => ({ server: f.server.name, count: f.characters.length, used_open_id: f.useOpenId })),
    };

    if (!found.length) {
      throw new Error('No server returned characters for this account. '
        + 'Make sure you are logged in and your game account is linked on blablalink.');
    }
    if (found.length === 1) return { ...found[0], probe };

    const isLinked = (f) => linked.server && f.server.code === linked.server.code;
    const dflt = found.find(isLinked) || found.reduce((a, b) => (b.characters.length > a.characters.length ? b : a));
    const menu = found.map((f, i) => `${i + 1}) ${f.server.label}: ${f.characters.length} Nikkes${isLinked(f) ? ' (linked account)' : ''}`).join('\n');
    const pick = window.prompt(`Several servers have Nikkes on this account. Which one should be exported?\n\n${menu}`,
      String(found.indexOf(dflt) + 1));
    if (pick === null) throw new Error('Cancelled.');
    const chosen = found[parseInt(pick, 10) - 1];
    if (!chosen) throw new Error(`"${pick}" isn't one of the options.`);
    return { ...chosen, probe };
  }

  async function fetchDetails(server, base, codes, details, effects) {
    for (let i = 0; i < codes.length; i += DETAILS_CHUNK) {
      const chunk = codes.slice(i, i + DETAILS_CHUNK);
      const d = ok('GetUserCharacterDetails',
        await call('GetUserCharacterDetails', server, { ...base, name_codes: chunk }));
      for (const c of d.character_details || []) details.set(c.name_code, c);
      for (const e of d.state_effects || []) effects.set(String(e.id), e);
    }
  }

  async function exportAccount(status) {
    const openId = readOpenId();
    log(`open id from localStorage: ${openId ? 'present' : 'missing'}`);

    const { server, characters, useOpenId, probe } = await detectServer(openId, status);
    const base = useOpenId ? { intl_open_id: openId, nikke_area_id: server.code } : { nikke_area_id: server.code };
    const nameCodes = [...new Set(characters.map((c) => c.name_code).filter((v) => v != null))];
    status(`${server.label}: ${nameCodes.length} Nikkes found. Fetching details...`);

    const details = new Map();
    const effects = new Map();
    await fetchDetails(server, base, nameCodes, details, effects);
    // If a big request came back short, retry the missing ones in small batches.
    const missing = nameCodes.filter((c) => !details.has(c));
    if (missing.length) {
      log(`${missing.length} Nikkes missing from details, retrying in small batches`);
      for (let i = 0; i < missing.length; i += 5) {
        await fetchDetails(server, base, missing.slice(i, i + 5), details, effects);
        status(`Retrying details: ${Math.min(i + 5, missing.length)}/${missing.length}`);
      }
    }
    probe.list_count = nameCodes.length;
    probe.details_count = details.size;

    // Profile and outpost are useful but not essential; keep going if one fails.
    const optional = async (endpoint) => {
      try {
        return ok(endpoint, await call(endpoint, server, base));
      } catch (e) {
        log(`${endpoint} failed, continuing without it:`, e.message);
        return { _error: e.message };
      }
    };
    status('Fetching profile and outpost...');
    const [basic, outpost] = await Promise.all([
      optional('GetUserProfileBasicInfo'),
      optional('GetUserProfileOutpostInfo'),
    ]);

    return {
      format: 'nikke-export/raw',
      exporter_version: VERSION,
      exported_at: new Date().toISOString(),
      server: { code: server.code, name: server.name, label: server.label },
      profile_basic: basic,
      outpost: outpost,
      probe: probe,
      characters: characters,
      character_details: [...details.values()],
      state_effects: [...effects.values()],
    };
  }

  function download(obj) {
    /* Local time, e.g. 2026-11-28_15-38 */
    const at = new Date(obj.exported_at);
    const stamp = new Date(at - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
    const name = `nikke-raw-${obj.server.name}-${stamp}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return name;
  }

  let busy = false;
  async function run(status = log) {
    if (busy) return;
    busy = true;
    try {
      const data = await exportAccount(status);
      const file = download(data);
      status(`Done: ${data.character_details.length} Nikkes (roster list: ${data.probe.list_count}) saved to ${file}`);
      window.__nikkeExportLast = data;
      return data;
    } catch (e) {
      status('Error: ' + e.message);
      console.error(e);
    } finally {
      busy = false;
    }
  }

  // The on-page button doubles as the status display, so no console is needed.
  // (blablalink pauses itself with `debugger` while DevTools is open.)
  function addButton() {
    let btn = document.getElementById('nikke-export-btn');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.id = 'nikke-export-btn';
    btn.textContent = 'Synchro export';
    btn.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:10px 14px;'
      + 'border:1px solid #f3b562;border-radius:6px;background:#1b1b23;color:#ecebf2;font:600 13px "Segoe UI",system-ui,sans-serif;'
      + 'box-shadow:0 4px 16px rgba(0,0,0,.35);cursor:pointer;max-width:360px;text-align:left;'
      + 'white-space:pre-wrap;word-break:break-word';
    btn.addEventListener('click', () => start(btn));
    document.body.appendChild(btn);
    return btn;
  }

  function start(btn) {
    return run((msg) => { btn.textContent = msg; log(msg); });
  }

  // Loaded a second time (bookmarklet clicked again): reuse the first copy.
  if (window.__nikkeExport) {
    window.__nikkeExport.start();
    return;
  }

  window.__nikkeExport = { version: VERSION, run, start: () => start(addButton()) };

  if (typeof GM_info !== 'undefined') {
    addButton(); /* userscript: wait for a click */
  } else {
    start(addButton()); /* bookmarklet or console: go now */
  }
})();

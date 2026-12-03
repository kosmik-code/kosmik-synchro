<img src="assets/icon.svg" width="64" height="64" alt="">

# nikke-export

Export your NIKKE account from [blablalink](https://www.blablalink.com): roster, levels, limit breaks, skills, Overload gear lines, Harmony Cubes, dolls, bond, combat power, campaign progress, Synchro Device level and Recycling Room research. The output is clean JSON, a CSV, and a Markdown summary you can paste into an LLM or a team-building tool.

## How it works

blablalink only answers API calls that come from its own pages, with your login cookies attached. So the export runs in two steps:

1. **In the browser:** [`exporter/nikke-export.user.js`](exporter/nikke-export.user.js) runs on blablalink.com and calls the same endpoints the site's profile page uses (`GetUserCharacters`, `GetUserCharacterDetails`, `GetUserProfileBasicInfo`, `GetUserProfileOutpostInfo`). It downloads a raw `nikke-raw-<server>-<time>.json`. It never reads your cookies and sends nothing anywhere except api.blablalink.com.
2. **On your PC:** [the tool's page](index.html) adds names, elements, classes, bursts and stage names from blablalink's public game data, decodes gear lines, and gives you the clean files. [`nikke_export.py`](nikke_export.py) does the same from the command line, using only the Python standard library.

## Usage

Open **https://kosmik-code.github.io/nikke-export/** and follow the steps on the page. Nothing to install.

1. Drag the **Export NIKKE** button to your bookmarks bar. You only do this once.
2. Log in at https://www.blablalink.com with your NIKKE account linked, and click the bookmark there. A `nikke-raw-*.json` file downloads.
3. Drop that file on the page. Then press **Copy for AI**, or save the report, spreadsheets or JSON.

The page also has an optional form for materials and unequipped cube levels, which blablalink can't see. It remembers what you enter in that browser. You can also drop a `{"Skill Manual I": 120, "Piercing": 1}` file on the page to fill it in. Your export is processed on your computer; the page only downloads public game data. You can also download `index.html` and open it from disk; it still needs internet for the game data.

> **Keep DevTools closed on blablalink.** The site freezes itself with `debugger` pauses while DevTools is open, and the export stalls with it.

After changing anything in `exporter/` or `web/`, rebuild the page with `node tools/build.mjs`.

### Other ways to run it

**Userscript:** install [Tampermonkey](https://www.tampermonkey.net/) or Violentmonkey, create a new script, and paste in `exporter/nikke-export.user.js`. A pink **Export NIKKE** button appears at the bottom-right of blablalink pages.

**Python instead of the page:** `nikke_export.py` writes the same report from the same file. `node tests/compare.mjs [raw.json]` checks that both give identical output.

```sh
python nikke_export.py                       # picks the newest nikke-raw-*.json from ./exports or ~/Downloads
python nikke_export.py path/to/nikke-raw-global-....json
```

The files go to `exports/`, which git ignores:

| File | What it's for |
|---|---|
| `account.json` | Full normalized data: one entry per Nikke with gear per slot, per-line Overload stats and totals, cube, doll, skills and limit break, plus profile and outpost. Unrecognized fields are kept under `extra`, and the full profile and outpost responses under `raw`. |
| `account.md` | Readable roster table sorted by combat power, plus the list of SSRs you don't own. Paste this into an LLM and ask for team or investment advice. |
| `roster.csv` | The same roster for spreadsheets. |
| `gear.csv` | One row per equipped gear piece: tier (T9/Overload), class, enhancement level, manufacturer bonus, and each Overload line with its value and roll tier (T1–T15). |

`account.md` also has a **Harmony Cubes** table and a **Gear by piece** table. Cube level is account-wide, so any cube equipped on a Nikke (PvE or arena) shows its real level. blablalink can't see cubes nobody has equipped, so you can set those yourself in a `my-cubes.json` next to the script (git-ignored):

```json
{ "Endurance": 2, "Piercing": 1 }
```

`--offline` reuses cached game data from `data/cache/` without downloading it again.

### Resources and inventory

The **Resources** section comes from your blablalink profile: gems (paid + free), credits, battle data sets, core dust, recruit vouchers and mileage tickets. blablalink doesn't share item inventory. To include skill manuals, burst manuals, custom modules, manufacturer arms or doll kits, write them in a `my-inventory.json` next to the script (git-ignored), with any names you like:

```json
{ "Skill Manual I": 120, "Skill Manual II": 60, "Skill Manual III": 25, "Code Manual Selection Box": 3,
  "Custom Module": 40, "Manufacturer Arms (Elysion)": 12, "Mid-Quality Mold": 30 }
```

They show up in `account.md` next to the blablalink values, marked as coming from your file.

Use the game's item names for skill materials: `Skill Manual I/II/III`, `Burst Manual I/II/III`, and the Code Manuals `H.S.T.A.` (Fire), `P.S.I.D.` (Water), `A.N.M.I.` (Wind), `Z.E.U.S.` (Electric), `D.M.T.R.` (Iron), e.g. `"H.S.T.A. Code Manual": 552`. With those filled in, the **Skill upgrade costs** section shows, for every leveled Nikke, the materials for its next skill level and for skill 10, and whether you can afford each one. Costs come from the game's own tables. The quickest way to fill the file is a screenshot of your in-game inventory: give it to Claude and ask it to update `my-inventory.json`.

### Calculated stats

blablalink's API doesn't return HP/ATK/DEF. Its Nikke page calculates them in the browser from public game tables, and [`nikke_stats.py`](nikke_stats.py) does the same calculation: level stats, limit break and core, Recycling Room research, bond, gear (manufacturer bonus and enhancement level), cube, and doll or treasure. As a check, it recomputes each Nikke's CP from those stats and compares it with the CP the game reports. On a real account, about 97% matched exactly and the rest were off by 1. If a Nikke is off by more than that, the script warns you. The first run downloads about 10 MB of tables into `data/cache/tables/`. `--no-stats` skips this.

### Dolls and treasures

Treasures (SSR favorite items) are stored 0-based by blablalink: API level 2 is **Phase 3**, the max. The export shows the in-game value (`level`, `max_level`, `maxed`) and keeps the raw value as `api_level`. Doll levels are shown as is (0–15).

## Limitations

- blablalink only exposes what's on your profile. Your **item inventory isn't included**: unequipped cubes, skill materials and unused Overload gear.
- Cube levels are only known for cubes equipped on at least one Nikke. Enter the rest on the page, or in `my-cubes.json` for the Python script.
- The endpoints are undocumented and can change. If something comes back empty, check the console for the `[nikke-export]` messages.

## Credits

Unofficial fan tool, not affiliated with SHIFT UP or Level Infinite.

The endpoints were found by reading [ExiaInvasion](https://github.com/IsolateOB/ExiaInvasion) and [nikke-battle-simulator](https://github.com/FlyingSB/nikke-battle-simulator). This repo's code was written separately.

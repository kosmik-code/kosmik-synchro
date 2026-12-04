# Kosmik Synchro

**Your NIKKE account, ready for an AI to look at.**

Kosmik Synchro turns your account into a report you can paste into ChatGPT or Claude to ask who to invest in and which teams to run. It covers your Nikkes, skills, gear with every Overload line, cubes, dolls, resources and progress. It also saves spreadsheets and clean JSON for your own tools.

![Kosmik Synchro with a sample account open](docs/report.png)

- **Nothing to install.** One web page and one bookmark.
- **Real numbers.** HP, ATK, DEF and CP are worked out the way the game does, and checked against your in-game CP.
- **Knows what upgrades cost.** Add your skill materials and the report says which skill upgrades you can afford.
- **Ready for raids.** Shows the current or next Solo Raid and Union Raid bosses, what they're weak to, and your strongest Attackers against each one.
- **Private.** Your file is read in your browser and never uploaded. The page only downloads public game data.

The page is in Spanish or English and comes in three looks (Studio, Daylight, Pixel), shared with [Kosmik Voice](https://github.com/kosmik-code/kosmik-voice), [Kosmik Layouts](https://github.com/kosmik-code/kosmik-layouts) and [Kosmik Stagehand](https://github.com/kosmik-code/kosmik-stagehand).

## What you need

- A NIKKE account linked on [blablalink](https://www.blablalink.com), the game's official community site.
- A desktop browser with a bookmarks bar.

## Use it

Open **https://kosmik-code.github.io/kosmik-synchro/**, or download `index.html` and double-click it.

1. **Save the bookmark.** Drag the *Synchro export* button to your bookmarks bar. You only do this once.
2. **Get your data.** Log in to blablalink and click the bookmark there. A `nikke-raw-….json` file downloads.
3. **Open the file.** Drop it on the page and press **Copy**.

> **Keep the browser's developer tools closed on blablalink.** The site freezes itself while they're open, and the export stalls with it.

To look around first, press **See a sample account** on the page.

If you'd rather not use a bookmark, install `exporter/nikke-export.user.js` in Tampermonkey or Violentmonkey.

### Materials and cubes

blablalink can't see your inventory or cubes nobody has equipped. Type them on the page, or drop a file like `{"Skill Manual I": 120, "Piercing": 1}` on it.

## Good to know

- The bookmark makes the same read-only requests as your blablalink profile page, using the login you already have. It never reads your cookies.
- These requests are undocumented, so a blablalink update can break the export.
- Not available from blablalink: item inventory, locked Overload lines, unused gear, and arena or raid results.
- Cube levels are account-wide, so one equipped copy is enough to know its level.

## Development

| Path | Role |
|---|---|
| `exporter/nikke-export.user.js` | The bookmark: collects the data on blablalink |
| `web/formatter.js` | Turns that data into the report, spreadsheets and JSON |
| `web/sample.js` | The made-up account behind *See a sample account* |
| `web/page.*`, `web/style.css`, `web/i18n.js` | The page and its text |
| `web/kosmik-ui.*` | Shared with the other Kosmik apps; keep all copies identical |
| `tools/build.mjs` | Builds `index.html` from the files above |
| `nikke_export.py`, `nikke_stats.py` | The same report from the command line |
| `tests/compare.mjs` | Checks that the page and the Python script give identical output |

```sh
node tools/build.mjs            # after any change in exporter/, web/ or assets/
python nikke_export.py          # newest nikke-raw-*.json in ./exports or Downloads -> exports/
node tests/compare.mjs          # needs the game data that nikke_export.py caches
```

The Python script reads optional `my-inventory.json` and `my-cubes.json` files next to it, in the same format as above. `--offline` uses only cached game data, and `--no-stats` skips HP/ATK/DEF.

**Data notes.** blablalink stores treasure levels from 0, so API level 2 is Phase 3, the maximum; the JSON has both. HP, ATK and DEF combine level, limit break, core, research, bond, gear, cube and doll, as blablalink's own page does. On a real account, recalculated CP matched the game exactly for about 97% of Nikkes and was off by 1 for the rest.

## Support

Kosmik Synchro is free, with nothing locked behind a donation. If you enjoy it and want to contribute something, there's a [Ko-fi](https://ko-fi.com/kosmikgg).

## Credits

The endpoints were found by reading [ExiaInvasion](https://github.com/IsolateOB/ExiaInvasion) and [nikke-battle-simulator](https://github.com/FlyingSB/nikke-battle-simulator). The code here was written separately.

Kosmik Synchro is an unofficial fan tool. It isn't affiliated with or endorsed by SHIFT UP or Level Infinite, and includes no game art. NIKKE and its names belong to their owners.

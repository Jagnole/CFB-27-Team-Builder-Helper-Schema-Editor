# CFB 27 Team Builder Helper + Schema Editor

A Chrome extension that captures and edits EA Sports College Football 27 Team
Builder data — fonts, helmet materials, and more — without hand-navigating raw
JSON. Includes a built-in schema-aware editor with a searchable, human-readable
picker instead of memorizing cryptic asset codes.

**Not affiliated with or endorsed by EA. Use at your own risk — this edits
locally captured data in your own browser and does not touch EA's servers.**

> **New: CFB TeamBuilder Studio.** A desktop app that grabs your team from the
> Team Builder website and edits it. It can send it back to the website (console
> and PC), save a `.json` for MMC import, or edit a TEAMBUILDER save file.
> Download the Windows installer from the **Releases** page; no coding is
> needed. Details are in [`teambuilder-desktop/`](teambuilder-desktop/README.md).

## Why this exists

We need more fonts so dammit, here's every single one in the game.
Also do you want that perfect Matte finish that Okloahoma State uses on their helmets? Well you can get that too!

Team Builder's JSON payload is the only place that actually controls a team's
number fonts, name fonts, and helmet materials — but there's no in-game UI for
most of it, and the raw structure is a maze of nested, inconsistently-named
fields. Browsers also isolate `ea.com` network traffic from any other site, so
a plain website can't intercept and edit that data on its own. This extension
runs at the browser layer, where it can.

## What this won't do

It will not change the colors of the helmet, or numbers, those are decided on the TB website.
It will not change the spacing of the numbers, that is controlled on the website at this time, you can adjust it on the website
Not everything will work with each other, a good example is using a ND shell with any color other than Gold or Grey (silver)

## What to expect

You can now pick whichever font and helmet texture you want!!!
Bugs, there is pre-pre alpha build so keep in mind there may not be some items working
You can always override things on the website to return things to normal if needed

*Important note: If you pick a font that uses 3 colors, start off by picking a default font on the TB website that has three colors so that they can actually be pulled!*


## Features

- **Jersey number font picker** — searchable by school name and year
  ("Boston College (2021)") instead of raw codes (`BC_Jersey_2021_NUM_Array`).
  Confirmed working: writes both fields the game actually reads.
- **Helmet materials** — pick a shell finish by school/year/color and the
  matching accessory material gets set automatically.
- **Reset to loaded** — revert every edit back to exactly what was fetched,
  with one click.
- Runs entirely locally. Nothing is sent anywhere except EA's own servers
  (to fetch the team you already have open) and back to your own browser.

## Installation

1. Download this repository as a ZIP (**Code → Download ZIP**) and unzip it
   somewhere permanent — not your Downloads folder, since Chrome needs to keep
   reading from that location.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked**, then select the unzipped folder.
5. Click the puzzle-piece icon in Chrome's toolbar and pin this extension so
   its icon stays visible.

That's it — no build step, no dependencies to install.

## Usage

1. Open your team in **EA Sports College Football 27 Team Builder** in the
   browser (any page under `team-builder/...`), so the page's data request
   actually fires.
2. Click the extension's pinned toolbar icon. This opens the schema editor in
   a new tab automatically.
3. In the editor tab, click **Refresh status** — it should find your team's
   data URL.
4. Click **Fetch live JSON** to load your team.
5. Pick a **uniform variant** (Home, Away, etc.) from the dropdown.
6. Use the **Jersey Number Font** and **Helmet Materials** pickers — start
   typing a school name and select from the list.
7. Click **Push edited JSON to Team Builder**.
8. **Reload the Team Builder tab** to see the change take effect.

If something looks wrong, click **Reset to loaded** to discard all edits and
start over from what was originally fetched — no need to re-fetch.

## What's confirmed vs. experimental

This project is built around testing things in-game before trusting them, not
guessing. Everything currently in the editor UI has been confirmed working by
hand-editing and checking the result. Fields that were tried and found
unreliable, or that were never confirmed, were deliberately left out rather
than shipped half-working — see `CHANGELOG.md` for the specifics of what
changed and why.

## Project structure

```
manifest.json     Extension configuration (Manifest V3)
background.js     Service worker — captures Team Builder's data requests
                  and serves edited versions back on reload
bridge.js         Runs on ea.com pages, relays request info to background.js
capture.js        Injected into the page to patch fetch/XHR for URL capture
editor.html       The bundled schema editor page (opened from the toolbar)
editor.js         Editor logic, including the built-in font/material catalog
CHANGELOG.md      Version history for the editor
```

## Troubleshooting

- **Toolbar icon does nothing** — make sure you reloaded the extension
  (`chrome://extensions` → reload icon) after any update, and reloaded the
  Team Builder tab too. A tab open before a reload keeps a stale connection.
- **"No URL entered" / nothing found** — open the actual team page in Team
  Builder first, then click Refresh status again.
- **Errors after updating** — check `chrome://extensions`, click the red
  **Errors** button on this extension's card, and read the top line of red
  text (that's the actual error — everything below it is just code context).

## Changelog

See [`CHANGELOG.md`](./CHANGELOG.md) for version-by-version details of what
changed in the editor.

## Credits

Built by Tyler (Jagnole) with development assistance from Claude
(Anthropic). Font and material catalog data compiled by hand from
in-game asset references.

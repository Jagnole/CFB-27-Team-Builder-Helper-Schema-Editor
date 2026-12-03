# CFB TeamBuilder Studio

A desktop app for EA Sports College Football 27 Team Builder teams. It edits a
team in a clean UI and gets it where you want it, by one of three paths. The
Start page asks which one you're on and walks you through its steps:

| Path | For | Steps |
| --- | --- | --- |
| **Team Builder website** | Console + PC | Grab your team from the website → edit here → **Send to Team Builder** → click Save on the website |
| **Frosty / MMC mod** | PC | Grab your team or open a `.json` → edit here → **Save .json** → import in the MMC editor |
| **TEAMBUILDER save file** | PC | Open the save → edit here → **Save TEAMBUILDER file** (a copy; a backup is kept) |

## Install it (no coding needed)

1. Go to the repo's **Releases** page and download
   **`CFB-TeamBuilder-Studio-Setup-x.y.z.exe`**.
2. Double-click it. It installs in a few seconds, needs no admin password, and
   opens the app. You'll get a **CFB TeamBuilder Studio** shortcut on your
   desktop and in the Start menu.
3. If Windows shows **"Windows protected your PC"**, click **More info → Run
   anyway**. You see this because the app isn't code-signed, which is a paid
   certificate. It doesn't mean anything is wrong.

**Don't want to install anything?** Download
`CFB-TeamBuilder-Studio-Portable-x.y.z.exe` instead. It runs from anywhere,
including a USB stick or your Downloads folder. It takes a few extra seconds to
start each time.

**Uninstall:** Windows Settings → Apps → CFB TeamBuilder Studio → Uninstall.

It replaces two older tools:

- **The Chrome extension** (in this repo's root): it captured the same team JSON,
  you edited it in a browser tab, and it pushed the edits back to the website.
  The app does this too (**Send to Team Builder**).
- **CFB TEAMBUILDER Offline Editor** (Python exe): it edited the in-game
  TEAMBUILDER save file directly. The app does this too.

The website's team JSON is the same file MMC imports, so a saved `.json` goes
straight into MMC with no conversion step.

## Using it

The Start page asks where the team is headed and shows that path's steps, with
each step's button and a check mark when it's done. Click **Change** to switch
paths. The steps below work on any path.

1. **Get from Team Builder.** A Team Builder window opens. Sign in with your EA
   account; the login is remembered for next time. Open your team and click
   **Edit**. When the site loads the team file, the app grabs it and opens it.
   - Every grabbed team is also saved untouched to a `captures` folder, so you
     always have the original. Use **Start → Open captures folder** to find it.
2. **Or Open .json.** Load any team JSON you already have.
3. **Edit:**
   - **Team:** school name, nickname, abbreviation, city, state, stadium, year
     founded, the three team colors, and the team and crowd palettes.
   - **Uniforms** (pick Home, Away or any alternate):
     - Jersey number font, chosen from a searchable grid that shows every
       font in your jersey's number colors. Hover over a font to see it in the
       large **Number preview**, then click to use it. A font with tuned data
       also brings its spacing, placement and per-number kerning.
     - **Number preview:** type any number, pick which size to show (chest,
       back, shoulder or sleeve), and pick a background color. The preview
       updates as you change colors, spacing or size. Numbers with their own
       spacing (like 11) are shown with it, as the game does. It's a flat size
       study, not a 3D render of the game, and its settings aren't saved to the
       team.
     - **Spacing:** a more negative value puts the digits closer together.
       The slider covers -0.70 to -0.15, which includes every in-game jersey
       (they range from -0.65 to -0.16).
     - Number colors, spacing, and size for each position (chest, back,
       shoulder, sleeve).
     - Helmet shell finish (the matching accessory finish is set too) and
       facemask color.
     - **Brand logo** (first on the page): a gallery of all 17 maker logos,
       drawn in your uniform's logo colors. Hover over a logo to preview it on
       the jersey, pants and socks, then click to swap it on all three, with
       tested placement for Nike, Jordan, Under Armour and Adidas. You can
       change each piece's logo colors there too: the main color, plus the
       second and third colors on logos that have them (outlines, trims,
       inner shapes). A color the file leaves unset shows as "not set";
       fill it in, or click "clear" to empty it again. You can also copy the
       jersey's logo colors to the pants and socks.
     - **Swap a color** recolors every swatch on the uniform that uses one color.
     - Every individual material and stripe color on the helmet, jersey, pants
       and socks.
   - **Team color chips:** every color picker has one-click chips for your
     team's primary, secondary and tertiary colors.
   - **Custom images:** each uniform lists the logos and art uploaded on the
     website, with their finish (metal, smoothness). The app never changes
     them. When you save, it checks that every custom layer and image link is
     still there, and warns you before saving if anything is missing.
   - **Changes:** every edit with its before and after values. You can save
     this as a report or undo everything.
   - **Raw JSON:** view the exact data, or edit it by hand (advanced).
4. **Save .json** (Ctrl+S). The app won't let you overwrite the file you opened.
   Import the saved file in the MMC editor.

## Sending a team back to the Team Builder website

This gets your edits onto console as well as PC, through the website, the same
way the Chrome extension did.

1. Open your team on the website in the Team Builder window (sign in, open the
   team, click **Edit**). The app grabs it.
2. Edit it here.
3. Click **Send to Team Builder** (top right, or on the Start page). Pick the
   website team to replace. That's normally the one it came from, already
   selected. The Team Builder window reloads that team with your edits in it.
4. Look it over in the Team Builder window and click **Save** on the website.
   That stores it on EA's side like any change made on the site.

How it works: when the website downloads the team's file, the app hands it the
edited team instead. The app uploads nothing itself; the website's own Save
does that. Until you click Save there, nothing changes on EA's side.

- A bar under the top bar shows while sending is on. It says when the website
  has loaded your edits and offers **Send latest edits** if you keep editing.
  **Stop sending**, or closing the Team Builder window, turns it off, and the
  site goes back to showing what's saved on EA's side.
- You can also send a team opened from a `.json`. Open the website team it
  should replace in the Team Builder window first, then pick it when sending.
  Its original is in the captures folder.
- The website keeps what its own editor supports. Vendor logos and helmet
  shells are known to carry through. If something you changed looks different
  on the website, the website may not be able to save it; use the MMC path for
  that.
- A TEAMBUILDER save file can't be sent to the website; it's a different format.

## Console-safe mode (website path)

The Team Builder website only saves the number fonts on its list and the brand
logos a team already has, so on the website path the Uniforms view shows just
those 31 number fonts (with color previews in your jersey's colors), the
number colors, and the helmet shell. **Send to Team Builder** refuses a team
with anything the website won't save and lists what to put back. The list
lives in `src/data/console-fonts.json` (rebuilt by
`tools/import-console-fonts.py` from a JAGTOOL gallery).

## Design Studio

Make art to upload as custom layers on the Team Builder website. It runs in
the app (sidebar → **Design Studio**) and works offline. Two tools:

- **Wordmarks:** RBNBNKS' TB WZRD studio (text, outlines, twill, stitching,
  arch, warp, effects) with 112 fonts. Script fonts draw as **connected
  script**: each line is drawn in one piece so the letters join the way the
  font designed them (switch it on or off under Typography). Fonts you upload
  are kept for next time.
- **Masks & stripes:** fill each red / green / blue area of a mask with a
  color, a pattern or your own image. Any color can be set to
  **Transparent** (a see-through pattern background, or an area left out of
  the PNG). Where two areas meet, edge pixels blend both fills, so there are
  no see-through seams.
  - **Masks:** RBNBNKS' decal and helmet-stripe masks, or **Build your own**:
    pick a shape (full canvas, circle, oval, square, rounded square, shield,
    arch badge, diamond, triangle, pentagon, hexagon, octagon, star, heart),
    a canvas size (500 to 2048, square, wide or tall), an outer band and up
    to 8 rings, with band, ring, gap and margin widths. Masks you upload are
    kept in the same tab.
  - **Patterns:** 58, in a visual gallery with search and categories:
    Classic, Fabric (plaid, flannel, denim, mesh…), Animal (tiger, tabby,
    zebra, leopard, jaguar, cheetah, giraffe, dalmatian, cow, snakeskin,
    crocodile, scales), Tribal & cultural (thorns, flames, Polynesian shark
    teeth, koru, waves, Aztec, Southwest, Greek key), Camo, Materials (wood,
    brushed metal, chrome, marble, granite, concrete, leather, carbon fiber,
    terrazzo, glitter), Patriotic & sports, and Nature. Thumbnails show each
    pattern in the area's colors, or in its natural colors (picking one then
    applies them).

The bar above both has the website tint colors (pure red, green and blue,
which the website recolors with a layer's main, second and third colors) and
your team's colors; clicking one fills the color field you used last.
**Download PNG** asks where to save, starting in
`Documents\CFB TeamBuilder Studio\Design Studio`.

Fonts added on top of RBNBNKS' set are in `studio-extras/` with their license
notes. Lobster is open-licensed; Campana Script, Bracelet Script and Carta
Bianca are personal-use fonts. `tools/import-design-studio.js` rebuilds
`src/studio/` from the WZRD folder plus those extras.

## Troubleshooting

- **A custom logo shows as a gray shape in Frosty.** Check that logo's finish
  under Uniforms → Custom images. A mostly metallic layer (Metal 50% or more)
  reflects its surroundings instead of showing its own colors. Frosty's preview
  has little to reflect, so the logo can look like a flat gray silhouette there.
  Check it in game. To rule out this app, import the untouched original from
  **Start → Open captures folder** and compare.

## Editing a TEAMBUILDER save file directly

You can also edit the game's TEAMBUILDER save file instead of the website JSON,
as the CFB TEAMBUILDER Offline Editor (by JCothron2) does. Use **Start → Open
save file**; **Open file** also recognizes a save by its header.

- The same editors work: team name and colors, number font (with previews),
  number colors, spacing and size, helmet finish, brand logo and logo colors,
  and the change list.
- **Your original is never changed.** A copy is saved to the backups folder
  and checked before the save is opened (Start → Backups folder). Edits are
  saved to a new file you name.
- **Only what you edited is rewritten.** Each changed value goes back into its
  exact spot. The team data is recompressed into the same space with the same
  header and file size, then unpacked again and compared with what's on screen
  before anything is written.
- Saves keep a width for every number 10–99 (the website JSON lists only the
  exceptions). Applying a font sets all 90, and the spacing slider moves them
  together, so each number keeps its tuning.
- Uploaded logos are embedded in the save; the app shows them from the file.
- A save can't take new fields or new list entries. Editors skip those on
  save files. If something still can't be stored, the save is refused with a
  list of what and why; nothing is dropped silently.
- Tested against a real TEAMBUILDER save: it decodes and re-encodes byte for
  byte, and edits survive saving and reloading. To check another save, run
  `TB_SAVE=path/to/save npm test`.

## Themes

Pick a color theme under **Theme** at the bottom of the sidebar. The app
remembers your choice.

- **Crimson** (default)
- **Midnight Blue**
- **Ice Blue**
- **Navy & Red**
- **Orange & Navy**: the original Studio colors, a tribute to JCothron2.

## What it can't do (yet)

- **Logos and custom textures.** These are uploaded on the website. The team
  file only stores links to them, so change logos on the website and grab the
  team again.
- **Number size direction isn't fully confirmed.** A higher % should mean
  bigger numbers in-game, based on two players' reports. Check in game.

## For developers

### Running from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```
cd teambuilder-desktop
npm install
npm start
```

### Building the .exe files

```
npm run dist
```

This writes the installer (`…-Setup-x.y.z.exe`) and the portable exe
(`…-Portable-x.y.z.exe`) to `teambuilder-desktop/dist/`. It works on Windows as
is. On Linux or macOS the installer step also needs Wine.

The **Build CFB TeamBuilder Studio** GitHub workflow builds both on Windows for
every push that changes the app. You can download them from the workflow run's
Artifacts. To publish a release, bump `version` in `package.json` and push a
matching tag:

```
git tag studio-v0.1.0
git push origin studio-v0.1.0
```

The workflow attaches both exes to a GitHub Release with install instructions.

Themes are CSS variables at the top of `src/renderer/styles.css`, one block per
theme. `src/renderer/theme.js` applies the saved one before the page draws.
The app icon is `build/icon.svg`, in Crimson colors. `build/icon.png` and `build/icon.ico` are
rendered from it. `build/after-pack.js` writes the icon and version details
into the exe.

### Tests

```
npm test
```

This runs the editing logic against `test/fixtures/sample-team.json`, a trimmed
real team.

### Adding a new number font

New fonts go in `src/data/extra-fonts.json`, apart from the extension's catalog
in `tb-data.json`:

1. Add an entry under `fonts`: the texture path (for example
   `content/characters/player/parts/uniforms/jerseys/numbers/<Name>_NUM_Array`),
   a display name, and a label.
2. Add the preview from the font's texture, exported from Frosty as `.dds`:
   ```
   pip install texture2ddecoder
   python tools/dds-digits.py <Name>_NUM_Array.dds digits-out
   node tools/add-number-preview.js digits-out <texture path>
   ```
   If the texture has 20 layers, check whether layers 10-19 are a second set
   for the left (tens) digit. Oregon 2026 "Origin of Speed" has one: its digits
   taper inward like a shield. If so, add `--left-set 10` so the preview draws
   the tens digit from that set.
3. Add tuning from the jersey's partItem XML under `layoutProfiles`:
   `numberspacing` → `numberSpacing`, the `*numberoffset_scale` values, and
   `PlayerNumberAdjList` → `playerNumberAdjust`. Under `tintChannels`, list the
   color channels the digits use. Without the partItem XML,
   `node tools/tune-number-spacing.js <texture path>` estimates the spacing
   and the per-number list from the digit shapes. On known fonts it lands
   within about 0.02 of the game's values. Don't use the item XML's
   `PlayerDefaultNumberSpacing`: it can be a generic default.

`npm test` checks that every listed font has a preview.

## How it works

- `src/main.js`: the Electron main process.
  - **Capturing the team.** The sign-in window uses its own saved session
    (`persist:ea-teambuilder`). Chrome's debugging protocol is attached to it.
    When the page downloads `cdn.mcr.ea.com/.../*nonce-primary.json`, the
    response body is read straight from the page. This is the same approach as
    extension v0.76. If that path misses, the app re-downloads the same URL in
    the signed-in session.
  - **Sending to the website** (`src/inject.js`). While a team is being sent,
    the debugger pauses that team's `nonce-primary.json` download once the
    real response arrives (Fetch domain, response stage, cache off) and
    replaces the body with the edited JSON, keeping the real headers. Files
    are matched by `<n>/bundles-users/<user>/<team>`, so a new nonce still
    matches. The extension did the same with `chrome.debugger`.
  - **Opening and saving.** The renderer can't touch files directly; open and
    save go through the main process. Saves are written, read back and
    compared before reporting success.
- `src/preload.js`: the small bridge the UI is allowed to call (`window.tbApi`).
- `src/core/model.js`: all editing logic as plain functions with no UI. The
  field paths match extension v0.76: both number-font texture fields, the
  layout profile, the tint channels, and helmet shell plus accessory.
- `src/data/tb-data.json`: catalogs and tuning data extracted from extension
  v0.76: 205 fonts, 389 shells, 291 accessories, 17 brand decals, 220 per-font
  number layouts, 193 number-color channel maps, and brand placement values.
- `src/core/preview.js`: draws the number preview. Each font's digit images
  are 120×120. Their red, green and blue channels mark where the number's main,
  outline and third colors go, so the preview can be recolored live. The two
  digit centers sit `(1 + numberSpacing)` digit-widths apart. Across 258
  in-game jerseys, that leaves a steady ~6 px gap between digits, including
  EA's per-number overrides. The older `|numberSpacing|` formula overlapped
  63% of numbers.
- `src/assets/number-previews/`: digit images for all 205 fonts, packed one
  file per font, from the CFB TEAMBUILDER Offline Editor's preview assets.
  `tools/build-number-previews.js` regenerates them from that editor's
  `preview_assets` folder.
- `src/assets/decal-previews/`: brand logo previews. 15 are vector outlines
  from extension v0.76; their red, green and blue areas take the logo's three
  colors. The two metallic Diamond decals use the Offline Editor's art as a
  grayscale shading map, tinted with the logo's main color, so they keep
  their shine in any color. `tools/build-decal-previews.js` regenerates them.
- `src/core/tdf.js`, `src/core/tbsave.js`, `src/tbpackage.js`: TEAMBUILDER
  save files. The package is an `FBCHUNKS` header plus one zlib stream,
  zero-padded to a fixed size. Inside is TDF-encoded team data with 4-letter
  tags (`TDAT/FDAT/TMUF/JRSY/…` = teamData/frostbiteData/uniformParts/
  jerseys/…), mapped onto the website JSON shape so every editor works on it.
  Format details follow the Offline Editor.
- `src/renderer/`: the UI. Plain HTML, CSS and JS, with no framework.

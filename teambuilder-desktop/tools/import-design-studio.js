// Brings RBNBNKS' TB WZRD Design Studio (studio.html + studio.js from the
// unpacked extension folder) into src/studio/, where the app shows it as its
// own view.
//
//   node tools/import-design-studio.js <rbnbnks-tb-wzrd folder> [--open-fonts-only]
//
// What changes on the way in:
//  - All 105 fonts are kept, as RBNBNKS ships them. Many of the 81 in the
//    "Imported Font Library" are demo / personal-use fonts or team marks, so
//    the studio's "bundled under the SIL Open Font License" note is reworded.
//    --open-fonts-only leaves those 81 out and keeps the 24 open-licensed
//    faces; people can still add fonts they own with "Upload custom font",
//    which the app keeps between sessions (see studio-bridge.js).
//  - Fonts listed in studio-extras/fonts.json are added (copied to
//    src/studio/fonts/ with their license notes, loaded with @font-face, and
//    listed in their font-list section).
//  - The masks/ folder is copied for the Mask & Stripe Studio
//    (src/studio/mask-studio.*, written for the app).
//  - The extension's top nav (links to its other pages) is removed.
//  - studio-fixes.js is loaded before studio.js (it supplies curveData, which
//    studio.js uses for Arch but doesn't define).
//  - studio-bridge.css / studio-bridge.js are loaded after the studio's own
//    files; they theme it to the app and add the app's extras. The studio's own
//    code is otherwise untouched.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const keepFonts = !args.includes('--open-fonts-only');
const src = args.find((a) => !a.startsWith('--'));
if (!src || !fs.existsSync(path.join(src, 'studio.html'))) {
  console.error('usage: node tools/import-design-studio.js <rbnbnks-tb-wzrd folder> [--open-fonts-only]');
  process.exit(1);
}
const out = path.join(__dirname, '..', 'src', 'studio');
fs.mkdirSync(out, { recursive: true });

let html = fs.readFileSync(path.join(src, 'studio.html'), 'utf8');
let js = fs.readFileSync(path.join(src, 'studio.js'), 'utf8');

const must = (cond, what) => { if (!cond) throw new Error(`studio layout changed: ${what}`); };

if (!keepFonts) {
  const before = html.length;
  html = html.replace(/^.*@font-face\{font-family:'USR_\d+'.*\n/gm, '');
  html = html.replace(/<optgroup label="Imported Font Library[^"]*">[\s\S]*?<\/optgroup>\n?/, '');
  must(!/USR_\d+/.test(html), 'imported fonts still referenced in studio.html');
  js = js.replace(/,?\s*'USR_\d+'/g, '');
  must(!/USR_\d+/.test(js), 'imported fonts still referenced in studio.js');
  console.log(`imported font library left out (${((before - html.length) / 1e6).toFixed(1)} MB)`);
} else {
  const note = /Fonts bundled under the SIL Open Font License[^<]*/;
  must(note.test(html), 'font license note');
  html = html.replace(note, 'The stock fonts are open-licensed. The imported library includes demo and personal-use fonts: check a font\'s own license before using it for anything you sell.');
}

// Extra fonts (studio-extras/fonts.json).
const extrasDir = path.join(__dirname, '..', 'studio-extras');
const extras = JSON.parse(fs.readFileSync(path.join(extrasDir, 'fonts.json'), 'utf8')).fonts;
fs.rmSync(path.join(out, 'fonts'), { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'));
for (const f of fs.readdirSync(path.join(extrasDir, 'fonts'))) fs.copyFileSync(path.join(extrasDir, 'fonts', f), path.join(out, 'fonts', f));
const faces = extras.map((f) => `@font-face{font-family:'${f.family}';src:url('fonts/${encodeURI(f.file)}');font-display:block}`).join('\n');
html = html.replace('</head>', `<style>\n${faces}\n</style>\n</head>`);
for (const f of extras) {
  const open = html.indexOf(`<optgroup label="${f.group}">`);
  must(open >= 0, `font group ${f.group}`);
  const close = html.indexOf('</optgroup>', open);
  html = html.slice(0, close) + `<option value="${f.family}">${f.label}</option>\n` + html.slice(close);
}
must(/const BUNDLED_FONTS = \[/.test(js), 'BUNDLED_FONTS list');
js = js.replace(/const BUNDLED_FONTS = \[/, `const BUNDLED_FONTS = [\n  ${extras.map((f) => `'${f.family}'`).join(',')},`);

// Masks for the Mask & Stripe Studio.
fs.rmSync(path.join(out, 'masks'), { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'masks'));
for (const f of fs.readdirSync(path.join(src, 'masks')).filter((n) => /\.png$/i.test(n))) fs.copyFileSync(path.join(src, 'masks', f), path.join(out, 'masks', f));

// Counts the studio states in text ("105 fonts") follow what's really bundled.
const count = (js.match(/const BUNDLED_FONTS = \[([\s\S]*?)\];/) || [, ''])[1].split(',').filter((s) => s.trim()).length;
must(count > 0, 'BUNDLED_FONTS list');
html = html.replace(/\b105\b(?= (?:fonts|embedded faces))/g, String(count));
js = js.replace(/Testing 105 embedded/g, 'Testing ${BUNDLED_FONTS.length} embedded')
  .replace(/\$\{105-failed\.length\}\/105/g, '${BUNDLED_FONTS.length-failed.length}/${BUNDLED_FONTS.length}')
  .replace(/'All 105 embedded stock fonts loaded successfully\.'/g, '`All ${BUNDLED_FONTS.length} embedded stock fonts loaded successfully.`')
  .replace(/setFontStatus\('Testing/g, 'setFontStatus(`Testing').replace(/stock fonts…', false\)/g, 'stock fonts…`, false)');

html = html.replace(/<nav aria-label="WZRD workspace" id="wzrd-topbar">[\s\S]*?<\/nav>\n?/, '');
must(!html.includes('wzrd-topbar"'), 'extension top nav');
must(html.includes('<script src="studio.js"></script>'), 'studio.js script tag');
html = html.replace('</head>', '<link rel="stylesheet" href="studio-bridge.css">\n</head>')
  .replace('<script src="studio.js"></script>', '<script src="studio-fixes.js"></script>\n<script src="studio.js"></script>\n<script src="studio-bridge.js"></script>');

fs.writeFileSync(path.join(out, 'studio.html'), html);
fs.writeFileSync(path.join(out, 'studio.js'), js);
console.log(`src/studio/studio.html ${(html.length / 1e6).toFixed(1)} MB, ${count} bundled fonts (${extras.length} from studio-extras), ${fs.readdirSync(path.join(out, 'masks')).length} masks`);

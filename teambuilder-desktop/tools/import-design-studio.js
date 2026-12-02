// Brings RBNBNKS' TB WZRD Design Studio (studio.html + studio.js from the
// unpacked extension folder) into src/studio/, where the app shows it as its
// own view.
//
//   node tools/import-design-studio.js <rbnbnks-tb-wzrd folder> [--keep-imported-fonts]
//
// What changes on the way in:
//  - The "Imported Font Library" (81 faces) is left out unless
//    --keep-imported-fonts is given: many are demo / personal-use-only fonts or
//    team marks that can't be bundled in an app people download. Users add the
//    fonts they own with the studio's own "Upload custom font", and the app
//    keeps them (see studio-bridge.js). The 24 open-licensed faces stay.
//  - The extension's top nav (links to its other pages) is removed.
//  - studio-bridge.css / studio-bridge.js are loaded after the studio's own
//    files; they theme it to the app and add the app's extras. The studio's own
//    code is otherwise untouched.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const keepFonts = args.includes('--keep-imported-fonts');
const src = args.find((a) => !a.startsWith('--'));
if (!src || !fs.existsSync(path.join(src, 'studio.html'))) {
  console.error('usage: node tools/import-design-studio.js <rbnbnks-tb-wzrd folder> [--keep-imported-fonts]');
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
}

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
  .replace('<script src="studio.js"></script>', '<script src="studio.js"></script>\n<script src="studio-bridge.js"></script>');

fs.writeFileSync(path.join(out, 'studio.html'), html);
fs.writeFileSync(path.join(out, 'studio.js'), js);
console.log(`src/studio/studio.html ${(html.length / 1e6).toFixed(1)} MB, ${count} bundled fonts`);

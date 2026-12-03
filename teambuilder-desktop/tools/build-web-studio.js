// Builds the website version of the Design Studio (Wordmarks + Masks &
// stripes) into web-dist/, ready to deploy as a static site (Netlify).
//
//   node tools/build-web-studio.js
//
// web/ holds the page around the two tools; src/studio/ holds the tools
// themselves (as the desktop app uses them). On the way, the ~105 fonts that
// studio.html embeds as base64 are written out as font files, so the page
// loads in a moment and browsers cache the fonts. _headers sets a content
// security policy and caching for Netlify.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const studio = path.join(root, 'src', 'studio');
const out = path.join(root, 'web-dist');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts', 'embedded'), { recursive: true });

const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) {
    const s = path.join(from, f);
    if (fs.statSync(s).isDirectory()) copyDir(s, path.join(to, f));
    else fs.copyFileSync(s, path.join(to, f));
  }
};

copyDir(path.join(root, 'web'), out);
fs.copyFileSync(path.join(root, 'build', 'icon.png'), path.join(out, 'icon.png'));
for (const f of fs.readdirSync(studio)) {
  const s = path.join(studio, f);
  if (f === 'studio.html') continue;
  if (fs.statSync(s).isDirectory()) copyDir(s, path.join(out, f));
  else fs.copyFileSync(s, path.join(out, f));
}

// Embedded fonts -> files. The extension comes from the font's own header,
// not the data URL's label (some "ttf" fonts are really OpenType CFF).
const kind = (buf) => {
  const tag = buf.subarray(0, 4).toString('latin1');
  return tag === 'wOF2' ? 'woff2' : tag === 'wOFF' ? 'woff' : tag === 'OTTO' ? 'otf' : 'ttf';
};
let html = fs.readFileSync(path.join(studio, 'studio.html'), 'utf8');
const before = html.length;
let count = 0;
html = html.replace(/(@font-face\s*\{\s*font-family:\s*'([^']+)';\s*src:\s*)url\(data:font\/\w+;base64,([A-Za-z0-9+/=]+)\)/g, (_m, head, family, b64) => {
  const buf = Buffer.from(b64, 'base64');
  const file = `${family.replace(/[^A-Za-z0-9_-]/g, '_')}.${kind(buf)}`;
  fs.writeFileSync(path.join(out, 'fonts', 'embedded', file), buf);
  count++;
  return `${head}url('fonts/embedded/${file}')`;
});
if (/url\(data:font/.test(html)) throw new Error('some embedded fonts were not extracted');
fs.writeFileSync(path.join(out, 'studio.html'), html);

fs.writeFileSync(path.join(out, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' data: blob:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'none'
/fonts/*
  Cache-Control: public, max-age=604800
/masks/*
  Cache-Control: public, max-age=604800
`);

const size = (dir) => fs.readdirSync(dir).reduce((n, f) => {
  const p = path.join(dir, f);
  return n + (fs.statSync(p).isDirectory() ? size(p) : fs.statSync(p).size);
}, 0);
console.log(`web-dist: studio.html ${(before / 1e6).toFixed(1)} MB -> ${(html.length / 1e6).toFixed(2)} MB (${count} fonts written out); site total ${(size(out) / 1e6).toFixed(1)} MB`);

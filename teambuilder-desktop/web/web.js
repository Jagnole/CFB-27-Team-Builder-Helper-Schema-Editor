// Web version of the desktop app's Design Studio view: the two tools in
// frames, plus the color bar (website tint colors and your own saved colors),
// which applies a color to the last color field used in the visible tool.
(function () {
  'use strict';
  const TOOLS = {
    wordmarks: { url: 'studio.html', credit: 'Studio by RBNBNKS (TB WZRD V1)', target: 'Fill' },
    masks: { url: 'mask-studio.html', credit: 'Masks from RBNBNKS (TB WZRD V1)', target: 'the last color field you used' },
  };
  const TINTS = [
    ['#FF0000', 'Red', 'main color on the website'], ['#00FF00', 'Green', 'second color on the website'],
    ['#0000FF', 'Blue', 'third color on the website'], ['#FFFFFF', 'White', 'stays white'], ['#000000', 'Black', 'stays black'],
  ];
  const THEME = { '--tb-bg': '#0a0b10', '--tb-card': '#161923', '--tb-line': '#2a2f3d', '--tb-text': '#f3f4f7', '--tb-muted': '#9ba1b0', '--tb-accent': '#e11d48', '--tb-on-accent': '#ffffff' };
  const $ = (id) => document.getElementById(id);
  const frames = {};
  let active = null;
  let current = 'wordmarks';

  const post = (frame, msg) => frame && frame.contentWindow && frame.contentWindow.postMessage(msg, location.origin);
  const chip = (hex, label, title, onRemove) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.title = title; b.style.setProperty('--c', hex);
    const dot = document.createElement('span'); dot.className = 'dot';
    b.append(dot, document.createTextNode(label));
    if (onRemove) {
      const x = document.createElement('span'); x.className = 'x'; x.textContent = '×'; x.title = 'Remove';
      x.addEventListener('click', (e) => { e.stopPropagation(); onRemove(); });
      b.append(x);
    }
    b.addEventListener('click', () => post(active, { type: 'tb-studio:apply', hex }));
    return b;
  };

  // Your colors: kept in this browser.
  const load = () => { try { return JSON.parse(localStorage.getItem('tb-web-colors') || '[]').filter((h) => /^#[0-9a-f]{6}$/i.test(h)); } catch { return []; } };
  const save = (list) => { try { localStorage.setItem('tb-web-colors', JSON.stringify(list)); } catch { /* this visit only */ } };
  let mine = load();
  function renderMine() {
    $('mine').replaceChildren(...mine.map((h) => chip(h, h.toUpperCase(), `Use ${h.toUpperCase()}`, () => { mine = mine.filter((x) => x !== h); save(mine); renderMine(); })));
  }
  $('addColor').addEventListener('change', (e) => {
    const h = e.target.value.toLowerCase();
    if (!mine.includes(h)) { mine = [...mine, h].slice(-10); save(mine); renderMine(); }
  });

  function show(id) {
    current = id;
    const tool = TOOLS[id];
    if (!frames[id]) {
      const f = document.createElement('iframe');
      f.src = tool.url; f.title = id === 'wordmarks' ? 'Wordmarks' : 'Masks and stripes';
      $('frames').appendChild(f);
      frames[id] = f;
    }
    Object.entries(frames).forEach(([k, f]) => { f.hidden = k !== id; });
    active = frames[id];
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
    $('credit').textContent = tool.credit;
    $('target').textContent = tool.target;
    try { history.replaceState(null, '', id === 'masks' ? '#masks' : '#'); } catch { /* no history */ }
  }

  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data) return;
    const from = Object.values(frames).find((f) => f.contentWindow === e.source);
    if (!from) return;
    if (e.data.type === 'tb-studio:ready') post(from, { type: 'tb-studio:theme', vars: THEME });
    if (e.data.type === 'tb-studio:target' && typeof e.data.name === 'string' && from === active) $('target').textContent = e.data.name.slice(0, 40);
  });

  $('tints').replaceChildren(...TINTS.map(([h, l, n]) => chip(h, l, `${l}: ${n}`)));
  renderMine();
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tool)));
  show(location.hash === '#masks' ? 'masks' : 'wordmarks');
})();

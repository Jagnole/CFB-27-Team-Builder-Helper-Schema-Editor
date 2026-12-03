// Mask & Stripe Studio: fills the red / green / blue areas of a mask with a
// color, a generated pattern (patterns.js) or an image, keeping the mask's
// own alpha so edges stay soft. Masks come from three places: RBNBNKS' decal
// and helmet-stripe masks (masks/), shapes built here (full canvas, circle,
// shield, star... with any number of rings), and masks you upload.
// Runs in the Design Studio frame (tbstudio://app/); talks to the app only
// through postMessage.
(function () {
  'use strict';

  const P = window.TBPatterns;
  const $ = (id) => document.getElementById(id);

  // ---------- ready-made masks (RBNBNKS' TB WZRD) ----------
  const MASKS = [
    { id: 'collar', group: 'decal', name: 'Collar', src: 'masks/collar_mask.png' },
    { id: 'chest', group: 'decal', name: 'Upper chest', src: 'masks/chest_mask.png' },
    { id: 'combo', group: 'decal', name: 'Collar + chest', src: 'masks/combo_mask.png' },
    ...['06', '07', '08', '09', '10', '11', '12', '13', '14', '20', '21', '22', '23']
      .map((n) => ({ id: `stripe${n}`, group: 'stripes', name: `Center stripe ${n}`, src: `masks/stripe_${n}.png` })),
  ];

  // ---------- areas and their fills ----------
  const REGIONS = {
    r: { label: 'Red area', role: 'main color', swatch: '#ff3b30', color: '#c8102e' },
    g: { label: 'Green area', role: 'second color', swatch: '#34c759', color: '#ffffff' },
    b: { label: 'Blue area', role: 'third color', swatch: '#0a84ff', color: '#0b2240' },
  };
  // One design per area, kept when you switch masks so a look carries across.
  const config = {};
  Object.keys(REGIONS).forEach((k) => {
    config[k] = {
      mode: 'color', color: REGIONS[k].color,
      pattern: { type: 'stripes', a: REGIONS[k].color, b: '#000000', scale: 100, angle: 45, seed: 7 },
      image: null, fit: 'cover', imageScale: 100,
    };
  });

  // ---------- shape builder ----------
  // From the outside in: blue outer band, green rings with blue gaps between
  // them, red centre. Widths are % of the canvas's shorter side.
  const SIZES = [
    ['500x500', '500 × 500'], ['512x512', '512 × 512'], ['1024x1024', '1024 × 1024'], ['1080x1080', '1080 × 1080'], ['2048x2048', '2048 × 2048'],
    ['1024x512', '1024 × 512 (wide)'], ['2048x1024', '2048 × 1024 (wide)'], ['1080x765', '1080 × 765 (decal)'], ['512x1024', '512 × 1024 (tall)'],
  ];
  const SHAPES = [
    { id: 'full', label: 'Full canvas', join: 'miter' },
    { id: 'circle', label: 'Circle', join: 'round' },
    { id: 'oval', label: 'Oval', join: 'round' },
    { id: 'square', label: 'Square', join: 'miter' },
    { id: 'rounded', label: 'Rounded square', join: 'round' },
    { id: 'shield', label: 'Shield', join: 'miter' },
    { id: 'badge', label: 'Arch badge', join: 'round' },
    { id: 'diamond', label: 'Diamond', join: 'miter' },
    { id: 'triangle', label: 'Triangle', join: 'miter' },
    { id: 'pentagon', label: 'Pentagon', join: 'miter' },
    { id: 'hexagon', label: 'Hexagon', join: 'miter' },
    { id: 'octagon', label: 'Octagon', join: 'miter' },
    { id: 'star', label: 'Star', join: 'miter' },
    { id: 'heart', label: 'Heart', join: 'round' },
  ];
  const BUILD_DEFAULTS = { shape: 'circle', size: '1080x1080', margin: 2, band: 5.4, rings: 1, ring: 4.6, gap: 3.2 };
  let build = { ...BUILD_DEFAULTS };
  try { build = { ...BUILD_DEFAULTS, ...JSON.parse(localStorage.getItem('tb-mask-builder') || '{}') }; } catch { /* defaults */ }
  const saveBuild = () => { try { localStorage.setItem('tb-mask-builder', JSON.stringify(build)); } catch { /* this session only */ } };

  // Traces a shape in pixel coordinates inside the canvas minus the margin.
  function shapePath(ctx, id, W, H, margin) {
    const x0 = margin, y0 = margin, w = Math.max(1, W - margin * 2), h = Math.max(1, H - margin * 2);
    const cx = W / 2, cy = H / 2, s = Math.min(w, h);
    const p = (x, y) => [cx + x * s, cy + y * s];
    const poly = (pts) => { pts.forEach((pt, i) => { const [x, y] = p(...pt); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); };
    const regular = (n, rot) => poly(Array.from({ length: n }, (_, i) => { const a = rot + (i * 2 * Math.PI) / n; return [0.5 * Math.cos(a), 0.5 * Math.sin(a)]; }));
    ctx.beginPath();
    switch (id) {
      case 'full': ctx.rect(x0, y0, w, h); break;
      case 'circle': ctx.arc(cx, cy, s / 2, 0, Math.PI * 2); break;
      case 'oval': ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2); break;
      case 'square': ctx.rect(cx - s / 2, cy - s / 2, s, s); break;
      case 'rounded': ctx.roundRect(cx - s / 2, cy - s / 2, s, s, s * 0.18); break;
      case 'shield':
        ctx.moveTo(...p(-0.44, -0.47));
        ctx.lineTo(...p(0.44, -0.47));
        ctx.lineTo(...p(0.44, 0.02));
        ctx.quadraticCurveTo(...p(0.42, 0.33), ...p(0, 0.5));
        ctx.quadraticCurveTo(...p(-0.42, 0.33), ...p(-0.44, 0.02));
        ctx.closePath();
        break;
      case 'badge':
        ctx.moveTo(...p(-0.38, 0.5));
        ctx.lineTo(...p(-0.38, -0.12));
        ctx.arc(cx, cy - 0.12 * s, 0.38 * s, Math.PI, 0);
        ctx.lineTo(...p(0.38, 0.5));
        ctx.closePath();
        break;
      case 'diamond': poly([[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]]); break;
      case 'triangle': poly([[0, -0.47], [0.5, 0.4], [-0.5, 0.4]]); break;
      case 'pentagon': regular(5, -Math.PI / 2); break;
      case 'hexagon': regular(6, -Math.PI / 2); break;
      case 'octagon': regular(8, Math.PI / 8); break;
      case 'star': poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.5; return [r * Math.cos(a), r * Math.sin(a) + 0.04]; })); break;
      case 'heart':
        ctx.moveTo(...p(0, 0.45));
        ctx.bezierCurveTo(...p(-0.55, 0.08), ...p(-0.5, -0.45), ...p(0, -0.22));
        ctx.bezierCurveTo(...p(0.5, -0.45), ...p(0.55, 0.08), ...p(0, 0.45));
        ctx.closePath();
        break;
      default: ctx.rect(x0, y0, w, h);
    }
  }

  // The rings, outside in: [[color, width %], ...]; the centre comes last.
  function buildLevels(b) {
    const seq = [];
    if (b.band > 0) seq.push(['#0000ff', b.band]);
    for (let i = 0; i < b.rings; i++) {
      seq.push(['#00ff00', b.ring]);
      if (i < b.rings - 1) seq.push(['#0000ff', b.gap]);
    }
    return seq;
  }

  // A built mask: each level is the shape shrunk inward by the widths outside
  // it (cut with a wide stroke), drawn outer to inner.
  function buildCanvas(b, W, H) {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const shape = SHAPES.find((s) => s.id === b.shape) || SHAPES[0];
    const unit = Math.min(W, H) / 100;
    const margin = Math.max(b.margin, 0) * unit;
    const layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    const lctx = layer.getContext('2d');
    const draw = (color, inset) => {
      lctx.clearRect(0, 0, W, H);
      lctx.globalCompositeOperation = 'source-over';
      lctx.fillStyle = color;
      shapePath(lctx, shape.id, W, H, margin);
      lctx.fill();
      if (inset > 0) {
        lctx.globalCompositeOperation = 'destination-out';
        lctx.lineJoin = shape.join; lctx.miterLimit = 20;
        lctx.lineWidth = inset * 2;
        lctx.stroke();
      }
      ctx.drawImage(layer, 0, 0);
    };
    let inset = 0;
    buildLevels(b).forEach(([color, wPct]) => { draw(color, inset); inset += wPct * unit; });
    draw('#ff0000', inset);
    return c;
  }

  const sizeOf = (b) => b.size.split('x').map(Number);
  const builtName = (b) => {
    const shape = (SHAPES.find((s) => s.id === b.shape) || SHAPES[0]).label;
    return b.rings ? `${shape} · ${b.rings} ring${b.rings > 1 ? 's' : ''}` : shape;
  };

  // ---------- state ----------
  const state = {
    group: 'decal', mask: null, maskData: null, present: [], mine: [], lastColor: null,
    pickerView: 'area', // pattern gallery: thumbnails in the area's colors or natural colors
  };
  const areaName = (k) => {
    if (!state.mask || !state.mask.built) return REGIONS[k].label;
    if (k === 'r') return 'Center';
    if (k === 'g') return build.rings > 1 ? 'Rings' : 'Ring';
    if (build.rings > 1) return build.band > 0 ? 'Outer band & gaps' : 'Gaps';
    return 'Outer band';
  };

  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n && typeof v !== 'string') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(Infinity).forEach((c) => c != null && c !== false && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  };

  function dominant(r, g, b) {
    const max = Math.max(r, g, b);
    if (max - Math.min(r, g, b) < 40) return null;
    if (r === max && r > g + 30 && r > b + 30) return 'r';
    if (g === max && g > r + 30 && g > b + 30) return 'g';
    if (b === max && b > r + 30 && b > g + 30) return 'b';
    return null;
  }

  // ---------- your own masks (kept in this app) ----------
  const db = () => new Promise((resolve, reject) => {
    const req = indexedDB.open('tb-studio-masks', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('masks', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function store(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction('masks', mode);
      const r = fn(t.objectStore('masks'));
      t.oncomplete = () => resolve(r && r.result);
      t.onerror = () => reject(t.error);
    });
  }
  async function loadMine() {
    try {
      const rows = (await store('readonly', (s) => s.getAll())) || [];
      state.mine = rows.map((r) => ({ id: r.id, group: 'own', name: r.name, src: URL.createObjectURL(new Blob([r.data], { type: r.type || 'image/png' })) }));
    } catch { state.mine = []; }
  }

  // ---------- choosing a mask ----------
  function useMaskData(mask, data) {
    state.mask = mask;
    state.maskData = data;
    const seen = { r: 0, g: 0, b: 0 };
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const k = dominant(d[i], d[i + 1], d[i + 2]);
      if (k) seen[k]++;
    }
    state.present = Object.keys(seen).filter((k) => seen[k] > 20);
    buildSide();
    buildRegions();
    render();
  }

  function selectImageMask(m) {
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = img.naturalWidth; off.height = img.naturalHeight;
      const c = off.getContext('2d');
      c.drawImage(img, 0, 0);
      useMaskData(m, c.getImageData(0, 0, off.width, off.height));
    };
    img.onerror = () => { $('status').textContent = `Couldn't load ${m.name}.`; };
    img.src = m.src;
  }

  function selectBuilt() {
    const [W, H] = sizeOf(build);
    const c = buildCanvas(build, W, H);
    useMaskData({ id: 'built', built: true, name: builtName(build), file: `${build.shape}-${W}x${H}` }, c.getContext('2d').getImageData(0, 0, W, H));
  }

  // ---------- sidebar: tabs, mask grids, shape builder ----------
  function maskTile(m) {
    return el('button', {
      type: 'button', class: 'ms-mask' + (state.mask && state.mask.id === m.id ? ' selected' : ''), title: m.name,
      onclick: () => selectImageMask(m),
    }, el('img', { src: m.src, alt: '' }), el('span', { text: m.name }),
    m.group === 'own' ? el('span', {
      class: 'ms-remove', title: 'Remove this mask', text: '×',
      onclick: async (e) => {
        e.stopPropagation();
        try { await store('readwrite', (s) => s.delete(m.id)); } catch { /* not stored */ }
        await loadMine();
        if (state.mask && state.mask.id === m.id) selectBuilt(); else buildSide();
      },
    }) : null);
  }

  function shapeIcon(id) {
    const c = el('canvas', { width: 72, height: 56, class: 'ms-shape-icon' });
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa3b5';
    shapePath(ctx, id, 72, 56, 5);
    ctx.fill();
    return c;
  }

  function slider(label, min, max, value, unit, onCommit, stepVal = 1) {
    const out = el('span', { class: 'ms-val', text: `${value}${unit}` });
    const r = el('input', { type: 'range', min, max, step: stepVal, value });
    r.addEventListener('input', () => { out.textContent = `${r.value}${unit}`; });
    r.addEventListener('change', () => onCommit(Number(r.value)));
    return el('label', { class: 'ms-slider' }, el('span', { text: label }), r, out);
  }

  function builderControls() {
    const set = (change) => { Object.assign(build, change); saveBuild(); selectBuilt(); };
    const size = el('select', { class: 'ms-select' }, SIZES.map(([v, t]) => el('option', { value: v, text: t })));
    size.value = build.size;
    size.addEventListener('change', () => set({ size: size.value }));
    const ringStep = (d) => set({ rings: Math.max(0, Math.min(8, build.rings + d)) });
    return el('section', { class: 'ms-card' },
      el('div', { class: 'ms-card-head' }, el('b', { text: 'Rings and outlines' }),
        el('small', { text: 'Blue: outer band and gaps · Green: rings · Red: center' })),
      el('label', { class: 'ms-row' }, el('span', { text: 'Canvas size' }), size),
      el('div', { class: 'ms-row' }, el('span', { text: 'Rings' }),
        el('div', { class: 'ms-stepper' },
          el('button', { type: 'button', text: '−', 'aria-label': 'Fewer rings', disabled: build.rings <= 0, onclick: () => ringStep(-1) }),
          el('b', { class: 'ms-count', text: String(build.rings) }),
          el('button', { type: 'button', text: '+', 'aria-label': 'More rings', disabled: build.rings >= 8, onclick: () => ringStep(1) }))),
      slider('Outer band', 0, 20, build.band, '%', (v) => set({ band: v }), 0.2),
      build.rings ? slider('Ring width', 0.4, 15, build.ring, '%', (v) => set({ ring: v }), 0.2) : null,
      build.rings > 1 ? slider('Gap', 0.4, 15, build.gap, '%', (v) => set({ gap: v }), 0.2) : null,
      slider('Margin', 0, 20, build.margin, '%', (v) => set({ margin: v }), 0.5),
      el('div', { class: 'ms-card-foot' },
        el('button', { type: 'button', class: 'ms-link', text: 'Reset rings and widths', onclick: () => { build = { ...BUILD_DEFAULTS, shape: build.shape, size: build.size, margin: build.shape === 'full' ? 0 : BUILD_DEFAULTS.margin }; saveBuild(); selectBuilt(); } })));
  }

  function buildSide() {
    document.querySelectorAll('.ms-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.group === state.group));
    const side = $('sideBody');
    if (state.group !== 'own') {
      side.replaceChildren(el('div', { class: 'ms-grid' }, MASKS.filter((m) => m.group === state.group).map(maskTile)));
      return;
    }
    const builtOn = !!(state.mask && state.mask.built);
    side.replaceChildren(...[
      el('h2', { class: 'ms-label', text: 'Shape' }),
      el('div', { class: 'ms-shapes' }, SHAPES.map((s) => el('button', {
        type: 'button', class: 'ms-shape' + (builtOn && build.shape === s.id ? ' selected' : ''), title: s.label,
        onclick: () => {
          // Full canvas runs edge to edge; other shapes keep a small margin.
          if (s.id === 'full' && build.shape !== 'full') build.margin = 0;
          if (s.id !== 'full' && build.shape === 'full' && build.margin === 0) build.margin = BUILD_DEFAULTS.margin;
          build.shape = s.id; saveBuild(); selectBuilt();
        },
      }, shapeIcon(s.id), el('span', { text: s.label })))),
      builtOn ? builderControls() : null,
      el('h2', { class: 'ms-label', text: 'Your uploaded masks' }),
      state.mine.length ? el('div', { class: 'ms-grid' }, state.mine.map(maskTile)) : null,
      el('label', { class: 'ms-upload' },
        el('input', { type: 'file', accept: 'image/png,image/webp', onchange: uploadMask }),
        el('span', { text: '+ Add a mask (PNG with red / green / blue areas)' })),
    ].filter(Boolean));
  }

  async function uploadMask(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const id = `mine-${Date.now()}`;
    const data = await f.arrayBuffer();
    try { await store('readwrite', (s) => s.put({ id, name: f.name.replace(/\.[^.]+$/, ''), type: f.type, data })); } catch { /* used this session only */ }
    await loadMine();
    let m = state.mine.find((x) => x.id === id);
    if (!m) { m = { id, group: 'own', name: f.name, src: URL.createObjectURL(f) }; state.mine.push(m); }
    selectImageMask(m);
  }

  // ---------- color fields ----------
  // A color, or 'transparent' (Transparent button): that part of the PNG is see-through.
  function colorField(label, value, onChange, targetName) {
    let clear = value === 'transparent';
    let solid = clear ? '#ffffff' : value;
    const picker = el('input', { type: 'color', value: solid });
    const text = el('input', { type: 'text', class: 'ms-hex', maxlength: 11, spellcheck: false });
    const toggle = el('button', { type: 'button', class: 'ms-clear', title: 'Make this color see-through in the PNG', text: 'Transparent' });
    const wrap = el('div', { class: 'ms-color' }, el('span', { text: label }), picker, text, toggle);
    const show = () => {
      picker.value = solid;
      text.value = clear ? 'None' : solid.toUpperCase();
      toggle.classList.toggle('active', clear);
      wrap.classList.toggle('is-clear', clear);
    };
    const set = (v) => { solid = v.toLowerCase(); clear = false; show(); onChange(solid); };
    picker.addEventListener('input', () => set(picker.value));
    text.addEventListener('change', () => {
      let v = text.value.trim();
      if (/^(none|transparent|clear)$/i.test(v)) { clear = true; show(); onChange('transparent'); return; }
      if (!v.startsWith('#')) v = '#' + v;
      if (/^#[0-9a-f]{6}$/i.test(v)) set(v); else show();
    });
    const field = { label: targetName || label, set };
    toggle.addEventListener('click', () => { clear = !clear; show(); onChange(clear ? 'transparent' : solid); remember(field); });
    [picker, text].forEach((n) => n.addEventListener('focus', () => remember(field)));
    picker.addEventListener('click', () => remember(field));
    show();
    return wrap;
  }

  function remember(field) {
    state.lastColor = field;
    window.parent.postMessage({ type: 'tb-studio:target', name: field.label }, '*');
  }

  // ---------- pattern thumbnails ----------
  const thumbCache = new Map();
  function checker(ctx, w, h) {
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { ctx.fillStyle = ((x + y) / 8) % 2 ? '#3a4050' : '#262b36'; ctx.fillRect(x, y, 8, 8); }
  }
  // Draws pattern `type` into canvas `c`, cached by type, colors, size and variation.
  function drawThumb(c, type, a, b, seed) {
    const key = `${type.id}|${a}|${b}|${c.width}x${c.height}|${seed}`;
    const ctx = c.getContext('2d');
    const hit = thumbCache.get(key);
    if (hit) { ctx.putImageData(hit, 0, 0); return; }
    const t = document.createElement('canvas');
    t.width = c.width; t.height = c.height;
    P.draw(t.getContext('2d'), c.width, c.height, { type: type.id, a, b, scale: type.thumb || 45, angle: type.defaultAngle || 0, seed: seed || 7 });
    checker(ctx, c.width, c.height);
    ctx.drawImage(t, 0, 0);
    if (thumbCache.size > 400) thumbCache.clear();
    thumbCache.set(key, ctx.getImageData(0, 0, c.width, c.height));
  }

  // ---------- pattern gallery ----------
  let pickerJobs = [];
  function openPicker(k) {
    const p = config[k].pattern;
    const search = el('input', { type: 'search', class: 'ms-search', placeholder: `Search ${P.TYPES.length} patterns…`, spellcheck: false });
    const chips = el('div', { class: 'ms-chips' });
    const body = el('div', { class: 'ms-gallery' });
    let cat = 'All';
    const colorsFor = (t) => (state.pickerView === 'natural' && t.colors ? t.colors : [p.a, p.b]);
    const close = () => { pickerJobs = []; back.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const choose = (t) => {
      p.type = t.id;
      if (typeof t.defaultAngle === 'number') p.angle = t.defaultAngle;
      if (state.pickerView === 'natural' && t.colors) { p.a = t.colors[0]; p.b = t.colors[1]; }
      close();
      buildRegions();
      render();
    };
    const fill = () => {
      pickerJobs = [];
      const q = search.value.trim().toLowerCase();
      const types = P.TYPES.filter((t) => (cat === 'All' || t.cat === cat) && (!q || `${t.label} ${t.cat}`.toLowerCase().includes(q)));
      const sections = P.CATEGORIES.map((c) => [c, types.filter((t) => t.cat === c)]).filter(([, list]) => list.length);
      body.replaceChildren(...(sections.length ? sections.map(([c, list]) => el('section', null,
        el('h3', { text: c }),
        el('div', { class: 'ms-tiles' }, list.map((t) => {
          const cv = el('canvas', { width: 150, height: 96 });
          pickerJobs.push(() => { const [a, b] = colorsFor(t); drawThumb(cv, t, a, b, p.seed); });
          return el('button', { type: 'button', class: 'ms-tile' + (t.id === p.type ? ' selected' : ''), title: t.label, onclick: () => choose(t) },
            cv, el('span', { text: t.label }));
        })))) : [el('p', { class: 'ms-empty', text: 'No patterns match that search.' })]));
      body.scrollTop = 0;
      // Draw thumbnails a few at a time so the gallery opens instantly.
      const jobs = pickerJobs;
      const run = () => { if (jobs !== pickerJobs) return; for (let i = 0; i < 3 && jobs.length; i++) jobs.shift()(); if (jobs.length) setTimeout(run, 0); };
      setTimeout(run, 0);
    };
    const renderChips = () => chips.replaceChildren(...['All', ...P.CATEGORIES].map((c) => el('button', {
      type: 'button', class: c === cat ? 'active' : '', text: c,
      onclick: () => { cat = c; renderChips(); fill(); },
    })));
    const view = el('div', { class: 'ms-seg small' }, [['area', 'Area colors'], ['natural', 'Natural colors']].map(([v, t]) => el('button', {
      type: 'button', class: state.pickerView === v ? 'active' : '', text: t,
      onclick: (e) => { state.pickerView = v; view.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === e.currentTarget)); fill(); },
    })));
    search.addEventListener('input', fill);
    const back = el('div', { class: 'ms-modal-back', onclick: (e) => { if (e.target === back) close(); } },
      el('div', { class: 'ms-modal', role: 'dialog', 'aria-label': 'Choose a pattern' },
        el('div', { class: 'ms-modal-head' },
          el('div', null, el('h2', { text: `Choose a pattern · ${areaName(k)}` }),
            el('small', { text: 'With Natural colors on, picking a pattern also gives it its own colors (tiger orange, wood brown…).' })),
          el('button', { type: 'button', class: 'ms-x', text: '×', 'aria-label': 'Close', onclick: close })),
        el('div', { class: 'ms-modal-tools' }, search, el('span', { class: 'ms-tools-label', text: 'Show in' }), view),
        chips,
        body));
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    renderChips();
    fill();
    search.focus();
  }

  // ---------- area cards ----------
  function buildRegions() {
    const list = $('regionList');
    if (!state.present.length) { list.replaceChildren(el('p', { class: 'ms-empty', text: 'No red, green or blue areas found in this mask.' })); return; }
    list.replaceChildren(...state.present.map((k) => {
      const meta = REGIONS[k];
      const cfg = config[k];
      const name = areaName(k);
      const body = el('div', { class: 'ms-region-body' });
      const modes = el('div', { class: 'ms-seg small' }, ['color', 'pattern', 'image'].map((m) => el('button', {
        type: 'button', class: cfg.mode === m ? 'active' : '', text: m[0].toUpperCase() + m.slice(1),
        onclick: () => { cfg.mode = m; buildRegions(); render(); },
      })));
      if (cfg.mode === 'color') {
        body.appendChild(colorField('Color', cfg.color, (v) => { cfg.color = v; render(); }, `${name} color`));
      } else if (cfg.mode === 'pattern') {
        const p = cfg.pattern;
        const type = P.TYPES.find((t) => t.id === p.type) || P.TYPES[0];
        const preview = el('canvas', { width: 96, height: 60 });
        const refreshThumb = () => drawThumb(preview, type, p.a, p.b, p.seed);
        refreshThumb();
        // Offered while the pattern isn't in its own natural colors.
        const naturalLink = type.colors ? el('button', {
          type: 'button', class: 'ms-link', text: `Use natural ${type.label.toLowerCase()} colors`,
          onclick: () => { p.a = type.colors[0]; p.b = type.colors[1]; buildRegions(); render(); },
        }) : null;
        const syncLink = () => { if (naturalLink) naturalLink.hidden = type.colors[0] === p.a && type.colors[1] === p.b; };
        syncLink();
        [
          el('button', { type: 'button', class: 'ms-pattern-btn', title: 'Choose a pattern', onclick: () => openPicker(k) },
            preview,
            el('span', { class: 'ms-pattern-name' }, el('b', { text: type.label }), el('small', { text: type.cat })),
            el('span', { class: 'ms-pattern-change', text: 'Change' })),
          naturalLink,
          colorField('Pattern color', p.a, (v) => { p.a = v; refreshThumb(); syncLink(); render(); }, `${name} pattern color`),
          colorField('Background', p.b, (v) => { p.b = v; refreshThumb(); syncLink(); render(); }, `${name} pattern background`),
          slider('Scale', 20, 400, p.scale, '%', (v) => { p.scale = v; render(); }),
          type.angle ? slider('Angle', 0, 180, p.angle, '°', (v) => { p.angle = v; render(); }) : null,
          type.seed ? el('div', { class: 'ms-row' }, el('span', { text: 'Variation' }),
            el('button', { type: 'button', class: 'ms-btn', text: 'Shuffle', onclick: () => { p.seed = 1 + Math.floor(Math.random() * 9999); refreshThumb(); render(); } })) : null,
        ].forEach((n) => n && body.appendChild(n));
      } else {
        const file = el('input', { type: 'file', accept: 'image/*', hidden: true });
        file.addEventListener('change', () => loadImage(k, file.files[0]));
        const drop = el('button', { type: 'button', class: 'ms-drop', onclick: () => file.click() },
          cfg.image ? [el('img', { src: cfg.image.src, alt: '' }), el('span', { text: 'Change image' })] : el('span', { text: 'Click or drop an image' }));
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
        drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); loadImage(k, e.dataTransfer.files[0]); });
        [file, drop,
          el('div', { class: 'ms-row' }, el('span', { text: 'Fit' }), el('div', { class: 'ms-seg small' }, ['cover', 'tile'].map((f) => el('button', {
            type: 'button', class: cfg.fit === f ? 'active' : '', text: f === 'cover' ? 'Cover' : 'Tile',
            onclick: () => { cfg.fit = f; buildRegions(); render(); },
          })))),
          slider('Scale', 10, 400, cfg.imageScale, '%', (v) => { cfg.imageScale = v; render(); }),
        ].forEach((n) => body.appendChild(n));
      }
      return el('section', { class: 'ms-region' },
        el('div', { class: 'ms-region-head' },
          el('span', { class: 'ms-swatch', style: `background:${meta.swatch}` }),
          el('div', null, el('b', { text: name }), el('small', { text: `On the website: ${meta.role}` })),
          modes),
        body);
    }));
  }

  let imageIds = 0;
  function loadImage(k, file) {
    if (!file || !/^image\//.test(file.type)) return;
    const img = new Image();
    img.onload = () => { img.tbId = ++imageIds; config[k].image = img; buildRegions(); render(); };
    img.src = URL.createObjectURL(file);
  }

  // ---------- compositing ----------
  // Each area's fill is cached, so changing one area doesn't redraw the others.
  const layerCache = {};
  function layerPixels(k, w, h) {
    const cfg = config[k];
    const what = cfg.mode === 'color' ? cfg.color : cfg.mode === 'pattern' ? cfg.pattern : [cfg.image && cfg.image.tbId, cfg.fit, cfg.imageScale];
    const key = JSON.stringify([w, h, cfg.mode, what]);
    if (layerCache[k] && layerCache[k].key === key) return layerCache[k].data;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (cfg.mode === 'color') { if (cfg.color !== 'transparent') { ctx.fillStyle = cfg.color; ctx.fillRect(0, 0, w, h); } }
    else if (cfg.mode === 'pattern') P.draw(ctx, w, h, cfg.pattern);
    else if (cfg.image) {
      const img = cfg.image, s = cfg.imageScale / 100;
      const tw = img.naturalWidth * s, th = img.naturalHeight * s;
      if (cfg.fit === 'cover') {
        const k2 = Math.max(w / tw, h / th);
        ctx.drawImage(img, (w - tw * k2) / 2, (h - th * k2) / 2, tw * k2, th * k2);
      } else {
        for (let y = 0; y < h; y += th) for (let x = 0; x < w; x += tw) ctx.drawImage(img, x, y, tw, th);
      }
    } else return null;
    const data = ctx.getImageData(0, 0, w, h).data;
    layerCache[k] = { key, data };
    return data;
  }

  // Big canvases with detailed patterns take a moment: say so first, then draw.
  let queued = false;
  function render() {
    if (queued) return;
    queued = true;
    $('status').textContent = 'Drawing…';
    requestAnimationFrame(() => setTimeout(() => { queued = false; paint(); }, 0));
  }

  function paint() {
    const canvas = $('canvas');
    if (!state.maskData) { $('status').textContent = 'Pick a mask to begin.'; $('download').disabled = true; return; }
    const { width: w, height: h, data: m } = state.maskData;
    canvas.width = w; canvas.height = h;
    const layers = {};
    let missing = false;
    state.present.forEach((k) => { layers[k] = layerPixels(k, w, h); if (!layers[k]) missing = true; });
    const ctx = canvas.getContext('2d');
    const out = ctx.createImageData(w, h);
    const d = out.data;
    // Each pixel takes its area's fill. Where two areas meet, the mask's
    // blended edge pixels mix both fills by how much of each color they hold,
    // so there's no see-through seam between, say, a ring and its band.
    const L = [layers.r, layers.g, layers.b];
    for (let i = 0; i < m.length; i += 4) {
      if (m[i + 3] < 8) continue;
      const mn = Math.min(m[i], m[i + 1], m[i + 2]);
      if (Math.max(m[i], m[i + 1], m[i + 2]) - mn < 40) continue; // grey: not an area
      let sum = 0, r = 0, g = 0, b = 0, a = 0;
      for (let c = 0; c < 3; c++) {
        const wgt = m[i + c] - mn;
        if (!wgt) continue;
        sum += wgt;
        const src = L[c];
        if (!src) continue;
        const sa = src[i + 3] * wgt;
        r += src[i] * sa; g += src[i + 1] * sa; b += src[i + 2] * sa; a += sa;
      }
      if (!a) continue;
      d[i] = Math.round(r / a); d[i + 1] = Math.round(g / a); d[i + 2] = Math.round(b / a);
      d[i + 3] = Math.round(m[i + 3] * (a / sum) / 255);
    }
    ctx.putImageData(out, 0, 0);
    $('status').textContent = missing ? 'An area is set to Image but has no image yet.' : `${state.mask.name} · ${w} × ${h}`;
    $('download').disabled = missing;
  }

  function download() {
    const btn = $('download');
    btn.disabled = true;
    $('canvas').toBlob((blob) => {
      btn.disabled = false;
      if (!blob) return;
      const name = (state.mask.file || state.mask.name || 'mask').replace(/[^a-z0-9_-]+/gi, '_');
      const a = el('a', { href: URL.createObjectURL(blob), download: `${name}.png` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  // ---------- wiring ----------
  document.querySelectorAll('.ms-tabs button').forEach((b) => b.addEventListener('click', () => {
    if (state.group === b.dataset.group) return;
    state.group = b.dataset.group;
    if (state.group === 'own') selectBuilt();
    else selectImageMask(MASKS.find((m) => m.group === state.group));
  }));
  document.querySelectorAll('#bgSeg button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#bgSeg button').forEach((x) => x.classList.toggle('active', x === b));
    $('canvasWrap').className = `ms-canvas-wrap bg-${b.dataset.bg}`;
  }));
  $('download').addEventListener('click', download);

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !e.data || typeof e.data !== 'object') return;
    if (e.data.type === 'tb-studio:theme' && e.data.vars) {
      Object.entries(e.data.vars).forEach(([k, v]) => {
        if (/^--[a-z0-9-]+$/.test(k) && typeof v === 'string' && v.length < 64) document.documentElement.style.setProperty(k, v);
      });
    }
    if (e.data.type === 'tb-studio:apply' && /^#[0-9a-f]{6}$/i.test(e.data.hex || '')) {
      if (state.lastColor) state.lastColor.set(e.data.hex);
    }
  });

  loadMine().then(() => {
    selectImageMask(MASKS[0]);
    window.parent.postMessage({ type: 'tb-studio:ready' }, '*');
  });
})();

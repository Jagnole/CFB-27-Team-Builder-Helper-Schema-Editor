// Mask & Stripe Studio: fills the red / green / blue areas of a mask PNG with
// a color, a generated pattern (patterns.js) or an image, keeping the mask's
// own alpha so edges stay soft. Based on the Mask & Stripe Studio in
// RBNBNKS' TB WZRD (masks/ come from there). Runs in the Design Studio frame
// (tbstudio://app/); talks to the app only through postMessage.
(function () {
  'use strict';

  const MASKS = [
    { id: 'collar', group: 'decal', name: 'Collar', src: 'masks/collar_mask.png' },
    { id: 'chest', group: 'decal', name: 'Upper chest', src: 'masks/chest_mask.png' },
    { id: 'combo', group: 'decal', name: 'Collar + chest', src: 'masks/combo_mask.png' },
    ...['06', '07', '08', '09', '10', '11', '12', '13', '14', '20', '21', '22', '23']
      .map((n) => ({ id: `stripe${n}`, group: 'stripes', name: `Center stripe ${n}`, src: `masks/stripe_${n}.png` })),
  ];
  const REGIONS = {
    r: { label: 'Red area', role: 'main color', swatch: '#ff3b30', color: '#c8102e' },
    g: { label: 'Green area', role: 'second color', swatch: '#34c759', color: '#ffffff' },
    b: { label: 'Blue area', role: 'third color', swatch: '#0a84ff', color: '#0b2240' },
  };
  // One design per area, kept when you switch masks so a look carries across stripes.
  const config = {};
  Object.keys(REGIONS).forEach((k) => {
    config[k] = {
      mode: 'color', color: REGIONS[k].color,
      pattern: { type: 'stripes', a: REGIONS[k].color, b: '#000000', scale: 100, angle: 45, seed: 7 },
      image: null, fit: 'cover', imageScale: 100,
    };
  });
  const state = { group: 'decal', mask: null, maskData: null, present: [], mine: [], lastColor: null };
  const $ = (id) => document.getElementById(id);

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

  // ---- your own masks, kept in this app ----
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
      state.mine = rows.map((r) => ({ id: r.id, group: 'mine', name: r.name, src: URL.createObjectURL(new Blob([r.data], { type: r.type || 'image/png' })) }));
    } catch { state.mine = []; }
  }

  // ---- mask gallery ----
  const allMasks = () => [...MASKS, ...state.mine];
  function buildGrid() {
    document.querySelectorAll('.ms-tabs button').forEach((b) => b.classList.toggle('active', b.dataset.group === state.group));
    const list = allMasks().filter((m) => m.group === state.group);
    $('maskGrid').replaceChildren(...(list.length ? list.map((m) => el('button', {
      type: 'button', class: 'ms-mask' + (state.mask && state.mask.id === m.id ? ' selected' : ''), title: m.name,
      onclick: () => selectMask(m),
    }, el('img', { src: m.src, alt: '' }), el('span', { text: m.name }),
    m.group === 'mine' ? el('span', {
      class: 'ms-remove', title: 'Remove this mask', text: '×',
      onclick: async (e) => {
        e.stopPropagation();
        await store('readwrite', (s) => s.delete(m.id));
        await loadMine();
        if (state.mask && state.mask.id === m.id) state.mask = null;
        buildGrid();
      },
    }) : null)) : [el('p', { class: 'ms-empty', text: 'No masks here yet. Add one with the button below.' })]));
  }

  function selectMask(m) {
    const img = new Image();
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = img.naturalWidth; off.height = img.naturalHeight;
      const c = off.getContext('2d');
      c.drawImage(img, 0, 0);
      state.mask = m;
      state.maskData = c.getImageData(0, 0, off.width, off.height);
      const seen = { r: 0, g: 0, b: 0 };
      const d = state.maskData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue;
        const k = dominant(d[i], d[i + 1], d[i + 2]);
        if (k) seen[k]++;
      }
      state.present = Object.keys(seen).filter((k) => seen[k] > 20);
      buildGrid();
      buildRegions();
      render();
    };
    img.onerror = () => { $('status').textContent = `Couldn't load ${m.name}.`; };
    img.src = m.src;
  }

  // ---- region controls ----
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
    toggle.addEventListener('click', () => { clear = !clear; show(); onChange(clear ? 'transparent' : solid); remember(field); });
    const field = { label: targetName || label, set };
    [picker, text].forEach((n) => n.addEventListener('focus', () => remember(field)));
    picker.addEventListener('click', () => remember(field));
    show();
    return wrap;
  }

  function remember(field) {
    state.lastColor = field;
    window.parent.postMessage({ type: 'tb-studio:target', name: field.label }, '*');
  }

  function slider(label, min, max, value, unit, onInput) {
    const out = el('span', { class: 'ms-val', text: `${value}${unit}` });
    const r = el('input', { type: 'range', min, max, value });
    r.addEventListener('input', () => { out.textContent = `${r.value}${unit}`; onInput(Number(r.value)); });
    return el('label', { class: 'ms-slider' }, el('span', { text: label }), r, out);
  }

  const append = (parent, ...kids) => kids.forEach((k) => k && parent.appendChild(k));

  function buildRegions() {
    const list = $('regionList');
    if (!state.present.length) { list.replaceChildren(el('p', { class: 'ms-empty', text: 'No red, green or blue areas found in this mask.' })); return; }
    list.replaceChildren(...state.present.map((k) => {
      const meta = REGIONS[k];
      const cfg = config[k];
      const body = el('div', { class: 'ms-region-body' });
      const modes = el('div', { class: 'ms-seg small' }, ['color', 'pattern', 'image'].map((m) => el('button', {
        type: 'button', class: cfg.mode === m ? 'active' : '', text: m[0].toUpperCase() + m.slice(1),
        onclick: () => { cfg.mode = m; buildRegions(); render(); },
      })));
      if (cfg.mode === 'color') {
        body.appendChild(colorField('Color', cfg.color, (v) => { cfg.color = v; render(); }, `${meta.label} color`));
      } else if (cfg.mode === 'pattern') {
        const p = cfg.pattern;
        const type = window.TBPatterns.TYPES.find((t) => t.id === p.type) || window.TBPatterns.TYPES[0];
        const select = el('select', { class: 'ms-select' }, window.TBPatterns.TYPES.map((t) => el('option', { value: t.id, text: t.label })));
        select.value = p.type;
        select.addEventListener('change', () => {
          p.type = select.value;
          const t = window.TBPatterns.TYPES.find((x) => x.id === p.type);
          if (t && typeof t.defaultAngle === 'number') p.angle = t.defaultAngle;
          buildRegions(); render();
        });
        append(body,
          el('label', { class: 'ms-row' }, el('span', { text: 'Pattern' }), select),
          colorField('Pattern color', p.a, (v) => { p.a = v; render(); }, `${meta.label} pattern color`),
          colorField('Background', p.b, (v) => { p.b = v; render(); }, `${meta.label} pattern background`),
          slider('Scale', 20, 400, p.scale, '%', (v) => { p.scale = v; render(); }),
          type.angle ? slider('Angle', 0, 180, p.angle, '°', (v) => { p.angle = v; render(); }) : null,
          type.seed ? el('div', { class: 'ms-row' }, el('span', { text: `Variation ${p.seed}` }),
            el('button', { type: 'button', class: 'ms-btn', text: 'Shuffle', onclick: () => { p.seed = 1 + Math.floor(Math.random() * 9999); buildRegions(); render(); } })) : null);
      } else {
        const file = el('input', { type: 'file', accept: 'image/*', hidden: true });
        file.addEventListener('change', () => loadImage(k, file.files[0]));
        const drop = el('button', { type: 'button', class: 'ms-drop', onclick: () => file.click() },
          cfg.image ? [el('img', { src: cfg.image.src, alt: '' }), el('span', { text: 'Change image' })] : el('span', { text: 'Click or drop an image' }));
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
        drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); loadImage(k, e.dataTransfer.files[0]); });
        append(body, file, drop,
          el('div', { class: 'ms-seg small' }, ['cover', 'tile'].map((f) => el('button', {
            type: 'button', class: cfg.fit === f ? 'active' : '', text: f === 'cover' ? 'Cover' : 'Tile',
            onclick: () => { cfg.fit = f; buildRegions(); render(); },
          }))),
          slider('Scale', 10, 400, cfg.imageScale, '%', (v) => { cfg.imageScale = v; render(); }));
      }
      return el('section', { class: 'ms-region' },
        el('div', { class: 'ms-region-head' },
          el('span', { class: 'ms-swatch', style: `background:${meta.swatch}` }),
          el('div', null, el('b', { text: meta.label }), el('small', { text: `On the website: ${meta.role}` })),
          modes),
        body);
    }));
  }

  function loadImage(k, file) {
    if (!file || !/^image\//.test(file.type)) return;
    const img = new Image();
    img.onload = () => { config[k].image = img; buildRegions(); render(); };
    img.src = URL.createObjectURL(file);
  }

  // ---- compositing ----
  function layerPixels(k, w, h) {
    const cfg = config[k];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (cfg.mode === 'color') { if (cfg.color !== 'transparent') { ctx.fillStyle = cfg.color; ctx.fillRect(0, 0, w, h); } }
    else if (cfg.mode === 'pattern') window.TBPatterns.draw(ctx, w, h, cfg.pattern);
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
    return ctx.getImageData(0, 0, w, h).data;
  }

  let queued = false;
  function render() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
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
    for (let i = 0; i < m.length; i += 4) {
      if (m[i + 3] < 8) continue;
      const k = dominant(m[i], m[i + 1], m[i + 2]);
      const src = k && layers[k];
      if (!src) continue;
      d[i] = src[i]; d[i + 1] = src[i + 1]; d[i + 2] = src[i + 2];
      d[i + 3] = Math.min(m[i + 3], src[i + 3]);
    }
    ctx.putImageData(out, 0, 0);
    $('status').textContent = missing ? 'An area is set to Image but has no image yet.' : `${state.mask.name} · ${w} × ${h}`;
    $('download').disabled = missing;
  }

  function download() {
    $('canvas').toBlob((blob) => {
      if (!blob) return;
      const a = el('a', { href: URL.createObjectURL(blob), download: `${(state.mask ? state.mask.name : 'mask').replace(/[^a-z0-9_-]+/gi, '_')}.png` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  // ---- wiring ----
  document.querySelectorAll('.ms-tabs button').forEach((b) => b.addEventListener('click', () => {
    state.group = b.dataset.group;
    buildGrid();
    const first = allMasks().find((m) => m.group === state.group);
    if (first && (!state.mask || state.mask.group !== state.group)) selectMask(first);
  }));
  document.querySelectorAll('#bgSeg button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#bgSeg button').forEach((x) => x.classList.toggle('active', x === b));
    $('canvasWrap').className = `ms-canvas-wrap bg-${b.dataset.bg}`;
  }));
  $('download').addEventListener('click', download);
  $('maskUpload').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const id = `mine-${Date.now()}`;
    const data = await f.arrayBuffer();
    try { await store('readwrite', (s) => s.put({ id, name: f.name.replace(/\.[^.]+$/, ''), type: f.type, data })); } catch { /* used this session only */ }
    await loadMine();
    let m = state.mine.find((x) => x.id === id);
    if (!m) { m = { id, group: 'mine', name: f.name, src: URL.createObjectURL(f) }; state.mine.push(m); }
    state.group = 'mine';
    buildGrid();
    selectMask(m);
  });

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
    buildGrid();
    selectMask(MASKS[0]);
    window.parent.postMessage({ type: 'tb-studio:ready' }, '*');
  });
})();

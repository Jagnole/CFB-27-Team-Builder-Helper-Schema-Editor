// App extras for RBNBNKS' Design Studio (loaded after studio.js, see
// tools/import-design-studio.js). The studio itself is unchanged; this file:
//  - takes the app's theme from the app window,
//  - applies colors picked in the app's color bar (website tint colors and the
//    team's colors) to whichever color field was used last, and tells the app
//    which field that is,
//  - keeps fonts uploaded with "Upload custom font" between sessions, so fonts
//    you own only need adding once (nothing is bundled that can't be shared).
// It talks to the app only through postMessage; it has no access to files.
(function () {
  'use strict';

  // Which field a color from the app goes to: the studio remembers the last color field used.
  const FIELD_NAMES = {
    txtFillColor: 'Fill', txtStrokeColor: 'Stroke', txtOuterStrokeColor: 'Second outline', txtShadowColor: 'Drop shadow',
    txtStitchColor: 'Stitching', txtInsetColor: 'Inset stroke', txtTwill2Color: 'Middle twill', txtTwill3Color: 'Bottom twill',
    txtExtrudeColor: 'Extrusion', txtGradientAColor: 'Gradient A', txtGradientBColor: 'Gradient B', txtTextureColor: 'Texture',
    txtLetterColor: 'Letter fill', txtTailColor: 'Script tail', txtPatternAColor: 'Pattern A', txtPatternBColor: 'Pattern B', txtStitch2Color: 'Second thread',
  };
  const target = () => {
    try { return activeColorPickerId; } catch { return 'txtFillColor'; } // studio.js global
  };
  let lastSent = '';
  function reportTarget() {
    const name = FIELD_NAMES[target()] || 'the last color you picked';
    if (name === lastSent) return;
    lastSent = name;
    window.parent.postMessage({ type: 'tb-studio:target', name }, '*');
  }
  function apply(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    try { applySavedColor(hex.toUpperCase()); } catch { /* studio not ready */ } // studio.js global
    reportTarget();
  }
  document.addEventListener('focusin', () => setTimeout(reportTarget, 0));
  document.addEventListener('click', () => setTimeout(reportTarget, 0));

  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    });
    kids.flat().forEach((c) => c != null && n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return n;
  };

  // ---- fonts you upload are kept (in this app only) ----
  const DB = 'tb-studio-fonts';
  const db = () => new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('fonts', { keyPath: 'name' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction('fonts', mode);
      const r = fn(t.objectStore('fonts'));
      t.oncomplete = () => resolve(r && r.result);
      t.onerror = () => reject(t.error);
    });
  }
  const fontStatus = el('div', { class: 'tbb-fonts' });

  async function keepFonts(files) {
    for (const f of files) {
      const data = await f.arrayBuffer();
      try { await tx('readwrite', (store) => store.put({ name: f.name, type: f.type, data })); } catch { /* still usable this session */ }
    }
    showKept();
  }

  async function showKept() {
    let list = [];
    try { list = await tx('readonly', (s) => s.getAll()) || []; } catch { /* storage unavailable */ }
    fontStatus.replaceChildren(
      el('span', { text: list.length ? `Your fonts (${list.length}) load each time you open the studio.` : 'Fonts you upload are kept here for next time.' }),
      list.length ? el('button', {
        type: 'button', class: 'tbb-link', text: 'Remove all',
        onclick: async () => {
          if (!confirm('Remove your uploaded fonts from the studio? They stay in this session until you reopen it.')) return;
          await tx('readwrite', (s) => s.clear());
          showKept();
        },
      }) : null);
  }

  async function restoreFonts() {
    let list = [];
    try { list = await tx('readonly', (s) => s.getAll()) || []; } catch { return; }
    if (!list.length || typeof handleFontUpload !== 'function') return; // studio.js global
    handleFontUpload(list.map((x) => new File([x.data], x.name, { type: x.type || 'font/ttf' })));
    const select = document.getElementById('txtFont');
    // Restoring shouldn't switch the font away from what the design uses.
    const keep = select && select.value;
    setTimeout(() => { if (select && keep) { select.value = keep; select.dispatchEvent(new Event('change', { bubbles: true })); } }, 600);
  }

  function hookUpload() {
    const input = document.getElementById('txtFontUpload');
    if (!input) return;
    // Capture phase: runs before the studio clears the input.
    input.addEventListener('change', () => keepFonts(Array.from(input.files || [])), true);
    input.insertAdjacentElement('afterend', fontStatus);
    showKept();
  }

  // ---- messages from the app window ----
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !e.data || typeof e.data !== 'object') return;
    if (e.data.type === 'tb-studio:theme' && e.data.vars) {
      Object.entries(e.data.vars).forEach(([k, v]) => {
        if (/^--[a-z0-9-]+$/.test(k) && typeof v === 'string' && v.length < 64) document.documentElement.style.setProperty(k, v);
      });
    }
    if (e.data.type === 'tb-studio:apply') apply(String(e.data.hex || ''));
  });

  // ---- arch curve (studio.js calls curveData but doesn't define it) ----
  // u: -1..1 across the line; amount: px (positive arches up); returns
  // [y offset, slope] with the line kept centred on its baseline.
  if (typeof curveData !== 'function') {
    window.curveData = function (u, amount, hw, type) {
      const A = amount, H = Math.max(hw, 1);
      if (type === 'fan') {
        const R = (H * H + A * A) / (2 * Math.max(Math.abs(A), 0.001));
        const dx = u * H, y0 = Math.sqrt(Math.max(R * R - dx * dx, 1));
        return [-Math.sign(A) * (y0 - Math.sqrt(Math.max(R * R - H * H, 0))) + A / 2, Math.sign(A) * dx / y0];
      }
      if (type === 'bridge') return [-A * (1 - Math.abs(u)) + A / 2, A * Math.sign(u) / H];
      if (type === 'rise') return [-A * u, -A / H];
      if (type === 'fisheye') return [-A * Math.cos(u * Math.PI / 2) + A / 2, A * (Math.PI / 2) * Math.sin(u * Math.PI / 2) / H];
      return [-A * (1 - u * u) + A / 2, 2 * A * u / H]; // classic collegiate arch
    };
  }

  // ---- connected script: each line drawn in one piece ----
  // The studio draws letter by letter, which drops a script font's joining
  // forms, ligatures and kerning, so letters don't connect. When this is on
  // (automatic for fonts in a Script section), a line is drawn as one string,
  // so the font's own connections make one continuous stroke. Arch and warp
  // still apply (as thin vertical slices); per-letter edits, optical kerning
  // and vintage jitter don't.
  let connectEl = null;
  const isScriptFont = (family) => [...document.querySelectorAll('#txtFont optgroup')]
    .some((g) => /script/i.test(g.label) && [...g.querySelectorAll('option')].some((o) => o.value === family));
  const connected = () => !!(connectEl && connectEl.checked);
  const baseMeasure = window.measureSpacedText;
  const baseDraw = window.drawSpacedText;

  window.measureSpacedText = function (ctx, text, letterSpacing) {
    if (!connected()) return baseMeasure(ctx, text, letterSpacing);
    if (!text) return 0;
    const prev = ctx.letterSpacing;
    ctx.letterSpacing = `${letterSpacing}px`;
    const w = ctx.measureText(text).width;
    ctx.letterSpacing = prev;
    return w;
  };

  window.drawSpacedText = function (ctx, text, x, y, letterSpacing, mode, archAmount = 0) {
    if (!connected()) return baseDraw(ctx, text, x, y, letterSpacing, mode, archAmount);
    if (!text) return undefined;
    const paint = () => (mode === 'stroke' ? ctx.strokeText(text, x, y) : ctx.fillText(text, x, y));
    ctx.save();
    ctx.letterSpacing = `${letterSpacing}px`;
    ctx.textAlign = 'center';
    let warp = false;
    try { warp = !!(ACTIVE_WARP && ACTIVE_WARP.on); } catch { /* studio.js global */ }
    if (!archAmount && !warp) { paint(); ctx.restore(); return undefined; }
    const total = ctx.measureText(text).width, hw = Math.max(total / 2, 1);
    const fontSize = parseFloat(ctx.font) || 100;
    const pad = (ctx.lineWidth || 0) + fontSize * 0.6;
    let type = 'parabola';
    try { type = ACTIVE_ARCH_TYPE; } catch { /* default */ }
    const offset = (cx) => {
      const u = Math.max(-1, Math.min(1, (cx - x) / hw));
      let dy = archAmount ? window.curveData(u, archAmount, hw, type)[0] : 0;
      if (warp) { try { dy += warpGlyphData(u, fontSize).y; } catch { /* studio.js global */ } }
      return dy;
    };
    // Slices line up with device pixels when nothing is rotated or slanted, so no seams show.
    const m = ctx.getTransform();
    const aligned = Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6 && m.a > 0;
    const left = x - hw - pad, right = x + hw + pad;
    const devStep = 3;
    const step = aligned ? devStep / m.a : Math.max(2, fontSize / 40);
    let start = left;
    if (aligned) start = (Math.floor((left * m.a + m.e) / devStep) * devStep - m.e) / m.a;
    for (let sx = start; sx < right; sx += step) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, y - fontSize * 4, step + (aligned ? 0 : 0.6 / Math.max(m.a, 0.01)), fontSize * 8);
      ctx.clip();
      ctx.translate(0, offset(sx + step / 2));
      paint();
      ctx.restore();
    }
    ctx.restore();
    return undefined;
  };

  function addConnectToggle() {
    const italic = document.getElementById('txtItalicOn');
    const row = italic && italic.closest('.toggle-row');
    if (!row) return;
    connectEl = el('input', { id: 'txtConnectScript', type: 'checkbox' });
    const wrap = el('div', { class: 'tbb-connect' },
      el('div', { class: 'toggle-row' },
        el('span', { style: 'font-size:12.5px;color:var(--ink-dim);', text: 'Connected script (one continuous stroke)' }),
        el('label', { class: 'switch' }, connectEl, el('span', { class: 'slider-toggle' }))),
      el('div', { class: 'hint', text: 'Draws each line in one piece so script letters join the way the font designed them. On automatically for fonts in a Script section. Per-letter edits, optical kerning and vintage jitter don\'t apply while it\'s on.' }));
    row.parentNode.insertBefore(wrap, row);
    // Saved with the design like the studio's own settings.
    let saved;
    try { saved = JSON.parse(localStorage.getItem('jerseyTextEditorV9Autosave') || 'null'); } catch { saved = null; }
    const font = document.getElementById('txtFont');
    connectEl.checked = saved && typeof saved.txtConnectScript === 'boolean' ? saved.txtConnectScript : isScriptFont(font && font.value);
    const changed = () => { try { render(); v9Record(); } catch { /* studio.js globals */ } };
    connectEl.addEventListener('change', changed);
    if (font) font.addEventListener('change', () => { connectEl.checked = isScriptFont(font.value); changed(); });
  }

  addConnectToggle();
  try { render(); } catch { /* studio.js global */ }
  hookUpload();
  restoreFonts();
  window.parent.postMessage({ type: 'tb-studio:ready' }, '*');
})();

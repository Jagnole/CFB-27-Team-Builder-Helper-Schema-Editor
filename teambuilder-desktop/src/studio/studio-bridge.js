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

  hookUpload();
  restoreFonts();
  window.parent.postMessage({ type: 'tb-studio:ready' }, '*');
})();

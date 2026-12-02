(function () {
  'use strict';
  const M = window.TBModel;
  const P = window.TBPreview;
  const api = window.tbApi;

  const state = {
    data: null,
    original: null,
    payload: null,
    source: null,
    savedText: null,
    view: 'home',
    variantIdx: 0,
    captures: [],
    rawEditing: false,
    swapFrom: null,
    swapTo: null,
    // number preview (display only, never written to the team file)
    previewNumber: '27',
    previewPos: 'chest',
    previewBg: {},
    fontQuery: '',
    decalQuery: '',
    fontGridScroll: 0,
    goal: (() => { try { return localStorage.getItem('tb-goal'); } catch { return null; } })(),
    inject: { active: false }, // a team being sent to the Team Builder website (main.js)
    sentText: null,            // the team as it was last sent
  };

  const $ = (id) => document.getElementById(id);
  const content = $('content');

  // ---------- tiny DOM helper (textContent only, never innerHTML) ----------
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null) return;
      if (v === false) { if (k in el) el[k] = false; return; }
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') el.style.cssText = v; // CSSOM is allowed under the page's style-src 'self' CSP

      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    children.flat(Infinity).forEach((c) => {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }

  function toast(message, kind = 'ok', action) {
    const el = h('div', { class: `toast ${kind}` }, h('div', { text: message }));
    if (action) {
      el.appendChild(h('div', { class: 'row', style: 'margin-top:8px' },
        h('button', { class: 'btn small primary', text: action.label, onclick: () => { el.remove(); action.run(); } })));
    }
    const stack = $('toasts');
    stack.appendChild(el);
    while (stack.children.length > 3) stack.firstChild.remove();
    setTimeout(() => el.remove(), action ? 15000 : 4000);
  }

  const setStatus = (msg) => { $('statusText').textContent = msg; };

  // ---------- loading & chrome ----------
  function loadPayload(text, source) {
    let payload;
    try {
      payload = M.parseTeamJson(text);
    } catch (err) {
      toast(err.message, 'err');
      return false;
    }
    state.payload = payload;
    state.original = M.parseTeamJson(text);
    state.savedText = M.serialize(payload);
    state.source = source;
    state.variantIdx = 0;
    state.rawEditing = false;
    state.swapFrom = null;
    state.previewBg = {};
    state.fontGridScroll = 0;
    document.querySelectorAll('.sidenav button[data-view]').forEach((b) => { b.disabled = false; });
    $('btnSave').disabled = false;
    refreshChrome();
    setStatus(`Loaded ${M.teamTitle(payload)}.`);
    show('team');
    return true;
  }

  function changes() {
    return state.payload ? M.changeReport(state.original, state.payload) : [];
  }

  // A team logo's image: the copy embedded in a save file when there is one,
  // otherwise its link on EA's CDN.
  function logoUrl(payload, key = 'TEAM_PRIMARY_LOGO') {
    try {
      const raw = M.getDeep(payload, ['teamData', 'teamInfos', key]);
      const info = raw ? JSON.parse(raw) : null;
      if (!info) return null;
      const embedded = info.textureId && M.getDeep(payload, ['teamData', 'frostbiteData', 'textures', info.textureId, 'data', 'png']);
      if (embedded) return embedded;
      return typeof info.pngUrl === 'string' && info.pngUrl.startsWith('https://cdn.mcr.ea.com/') ? info.pngUrl : null;
    } catch { return null; }
  }
  const teamLogoUrl = (payload) => logoUrl(payload);

  function refreshChrome() {
    const p = state.payload;
    $('teamBadge').hidden = !p;
    if (studioFrame) sendStudio();
    if (!p) { renderInjectBar(); return; }
    $('teamBadgeName').textContent = M.teamTitle(p);
    $('teamBadgeSource').textContent = state.source.kind === 'capture'
      ? `From Team Builder · original kept at ${state.source.path}`
      : state.source.kind === 'tbsave'
        ? `TEAMBUILDER save · ${state.source.name} · backup verified`
        : `From file · ${state.source.path}`;
    $('btnSave').textContent = state.source.kind === 'tbsave' ? 'Save TEAMBUILDER file' : 'Save .json';
    // On the website path, sending is the main action and the .json is a spare copy.
    const canSend = state.source.kind !== 'tbsave';
    $('btnSend').hidden = !canSend;
    $('btnSend').textContent = unsentEdits() ? 'Send latest edits' : 'Send to Team Builder';
    const websiteFirst = canSend && state.goal === 'website';
    $('btnSend').classList.toggle('primary', websiteFirst);
    $('btnSave').classList.toggle('primary', !websiteFirst);
    const logo = teamLogoUrl(p);
    $('teamLogo').hidden = !logo;
    if (logo) $('teamLogo').src = logo;
    const n = changes().length;
    $('changeCount').hidden = n === 0;
    $('changeCount').textContent = String(n);
    renderInjectBar();
    const dirty = M.serialize(p) !== state.savedText;
    $('dirtyText').textContent = dirty ? 'Unsaved changes' : (n ? 'All changes saved' : 'No changes yet');
    if (api) api.setDirty(dirty);
  }

  function edited(message) {
    refreshChrome();
    if (message) setStatus(message);
  }

  // Deferred so a focused input's blur/change can finish before its DOM is replaced.
  let renderQueued = false;
  function rerender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      const top = content.scrollTop;
      show(state.view);
      content.scrollTop = top;
    });
  }

  // On the console path, Team and Raw JSON are left out: the website only
  // saves the number font and helmet shell from here.
  function applyModeChrome() {
    ['team', 'raw'].forEach((v) => { document.querySelector(`.sidenav button[data-view="${v}"]`).hidden = consoleMode(); });
  }

  function show(view) {
    if (consoleMode() && (view === 'team' || view === 'raw')) view = 'uniforms';
    state.view = view;
    document.querySelectorAll('.sidenav button[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    if (content.contains(document.activeElement)) document.activeElement.blur();
    content.replaceChildren();
    const studio = view === 'studio';
    content.hidden = studio;
    $('studioHost').hidden = !studio;
    if (studio) { openStudio(); return; }
    const views = { home: renderHome, team: renderTeam, uniforms: renderUniforms, changes: renderChanges, raw: renderRaw };
    content.appendChild((views[view] || renderHome)());
  }

  // ---------- shared widgets ----------
  function viewHead(title, subtitle, ...actions) {
    return h('div', { class: 'view-head' },
      h('div', null, h('h1', { text: title }), subtitle ? h('p', { text: subtitle }) : null),
      h('div', { class: 'row' }, actions));
  }

  function card(title, hint, ...body) {
    return h('section', { class: 'card' }, h('h2', { text: title }), hint ? h('p', { class: 'hint', text: hint }) : null, body);
  }

  function note(text, kind = '') {
    return h('div', { class: `note ${kind}`, text });
  }

  // One-click chips for the team's primary / secondary / tertiary colors.
  function teamColorChips(onPick) {
    if (!state.payload) return null;
    const seen = new Set();
    const chips = M.TEAM_COLOR_SLOTS.map((s) => ({ label: s.label, hex: M.getTeamColor(state.payload, s.key) }))
      .filter((c) => c.hex && !seen.has(c.hex) && seen.add(c.hex))
      .map((c) => h('button', {
        class: 'team-chip', title: `${c.label} team color ${c.hex.toUpperCase()}`, style: `background:${c.hex}`,
        onclick: (e) => { e.preventDefault(); onPick(c.hex); },
      }));
    return chips.length ? h('div', { class: 'team-chips' }, chips) : null;
  }

  // A color swatch + hex box. `onSet(hex)` mutates the payload and returns true on success.
  function colorRow(name, sub, hex, originalHex, onSet, { teamChips = true } = {}) {
    const picker = h('input', { type: 'color', value: hex || '#000000' });
    const text = h('input', { class: 'input hex', value: hex || '', maxLength: 7, spellcheck: false });
    const wrap = h('div', { class: 'swatch' + (originalHex && hex && originalHex !== hex ? ' changed' : '') }, picker);
    const commit = (value) => {
      if (!/^#[0-9a-f]{6}$/i.test(value)) { toast('Use a six-digit hex color like #FF850B.', 'err'); text.value = picker.value; return; }
      if (!onSet(value.toLowerCase())) { toast(`Could not set ${name}.`, 'err'); return; }
      text.value = value.toLowerCase();
      picker.value = value.toLowerCase();
      wrap.classList.toggle('changed', !!originalHex && originalHex !== value.toLowerCase());
      edited(`${name} → ${value}`);
    };
    picker.addEventListener('input', () => commit(picker.value));
    text.addEventListener('change', () => commit(text.value.trim().startsWith('#') ? text.value.trim() : '#' + text.value.trim()));
    return h('div', { class: 'color-row' },
      h('div', { class: 'name', title: name }, name, sub ? h('span', { class: 'chan', text: sub }) : null),
      teamChips ? teamColorChips(commit) : h('span'), wrap, text);
  }

  // Option labels must be unique, so repeated labels get their asset name appended.
  function pickerOptions(list, labelOf, idOf) {
    const counts = {};
    list.forEach((e) => { const l = labelOf(e); counts[l] = (counts[l] || 0) + 1; });
    return list.map((e) => ({ value: counts[labelOf(e)] > 1 ? `${labelOf(e)} · ${idOf(e)}` : labelOf(e), entry: e }));
  }

  // Searchable dropdown. Drawn by the app rather than a <datalist>, whose
  // built-in popup in Electron shows a capped list that won't scroll.
  function searchPicker(id, options, currentLabel, placeholder, onPick) {
    const input = h('input', { class: 'input', placeholder, value: '', spellcheck: false, autocomplete: 'off', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': `${id}-list` });
    const list = h('div', { class: 'picker-list', id: `${id}-list`, role: 'listbox', hidden: true });
    const count = h('div', { class: 'picker-count' });
    let shown = [];
    let active = -1;

    const setActive = (i, scroll) => {
      const rows = list.querySelectorAll('.picker-option');
      if (rows[active]) rows[active].classList.remove('active');
      active = i;
      if (rows[active]) {
        rows[active].classList.add('active');
        if (scroll) rows[active].scrollIntoView({ block: 'nearest' });
      }
    };
    const render = () => {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      shown = options.filter((o) => words.every((w) => o.value.toLowerCase().includes(w)));
      list.replaceChildren(...shown.map((o, i) => h('div', {
        class: 'picker-option' + (o.value === currentLabel ? ' current' : ''),
        role: 'option',
        onmousedown: (e) => { e.preventDefault(); pick(o); }, // before the input's blur closes the list
        onmousemove: () => { if (active !== i) setActive(i, false); },
      }, h('span', { text: o.value }), o.value === currentLabel ? h('span', { class: 'picker-tag', text: 'Current' }) : null)));
      if (!shown.length) list.appendChild(h('div', { class: 'picker-empty', text: 'No matches. Try a school name or a year.' }));
      count.textContent = words.length ? `${shown.length} of ${options.length} match` : `${options.length} options`;
      active = -1;
      const cur = words.length ? 0 : shown.findIndex((o) => o.value === currentLabel);
      setActive(cur >= 0 ? cur : 0, true);
    };
    const open = () => {
      if (!list.hidden) return;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      render();
    };
    const close = () => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
    };
    function pick(o) {
      input.value = '';
      close();
      input.blur();
      onPick(o.entry);
    }

    input.addEventListener('focus', open);
    input.addEventListener('click', open);
    input.addEventListener('input', () => { open(); render(); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        open();
        if (shown.length) setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length, true);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!list.hidden && shown[active]) pick(shown[active]);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    const toggle = h('button', {
      class: 'picker-toggle', type: 'button', title: 'Show all', 'aria-label': 'Show all options',
      onmousedown: (e) => { e.preventDefault(); if (list.hidden) input.focus(); else close(); },
    }, '▾');

    return h('div', null,
      h('div', { class: 'small muted', style: 'margin-bottom:6px' }, 'Current: ', h('b', { text: currentLabel || '(none)' })),
      h('div', { class: 'picker' }, input, toggle, list),
      count);
  }

  // ---------- Start: pick where the team is going, then follow its steps ----------
  const GOALS = [
    {
      id: 'website', tag: 'Console + PC', title: 'Play it through the Team Builder website',
      text: 'Grab your team from the website, edit it here, send it back to the website and save it there. It reaches PlayStation, Xbox and PC like any Team Builder team.',
    },
    {
      id: 'mod', tag: 'PC', title: 'Make a PC mod with Frosty / MMC',
      text: 'Grab your team from the website or open a team .json, edit it here, and save a .json to import into the MMC editor.',
    },
    {
      id: 'save', tag: 'PC', title: 'Edit my TEAMBUILDER save file',
      text: 'Open the game\'s TEAMBUILDER save, edit it here and save a copy, like the Offline Editor. A verified backup is made first.',
    },
  ];

  function setGoal(id) {
    state.goal = id;
    try { if (id) localStorage.setItem('tb-goal', id); else localStorage.removeItem('tb-goal'); } catch { /* remembered for this run only */ }
    applyModeChrome();
    refreshChrome();
    rerender();
  }

  const fromWebsite = () => !!(state.source && state.source.kind === 'capture');
  const unsentEdits = () => !!(state.inject.active && state.payload && state.sentText !== M.serialize(state.payload));

  // Each step: title, a line of help, whether it's done, and its buttons.
  function goalSteps(goal) {
    const loaded = !!state.payload;
    const edits = changes().length;
    const editButtons = loaded ? [
      h('button', { class: 'btn small', text: 'Team', onclick: () => show('team') }),
      h('button', { class: 'btn small', text: 'Uniforms', onclick: () => show('uniforms') }),
    ] : [];
    const editStep = {
      title: 'Make your changes',
      text: loaded ? `Editing ${M.teamTitle(state.payload)}: ${edits} change${edits === 1 ? '' : 's'} so far.` : 'Name, colors, number fonts, helmet finishes and brand logos.',
      done: loaded && edits > 0, buttons: editButtons,
    };
    if (goal === 'website') {
      editStep.text = loaded ? `${editStep.text} Here you change the number font and helmet shell; everything else is done on the website.` : 'The number font (from the fonts the website saves) and the helmet shell. Everything else is done on the website.';
      editStep.buttons = loaded ? [editButtons[1]] : [];
    }
    const grab = {
      title: 'Open your team on the Team Builder website',
      text: 'Team Builder opens in its own window. Sign in once with your EA account, open your team and click Edit. The app grabs the team automatically.',
      done: state.captures.length > 0 || (loaded && fromWebsite()),
      buttons: [h('button', { class: 'btn small', text: 'Open Team Builder', onclick: signIn })],
    };
    if (goal === 'website') {
      const sent = state.inject.active && state.inject.hits > 0;
      return [
        grab,
        editStep,
        {
          title: 'Send it to Team Builder',
          text: state.inject.active
            ? (sent ? `Team Builder is showing your edited ${state.inject.teamName}.` : 'Waiting for the Team Builder window to load the team…')
            : 'The Team Builder window reloads your team with your edits in it. Nothing changes on EA\'s side yet.',
          done: sent && !unsentEdits(),
          buttons: loaded && state.source.kind !== 'tbsave'
            ? [h('button', { class: 'btn small primary', text: unsentEdits() ? 'Send latest edits' : 'Send to Team Builder', onclick: sendToWebsite })] : [],
        },
        {
          title: 'Check it and click Save on the website',
          text: 'Look it over in the Team Builder window, then save it there. That stores it on EA\'s side, so it shows up in the game on console and PC.',
          done: false,
          buttons: state.inject.active ? [h('button', { class: 'btn small', text: 'Show Team Builder window', onclick: signIn })] : [],
        },
      ];
    }
    if (goal === 'mod') {
      return [
        {
          ...grab,
          title: 'Get your team',
          text: 'From the Team Builder website (sign in, open your team, click Edit), or open a team .json you already have.',
          done: loaded && state.source.kind !== 'tbsave',
          buttons: [grab.buttons[0], h('button', { class: 'btn small', text: 'Open .json file', onclick: openFile })],
        },
        editStep,
        {
          title: 'Save a .json',
          text: 'Saved as a new file. The original is never overwritten.',
          done: loaded && state.source.kind !== 'tbsave' && edits > 0 && M.serialize(state.payload) === state.savedText,
          buttons: loaded && state.source.kind !== 'tbsave' ? [h('button', { class: 'btn small primary', text: 'Save .json', onclick: save })] : [],
        },
        { title: 'Import it in the MMC editor', text: 'Import the saved .json into the MMC editor and build your mod there.', done: false, buttons: [] },
      ];
    }
    return [
      {
        title: 'Open your TEAMBUILDER save file',
        text: 'A verified backup copy is made before anything else happens.',
        done: loaded && state.source.kind === 'tbsave',
        buttons: [
          h('button', { class: 'btn small', text: 'Open save file', onclick: openSaveFile }),
          api ? h('button', { class: 'btn small ghost', text: 'Backups folder', onclick: () => api.openBackupsFolder() }) : null,
        ],
      },
      { ...editStep, text: loaded ? editStep.text : 'Fonts, number colors, spacing and size, helmet finish, brand logo and team info.' },
      {
        title: 'Save the edited copy',
        text: 'Saved under a new name, so your original save stays as it was.',
        done: loaded && state.source.kind === 'tbsave' && edits > 0 && M.serialize(state.payload) === state.savedText,
        buttons: loaded && state.source.kind === 'tbsave' ? [h('button', { class: 'btn small primary', text: 'Save TEAMBUILDER file', onclick: save })] : [],
      },
      { title: 'Swap it into your saves folder', text: 'Put the edited copy in place of the original the way you would with the Offline Editor. The untouched original stays in the Backups folder.', done: false, buttons: [] },
    ];
  }

  function renderHome() {
    const loaded = !!state.payload;
    const goal = GOALS.find((g) => g.id === state.goal);
    const captureItems = state.captures.map((c) => h('div', { class: 'capture-item' },
      h('div', { class: 'grow' },
        h('div', { text: c.teamName }),
        h('div', { class: 'meta', text: `Captured ${new Date(c.time).toLocaleTimeString()} · original saved to ${c.savedTo}` })),
      h('button', { class: 'btn small primary', text: 'Edit this team', onclick: () => openCapture(c.id) })));

    const chooser = h('div', { class: 'goal-grid' }, GOALS.map((g) => h('button', {
      class: 'goal-card' + (goal && goal.id === g.id ? ' active' : ''),
      onclick: () => setGoal(g.id),
    },
    h('span', { class: 'goal-tag', text: g.tag }),
    h('span', { class: 'goal-title', text: g.title }),
    h('span', { class: 'goal-text', text: g.text }))));

    let steps = null;
    if (goal) {
      const list = goalSteps(goal.id);
      const current = list.findIndex((st) => !st.done);
      steps = h('section', { class: 'card journey' },
        h('div', { class: 'card-head' },
          h('h2', { text: goal.title }),
          h('button', { class: 'link-btn', text: 'Change', onclick: () => setGoal(null) })),
        h('ol', { class: 'steps' }, list.map((st, i) => h('li', { class: 'step' + (st.done ? ' done' : '') + (i === current ? ' current' : '') },
          h('span', { class: 'step-num', text: st.done ? '✓' : String(i + 1) }),
          h('div', { class: 'step-body' },
            h('div', { class: 'step-title', text: st.title }),
            h('div', { class: 'step-text', text: st.text }),
            st.buttons.filter(Boolean).length ? h('div', { class: 'row step-actions' }, st.buttons) : null)))),
        goal.id === 'website' ? note('Team Builder keeps what its own editor supports. If something you changed here looks different on the website, it may not be something the website can save.', 'warn') : null);
    }

    return h('div', { class: 'hero' },
      h('h1', null, 'Where is this team ', h('span', { text: 'headed?' })),
      h('p', { text: goal ? 'Follow the steps below. You can switch paths any time.' : 'Pick what you want to do and the app walks you through it.' }),
      loaded ? note(`Currently editing ${M.teamTitle(state.payload)}. Loading another team replaces it, so save first.`, 'warn') : null,
      chooser,
      steps,
      h('div', { class: 'capture-list' },
        h('div', { class: 'row' },
          h('div', { class: 'section-label', text: 'Teams grabbed this session' }),
          h('div', { class: 'spacer' }),
          api ? h('button', { class: 'btn small ghost', text: 'Open captures folder', onclick: () => api.openCapturesFolder() }) : null),
        captureItems.length ? captureItems : h('p', { class: 'muted small', text: 'Nothing yet. Teams show up here as soon as you open them in the Team Builder window.' })),
      goal ? null : h('div', { class: 'row', style: 'margin-top:16px;gap:8px' },
        h('span', { class: 'muted small', text: 'Or jump straight in:' }),
        h('button', { class: 'btn small', text: 'Open Team Builder', onclick: signIn }),
        h('button', { class: 'btn small', text: 'Open .json file', onclick: openFile }),
        h('button', { class: 'btn small', text: 'Open save file', onclick: openSaveFile })));
  }

  // ---------- Team ----------
  function renderTeam() {
    const p = state.payload;
    const o = state.original;

    const identity = card('Identity', 'School name and nickname also update the file\'s display metadata.',
      M.TEAM_FIELDS.map((f) => {
        const input = h('input', { class: 'input', value: M.getTeamField(p, f.key), maxLength: f.maxLength || 64 });
        const mark = () => input.classList.toggle('changed', input.value !== M.getTeamField(o, f.key));
        mark();
        input.addEventListener('change', () => {
          if (f.numeric && !/^\d{0,4}$/.test(input.value)) { toast(`${f.label} must be a number.`, 'err'); input.value = M.getTeamField(p, f.key); return; }
          M.setTeamField(p, f.key, input.value);
          input.value = M.getTeamField(p, f.key);
          mark();
          edited(`${f.label} → ${input.value}`);
        });
        return h('div', { class: 'field' }, h('label', { text: f.label }), input, h('span'));
      }));

    const teamColors = card('Team colors', 'Used by menus, scoreboards and anything set to "team color".',
      M.TEAM_COLOR_SLOTS.map((s) => colorRow(s.label, null, M.getTeamColor(p, s.key), M.getTeamColor(o, s.key),
        (hex) => M.setTeamColor(p, s.key, hex), { teamChips: false })),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('button', {
          class: 'btn small', text: 'Copy to team & crowd palettes', onclick: () => {
            const [pri, sec, ter] = M.TEAM_COLOR_SLOTS.map((s) => M.getTeamColor(p, s.key));
            M.setPaletteColor(p, 'teamPalette', 'primaryColor', pri);
            M.setPaletteColor(p, 'teamPalette', 'secondaryColor', sec);
            M.setPaletteColor(p, 'teamPalette', 'tertiaryColor', ter);
            M.setPaletteColor(p, 'crowdPalette', 'primaryColor', pri);
            M.setPaletteColor(p, 'crowdPalette', 'secondaryColor', sec);
            edited('Team colors copied to the team and crowd palettes.');
            rerender();
          },
        })));

    const paletteCard = (key, title, hint) => {
      const rows = M.PALETTE_SLOTS
        .filter((slot) => M.getPaletteColor(p, key, slot))
        .map((slot) => colorRow(slot.replace('Color', '').replace(/^./, (c) => c.toUpperCase()), null,
          M.getPaletteColor(p, key, slot), M.getPaletteColor(o, key, slot),
          (hex) => M.setPaletteColor(p, key, slot, hex)));
      return rows.length ? card(title, hint, rows) : null;
    };

    const logos = ['TEAM_PRIMARY_LOGO', 'TEAM_SECONDARY_LOGO'].map((k) => {
      const url = logoUrl(p, k);
      return url
        ? h('div', null, h('img', { class: 'logo-preview', src: url, alt: k }), h('div', { class: 'small muted', text: k === 'TEAM_PRIMARY_LOGO' ? 'Primary' : 'Secondary' }))
        : null;
    }).filter(Boolean);

    return h('div', null,
      viewHead('Team', 'Name, location and colors for the whole program.'),
      h('div', { class: 'grid' },
        identity,
        teamColors,
        paletteCard('teamPalette', 'Team palette', 'The in-engine palette uniforms and the stadium pull from.'),
        paletteCard('crowdPalette', 'Crowd palette', 'What the fans wear in the stands.'),
        card('Logos', 'Logos are uploaded on the Team Builder website. This file keeps links to them, so change them there and grab the team again.',
          logos.length ? h('div', { class: 'row' }, logos) : note('No logo links found in this file.', 'warn'))));
  }

  // ---------- Uniforms ----------
  function renderUniforms() {
    const p = state.payload;
    const variants = M.deriveVariants(p);
    if (!variants.length) {
      return h('div', null, viewHead('Uniforms'), note('This team file has no uniform parts.', 'warn'));
    }
    if (state.variantIdx >= variants.length) state.variantIdx = 0;
    const v = variants[state.variantIdx];
    const origVariant = M.deriveVariants(state.original).find((x) => x.suffix === v.suffix) || v;

    const tabs = h('div', { class: 'tabs' }, variants.map((x, i) =>
      h('button', { class: 'tab' + (i === state.variantIdx ? ' active' : ''), text: x.label, onclick: () => { state.variantIdx = i; state.swapFrom = null; rerender(); } })));

    const jersey = M.getPart(p, v, 'jersey');
    const helmet = M.getPart(p, v, 'helmet');

    if (consoleMode()) {
      return h('div', null,
        viewHead('Uniforms', 'Console-safe: only what the Team Builder website saves.'),
        tabs,
        note('On the website path you can change the number font (from the fonts the website saves), its colors, and the helmet shell. Brand logos and other fonts are hidden because the website won\'t save them. To edit everything, pick the Frosty / MMC path on the Start page.'),
        jersey && jersey.numberComp ? numbersStudio(jersey, M.getPart(state.original, origVariant, 'jersey'), v, { console: true }) : null,
        helmet ? helmetCard(helmet, M.getPart(state.original, origVariant, 'helmet'), { shellOnly: true }) : null);
    }

    return h('div', null,
      viewHead('Uniforms', 'Pick a uniform, then change its numbers, helmet, brand logo and colors.'),
      tabs,
      brandStudio(v, origVariant),
      jersey && jersey.numberComp ? numbersStudio(jersey, M.getPart(state.original, origVariant, 'jersey'), v) : null,
      h('div', { class: 'grid' },
        helmet ? helmetCard(helmet, M.getPart(state.original, origVariant, 'helmet')) : null,
        swapCard(v),
        customLayersCard(v),
        M.PART_KINDS.map(({ kind, label }) => partColorsCard(v, origVariant, kind, label))));
  }

  const CHANNEL_NAMES = { colorR: 'Main', colorG: 'Outline', colorB: 'Third' };
  const NUMBER_CHANNELS = ['colorR', 'colorG', 'colorB'];

  // ---------- number previews ----------
  const previews = { index: null, digits: new Map(), thumbs: new Map(), thumbKey: '' };
  const fontKey = (p) => String(p || '').replace('/uniforms/comp/', '/uniforms/').toLowerCase();
  const previewEntry = (fontPath) => (previews.index && previews.index[fontKey(fontPath)]) || null;

  function loadDigits(entry) {
    if (!previews.digits.has(entry.file)) {
      previews.digits.set(entry.file, api.numberPreview(entry.file).then((b) => new Uint8Array(b))
        .catch((err) => { previews.digits.delete(entry.file); throw err; }));
    }
    return previews.digits.get(entry.file);
  }

  // Thumbnails are a tighter crop of the same full-size render, so numbers fill the tile.
  const THUMB_W = 220;
  const THUMB_H = 150;

  function paint(canvas, result) {
    canvas.getContext('2d').putImageData(new ImageData(result.pixels, result.width, result.height), 0, 0);
  }

  function jerseyBaseColor(jersey) {
    const base = M.listPartColors(jersey).find((c) => c.group === 'Base materials');
    return (base && base.hex) || M.getTeamColor(state.payload, 'primary') || '#1c3a5e';
  }

  // opts.console: the website path. Only the fonts the website saves (with an
  // in-game render where there's no digit preview yet), and no spacing or size.
  function numbersStudio(jersey, origJersey, v, opts = {}) {
    const d = state.data;
    const fonts = opts.console ? (d.consoleFonts || []) : M.listNumberFonts(d);
    const fontLabel = (f) => f.label || f.displayName;
    const samePath = (a, b) => fontKey(a) === fontKey(b);
    const current = opts.console
      ? fonts.find((f) => samePath(f.path, M.currentNumberFontPath(jersey))) || null
      : M.findFontByPath(d, M.currentNumberFontPath(jersey));
    const currentLabel = current ? fontLabel(current) : String(M.currentNumberFontPath(jersey)).split('/').pop() || '(none)';
    const renderImage = (font) => font && font.preview ? `../assets/console-previews/${font.preview}` : null;

    const positions = d.numberSizePositions.filter((pos) => M.getDeep(jersey, ['numberMaterialSettings', 'offsetScaleSpacing', pos.field]));
    if (!positions.some((pos) => pos.key === state.previewPos)) state.previewPos = positions.length ? positions[0].key : 'chest';
    const previewPos = () => positions.find((pos) => pos.key === state.previewPos) || positions[0];

    const colors = () => NUMBER_CHANNELS.map((ch, i) => M.getNumberColor(jersey, ch) || P.DEFAULT_COLORS[i]);
    const background = () => state.previewBg[v.suffix] || jerseyBaseColor(jersey);

    // What a font looks like on this jersey: the live values for the current font,
    // or the font's own tuned spacing and size (what applying it would set).
    const liveParams = () => {
      const pos = previewPos();
      return {
        fontPath: M.currentNumberFontPath(jersey),
        spacing: M.getNumberSpacing(jersey),
        numberAdjust: M.getDeep(jersey, ['numberMaterialSettings', 'playerNumberAdjust']),
        scale: pos ? M.getDeep(jersey, ['numberMaterialSettings', 'offsetScaleSpacing', pos.field]) : null,
      };
    };
    // Mirrors applyNumberFont: profile values win, anything the profile lacks stays as is.
    const fontParams = (font) => {
      const live = liveParams();
      const prof = d.numberLayoutProfiles[font.displayName] || {};
      const pos = previewPos();
      return {
        fontPath: font.path,
        spacing: typeof prof.numberSpacing === 'number' ? prof.numberSpacing : live.spacing,
        numberAdjust: prof.playerNumberAdjust || live.numberAdjust,
        scale: (pos && prof[pos.field]) || live.scale,
      };
    };
    const render = (params, digits, entry, size) => P.renderNumber({
      number: state.previewNumber, digits, available: entry && entry.digits, leftSet: entry && entry.leftSet,
      colors: colors(), background: background(),
      spacing: params.spacing, numberAdjust: params.numberAdjust,
      scaleZ: params.scale && params.scale.z, scaleW: params.scale && params.scale.w,
      width: size && size[0], height: size && size[1],
    });

    // ----- big preview -----
    const big = h('canvas', { class: 'preview-canvas', width: P.WIDTH, height: P.HEIGHT });
    const caption = h('div', { class: 'preview-caption' });
    let hoverFont = null;
    let drawToken = 0;
    async function drawBig() {
      const token = ++drawToken;
      const params = hoverFont ? fontParams(hoverFont) : liveParams();
      const pos = previewPos();
      const entry = previewEntry(params.fontPath);
      let text = hoverFont
        ? `Previewing ${fontLabel(hoverFont)} with its tuned spacing and size. Click it to use it.`
        : `${pos ? pos.label : 'Number'} size study · not a 3D game render`;
      let digits = null;
      if (entry) {
        try { digits = await loadDigits(entry); } catch { text = 'Could not load this font\'s preview.'; }
      } else if (params.fontPath) {
        text = 'No preview image for this font. You can still use it.';
        const shown = hoverFont || current;
        const img = !entry && renderImage(shown);
        if (img) {
          if (token !== drawToken) return;
          drawRender(big, img);
          caption.textContent = `${fontLabel(shown)}: in-game render (fixed colors). A color preview needs this font's number texture.`;
          return;
        }
      }
      if (token !== drawToken) return;
      const r = render(params, digits, entry);
      paint(big, r);
      if (digits && r.missing.length) text += ` · no image for digit ${[...new Set(r.missing)].join(', ')}`;
      if (digits && r.spacing !== undefined && r.spacing !== params.spacing) {
        text += ` · #${Number(state.previewNumber)} uses its own spacing (${r.spacing})`;
      }
      caption.textContent = text;
    }

    // ----- font browser -----
    const grid = h('div', { class: 'font-grid' });
    function drawRender(canvas, src) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const k = Math.min(canvas.width / img.width, canvas.height / img.height);
        ctx.drawImage(img, (canvas.width - img.width * k) / 2, (canvas.height - img.height * k) / 2, img.width * k, img.height * k);
      };
      img.src = src;
    }
    const visible = new Set();
    const thumbSuffix = () => [state.previewNumber, state.previewPos, background(), ...colors(), M.getNumberSpacing(jersey)].join('|');
    async function drawThumb(tile) {
      const suffix = thumbSuffix();
      if (previews.thumbKey !== suffix) { previews.thumbs.clear(); previews.thumbKey = suffix; }
      if (tile.drawnKey === suffix) return;
      tile.drawnKey = suffix;
      const font = tile.font;
      const cached = previews.thumbs.get(font.path);
      const ctx = tile.canvas.getContext('2d');
      if (cached) { ctx.putImageData(cached, 0, 0); return; }
      const entry = previewEntry(font.path);
      if (!entry) {
        if (renderImage(font)) drawRender(tile.canvas, renderImage(font));
        else tile.classList.add('no-preview');
        return;
      }
      let digits;
      try { digits = await loadDigits(entry); } catch { tile.drawnKey = null; return; }
      if (tile.drawnKey !== suffix) return;
      paint(tile.canvas, render(fontParams(font), digits, entry, [THUMB_W, THUMB_H]));
      previews.thumbs.set(font.path, ctx.getImageData(0, 0, tile.canvas.width, tile.canvas.height));
    }
    const observer = new IntersectionObserver((items) => {
      items.forEach((it) => {
        if (it.isIntersecting) { visible.add(it.target); drawThumb(it.target); } else visible.delete(it.target);
      });
    }, { root: grid, rootMargin: '120px' });

    const applyFont = (font) => {
      const res = M.applyNumberFont(jersey, font, d, { fixedLists: state.source && state.source.kind === 'tbsave' });
      if (!res.ok) { toast(res.message, 'err'); return; }
      edited(`Number font → ${fontLabel(font)}` + (res.profileApplied.length ? ' (with its spacing and placement)' : ''));
      toast(res.profileApplied.length
        ? `Font set. Also applied its tuned ${res.profileApplied.join(', ')}.`
        : 'Font set. No tuned layout on file for this font, so spacing and size were left as they were.');
      rerender();
    };

    const tiles = fonts.map((font) => {
      const isCurrent = !!current && samePath(current.path, font.path);
      const canvas = h('canvas', { width: THUMB_W, height: THUMB_H });
      const tile = h('button', {
        class: 'font-tile' + (isCurrent ? ' current' : ''),
        title: `${fontLabel(font)}\n${font.displayName}`,
        onclick: () => { if (!isCurrent) applyFont(font); },
        onmouseenter: () => { hoverFont = font; drawBig(); },
        onmouseleave: () => { if (hoverFont === font) { hoverFont = null; drawBig(); } },
      }, canvas, h('span', { class: 'font-tile-label', text: fontLabel(font) }), isCurrent ? h('span', { class: 'font-tile-tag', text: 'Current' }) : null,
      opts.console && !previewEntry(font.path) ? h('span', { class: 'font-tile-flag', text: 'No color preview yet', title: 'Shown as an in-game render. A color preview needs this font\'s number texture (.dds).' }) : null,
      opts.console && font.verified === false ? h('span', { class: 'font-tile-flag', text: 'Path not confirmed yet', title: `Built from the list entry ${String(font.listedAs || '').split('/').pop()}.` }) : null);
      tile.font = font;
      tile.canvas = canvas;
      tile.search = `${fontLabel(font)} ${font.displayName}`.toLowerCase();
      grid.appendChild(tile);
      observer.observe(tile);
      return tile;
    });

    const count = h('span', { class: 'small muted' });
    const filter = () => {
      const q = state.fontQuery.trim().toLowerCase();
      let n = 0;
      tiles.forEach((t) => { t.hidden = !!q && !q.split(/\s+/).every((w) => t.search.includes(w)); if (!t.hidden) n++; });
      count.textContent = `${n} of ${tiles.length} fonts`;
    };
    const search = h('input', { class: 'input', placeholder: 'Search fonts by school, year or style…', value: state.fontQuery, spellcheck: false });
    search.addEventListener('input', () => { state.fontQuery = search.value; filter(); });
    filter();
    grid.addEventListener('scroll', () => { state.fontGridScroll = grid.scrollTop; });
    requestAnimationFrame(() => { grid.scrollTop = state.fontGridScroll || 0; });

    let refreshTimer = null;
    const refresh = () => {
      drawBig();
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => visible.forEach((t) => drawThumb(t)), 120);
    };

    // ----- controls -----
    const chInfo = M.numberColorChannels(jersey, d);
    const colorRows = chInfo.channels.map((ch) => colorRow(`Number ${CHANNEL_NAMES[ch].toLowerCase()}`, null,
      M.getNumberColor(jersey, ch), M.getNumberColor(origJersey, ch),
      (hex) => { const ok = M.setNumberColor(jersey, ch, hex); if (ok) refresh(); return ok; }));

    const spacing = M.getNumberSpacing(jersey);
    const origSpacing = M.getNumberSpacing(origJersey);
    let spacingRow = null;
    if (spacing !== null) {
      const val = h('span', { class: 'value', text: spacing.toFixed(3) });
      const range = h('input', { type: 'range', min: M.NUMBER_SPACING_MIN, max: M.NUMBER_SPACING_MAX, step: 0.005, value: spacing });
      range.addEventListener('input', () => {
        M.setNumberSpacing(jersey, range.value);
        val.textContent = Number(range.value).toFixed(3);
        edited(`Number spacing → ${Number(range.value).toFixed(3)}`);
        refresh();
      });
      spacingRow = h('div', { class: 'slider-row' }, h('span', { text: 'Spacing' }), range, val,
        h('button', { class: 'btn small ghost', text: 'Reset', disabled: origSpacing === null, onclick: () => { M.setNumberSpacing(jersey, origSpacing); edited('Number spacing reset.'); rerender(); } }));
    }

    const nms = jersey.numberMaterialSettings || {};
    const sizeRows = d.numberSizePositions.map((pos) => {
      const pct = M.getNumberSizePercent(jersey, origJersey, pos.field);
      if (pct === null) return null;
      const unused = (pos.key === 'shoulder' && nms.hasShoulder === false) || (pos.key === 'sleeve' && nms.hasSleeve === false);
      const val = h('span', { class: 'value', text: `${pct}%` });
      const range = h('input', { type: 'range', min: M.NUMBER_SIZE_MIN, max: M.NUMBER_SIZE_MAX, step: 1, value: pct });
      range.addEventListener('input', () => {
        M.setNumberSizePercent(jersey, origJersey, pos.field, range.value);
        val.textContent = `${range.value}%`;
        edited(`${pos.label} number size → ${range.value}%`);
        if (state.previewPos !== pos.key) { state.previewPos = pos.key; posSelect.value = pos.key; }
        refresh();
      });
      return h('div', { class: 'slider-row', title: unused ? 'This jersey does not show numbers here.' : '' },
        h('span', { class: unused ? 'muted' : '', text: pos.label + (unused ? ' (unused)' : '') }), range, val,
        h('button', { class: 'btn small ghost', text: 'Reset', onclick: () => { M.setNumberSizePercent(jersey, origJersey, pos.field, 100); edited(`${pos.label} number size reset.`); rerender(); } }));
    }).filter(Boolean);

    // ----- preview panel controls (preview only, never saved) -----
    const numberInput = h('input', { class: 'input preview-number', value: state.previewNumber, maxLength: 2, inputMode: 'numeric', title: 'Number to preview' });
    numberInput.addEventListener('input', () => {
      numberInput.value = numberInput.value.replace(/\D/g, '').slice(0, 2);
      state.previewNumber = numberInput.value;
      refresh();
    });
    const posSelect = h('select', { class: 'input' }, positions.map((pos) => h('option', { value: pos.key, text: pos.label })));
    posSelect.value = state.previewPos;
    posSelect.addEventListener('change', () => { state.previewPos = posSelect.value; refresh(); });
    const bgPicker = h('input', { type: 'color', value: background() });
    bgPicker.addEventListener('input', () => { state.previewBg[v.suffix] = bgPicker.value.toLowerCase(); refresh(); });

    drawBig();

    return h('section', { class: 'card numbers-studio' },
      h('div', { class: 'card-head' },
        h('h2', { text: `Jersey numbers · ${v.label}` }),
        h('span', { class: 'small muted', text: opts.console ? `Font and colors of the numbers. ${fonts.length} fonts the Team Builder website saves.` : 'Font, colors, spacing and size of the numbers on this jersey.' })),
      h('div', { class: 'numbers-layout' },
        h('div', null,
          h('div', { class: 'section-label', text: 'Font' }),
          h('div', { class: 'current-font' }, h('b', { text: currentLabel }),
            current ? h('span', { class: 'small muted', text: current.displayName }) : null),
          opts.console && !current && origJersey && !samePath(M.currentNumberFontPath(jersey), M.currentNumberFontPath(origJersey))
            ? note('The website won\'t save this font. Pick one from the list, or Undo it in Changes.', 'err')
            : opts.console && !current ? h('div', { class: 'small muted', text: 'The team\'s own font from the website, which it keeps.' }) : null,
          colorRows.length ? [h('div', { class: 'section-label', text: 'Colors' }), colorRows,
            chInfo.confirmed ? null : note('This font isn\'t in the confirmed list, so the color slots shown are a best guess from the file.', 'warn')] : null,
          !opts.console && spacingRow ? [h('div', { class: 'section-label', text: 'Spacing' }), spacingRow,
            h('div', { class: 'slider-scale' }, h('span', { text: '← Closer together' }), h('span', { text: 'Further apart →' })),
            Array.isArray(nms.playerNumberAdjust) && nms.playerNumberAdjust.length
              ? h('div', { class: 'small muted', text: `${nms.playerNumberAdjust.length} number${nms.playerNumberAdjust.length === 1 ? '' : 's'} (like ${nms.playerNumberAdjust.slice(0, 3).map((a) => a.number).join(', ')}) get their own spacing in game, usually tighter for thin 1s. Type one in the preview to see it.` })
              : null] : null,
          !opts.console && sizeRows.length ? [h('div', { class: 'section-label', text: 'Size' }), sizeRows,
            note('Higher % should give bigger numbers in-game. Two players reported this direction, but it hasn\'t been fully confirmed yet, so check in game.', 'warn')] : null,
          h('div', { class: 'font-browser' },
            h('div', { class: 'row' }, h('div', { class: 'section-label', style: 'margin:0', text: 'Change font' }), h('div', { class: 'spacer' }), count),
            h('p', { class: 'hint', text: 'Shown in this jersey\'s number colors with each font\'s tuned spacing and size. Hover to preview it large, click to use it.' }),
            search, grid)),
        h('div', { class: 'preview-panel' },
          h('div', { class: 'row' }, h('div', { class: 'section-label', style: 'margin:0', text: 'Number preview' }), h('div', { class: 'spacer' }), numberInput),
          big, caption,
          h('div', { class: 'preview-options' },
            positions.length > 1 ? h('div', { class: 'opt' }, h('span', { text: 'Size shown' }), posSelect) : null,
            h('div', { class: 'opt' }, h('span', { text: 'Background' }),
              h('div', { class: 'row' }, bgPicker,
                teamColorChips((hex) => { state.previewBg[v.suffix] = hex; bgPicker.value = hex; refresh(); }),
                h('button', { class: 'btn small ghost', text: 'Jersey color', onclick: () => { delete state.previewBg[v.suffix]; bgPicker.value = background(); refresh(); } })))),
          h('div', { class: 'small muted', text: 'Preview settings are not saved to the team file.' }))));
  }

  function helmetCard(helmet, origHelmet, opts = {}) {
    const d = state.data;
    const shells = pickerOptions(d.catalog.helmetMaterials.shell, (s) => s.label || s.displayName, (s) => s.displayName);
    const currentShell = M.findShell(d, helmet.shellMaterial);
    const picker = searchPicker('shell', shells,
      currentShell ? currentShell.label : String(helmet.shellMaterial || '').split('/').pop(),
      'Search shell finish by school…', (shell) => {
        const res = M.applyHelmetShell(helmet, shell, d);
        if (!res.ok) { toast(res.message, 'err'); return; }
        edited(`Helmet shell → ${shell.label}`);
        toast(res.accessoryMatched ? 'Shell set, and the matching accessory finish too.' : 'Shell set. No matching accessory finish on file, so that was left as it was.', res.accessoryMatched ? 'ok' : 'warn');
        rerender();
      });
    const facemask = !opts.shellOnly && M.getFacemaskColor(helmet);
    return card('Helmet', opts.shellOnly ? 'Shell finish (matte, chrome, glossy…). The website saves any shell.' : 'Shell finish (matte, chrome, glossy…) and facemask color.',
      h('div', { class: 'section-label', text: 'Shell finish' }), picker,
      facemask ? [h('div', { class: 'section-label', text: 'Facemask' }),
        colorRow('Facemask color', null, facemask, M.getFacemaskColor(origHelmet), (hex) => M.setFacemaskColor(helmet, hex))] : null);
  }

  // ---------- console path: number fonts the website saves ----------
  const consoleMode = () => state.goal === 'website';

  // ---------- brand logo (vendor decal) ----------
  const decalPreviews = { index: null };
  const DECAL_PIECES = [['jersey', 'Jersey'], ['pants', 'Pants'], ['socks', 'Socks']];
  const DECAL_CHANNEL_NAMES = { colorR: 'main', colorG: 'second', colorB: 'third' };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const decalKey = (col) => String(col || '').split('/').pop().toLowerCase();

  // The logo drawn in the given region colors ({ R, G, B } hex), or null when
  // there is no preview for it. Vector traces are recolored per region; the
  // metallic "Diamond" art is shown as it is.
  function decalArt(decal, colors) {
    const e = decal && decalPreviews.index && decalPreviews.index[decalKey(decal.col)];
    if (!e) return null;
    if (e.type === 'vector') {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', e.viewBox);
      svg.setAttribute('class', 'decal-art');
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('transform', e.transform);
      Object.entries(e.regions).forEach(([ch, d]) => {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', colors[ch] || colors.R);
        g.appendChild(path);
      });
      svg.appendChild(g);
      return svg;
    }
    const src = `../assets/decal-previews/${e.file}`;
    if (!e.shade) return h('img', { class: 'decal-art', src, alt: '' });
    // Shaded metallic art: grayscale x the logo's main color, so the shine
    // and dark edge show in whatever color the logo is set to.
    const rgb = P.hexToRgb(colors.R) || [255, 255, 255];
    const [r, g, b] = rgb.map((c) => (c / 255).toFixed(4));
    const id = `decal-tint-${++decalArt.seq}`;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1 1');
    svg.setAttribute('preserveAspectRatio', 'none'); // stored squeezed to 110x70; drawn square again
    svg.setAttribute('class', 'decal-art');
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const matrix = document.createElementNS(SVG_NS, 'feColorMatrix');
    matrix.setAttribute('type', 'matrix');
    matrix.setAttribute('values', `${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`);
    filter.appendChild(matrix);
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.appendChild(filter);
    const image = document.createElementNS(SVG_NS, 'image');
    image.setAttribute('href', src);
    image.setAttribute('width', '1');
    image.setAttribute('height', '1');
    image.setAttribute('preserveAspectRatio', 'none');
    image.setAttribute('filter', `url(#${id})`);
    svg.append(defs, image);
    return svg;
  }
  decalArt.seq = 0;

  function brandStudio(v, origVariant) {
    const d = state.data;
    const p = state.payload;
    const pieces = DECAL_PIECES
      .map(([kind, label]) => ({ kind, label, part: M.getPart(p, v, kind), orig: M.getPart(state.original, origVariant, kind) }))
      .filter((x) => M.findVendorDecalOverlays(x.part).length);
    if (!pieces.length) return null;
    const current = M.currentDecal(p, v, d);
    const isCurrent = (decal) => !!current && current.col === decal.col;

    // Unset channels fall back to the main color so every region still draws.
    const regionColors = (piece) => {
      const c = M.getDecalColors(piece.part) || {};
      const main = c.colorR || M.getTeamColor(p, 'primary') || '#ffffff';
      return { R: main, G: c.colorG || main, B: c.colorB || main };
    };
    const pieceBg = (piece) => (M.listPartColors(piece.part).find((c) => c.group === 'Base materials') || {}).hex || '#1c3a5e';
    const stage = (decal, piece, cls) => h('div', { class: `decal-stage ${cls}`, style: `background-color:${pieceBg(piece)}` },
      decalArt(decal, regionColors(piece)) || h('span', { class: 'decal-missing', text: 'No preview' }));

    // ----- preview panel: the lead piece large, every piece small -----
    const previewBox = h('div', { class: 'decal-preview' });
    const caption = h('div', { class: 'preview-caption' });
    let hover = null;
    const drawPreview = () => {
      const decal = hover || current;
      previewBox.replaceChildren(
        stage(decal, pieces[0], 'big'),
        h('div', { class: 'decal-minis' }, pieces.map((piece) => h('div', null, stage(decal, piece, 'mini'), h('div', { class: 'small muted', text: piece.label })))));
      const e = decal && decalPreviews.index && decalPreviews.index[decalKey(decal.col)];
      const how = e && e.shade ? 'metallic, tinted with each piece\'s main logo color' : 'shown in each piece\'s logo colors';
      caption.textContent = hover
        ? `Previewing ${hover.label} (${how}). Click it to use it.`
        : decal ? `${decal.label} · ${how}.` : 'No brand logo on this uniform.';
    };

    // ----- gallery -----
    const grid = h('div', { class: 'decal-grid' });
    const drawGrid = () => grid.replaceChildren(...d.catalog.decals.map((decal) => {
      const tile = h('button', {
        class: 'decal-tile' + (isCurrent(decal) ? ' current' : ''),
        title: decal.label,
        onclick: () => {
          if (isCurrent(decal)) return;
          const results = M.applyVendorDecal(p, v, decal, d);
          edited(`Brand logo → ${decal.label}`);
          toast(results.map((r) => `${r.kind}: ${r.ok ? r.note : 'skipped (' + r.note + ')'}`).join(' · '), results.every((r) => r.ok) ? 'ok' : 'warn');
          rerender();
        },
        onmouseenter: () => { hover = decal; drawPreview(); },
        onmouseleave: () => { if (hover === decal) { hover = null; drawPreview(); } },
      }, stage(decal, pieces[0], 'thumb'), h('span', { class: 'font-tile-label', text: decal.label }),
      isCurrent(decal) ? h('span', { class: 'font-tile-tag', text: 'Current' }) : null);
      tile.search = `${decal.label} ${decal.brand || ''}`.toLowerCase();
      return tile;
    }));
    const count = h('span', { class: 'small muted' });
    const filter = () => {
      const q = state.decalQuery.trim().toLowerCase();
      let n = 0;
      [...grid.children].forEach((t) => { t.hidden = !!q && !q.split(/\s+/).every((w) => t.search.includes(w)); if (!t.hidden) n++; });
      count.textContent = `${n} of ${grid.children.length} logos`;
    };
    const search = h('input', { class: 'input', placeholder: 'Search logos (Nike, Jordan, Adidas, Under Armour…)', value: state.decalQuery, spellcheck: false });
    search.addEventListener('input', () => { state.decalQuery = search.value; filter(); });
    const redraw = () => { drawGrid(); filter(); drawPreview(); };

    // ----- logo colors, per piece -----
    // Every color area the current logo has (main, second, third), plus any
    // channel the file already sets. Unset ones can be filled in.
    const entry = current && decalPreviews.index && decalPreviews.index[decalKey(current.col)];
    const logoChannels = new Set(((entry && entry.channels) || ['R']).map((c) => `color${c}`));
    const colorRows = pieces.map((piece) => {
      const now = M.getDecalColors(piece.part) || {};
      const was = M.getDecalColors(piece.orig) || {};
      return Object.keys(DECAL_CHANNEL_NAMES).filter((ch) => now[ch] || logoChannels.has(ch)).map((ch) => {
        const name = `${piece.label} logo ${DECAL_CHANNEL_NAMES[ch]}`;
        let row = null;
        const addClear = () => {
          if (was[ch] || row.querySelector('.link-btn')) return;
          row.firstChild.appendChild(h('button', {
            class: 'link-btn', text: 'clear', title: 'Back to not set',
            onclick: () => { M.clearDecalColor(piece.part, ch); edited(`${name} cleared.`); rerender(); },
          }));
        };
        row = colorRow(name, now[ch] ? null : 'not set', now[ch], was[ch], (hex) => {
          const ok = M.setDecalColor(piece.part, ch, hex, { allowUnset: true });
          if (ok) {
            const chan = row.querySelector('.chan');
            if (chan) chan.remove();
            addClear();
            redraw();
          }
          return ok;
        });
        if (now[ch]) addClear();
        return row;
      });
    });
    const copyColors = pieces.length > 1 ? h('button', {
      class: 'btn small', text: `Use ${pieces[0].label.toLowerCase()} logo colors on ${pieces.slice(1).map((x) => x.label.toLowerCase()).join(' & ')}`,
      onclick: () => {
        const src = M.getDecalColors(pieces[0].part) || {};
        let n = 0;
        pieces.slice(1).forEach((piece) => Object.keys(DECAL_CHANNEL_NAMES).forEach((ch) => {
          if (src[ch] && M.setDecalColor(piece.part, ch, src[ch], { allowUnset: true })) n++;
        }));
        edited(`Copied ${pieces[0].label.toLowerCase()} logo colors to ${n} swatch${n === 1 ? '' : 'es'}.`);
        rerender();
      },
    }) : null;

    redraw();

    return h('section', { class: 'card brand-studio' },
      h('div', { class: 'card-head' },
        h('h2', { text: `Brand logo · ${v.label}` }),
        h('span', { class: 'small muted', text: `Current: ${current ? current.label : 'none'} · on ${pieces.map((x) => x.label.toLowerCase()).join(', ')}` })),
      h('div', { class: 'studio-layout' },
        h('div', null,
          h('div', { class: 'row' }, h('div', { class: 'section-label', style: 'margin:0', text: 'Change logo' }), h('div', { class: 'spacer' }), count),
          h('p', { class: 'hint', text: 'Swaps the maker\'s logo on the jersey, pants and socks together, with tested placement for Nike, Jordan, Under Armour and Adidas. Hover to preview, click to use.' }),
          search, grid,
          h('div', { class: 'section-label', text: 'Logo colors' }),
          colorRows,
          copyColors ? h('div', { class: 'row', style: 'margin-top:10px' }, copyColors) : null),
        h('div', { class: 'preview-panel' },
          h('div', { class: 'section-label', style: 'margin:0', text: 'Logo preview' }),
          previewBox, caption,
          h('div', { class: 'small muted', text: 'Flat preview on each piece\'s base color, not a 3D render. Placement on the uniform comes from the logo\'s tested settings.' }))));
  }

  function variantColors(v) {
    const p = state.payload;
    const set = new Map();
    M.PART_KINDS.forEach(({ kind }) => {
      const part = M.getPart(p, v, kind);
      M.listPartColors(part).forEach((c) => set.set(c.hex, (set.get(c.hex) || 0) + 1));
      const fm = kind === 'helmet' ? M.getFacemaskColor(part) : null;
      if (fm) set.set(fm, (set.get(fm) || 0) + 1);
      if (part && part.numberComp) {
        ['colorR', 'colorG', 'colorB'].forEach((ch) => {
          const hx = M.getNumberColor(part, ch);
          if (hx) set.set(hx, (set.get(hx) || 0) + 1);
        });
      }
    });
    return [...set.entries()].sort((a, b) => b[1] - a[1]);
  }

  function swapCard(v) {
    const colors = variantColors(v);
    if (!colors.length) return null;
    const target = h('input', { type: 'color', value: state.swapTo || state.swapFrom || colors[0][0] });
    target.addEventListener('input', () => { state.swapTo = target.value.toLowerCase(); });
    const chips = colors.map(([hex, count]) => h('button', {
      class: 'btn small' + (state.swapFrom === hex ? ' primary' : ''),
      title: `${count} place${count === 1 ? '' : 's'}`,
      onclick: () => { state.swapFrom = hex; state.swapTo = null; rerender(); },
    }, h('span', { class: 'chip', style: `background:${hex}` }), hex));
    return card(`Swap a color · ${v.label}`, 'Pick a color used on this uniform, choose its replacement, and every matching swatch on the uniform changes at once.',
      h('div', { class: 'row' }, chips),
      h('div', { class: 'row', style: 'margin-top:12px' },
        h('span', { class: 'muted', text: 'Replace with' }), target,
        teamColorChips((hex) => { target.value = hex; state.swapTo = hex; }),
        h('button', {
          class: 'btn primary small', text: 'Replace', disabled: !state.swapFrom, onclick: () => {
            if (target.value.toLowerCase() === state.swapFrom) { toast('Pick a different replacement color first.', 'warn'); return; }
            const n = M.replaceColorEverywhere(state.payload, v, state.swapFrom, target.value);
            edited(`Replaced ${state.swapFrom} with ${target.value} in ${n} place${n === 1 ? '' : 's'}.`);
            toast(`Updated ${n} swatch${n === 1 ? '' : 'es'} on ${v.label}.`);
            state.swapFrom = target.value.toLowerCase();
            state.swapTo = null;
            rerender();
          },
        })));
  }

  // Images uploaded on the website, per piece. Read-only here: the app never
  // changes them, and MMC downloads each one when it imports the team.
  function customLayersCard(v) {
    const keys = new Map(M.PART_KINDS.map((pk) => [v[pk.keyField], pk.label]));
    const layers = M.listCustomLayers(state.payload).filter((l) => l.slot === 'color' && keys.has(l.key));
    if (!layers.length) return null;
    const pct = (x) => `${Math.round(x * 100)}%`;
    return card(`Custom images · ${v.label}`, 'Logos and art uploaded on the Team Builder website. They are kept exactly as they are and brought into MMC with the team.',
      layers.map((l) => {
        const metal = l.rsm && typeof l.rsm.metalMask === 'number' ? l.rsm.metalMask : null;
        return h('div', { class: 'custom-layer' },
          h('div', { class: 'custom-thumb' }, l.url ? h('img', { src: l.url, alt: '', loading: 'lazy' }) : h('span', { class: 'small', text: l.embedded ? 'in save' : 'missing' })),
          h('div', { class: 'grow' },
            h('div', { text: `${keys.get(l.key)} · ${l.label}` }),
            // Save files mark an unset finish with -1 values.
            h('div', { class: 'small muted', text: l.rsm && metal !== null && metal >= 0 ? `Metal ${pct(metal)} · Smoothness ${pct(l.rsm.smoothness || 0)} · Reflectance ${pct(l.rsm.reflectance || 0)}` : 'Default finish' }),
            metal !== null && metal >= 0.5
              ? h('div', { class: 'small warn-text', text: 'Mostly metallic: it reflects its surroundings more than it shows its own colors, so previews with little lighting (like Frosty\'s) can show it as a gray shape.' })
              : null,
            l.present ? null : h('div', { class: 'small err-text', text: 'The image link is missing from this file.' })));
      }));
  }

  function partColorsCard(v, origVariant, kind, label) {
    const part = M.getPart(state.payload, v, kind);
    const orig = M.getPart(state.original, origVariant, kind);
    const colors = M.listPartColors(part);
    if (!part || !colors.length) return null;
    const groups = {};
    colors.forEach((c) => { (groups[c.group] = groups[c.group] || []).push(c); });
    return card(`${label} colors · ${v.label}`, part.name ? `Template: ${part.name}` : null,
      Object.entries(groups).map(([group, list]) => [
        h('div', { class: 'section-label', text: group }),
        list.map((c) => colorRow(c.label, list.filter((x) => x.label === c.label).length > 1 ? c.channel : null,
          c.hex, (() => { const oc = M.getDeep(orig, c.path); return oc ? M.unitToHex(oc) : null; })(),
          (hex) => M.setColorAt(part, c.path, hex))),
      ]));
  }

  // ---------- Changes ----------
  function customLayerStatus() {
    const layers = M.listCustomLayers(state.payload).filter((l) => l.slot === 'color');
    if (!layers.length) return null;
    const problems = M.checkCustomLayers(state.original, state.payload);
    return problems.length
      ? h('div', { class: 'note err', style: 'margin-bottom:16px' }, `Uploaded images need attention: ${problems.join(' ')}`)
      : h('div', { class: 'note', style: 'margin-bottom:16px' }, `All ${layers.length} custom image layers are kept, and every uploaded image link is intact.`);
  }

  function renderChanges() {
    const list = changes();
    const reportText = () => [`Changes to ${M.teamTitle(state.payload)}`, '', ...list.map((c) => `${c.label}: ${c.before} -> ${c.after}`)].join('\n');
    const cell = (value, cls) => h('td', { class: `v ${cls}` },
      /^#[0-9a-f]{6}$/i.test(value) ? h('span', { class: 'chip', style: `background:${value}` }) : null, value);
    return h('div', null,
      viewHead('Changes', `${list.length} change${list.length === 1 ? '' : 's'} compared to the team as it was loaded.`,
        h('button', { class: 'btn', text: 'Save report…', disabled: !list.length || !api, onclick: async () => {
          const r = await api.saveReport({ text: reportText(), suggestedName: M.teamTitle(state.payload) });
          if (r && r.path) toast(`Report saved to ${r.path}`);
        } }),
        h('button', { class: 'btn danger', text: 'Undo all changes', disabled: !list.length, onclick: () => {
          if (!confirm('Undo every change and go back to the team as it was loaded?')) return;
          state.payload = M.clone(state.original);
          edited('All changes undone.');
          rerender();
        } })),
      customLayerStatus(),
      list.length
        ? h('div', { class: 'card' }, h('table', { class: 'changes' },
          h('thead', null, h('tr', null, h('th', { text: 'What' }), h('th', { text: 'Before' }), h('th', { text: 'After' }))),
          h('tbody', null, list.map((c) => h('tr', null, h('td', { text: c.label }), cell(c.before, ''), cell(c.after, 'after'))))))
        : note('No changes yet. Edits you make on the Team and Uniforms pages show up here.'));
  }

  // ---------- Raw JSON ----------
  function renderRaw() {
    const area = h('textarea', { class: 'raw', spellcheck: false, readOnly: !state.rawEditing });
    area.value = JSON.stringify(state.payload, null, 2);
    return h('div', null,
      viewHead('Raw JSON', state.rawEditing ? 'Editing raw JSON. Apply to check it and load it into the editor.' : 'The exact data that gets saved. Read-only unless you turn on editing.',
        h('button', { class: 'btn', text: 'Copy', onclick: () => { navigator.clipboard.writeText(M.serialize(state.payload)); toast('Copied to clipboard.'); } }),
        state.rawEditing
          ? [h('button', { class: 'btn', text: 'Cancel', onclick: () => { state.rawEditing = false; rerender(); } }),
            h('button', { class: 'btn primary', text: 'Apply', onclick: () => {
              try {
                state.payload = M.parseTeamJson(area.value);
                state.rawEditing = false;
                edited('Raw JSON applied.');
                rerender();
              } catch (err) { toast('Not applied: ' + err.message, 'err'); }
            } })]
          : h('button', { class: 'btn', text: 'Edit raw JSON', onclick: () => { state.rawEditing = true; rerender(); } })),
      state.rawEditing ? note('Advanced: a wrong edit here can make the team fail to import. The Changes page shows exactly what you changed.', 'warn') : null,
      area);
  }

  // ---------- actions ----------
  function confirmReplace() {
    if (!state.payload || M.serialize(state.payload) === state.savedText) return true;
    return confirm(`You have unsaved changes to ${M.teamTitle(state.payload)}. Load another team anyway?`);
  }

  async function signIn() {
    if (!api) return toast('Team Builder sign-in only works inside the desktop app.', 'err');
    await api.openSignIn();
    setStatus('Team Builder window open. Sign in, open your team and click Edit.');
  }

  async function openFile(opts) {
    if (!api) return toast('Opening files only works inside the desktop app.', 'err');
    if (!confirmReplace()) return;
    try {
      const f = await api.openFile(opts && opts.saveFile ? { saveFile: true } : {});
      if (!f) return;
      if (f.save) {
        if (loadPayload(f.text, { kind: 'tbsave', path: f.path, name: f.name, save: f.save })) {
          toast(`Opened ${f.name}. A verified backup was saved first.${f.save.knownLayout ? '' : ' This save has an unusual layout, so check the result in game.'}`);
        }
        return;
      }
      loadPayload(f.text, { kind: 'file', path: f.path, name: f.name });
    } catch (err) { toast(err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'err'); }
  }

  const openSaveFile = () => openFile({ saveFile: true });

  async function openCapture(id) {
    if (!confirmReplace()) return;
    try {
      const c = await api.loadCapture(id);
      const known = state.captures.find((x) => x.id === c.id);
      loadPayload(c.text, { kind: 'capture', path: c.path, name: c.name, id: c.id, url: known && known.url });
    } catch (err) { toast(err.message, 'err'); }
  }

  async function saveTbFile() {
    const text = M.serialize(state.payload);
    const r = await api.saveTbFile({ id: state.source.save.id, text, suggestedName: `${state.source.name} edited` });
    if (!r) return;
    if (r.error) {
      toast(r.problems && r.problems.length ? `${r.error} ${r.problems.slice(0, 3).join(' ')}${r.problems.length > 3 ? ` …and ${r.problems.length - 3} more.` : ''}` : r.error, 'err');
      return;
    }
    state.savedText = text;
    edited(`Saved to ${r.path}`);
    toast(`Saved ${r.changed} change${r.changed === 1 ? '' : 's'} to ${r.path}. Your original save is untouched.`);
  }

  async function save() {
    if (!state.payload || !api) return;
    if (state.source && state.source.kind === 'tbsave') { await saveTbFile(); return; }
    const problems = M.checkCustomLayers(state.original, state.payload);
    if (problems.length && !confirm(`Your uploaded images don't all match the team as it was loaded:\n\n• ${problems.slice(0, 8).join('\n• ')}${problems.length > 8 ? `\n…and ${problems.length - 8} more` : ''}\n\nThese layers may show up blank or wrong after the MMC import. Save anyway?`)) return;
    const text = M.serialize(state.payload);
    const ti = M.getDeep(state.payload, ['teamData', 'teamInfos']) || {};
    const r = await api.saveFile({
      text,
      suggestedName: [ti.TEAM_NAME, ti.TEAM_NICKNAME, 'edited'].filter(Boolean).join(' '),
      protectedPaths: state.source && state.source.path ? [state.source.path] : [],
    });
    if (!r) return;
    if (r.error) { toast(r.error, 'err'); return; }
    state.savedText = text;
    edited(`Saved to ${r.path}`);
    toast(`Saved. Import ${r.path} into the MMC editor to build your mod.`);
  }

  // ---------- sending to the Team Builder website ----------
  function modal(title, ...body) {
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', { text: title }), body);
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } }, box);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    return { box, close };
  }

  async function sendToWebsite() {
    if (!state.payload || !api) return;
    if (state.source.kind === 'tbsave') { toast('A TEAMBUILDER save can\'t be sent to the website. Open the team from Team Builder or a .json instead.', 'err'); return; }
    const refused = M.consoleProblems(state.original, state.payload, state.data);
    if (refused.length) {
      const m = modal('The website won\'t save these changes',
        h('p', { class: 'hint', text: 'Team Builder refuses to save a team with a brand logo it didn\'t have or a number font that isn\'t on its list. Put these back first (the Changes view lists everything you changed), or use the Frosty / MMC path for them.' }),
        h('ul', { class: 'problem-list' }, refused.map((x) => h('li', { text: x }))),
        h('div', { class: 'row modal-actions' },
          h('button', { class: 'btn', text: 'Close', onclick: () => m.close() }),
          h('button', { class: 'btn primary', text: 'Show my changes', onclick: () => { m.close(); show('changes'); } })));
      return;
    }
    const problems = M.checkCustomLayers(state.original, state.payload);
    if (problems.length && !confirm(`Your uploaded images don't all match the team as it was loaded:\n\n• ${problems.slice(0, 8).join('\n• ')}${problems.length > 8 ? `\n…and ${problems.length - 8} more` : ''}\n\nThese layers may show up blank or wrong on the website. Send anyway?`)) return;
    state.captures = await api.listCaptures();

    if (!state.captures.length) {
      const m = modal('Open the team on the website first',
        h('p', { class: 'hint', text: 'The app sends your edits into a team you have open on the Team Builder website, so it needs to know which one. Open Team Builder, sign in, open the team you want to replace and click Edit. Then click Send again.' }),
        h('div', { class: 'row modal-actions' },
          h('button', { class: 'btn', text: 'Cancel', onclick: () => m.close() }),
          h('button', { class: 'btn primary', text: 'Open Team Builder', onclick: () => { m.close(); signIn(); } })));
      return;
    }

    // Which website team gets these edits: the one this team came from, unless the user picks another.
    const own = fromWebsite() && state.captures.find((c) => c.id === state.source.id || (state.source.url && c.url === state.source.url));
    let pick = own || state.captures[0];
    const options = state.captures.map((c) => h('label', { class: 'target-option' },
      h('input', { type: 'radio', name: 'sendTarget', checked: c === pick, onchange: () => { pick = c; } }),
      h('span', null, h('b', { text: c.teamName }), h('span', { class: 'muted small', text: c === own ? '  · where this team came from' : `  · opened ${new Date(c.time).toLocaleTimeString()}` }))));
    const m = modal(`Send ${M.teamTitle(state.payload)} to Team Builder`,
      h('p', { class: 'hint', text: 'The Team Builder window reloads the team you pick below with your edits in it. Nothing changes on EA\'s side until you click Save on the website.' }),
      h('div', { class: 'section-label', text: 'Replace this website team' }),
      h('div', { class: 'target-list' }, options),
      own ? null : note('This team didn\'t come from the website this session. Whatever is in the team you pick is replaced when you save it there (its original is still in the captures folder).', 'warn'),
      h('div', { class: 'row modal-actions' },
        h('button', { class: 'btn', text: 'Cancel', onclick: () => m.close() }),
        h('button', {
          class: 'btn primary', text: 'Send to Team Builder',
          onclick: async () => {
            m.close();
            const text = M.serialize(state.payload);
            try {
              const r = await api.injectTeam({ captureId: pick.id, url: pick.url, text });
              if (r.error) { toast(r.error, 'err'); return; }
              state.sentText = text;
              updateInject(r);
              setStatus(`Sending to Team Builder: ${pick.teamName}. The Team Builder window is reloading it.`);
            } catch (err) { toast(err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'err'); }
          },
        })));
  }

  async function stopSending() {
    updateInject(await api.stopInject());
    toast('Stopped sending. Team Builder shows whatever is saved on EA\'s side the next time the team loads.');
  }

  function updateInject(next) {
    const before = state.inject;
    state.inject = next || { active: false };
    if (next && next.error) toast(next.error, 'err');
    if (next && next.active && next.hits > (before.active ? before.hits || 0 : 0)) {
      toast(`Team Builder loaded your edited ${next.teamName}. Check it there, then click Save on the website to keep it.`, 'ok',
        { label: 'Show Team Builder', run: signIn });
      setStatus('Team Builder has your edits. Click Save on the website to keep them.');
    }
    if (!state.inject.active) state.sentText = null;
    if (state.payload) refreshChrome(); else renderInjectBar();
    if (state.view === 'home') rerender();
  }

  function renderInjectBar() {
    const bar = $('injectBar');
    const s = state.inject;
    bar.hidden = !s.active;
    if (!s.active) { bar.replaceChildren(); bar.dataset.sig = ''; return; }
    // Rebuild only when something shown changes: a click that blurs a text box
    // commits its edit, and replacing the buttons then would swallow the click.
    const sig = JSON.stringify([s.teamName, s.hits > 0, unsentEdits()]);
    if (bar.dataset.sig === sig) return;
    bar.dataset.sig = sig;
    const msg = s.hits > 0
      ? (unsentEdits()
        ? `Team Builder is showing ${s.teamName} as you last sent it. You've edited since then.`
        : `Team Builder is showing your edited ${s.teamName}. Click Save on the website to keep it.`)
      : `Sending to ${s.teamName}… waiting for the Team Builder window to load it.`;
    bar.replaceChildren(...[
      h('span', { class: 'inject-dot' + (s.hits > 0 ? ' live' : '') }),
      h('span', { class: 'grow', text: msg }),
      unsentEdits() ? h('button', { class: 'btn small primary', text: 'Send latest edits', onclick: sendToWebsite }) : null,
      h('button', { class: 'btn small', text: 'Show Team Builder', onclick: signIn }),
      h('button', { class: 'btn small ghost', text: 'Stop sending', onclick: stopSending }),
    ].filter(Boolean));
  }

  // ---------- Design Studio (RBNBNKS' TB WZRD, served from tbstudio://app/) ----------
  const STUDIO_ORIGIN = 'tbstudio://app';
  const STUDIO_TOOLS = [
    { id: 'wordmarks', label: 'Wordmarks', url: 'tbstudio://app/studio.html', blurb: 'Make wordmarks and artwork for Team Builder, then download them as PNG to upload on the website.', credit: 'Studio by RBNBNKS (TB WZRD V1)' },
    { id: 'masks', label: 'Masks & stripes', url: 'tbstudio://app/mask-studio.html', blurb: 'Fill collar, chest and helmet-stripe masks with colors, generated patterns or your own images, then download the PNG.', credit: 'Masks from RBNBNKS (TB WZRD V1)' },
  ];
  // Pure red / green / blue are the channels Team Builder recolors with a
  // layer's main, second and third colors.
  const STUDIO_TINTS = [
    { hex: '#FF0000', label: 'Red', note: 'main color on the website' },
    { hex: '#00FF00', label: 'Green', note: 'second color on the website' },
    { hex: '#0000FF', label: 'Blue', note: 'third color on the website' },
    { hex: '#FFFFFF', label: 'White', note: 'stays white' },
    { hex: '#000000', label: 'Black', note: 'stays black' },
  ];
  let studioFrame = null; // the visible tool's frame
  const studioFrames = {};
  let studioTool = 'wordmarks';
  const studioBar = { target: null, team: null, tabs: null, blurb: null, credit: null, body: null };

  const studioPost = (msg) => { if (studioFrame && studioFrame.contentWindow) studioFrame.contentWindow.postMessage(msg, STUDIO_ORIGIN); };
  const studioPostAll = (msg) => Object.values(studioFrames).forEach((f) => f.contentWindow && f.contentWindow.postMessage(msg, STUDIO_ORIGIN));

  function showStudioTool(id) {
    studioTool = id;
    const tool = STUDIO_TOOLS.find((t) => t.id === id);
    if (!studioFrames[id]) {
      studioFrames[id] = h('iframe', { class: 'studio-frame', src: tool.url, title: `Design Studio: ${tool.label}` });
      studioBar.body.appendChild(studioFrames[id]);
    }
    Object.entries(studioFrames).forEach(([k, f]) => { f.hidden = k !== id; });
    studioFrame = studioFrames[id];
    studioBar.tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
    studioBar.blurb.textContent = tool.blurb;
    studioBar.credit.textContent = tool.credit;
    studioBar.target.textContent = id === 'wordmarks' ? 'Fill' : 'the last color field you used';
  }
  const studioChip = (hex, label, title) => h('button', {
    class: 'studio-chip', title, 'aria-label': title, style: `--c:${hex}`,
    onclick: () => studioPost({ type: 'tb-studio:apply', hex }),
  }, h('span', { class: 'studio-dot' }), label);

  function openStudio() {
    const host = $('studioHost');
    if (!studioBar.body) {
      studioBar.target = h('b', { text: 'Fill' });
      studioBar.team = h('div', { class: 'studio-chips' });
      studioBar.blurb = h('p');
      studioBar.credit = h('span', { class: 'studio-credit' });
      studioBar.body = h('div', { class: 'studio-body' });
      studioBar.tabs = h('div', { class: 'tabs studio-tabs' }, STUDIO_TOOLS.map((t) => h('button', {
        class: 'tab', 'data-tool': t.id, text: t.label, onclick: () => { showStudioTool(t.id); sendStudio(); },
      })));
      host.replaceChildren(
        h('div', { class: 'studio-head' },
          h('div', { class: 'studio-title' },
            h('div', { class: 'studio-title-row' }, h('h1', { text: 'Design Studio' }), studioBar.tabs),
            studioBar.blurb),
          studioBar.credit),
        h('div', { class: 'studio-bar' },
          h('div', { class: 'studio-chips' },
            h('span', { class: 'studio-bar-label', text: 'Website tint' }),
            STUDIO_TINTS.map((t) => studioChip(t.hex, t.label, `${t.label}: ${t.note}`))),
          studioBar.team,
          h('span', { class: 'studio-target' }, 'Click a color to use it for ', studioBar.target),
          h('span', { class: 'studio-help', title: 'Draw art for Team Builder in pure red, green and blue: the website recolors those areas with the layer\'s main, second and third colors. Use team colors when you want the PNG in its final colors.', text: 'How tint colors work' })),
        studioBar.body);
      showStudioTool(studioTool);
    }
    sendStudio();
  }

  function studioTeam() {
    if (!state.payload) return null;
    const colors = M.TEAM_COLOR_SLOTS.map((sl) => ({ label: sl.label, hex: M.getTeamColor(state.payload, sl.key) })).filter((c) => c.hex);
    return { name: M.teamTitle(state.payload), colors };
  }

  function sendStudio() {
    if (!studioBar.body) return;
    const t = studioTeam();
    studioBar.team.replaceChildren(...(t && t.colors.length
      ? [h('span', { class: 'studio-bar-label', text: t.name }), ...t.colors.map((c) => studioChip(c.hex, c.label, `${c.label} ${c.hex}`))]
      : [h('span', { class: 'studio-bar-label muted', text: 'Open a team to get its colors here' })]));
    const css = getComputedStyle(document.documentElement);
    const v = (n) => css.getPropertyValue(n).trim();
    studioPostAll({ type: 'tb-studio:theme', vars: { '--tb-bg': v('--bg'), '--tb-card': v('--card'), '--tb-line': v('--line'), '--tb-text': v('--text'), '--tb-muted': v('--muted'), '--tb-accent': v('--accent'), '--tb-on-accent': v('--on-accent') } });
  }

  window.addEventListener('message', (e) => {
    const from = Object.values(studioFrames).find((f) => f.contentWindow === e.source);
    if (!from || !e.data) return;
    if (e.data.type === 'tb-studio:ready') sendStudio();
    if (e.data.type === 'tb-studio:target' && typeof e.data.name === 'string' && from === studioFrame) studioBar.target.textContent = e.data.name.slice(0, 40);
  });

  // ---------- color theme ----------
  const THEMES = [
    { id: 'crimson', name: 'Crimson', swatch: '#e11d48' },
    { id: 'midnight-blue', name: 'Midnight Blue', swatch: '#3b82f6' },
    { id: 'ice-blue', name: 'Ice Blue', swatch: '#38bdf8' },
    { id: 'navy-red', name: 'Navy & Red', swatch: '#d62839' },
    { id: 'jcothron2', name: 'Orange & Navy', swatch: '#ff850b', credit: 'The original Studio colors, a tribute to JCothron2.' },
  ];

  function renderThemePicker() {
    const current = document.documentElement.getAttribute('data-theme') || 'crimson';
    const setTheme = (id) => {
      document.documentElement.setAttribute('data-theme', id);
      if (typeof sendStudio === 'function') setTimeout(sendStudio, 0);
      try { localStorage.setItem('tb-theme', id); } catch { /* not saved; still applied */ }
      renderThemePicker();
    };
    const select = h('select', { 'aria-label': 'Color theme', onchange: (e) => setTheme(e.target.value) },
      THEMES.map((t) => h('option', { value: t.id, text: t.id === 'crimson' ? `${t.name} (default)` : t.name })));
    select.value = current;
    const theme = THEMES.find((t) => t.id === current);
    $('themePicker').replaceChildren(...[
      h('label', { text: 'Theme' }),
      select,
      h('div', { class: 'theme-swatches' }, THEMES.map((t) => h('button', {
        class: 'theme-swatch' + (t.id === current ? ' active' : ''), title: t.name, 'aria-label': `${t.name} theme`,
        style: `background:${t.swatch}`, onclick: () => setTheme(t.id),
      }))),
      theme && theme.credit ? h('div', { class: 'theme-credit', text: theme.credit }) : null,
    ].filter(Boolean));
  }
  renderThemePicker();

  // ---------- wiring ----------
  document.querySelectorAll('.sidenav button[data-view]').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
  $('btnSignIn').addEventListener('click', signIn);
  $('btnOpen').addEventListener('click', openFile);
  $('btnSave').addEventListener('click', save);
  $('btnSend').addEventListener('click', sendToWebsite);
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
    if (e.key.toLowerCase() === 'o') { e.preventDefault(); openFile(); }
  });

  async function init() {
    if (!api) {
      show('home');
      content.prepend(note('The desktop bridge is missing. Start this with "npm start" so sign-in, open and save work.', 'err'));
      return;
    }
    state.data = JSON.parse(await api.loadData());
    try {
      previews.index = JSON.parse(await api.numberPreviewIndex());
    } catch {
      previews.index = {}; // previews are a nice-to-have; editing works without them
    }
    try {
      decalPreviews.index = JSON.parse(await api.decalPreviewIndex());
    } catch {
      decalPreviews.index = {};
    }
    state.captures = await api.listCaptures();
    api.onCaptured((c) => {
      state.captures = [c, ...state.captures.filter((x) => x.id !== c.id && x.url !== c.url)];
      if (!state.payload) { openCapture(c.id); toast(`Grabbed ${c.teamName} from Team Builder.`); return; }
      toast(`Grabbed ${c.teamName} from Team Builder.`, 'ok', { label: 'Edit it now', run: () => openCapture(c.id) });
      if (state.view === 'home') rerender();
    });
    api.onCaptureError((err) => toast(`Couldn't grab the team: ${err.message}`, 'err'));
    api.onInjectStatus(updateInject);
    applyModeChrome();
    state.inject = await api.injectStatus();
    show('home');
  }

  init().catch((err) => toast(err.message, 'err'));
})();

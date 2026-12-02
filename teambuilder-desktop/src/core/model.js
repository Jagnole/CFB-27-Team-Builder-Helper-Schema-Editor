// Pure editing logic for a Team Builder team JSON (the same file the website
// loads as nonce-primary.json and MMC imports). No DOM, no Electron -- runs in
// the renderer and under `node --test`.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TBModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PARTS_PATH = ['teamData', 'frostbiteData', 'uniformParts'];
  const PART_KINDS = [
    { kind: 'helmet', plural: 'helmets', keyField: 'helmetKey', label: 'Helmet' },
    { kind: 'jersey', plural: 'jerseys', keyField: 'jerseyKey', label: 'Jersey' },
    { kind: 'pants', plural: 'pants', keyField: 'pantsKey', label: 'Pants' },
    { kind: 'socks', plural: 'socks', keyField: 'socksKey', label: 'Socks' },
  ];
  const NUMBER_SPACING_PATH = ['numberMaterialSettings', 'offsetScaleSpacing', 'numberSpacing', 'x'];
  // More negative = digits closer together. In-game jerseys use -0.65 to -0.157,
  // so the range covers all of them with a little room either side.
  const NUMBER_SPACING_MIN = -0.7;
  const NUMBER_SPACING_MAX = -0.15;
  const NUMBER_SIZE_MIN = 50;
  const NUMBER_SIZE_MAX = 150;
  const NUMBER_OFFSET_SCALE_FIELDS = [
    'chestNumberOffsetScale', 'backNumberOffsetScale', 'shoulderNumberOffsetScale', 'sleeveNumberOffsetScale',
  ];

  const TEAM_FIELDS = [
    { key: 'TEAM_NAME', label: 'School name', metadataKey: 'teamDisplayName' },
    { key: 'TEAM_NICKNAME', label: 'Nickname', metadataKey: 'teamNickname' },
    { key: 'TEAM_SHORTNAME', label: 'Abbreviation', maxLength: 5 },
    { key: 'CITY_NAME', label: 'City' },
    { key: 'CITY_STATE', label: 'State' },
    { key: 'STADIUM_NAME', label: 'Stadium name' },
    { key: 'YEAR_FOUNDED', label: 'Year founded', metadataKey: 'yearFounded', numeric: true },
  ];

  const TEAM_COLOR_SLOTS = [
    { key: 'primary', label: 'Primary', suffix: '' },
    { key: 'secondary', label: 'Secondary', suffix: '2' },
    { key: 'tertiary', label: 'Tertiary', suffix: '3' },
  ];

  const PALETTE_SLOTS = ['primaryColor', 'secondaryColor', 'tertiaryColor', 'quaternaryColor'];

  // ---------- basics ----------
  function getDeep(obj, path) {
    let cur = obj;
    for (const p of path) {
      if (cur == null) return undefined;
      cur = cur[p];
    }
    return cur;
  }

  // Never creates missing intermediate nodes: writing into structure the
  // website didn't produce is exactly how a file ends up importing wrong.
  // Replaces an existing value. Never adds fields: a team file only gets the
  // keys it already has, and a TEAMBUILDER save file can't take new ones.
  function setDeep(obj, path, value) {
    let cur = obj;
    for (let i = 0; i < path.length - 1; i++) {
      if (cur[path[i]] == null || typeof cur[path[i]] !== 'object') return false;
      cur = cur[path[i]];
    }
    if (!(path[path.length - 1] in cur)) return false;
    cur[path[path.length - 1]] = value;
    return true;
  }

  const clone = (v) => JSON.parse(JSON.stringify(v));

  function parseTeamJson(text) {
    const payload = JSON.parse(text);
    if (!payload || typeof payload !== 'object' || !payload.teamData) {
      throw new Error('This is not a Team Builder team file (no "teamData" section).');
    }
    return payload;
  }

  // Compact, matching the website's own single-line format.
  const serialize = (payload) => JSON.stringify(payload);

  function teamTitle(payload) {
    const ti = getDeep(payload, ['teamData', 'teamInfos']) || {};
    return [ti.TEAM_NAME, ti.TEAM_NICKNAME].filter(Boolean).join(' ') || 'Unnamed team';
  }

  // ---------- colors ----------
  const clamp01 = (n) => Math.max(0, Math.min(1, n));

  function unitToHex(c) {
    if (!c || typeof c.r !== 'number') return null;
    const h = (n) => Math.round(clamp01(n) * 255).toString(16).padStart(2, '0');
    return '#' + h(c.r) + h(c.g) + h(c.b);
  }

  function hexToUnit(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return null;
    const n = parseInt(hex.slice(1), 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
  }

  function hexToBytes(hex) {
    const u = hexToUnit(hex);
    return u ? { r: Math.round(u.r * 255), g: Math.round(u.g * 255), b: Math.round(u.b * 255) } : null;
  }

  function bytesToHex(r, g, b) {
    const vals = [r, g, b].map(Number);
    if (vals.some((v) => !Number.isFinite(v))) return null;
    return '#' + vals.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }

  // ---------- team identity ----------
  function getTeamField(payload, key) {
    const v = getDeep(payload, ['teamData', 'teamInfos', key]);
    return v == null ? '' : String(v);
  }

  function setTeamField(payload, key, value) {
    const field = TEAM_FIELDS.find((f) => f.key === key);
    if (!field) throw new Error('Unknown team field ' + key);
    const infos = getDeep(payload, ['teamData', 'teamInfos']);
    if (!infos) return false;
    let v = String(value);
    if (field.maxLength) v = v.slice(0, field.maxLength);
    infos[key] = v;
    // Display metadata sits at the file root in real team files and saves
    // (older captures had it under teamData). Keep each value's type: saves
    // store metadata as text, the website JSON stores yearFounded as a number.
    [getDeep(payload, ['metadata']), getDeep(payload, ['teamData', 'metadata'])].forEach((meta) => {
      if (!field.metadataKey || !meta || !(field.metadataKey in meta)) return;
      const n = Number(v);
      meta[field.metadataKey] = typeof meta[field.metadataKey] === 'number' && v !== '' && Number.isFinite(n) ? n : v;
    });
    return true;
  }

  function getTeamColor(payload, slotKey) {
    const slot = TEAM_COLOR_SLOTS.find((s) => s.key === slotKey);
    const ti = getDeep(payload, ['teamData', 'teamInfos']) || {};
    return bytesToHex(
      ti['TEAM_BACKGROUNDCOLORR' + slot.suffix],
      ti['TEAM_BACKGROUNDCOLORG' + slot.suffix],
      ti['TEAM_BACKGROUNDCOLORB' + slot.suffix],
    );
  }

  function setTeamColor(payload, slotKey, hex) {
    const slot = TEAM_COLOR_SLOTS.find((s) => s.key === slotKey);
    const b = hexToBytes(hex);
    const ti = getDeep(payload, ['teamData', 'teamInfos']);
    if (!slot || !b || !ti) return false;
    ti['TEAM_BACKGROUNDCOLORR' + slot.suffix] = String(b.r);
    ti['TEAM_BACKGROUNDCOLORG' + slot.suffix] = String(b.g);
    ti['TEAM_BACKGROUNDCOLORB' + slot.suffix] = String(b.b);
    return true;
  }

  function paletteColorPath(paletteKey, slot) {
    return ['teamData', 'frostbiteData', 'teamVisuals', paletteKey, slot, 'colorChannels'];
  }

  function getPaletteColor(payload, paletteKey, slot) {
    const c = getDeep(payload, paletteColorPath(paletteKey, slot));
    return c ? unitToHex({ r: c.x, g: c.y, b: c.z }) : null;
  }

  function setPaletteColor(payload, paletteKey, slot, hex) {
    const u = hexToUnit(hex);
    const c = getDeep(payload, paletteColorPath(paletteKey, slot));
    if (!u || !c) return false;
    c.x = u.r; c.y = u.g; c.z = u.b;
    return true;
  }

  // ---------- uniform variants ----------
  function deriveVariants(payload) {
    const groups = {};
    const suffixOf = (key, kind) => {
      const m = key.match(new RegExp('-(.+)-' + kind + '$', 'i'));
      return m ? m[1] : null;
    };
    const order = [];
    PART_KINDS.forEach(({ kind, plural, keyField }) => {
      const parts = getDeep(payload, [...PARTS_PATH, plural]) || {};
      Object.keys(parts).forEach((k) => {
        const s = suffixOf(k, kind);
        if (!s) return;
        if (!groups[s]) { groups[s] = { suffix: s }; order.push(s); }
        groups[s][keyField] = k;
      });
    });
    const displayNames = (getDeep(payload, ['teamData', 'frostbiteData', 'teamVisuals', 'uniforms']) || [])
      .map((u) => u.displayName).filter(Boolean);
    return order.map((s) => {
      const nice = displayNames.find((d) => d.replace(/\s+/g, '').toLowerCase() === s.toLowerCase());
      const fallback = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
      return { label: nice || fallback, ...groups[s] };
    });
  }

  function getPart(payload, variant, kind) {
    const pk = PART_KINDS.find((p) => p.kind === kind);
    const key = variant && variant[pk.keyField];
    return key ? getDeep(payload, [...PARTS_PATH, pk.plural, key]) : null;
  }

  function partPath(variant, kind) {
    const pk = PART_KINDS.find((p) => p.kind === kind);
    const key = variant && variant[pk.keyField];
    return key ? [...PARTS_PATH, pk.plural, key] : null;
  }

  // ---------- jersey number font ----------
  const isUsableFontPath = (p) => !!p && !/\/(numbers|name_fonts)\/?$/i.test(p) && !/_name_array$/i.test(p);
  const stripCompSegment = (p) => p.replace('/uniforms/comp/', '/uniforms/');

  // Adds the fonts from src/data/extra-fonts.json to the catalog data (fonts
  // that arrived after the extension v0.76 catalog). Existing paths win.
  function mergeExtraFonts(data, extra) {
    if (!extra) return data;
    const jersey = data.catalog.numberFonts.jersey;
    const known = new Set(listNumberFonts(data).map((f) => stripCompSegment(f.path).toLowerCase()));
    (extra.fonts || []).forEach((f) => {
      if (!f || !f.path || known.has(stripCompSegment(f.path).toLowerCase())) return;
      jersey.push({ displayName: f.displayName, path: f.path, label: f.label });
      known.add(stripCompSegment(f.path).toLowerCase());
    });
    jersey.sort((a, b) => String(a.label || a.displayName).localeCompare(String(b.label || b.displayName)));
    Object.entries(extra.layoutProfiles || {}).forEach(([k, v]) => { if (!data.numberLayoutProfiles[k]) data.numberLayoutProfiles[k] = v; });
    Object.entries(extra.tintChannels || {}).forEach(([k, v]) => { if (!data.numberFontTintChannels[k]) data.numberFontTintChannels[k] = v; });
    return data;
  }

  function listNumberFonts(data) {
    const nf = data.catalog.numberFonts;
    return [...nf.jersey, ...(nf.alts || [])].filter((e) => isUsableFontPath(e.path));
  }

  function currentNumberFontPath(part) {
    return getDeep(part, ['numberComp', 'overlays', 0, 'textures', 'color', 'textureId']) ||
      getDeep(part, ['numberComp', 'arrayTexture', 'textureId']) || '';
  }

  function findFontByPath(data, path) {
    const norm = stripCompSegment(String(path || '')).toLowerCase();
    return listNumberFonts(data).find((f) => stripCompSegment(f.path).toLowerCase() === norm) || null;
  }

  // opts.fixedLists: the file can't add or remove list entries (TEAMBUILDER
  // save files), so per-number spacing is updated in place.
  function applyNumberFont(part, font, data, opts = {}) {
    const path = stripCompSegment(font.path);
    const okA = setDeep(part, ['numberComp', 'arrayTexture', 'textureId'], path);
    const okO = setDeep(part, ['numberComp', 'overlays', 0, 'textures', 'color', 'textureId'], path);
    if (!okA || !okO) return { ok: false, message: 'This jersey has no number layer to change.' };
    const applied = [];
    const profile = data.numberLayoutProfiles[font.displayName];
    if (profile) {
      if (profile.numberSpacing !== undefined && setDeep(part, NUMBER_SPACING_PATH, profile.numberSpacing)) {
        applied.push('spacing');
      }
      NUMBER_OFFSET_SCALE_FIELDS.forEach((f) => {
        if (profile[f] && setDeep(part, ['numberMaterialSettings', 'offsetScaleSpacing', f], clone(profile[f]))) {
          applied.push(f.replace('NumberOffsetScale', ' placement'));
        }
      });
      const list = getDeep(part, ['numberMaterialSettings', 'playerNumberAdjust']);
      const inPlace = Array.isArray(list) && (opts.fixedLists || isFullNumberList(list));
      if (inPlace && (profile.playerNumberAdjust || typeof profile.numberSpacing === 'number')) {
        // Update the numbers the list already has (save files can't add entries;
        // most hold all of 10-99): the font's own width where it has one, else
        // its base spacing.
        const own = new Map((profile.playerNumberAdjust || []).map((a) => [a.number, a.width]));
        const base = typeof profile.numberSpacing === 'number' ? profile.numberSpacing : getNumberSpacing(part);
        list.forEach((e) => { if (e && typeof e.width === 'number') e.width = own.has(e.number) ? own.get(e.number) : base; });
        const listed = new Set(list.map((e) => e && e.number));
        const left = [...own.keys()].filter((n) => !listed.has(n));
        applied.push(left.length ? `per-number kerning (${left.length} of the font's numbers aren't in this file's list and use the base spacing)` : 'per-number kerning');
      } else if (profile.playerNumberAdjust &&
          setDeep(part, ['numberMaterialSettings', 'playerNumberAdjust'], clone(profile.playerNumberAdjust))) {
        applied.push('per-number kerning');
      }
      if (profile.numberSpacingOverrides &&
          setDeep(part, ['numberMaterialSettings', 'offsetScaleSpacing', 'numberSpacingOverrides'], clone(profile.numberSpacingOverrides))) {
        applied.push('spacing overrides');
      }
    }
    return { ok: true, profileApplied: applied };
  }

  // ---------- number colors ----------
  function numberColorChannels(part, data) {
    const overlay = getDeep(part, ['numberComp', 'overlays', 0]);
    if (!overlay || !overlay.tint) return { channels: [], confirmed: false };
    const key = String(currentNumberFontPath(part)).toLowerCase();
    const known = data.numberFontTintChannels[key] || data.numberFontTintChannels[stripCompSegment(key)];
    if (known) return { channels: known.channels, confirmed: true };
    return { channels: ['colorR', 'colorG', 'colorB'].filter((c) => c in overlay.tint), confirmed: false };
  }

  function getNumberColor(part, channel) {
    return unitToHex(getDeep(part, ['numberComp', 'overlays', 0, 'tint', channel]));
  }

  function setNumberColor(part, channel, hex) {
    const u = hexToUnit(hex);
    const tint = getDeep(part, ['numberComp', 'overlays', 0, 'tint']);
    // Only channels the tint has (team JSON lists unset ones as null; a save
    // file leaves them out, and a new field can't be added to a save file).
    if (!u || !tint || !(channel in tint)) return false;
    tint[channel] = u;
    // Team files store the mode as numeric `tintMode` (0 = tint with these
    // values, as on every tinted layer). Earlier versions of this app (and
    // extension v0.76) added a stray string `TintMode`; drop it when seen.
    delete tint.TintMode;
    return true;
  }

  // ---------- number spacing / size ----------
  function getNumberSpacing(part) {
    const v = getDeep(part, NUMBER_SPACING_PATH);
    return typeof v === 'number' ? v : null;
  }

  // A width for (nearly) every two-digit number, as TEAMBUILDER save files keep
  // them, rather than the website JSON's short list of overrides.
  function isFullNumberList(list) {
    return Array.isArray(list) && list.length >= 80 &&
      list.every((e) => e && typeof e.number === 'number' && typeof e.width === 'number');
  }

  // Moves the base spacing. Per-number widths move by the same amount so each
  // number keeps its tuning relative to the rest (11 stays tighter than 27).
  function setNumberSpacing(part, value) {
    const v = Math.max(NUMBER_SPACING_MIN, Math.min(NUMBER_SPACING_MAX, Number(value)));
    const before = getNumberSpacing(part);
    if (!Number.isFinite(v) || !setDeep(part, NUMBER_SPACING_PATH, v)) return false;
    const list = getDeep(part, ['numberMaterialSettings', 'playerNumberAdjust']);
    if (Array.isArray(list) && before !== null) {
      const delta = v - before;
      list.forEach((e) => { if (e && typeof e.width === 'number') e.width = Math.round((e.width + delta) * 1e6) / 1e6; });
    }
    return true;
  }

  function numberSizePath(field) {
    return ['numberMaterialSettings', 'offsetScaleSpacing', field];
  }

  // Inverted mapping carried over from extension v0.76: a smaller stored z/w
  // renders a bigger number in-game (reported independently twice, not yet
  // confirmed by a controlled test). Percent is relative to the as-loaded value.
  function getNumberSizePercent(part, originalPart, field) {
    const cur = getDeep(part, numberSizePath(field));
    const orig = getDeep(originalPart, numberSizePath(field));
    if (!cur || !orig || !cur.z || typeof orig.z !== 'number') return null;
    return Math.round((orig.z / cur.z) * 100);
  }

  function setNumberSizePercent(part, originalPart, field, percent) {
    const p = Math.max(NUMBER_SIZE_MIN, Math.min(NUMBER_SIZE_MAX, Number(percent)));
    const orig = getDeep(originalPart, numberSizePath(field));
    const cur = getDeep(part, numberSizePath(field));
    if (!orig || !cur || !Number.isFinite(p)) return false;
    const mult = 100 / p;
    cur.z = orig.z * mult;
    cur.w = orig.w * mult;
    return true;
  }

  // ---------- helmet ----------
  function applyHelmetShell(part, shell, data) {
    if (!part || !('shellMaterial' in part)) return { ok: false, message: 'This helmet has no shell material.' };
    part.shellMaterial = shell.path;
    const acc = data.catalog.helmetMaterials.accessory.find((a) => a.label === shell.label);
    if (acc && 'accMaterial' in part) part.accMaterial = acc.path;
    return { ok: true, accessoryMatched: !!acc };
  }

  function findShell(data, path) {
    return data.catalog.helmetMaterials.shell.find((s) => s.path === path) || null;
  }

  function getFacemaskColor(part) {
    return unitToHex(getDeep(part, ['facemaskMaterialSettings', 'faceMaskColor']));
  }

  function setFacemaskColor(part, hex) {
    const u = hexToUnit(hex);
    return !!u && setDeep(part, ['facemaskMaterialSettings', 'faceMaskColor'], u);
  }

  // ---------- vendor decal (brand logo) across jersey/pants/socks ----------
  function findVendorDecalOverlays(part) {
    const overlays = getDeep(part, ['layerCompTexture', 'overlays']);
    if (!Array.isArray(overlays)) return [];
    return overlays.reduce((acc, o, i) => {
      const tid = getDeep(o, ['textures', 'color', 'textureId']);
      if (typeof tid === 'string' && tid.toLowerCase().includes('/decals/vendors/')) acc.push(i);
      return acc;
    }, []);
  }

  // ---------- console path: what the Team Builder website will save ----------
  // The website only saves the number fonts in data.consoleFonts and the brand
  // logos the team already had (helmet shells are fine). Returns one line per
  // change it would refuse, comparing against the team as it was loaded.
  function consoleProblems(original, payload, data) {
    const allowed = new Set((data.consoleFonts || []).map((f) => f.path.toLowerCase()));
    const logos = (part) => findVendorDecalOverlays(part)
      .map((i) => getDeep(part, ['layerCompTexture', 'overlays', i, 'textures', 'color', 'textureId'])).join('|');
    const before = deriveVariants(original);
    const problems = [];
    deriveVariants(payload).forEach((v) => {
      const ov = before.find((x) => x.suffix === v.suffix) || v;
      const jersey = getPart(payload, v, 'jersey');
      const oj = getPart(original, ov, 'jersey');
      if (jersey) {
        const now = currentNumberFontPath(jersey);
        const was = oj ? currentNumberFontPath(oj) : '';
        if (now && now.toLowerCase() !== was.toLowerCase() && !allowed.has(now.toLowerCase())) {
          problems.push(`${v.label} jersey: the number font ${now.split('/').pop()} isn't one the website saves.`);
        }
      }
      ['jersey', 'pants', 'socks'].forEach((kind) => {
        const part = getPart(payload, v, kind);
        const op = getPart(original, ov, kind);
        if (part && op && logos(part) !== logos(op)) problems.push(`${v.label} ${kind}: the brand logo was changed. The website won't save a different brand logo.`);
      });
    });
    return problems;
  }

  function currentDecal(payload, variant, data) {
    for (const kind of ['jersey', 'pants', 'socks']) {
      const part = getPart(payload, variant, kind);
      const idx = findVendorDecalOverlays(part)[0];
      if (idx === undefined) continue;
      const col = getDeep(part, ['layerCompTexture', 'overlays', idx, 'textures', 'color', 'textureId']);
      return data.catalog.decals.find((d) => d.col === col) || { label: col.split('/').pop(), col };
    }
    return null;
  }

  function applyVendorDecal(payload, variant, decal, data) {
    const results = [];
    const brandT = data.brandPieceTransform[decal.brand] || {};
    ['jersey', 'pants', 'socks'].forEach((kind) => {
      const part = getPart(payload, variant, kind);
      const idxs = findVendorDecalOverlays(part);
      if (!idxs.length) { results.push({ kind, ok: false, note: 'no logo layer' }); return; }
      idxs.forEach((i) => {
        const o = part.layerCompTexture.overlays[i];
        setDeep(o, ['textures', 'color', 'textureId'], decal.col);
        setDeep(o, ['textures', 'rsm', 'textureId'], decal.rsm);
        setDeep(o, ['textures', 'normal', 'textureId'], decal.norm);
      });
      const t = (data.materialPieceOverrides[decal.label] || {})[kind] || brandT[kind];
      let note = 'logo swapped';
      if (idxs.length === 1 && t) {
        const o = part.layerCompTexture.overlays[idxs[0]];
        setDeep(o, ['transform', 'scale', 'u'], t.scaleU);
        setDeep(o, ['transform', 'scale', 'v'], t.scaleV);
        setDeep(o, ['transform', 'offset', 'u'], t.offsetU);
        setDeep(o, ['transform', 'offset', 'v'], t.offsetV);
        setDeep(o, ['transform', 'rotate'], t.rotate);
        // scaledTransform is a cached copy the game does not recompute.
        setDeep(o, ['transform', 'scaledTransform', 'x'], t.scaleU);
        setDeep(o, ['transform', 'scaledTransform', 'y'], t.scaleV);
        setDeep(o, ['transform', 'scaledTransform', 'z'], t.offsetU);
        setDeep(o, ['transform', 'scaledTransform', 'w'], t.offsetV);
        if (kind === 'pants' && 'layout' in t) {
          setDeep(o, ['textures', 'layout'], t.layout === null ? null : { textureId: t.layout, sourceType: 0 });
        }
        note += ' + placement';
      } else if (idxs.length > 1) {
        note += ' (two-sided, placement kept)';
      }
      results.push({ kind, ok: true, note });
    });
    return results;
  }

  // Logo colors of a part's brand decal, read from its first vendor overlay.
  // Channels the overlay leaves unset come back as null.
  function getDecalColors(part) {
    const idx = findVendorDecalOverlays(part)[0];
    if (idx === undefined) return null;
    const tint = getDeep(part, ['layerCompTexture', 'overlays', idx, 'tint']) || {};
    const out = {};
    ['colorR', 'colorG', 'colorB'].forEach((ch) => { out[ch] = isColor(tint[ch]) ? unitToHex(tint[ch]) : null; });
    return out;
  }

  // Sets one logo color on every vendor overlay of the part (two-sided logos
  // have two). By default only channels that are already set, like
  // listPartColors; pass { allowUnset: true } to fill in an unset (null)
  // channel, for logos that have a second or third color area.
  function setDecalColor(part, channel, hex, { allowUnset = false } = {}) {
    const u = hexToUnit(hex);
    if (!u || !['colorR', 'colorG', 'colorB'].includes(channel)) return false;
    let n = 0;
    findVendorDecalOverlays(part).forEach((i) => {
      const tint = getDeep(part, ['layerCompTexture', 'overlays', i, 'tint']);
      if (tint && (isColor(tint[channel]) || (allowUnset && channel in tint && tint[channel] === null))) { tint[channel] = u; n++; }
    });
    return n > 0;
  }

  // Puts a logo color back to unset (null) on every vendor overlay of the part.
  function clearDecalColor(part, channel) {
    let n = 0;
    findVendorDecalOverlays(part).forEach((i) => {
      const tint = getDeep(part, ['layerCompTexture', 'overlays', i, 'tint']);
      if (tint && channel in tint && tint[channel] !== null) { tint[channel] = null; n++; }
    });
    return n > 0;
  }

  // ---------- custom (uploaded) image layers ----------
  // Images uploaded on the website live in frostbiteData.textures as
  // { id: { url } }; layers point at them by that id. MMC downloads each url
  // when it imports the team, so every link has to survive editing.
  function customTextures(payload) {
    return getDeep(payload, ['teamData', 'frostbiteData', 'textures']) || {};
  }

  // Every layer (any part, any uniform) whose texture is an uploaded image.
  function listCustomLayers(payload) {
    const textures = customTextures(payload);
    const out = [];
    const parts = getDeep(payload, PARTS_PATH) || {};
    Object.entries(parts).forEach(([plural, byKey]) => {
      Object.entries(byKey || {}).forEach(([key, part]) => {
        ['layerCompTexture', 'numberComp', 'fontComp'].forEach((comp) => {
          (getDeep(part, [comp, 'overlays']) || []).forEach((o, i) => {
            Object.entries((o && o.textures) || {}).forEach(([slot, t]) => {
              const id = t && t.textureId;
              if (typeof id !== 'string' || !id || id.includes('/')) return; // save files keep unused slots as "".
              out.push({
                plural, key, comp, index: i, slot, textureId: id,
                label: getDeep(o, ['info', 'label']) || `Layer ${i + 1}`,
                present: !!textures[id],
                // Save files carry the image itself (shown from its embedded PNG).
                url: (textures[id] && (textures[id].url || (textures[id].data && textures[id].data.png))) || null,
                embedded: !!(textures[id] && !textures[id].url),
                rsm: getDeep(o, ['rsm', 'rsmR']) || null,
              });
            });
          });
        });
      });
    });
    return out;
  }

  // Problems with uploaded images in `current` compared to `original`:
  // links that no longer resolve, and layers or images that went missing.
  function checkCustomLayers(original, current) {
    const problems = [];
    const id = (l) => `${l.plural}/${l.key}/${l.comp}/${l.index}/${l.slot}`;
    const now = listCustomLayers(current);
    now.filter((l) => !l.present).forEach((l) => problems.push(`${l.key} › ${l.label}: its image (${l.textureId}) is missing from the file.`));
    const before = new Map(listCustomLayers(original).map((l) => [id(l), l]));
    const after = new Map(now.map((l) => [id(l), l]));
    before.forEach((l, k) => {
      const a = after.get(k);
      if (!a) problems.push(`${l.key} › ${l.label}: custom layer was removed.`);
      else if (a.textureId !== l.textureId) problems.push(`${l.key} › ${l.label}: now points at a different image.`);
    });
    const kept = customTextures(current);
    Object.keys(customTextures(original)).forEach((t) => {
      if (!kept[t]) problems.push(`Uploaded image ${t} was removed from the file.`);
    });
    return problems;
  }

  // ---------- generic part colors ----------
  const isColor = (c) => c && typeof c === 'object' && typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number';

  // Every tint color that's already set on a part's materials/overlays, so
  // each one gets a swatch. Unset (null) channels are skipped on purpose:
  // filling one in changes what the layer renders, not just its color.
  function listPartColors(part) {
    const out = [];
    const lct = part && part.layerCompTexture;
    if (!lct) return out;
    [['materials', 'Material'], ['overlays', 'Layer']].forEach(([listKey, noun]) => {
      (lct[listKey] || []).forEach((entry, i) => {
        const tint = entry && entry.tint;
        if (!tint) return;
        const label = (entry.info && entry.info.label) || `${noun} ${i + 1}`;
        if (label === 'DISABLED') return;
        ['colorR', 'colorG', 'colorB'].forEach((ch, ci) => {
          if (isColor(tint[ch])) {
            out.push({
              path: ['layerCompTexture', listKey, i, 'tint', ch],
              label: label.trim(),
              channel: ['A', 'B', 'C'][ci],
              group: listKey === 'materials' ? 'Base materials' : 'Layers & stripes',
              hex: unitToHex(tint[ch]),
            });
          }
        });
      });
    });
    return out;
  }

  function setColorAt(part, path, hex) {
    const u = hexToUnit(hex);
    return !!u && setDeep(part, path, u);
  }

  // Recolor every set swatch on a variant that currently matches one exact
  // color -- the quick "swap my purple for red everywhere" edit.
  function replaceColorEverywhere(payload, variant, fromHex, toHex) {
    const u = hexToUnit(toHex);
    let count = 0;
    if (!u) return 0;
    PART_KINDS.forEach(({ kind }) => {
      const part = getPart(payload, variant, kind);
      listPartColors(part).forEach((c) => {
        if (c.hex.toLowerCase() === fromHex.toLowerCase()) { setDeep(part, c.path, { ...u }); count++; }
      });
      if (kind === 'helmet' && getFacemaskColor(part) && getFacemaskColor(part).toLowerCase() === fromHex.toLowerCase()) {
        setFacemaskColor(part, toHex); count++;
      }
      const tint = getDeep(part, ['numberComp', 'overlays', 0, 'tint']);
      if (tint) {
        ['colorR', 'colorG', 'colorB'].forEach((ch) => {
          if (isColor(tint[ch]) && unitToHex(tint[ch]).toLowerCase() === fromHex.toLowerCase()) { tint[ch] = { ...u }; count++; }
        });
      }
    });
    return count;
  }

  // ---------- change report ----------
  function diff(before, after, path = [], out = [], limit = 2000) {
    if (out.length >= limit) return out;
    if (before === after) return out;
    const bObj = before && typeof before === 'object';
    const aObj = after && typeof after === 'object';
    // A table that grew or shrank (e.g. per-number kerning) is one change, not one per entry.
    const resized = Array.isArray(before) && Array.isArray(after) && before.length !== after.length;
    if (bObj && aObj && !resized && Array.isArray(before) === Array.isArray(after)) {
      const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
      keys.forEach((k) => diff(before[k], after[k], [...path, Array.isArray(after) ? Number(k) : k], out, limit));
      return out;
    }
    out.push({ path, before, after });
    return out;
  }

  function describePath(payload, path) {
    const p = path.join('.');
    if (p.startsWith('teamData.teamInfos.')) return 'Team › ' + path[2];
    if (p.startsWith('teamData.metadata.')) return 'Team metadata › ' + path[2];
    if (p.startsWith('teamData.frostbiteData.teamVisuals.')) return 'Team visuals › ' + path.slice(3).join(' › ');
    if (p.startsWith('teamData.frostbiteData.uniformParts.')) {
      const plural = path[3];
      const key = String(path[4]);
      const m = key.match(/-(.+)-(helmet|jersey|pants|socks)$/i);
      const variant = m ? m[1] : key;
      const rest = path.slice(5);
      let label = rest.join(' › ');
      const lct = rest[0] === 'layerCompTexture' && (rest[1] === 'materials' || rest[1] === 'overlays');
      if (lct) {
        const node = getDeep(payload, path.slice(0, 8));
        const name = node && node.info && node.info.label;
        if (name) label = `${name} › ${rest.slice(3).join(' › ')}`;
      }
      return `${variant} ${plural.replace(/s$/, '')} › ${label}`;
    }
    return p;
  }

  const formatValue = (v) => {
    if (isColor(v)) return unitToHex(v);
    if (v === undefined) return '(none)';
    if (Array.isArray(v)) return `${v.length} entr${v.length === 1 ? 'y' : 'ies'}`;
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    return s.length > 80 ? '…' + s.slice(-78) : s;
  };

  function changeReport(original, current) {
    // Collapse r/g/b leaf changes into one color change per tint node.
    const raw = diff(original, current);
    const merged = [];
    const seen = new Set();
    raw.forEach((c) => {
      const last = c.path[c.path.length - 1];
      if (['r', 'g', 'b'].includes(last)) {
        const parentPath = c.path.slice(0, -1);
        const k = parentPath.join('\u0000');
        if (seen.has(k)) return;
        seen.add(k);
        merged.push({ path: parentPath, before: getDeep(original, parentPath), after: getDeep(current, parentPath) });
      } else {
        merged.push(c);
      }
    });
    return merged.map((c) => ({
      path: c.path,
      label: describePath(current, c.path),
      before: formatValue(c.before),
      after: formatValue(c.after),
    }));
  }

  return {
    PART_KINDS, TEAM_FIELDS, TEAM_COLOR_SLOTS, PALETTE_SLOTS,
    NUMBER_SPACING_MIN, NUMBER_SPACING_MAX, NUMBER_SIZE_MIN, NUMBER_SIZE_MAX,
    getDeep, setDeep, clone, parseTeamJson, serialize, teamTitle,
    unitToHex, hexToUnit,
    getTeamField, setTeamField, getTeamColor, setTeamColor, getPaletteColor, setPaletteColor,
    deriveVariants, getPart, partPath,
    mergeExtraFonts, listNumberFonts, currentNumberFontPath, findFontByPath, applyNumberFont,
    numberColorChannels, getNumberColor, setNumberColor,
    getNumberSpacing, setNumberSpacing, getNumberSizePercent, setNumberSizePercent,
    applyHelmetShell, findShell, getFacemaskColor, setFacemaskColor,
    consoleProblems, findVendorDecalOverlays, currentDecal, applyVendorDecal, getDecalColors, setDecalColor, clearDecalColor,
    listCustomLayers, checkCustomLayers,
    listPartColors, setColorAt, replaceColorEverywhere,
    changeReport,
  };
});

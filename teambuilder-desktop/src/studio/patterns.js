// Generated patterns for the Mask & Stripe Studio: each fills a whole canvas
// from two colors, a scale, an angle and (for the random ones) a seed.
//   TBPatterns.draw(ctx, w, h, { type, a, b, scale, angle, seed })
//   a / b: '#rrggbb' or 'transparent' (that part of the pattern is see-through)
//   TBPatterns.TYPES -> [{ id, label, cat, angle, seed, defaultAngle, colors, thumb }], TBPatterns.CATEGORIES
//   (thumb: scale for gallery thumbnails when the default 45% shows too little)
(function (root) {
  'use strict';

  // cat: gallery section. angle / seed: which controls apply. colors: the
  // pattern's natural colors, offered as a one-click suggestion.
  const CATEGORIES = ['Classic', 'Fabric', 'Animal', 'Tribal & cultural', 'Camo', 'Materials', 'Patriotic & sports', 'Nature'];
  const TYPES = [
    { id: 'stripes', label: 'Stripes', cat: 'Classic', angle: true, defaultAngle: 45 },
    { id: 'pinstripes', label: 'Pinstripes', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'chevron', label: 'Chevron', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'checker', label: 'Checkerboard', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'gingham', label: 'Gingham', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'diamonds', label: 'Argyle', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'dots', label: 'Polka dots', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'crosshatch', label: 'Crosshatch', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'honeycomb', label: 'Honeycomb', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'herringbone', label: 'Herringbone', cat: 'Classic', angle: true, defaultAngle: 0 },
    { id: 'gradient', label: 'Gradient', cat: 'Classic', angle: true, defaultAngle: 90 },
    { id: 'plaid', label: 'Plaid', cat: 'Fabric', angle: true, defaultAngle: 0 },
    { id: 'flannel', label: 'Flannel / tartan', cat: 'Fabric', angle: true, defaultAngle: 0 },
    { id: 'houndstooth', label: 'Houndstooth', cat: 'Fabric', angle: true, defaultAngle: 0 },
    { id: 'basketweave', label: 'Basket weave', cat: 'Fabric', angle: true, defaultAngle: 0 },
    { id: 'denim', label: 'Denim', cat: 'Fabric', angle: true, defaultAngle: 0, seed: true, colors: ['#2b4a7e', '#d8dce5'] },
    { id: 'mesh', label: 'Athletic mesh', cat: 'Fabric', angle: true, defaultAngle: 0 },
    { id: 'burlap', label: 'Canvas / burlap', cat: 'Fabric', angle: true, defaultAngle: 0, seed: true, colors: ['#8a6a3f', '#c9a86f'] },
    { id: 'tiger', label: 'Tiger stripes', cat: 'Animal', angle: true, defaultAngle: 0, seed: true, colors: ['#141414', '#e07a1f'] },
    { id: 'tabby', label: 'Tabby / cat stripes', cat: 'Animal', angle: true, defaultAngle: 0, seed: true, colors: ['#5a4632', '#c9a27a'] },
    { id: 'zebra', label: 'Zebra', cat: 'Animal', angle: true, defaultAngle: 0, seed: true, colors: ['#111111', '#f4f4f4'] },
    { id: 'leopard', label: 'Leopard', cat: 'Animal', seed: true, colors: ['#1d1511', '#d9a55b'] },
    { id: 'jaguar', label: 'Jaguar', cat: 'Animal', seed: true, colors: ['#1d1511', '#c98a3d'] },
    { id: 'cheetah', label: 'Cheetah', cat: 'Animal', seed: true, colors: ['#1a1410', '#e2b46a'] },
    { id: 'giraffe', label: 'Giraffe', cat: 'Animal', seed: true, colors: ['#8a4b1c', '#f1dfb8'] },
    { id: 'dalmatian', label: 'Dalmatian', cat: 'Animal', seed: true, colors: ['#151515', '#f7f7f5'] },
    { id: 'cow', label: 'Cow print', cat: 'Animal', seed: true, colors: ['#151515', '#f7f7f5'], thumb: 22 },
    { id: 'snake', label: 'Snakeskin', cat: 'Animal', angle: true, defaultAngle: 0, seed: true, colors: ['#3b2a17', '#b89a5c'] },
    { id: 'croc', label: 'Crocodile', cat: 'Animal', seed: true, colors: ['#22301b', '#5f7a3c'] },
    { id: 'fishscales', label: 'Fish / dragon scales', cat: 'Animal', angle: true, defaultAngle: 0 },
    { id: 'tribal', label: 'Tribal thorns', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'flames', label: 'Tribal flames', cat: 'Tribal & cultural', angle: true, defaultAngle: 0, seed: true },
    { id: 'sharkteeth', label: 'Polynesian shark teeth', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'koru', label: 'Koru spirals', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'seigaiha', label: 'Ocean waves (seigaiha)', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'aztec', label: 'Aztec steps', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'navajo', label: 'Southwest bands', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'greekkey', label: 'Greek key', cat: 'Tribal & cultural', angle: true, defaultAngle: 0 },
    { id: 'camo', label: 'Woodland camo', cat: 'Camo', seed: true, colors: ['#3d4a2a', '#8a8a5c'] },
    { id: 'digicamo', label: 'Digital camo', cat: 'Camo', seed: true, colors: ['#4a5236', '#9a9a78'] },
    { id: 'tigercamo', label: 'Tiger stripe camo', cat: 'Camo', angle: true, defaultAngle: 0, seed: true, colors: ['#1d2416', '#6e7a45'] },
    { id: 'splinter', label: 'Splinter / urban camo', cat: 'Camo', seed: true, colors: ['#2c2f33', '#9aa0a6'] },
    { id: 'woodgrain', label: 'Wood grain', cat: 'Materials', angle: true, defaultAngle: 0, seed: true, colors: ['#5a3517', '#c8955a'] },
    { id: 'metal', label: 'Brushed metal', cat: 'Materials', angle: true, defaultAngle: 0, seed: true, colors: ['#f1f3f6', '#7d838d'] },
    { id: 'chrome', label: 'Chrome', cat: 'Materials', seed: true, colors: ['#f7f9fc', '#2c3440'] },
    { id: 'marble', label: 'Marble', cat: 'Materials', angle: true, defaultAngle: 30, seed: true, colors: ['#5f646c', '#f2f0eb'] },
    { id: 'speckle', label: 'Granite / speckle', cat: 'Materials', seed: true, colors: ['#1f1f1f', '#b8b4ad'] },
    { id: 'concrete', label: 'Concrete', cat: 'Materials', seed: true, colors: ['#5c5f63', '#a3a5a8'] },
    { id: 'leather', label: 'Leather', cat: 'Materials', seed: true, colors: ['#3b2414', '#7a4a28'] },
    { id: 'carbon', label: 'Carbon fiber', cat: 'Materials', angle: true, defaultAngle: 0, colors: ['#5a5f66', '#101214'] },
    { id: 'terrazzo', label: 'Terrazzo', cat: 'Materials', seed: true, colors: ['#3e6f72', '#ece7de'] },
    { id: 'glitter', label: 'Glitter / sparkle', cat: 'Materials', seed: true, colors: ['#fff3b0', '#6b5417'] },
    { id: 'stars', label: 'Stars', cat: 'Patriotic & sports', angle: true, defaultAngle: 0 },
    { id: 'flag', label: 'Stars & stripes', cat: 'Patriotic & sports', colors: ['#f4f4f4', '#b22234'] },
    { id: 'lightning', label: 'Lightning bolts', cat: 'Patriotic & sports', angle: true, defaultAngle: 0, seed: true },
    { id: 'sunburst', label: 'Sunburst rays', cat: 'Patriotic & sports', angle: true, defaultAngle: 0 },
    { id: 'topo', label: 'Topographic lines', cat: 'Nature', seed: true },
    { id: 'waves', label: 'Waves', cat: 'Nature', angle: true, defaultAngle: 0 },
  ];

  const hex = (h) => { const v = parseInt(String(h).replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  // Seeded value noise (smooth, tileable enough for textures).
  function noise2(seed) {
    let s = (seed * 9301 + 49297) % 233280 || 1;
    const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const N = 256;
    const perm = Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    const vals = Array.from({ length: N }, rand);
    const at = (x, y) => vals[perm[(perm[x & 255] + y) & 255]];
    const fade = (t) => t * t * (3 - 2 * t);
    const one = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = fade(x - xi), yf = fade(y - yi);
      const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * xf;
      const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * xf;
      return top + (bot - top) * yf;
    };
    // Three octaves of fractal noise, 0..1.
    return (x, y) => (one(x, y) * 0.57 + one(x * 2.1, y * 2.1) * 0.29 + one(x * 4.3, y * 4.3) * 0.14);
  }

  // Draws in a rotated frame big enough to cover the canvas at any angle.
  function rotated(ctx, w, h, angle, fn) {
    const d = Math.ceil(Math.hypot(w, h));
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((angle || 0) * Math.PI / 180);
    ctx.translate(-d / 2, -d / 2);
    fn(d);
    ctx.restore();
  }

  // Five-pointed star centred on (cx, cy), point up.
  function star(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? r * 0.4 : r, a = -Math.PI / 2 + k * Math.PI / 5;
      ctx.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  }

  // Pixel patterns turned by `angle` around the canvas centre.
  const turn = (w, h, angle) => {
    const a = (angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = w / 2, cy = h / 2;
    return (x, y) => [(x - cx) * c + (y - cy) * s + cx, -(x - cx) * s + (y - cy) * c + cy];
  };

  function pixels(ctx, w, h, fn) {
    const img = ctx.createImageData(w, h);
    const p = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = fn(x, y);
        const i = (y * w + x) * 4;
        p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const isClear = (c) => String(c).toLowerCase() === 'transparent';

  // With a transparent color, the pattern is drawn in pure red (a) and pure
  // blue (b) first; every pixel is some blend of the two (plus darkening for
  // camo's shadow tone), so it can be remapped to the real colors and alpha.
  // Soft edges between the two stay soft.
  function draw(ctx, w, h, opts) {
    const o = Object.assign({ a: '#ffffff', b: '#000000' }, opts);
    if (!isClear(o.a) && !isClear(o.b)) { drawOpaque(ctx, w, h, o); return; }
    drawOpaque(ctx, w, h, { ...o, a: '#ff0000', b: '#0000ff' });
    // A see-through color borrows the other color's RGB so blended edges don't darken.
    const A = isClear(o.a) ? [...(isClear(o.b) ? [0, 0, 0] : hex(o.b)), 0] : [...hex(o.a), 255];
    const B = isClear(o.b) ? [...(isClear(o.a) ? [0, 0, 0] : hex(o.a)), 0] : [...hex(o.b), 255];
    const img = ctx.getImageData(0, 0, w, h);
    const p = img.data;
    for (let i = 0; i < p.length; i += 4) {
      const sum = p[i] + p[i + 2];
      const t = sum ? p[i] / sum : 0; // weight of a
      const shade = Math.min(1, sum / 255);
      p[i] = Math.round((A[0] * t + B[0] * (1 - t)) * shade);
      p[i + 1] = Math.round((A[1] * t + B[1] * (1 - t)) * shade);
      p[i + 2] = Math.round((A[2] * t + B[2] * (1 - t)) * shade);
      p[i + 3] = Math.round((A[3] * t + B[3] * (1 - t)) * (p[i + 3] / 255));
    }
    ctx.putImageData(img, 0, 0);
  }

  // ---------- helpers for the patterns below ----------
  const BLACK = [0, 0, 0];
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  // Soft 0..1 step over ~`soft` units, for anti-aliased edges in pixel patterns.
  const step = (edge, x, soft) => clamp01((x - edge) / soft + 0.5);
  function hash2(ix, iy, seed) {
    let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // Jittered-grid Voronoi: nearest / second-nearest seed distance, seed id 0..1, seed position.
  function voronoi(g, seed, jitter) {
    const j = jitter === undefined ? 0.9 : jitter;
    const cells = new Map(); // seed point and id per grid cell, computed once
    const cell = (cx, cy) => {
      const key = cx * 131071 + cy;
      let c = cells.get(key);
      if (!c) {
        c = [(cx + 0.5 + (hash2(cx, cy, seed) - 0.5) * j) * g, (cy + 0.5 + (hash2(cx, cy, seed + 17) - 0.5) * j) * g, hash2(cx, cy, seed + 31)];
        cells.set(key, c);
      }
      return c;
    };
    const out = { d1: 0, d2: 0, id: 0, fx: 0, fy: 0 };
    return (x, y) => {
      const ix = Math.floor(x / g), iy = Math.floor(y / g);
      let d1 = 1e18, d2 = 1e18, id = 0, fx = 0, fy = 0;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const c = cell(ix + a, iy + b);
          const dx = x - c[0], dy = y - c[1], d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; id = c[2]; fx = c[0]; fy = c[1]; } else if (d < d2) d2 = d;
        }
      }
      out.d1 = Math.sqrt(d1); out.d2 = Math.sqrt(d2); out.id = id; out.fx = fx; out.fy = fy;
      return out;
    };
  }
  // Warps a point with noise so cells and spots look organic.
  const wobble = (n, x, y, scale, amount) => [x + (n(x / scale, y / scale) - 0.5) * amount, y + (n(x / scale + 7.1, y / scale + 3.3) - 0.5) * amount];

  // Cat and zebra stripes: noise-bent bands whose width swells and tapers to nothing.
  function bandStripes(ctx, w, h, o, A, B, u, cfg) {
    const n = noise2(o.seed), n2 = noise2(o.seed + 5), at = turn(w, h, o.angle);
    const period = u * cfg.period;
    pixels(ctx, w, h, (x, y) => {
      const [rx, ry] = at(x, y);
      const v = rx / period + n(rx / (u * cfg.bend), ry / (u * cfg.bend)) * cfg.warp + n2(rx / (u * 1.4), ry / (u * 7)) * 0.35;
      const f = Math.abs(v - Math.floor(v) - 0.5) * 2; // 0 in the middle of a stripe
      const width = cfg.base + cfg.vary * n2(rx / (u * cfg.taper) + 9, ry / (u * cfg.taper * 1.8));
      return mix(B, A, step(f, width, 1.6 / period));
    });
  }

  function spots(ctx, w, h, o, A, B, u, cfg) {
    const v = voronoi(u * cfg.cell, o.seed, 0.95), n = noise2(o.seed + 3), inner = mix(B, A, cfg.inner || 0.3);
    const g = u * cfg.cell;
    pixels(ctx, w, h, (x, y) => {
      const [wx, wy] = wobble(n, x, y, u * 0.7, u * cfg.wobble);
      const c = v(wx, wy);
      if (cfg.keep !== undefined && c.id > cfg.keep) return B;
      const r = g * (cfg.r0 + cfg.r1 * ((c.id * 7.31) % 1));
      if (cfg.type === 'solid') return mix(B, A, step(c.d1, r, 1.5));
      // Rosettes: a broken dark ring around a slightly darker middle.
      const ang = Math.atan2(wy - c.fy, wx - c.fx);
      const open = n(c.fx * 0.07 + Math.cos(ang) * 0.85, c.fy * 0.07 + Math.sin(ang) * 0.85) > cfg.gap;
      const outside = step(c.d1, r, 1.5);
      const ringIn = step(c.d1, r * cfg.ring, 1.5);
      let col = mix(inner, B, 1 - outside);
      if (open) col = mix(col, A, outside * (1 - ringIn));
      if (cfg.dot && c.d1 < r * 0.5) col = mix(col, A, step(Math.hypot(wx - c.fx - r * 0.12, wy - c.fy + r * 0.1), r * 0.14, 1.5));
      return col;
    });
  }

  const EXTRA = {
    // ----- classic & fabric -----
    gingham(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), mid = mix(A, B, 0.5), s = u * 0.8;
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const a = (((Math.floor(rx / s)) % 2) + 2) % 2 === 0, b = (((Math.floor(ry / s)) % 2) + 2) % 2 === 0;
        return a && b ? A : a || b ? mid : B;
      });
    },
    herringbone(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), col = u * 0.9, band = u * 0.32;
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const c = Math.floor(rx / col), lx = rx - c * col;
        const dir = c % 2 ? 1 : -1;
        const v = (ry + dir * lx) / band;
        const f = v - Math.floor(v);
        const seam = Math.min(lx, col - lx) < 1 ? 0.35 : 0;
        return mix(f < 0.5 ? A : B, BLACK, seam);
      });
    },
    basketweave(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), s = u * 0.9, shades = [0, 0.18, 0.06];
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const cx = Math.floor(rx / s), cy = Math.floor(ry / s);
        const fx = rx / s - cx, fy = ry / s - cy;
        const across = ((cx + cy) % 2 + 2) % 2 === 0;
        const f = across ? fy : fx, along = across ? fx : fy;
        const strip = Math.min(2, Math.floor(f * 3));
        const edge = Math.min(f * 3 - strip, 1 - (f * 3 - strip));
        const base = across ? A : mix(A, B, 0.45);
        const tuck = Math.abs(along - 0.5) > 0.46 ? 0.35 : 0; // strips dip under the next block
        return mix(base, BLACK, shades[strip] + 0.25 * Math.pow(1 - Math.min(1, edge * 6), 2) + tuck);
      });
    },
    denim(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), n = noise2(o.seed), t = Math.max(1, u / 13);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const cx = Math.floor(rx / t), cy = Math.floor(ry / t);
        const warp = (((cx - cy) % 4) + 4) % 4 < 3; // 3/1 twill: the blue warp shows most
        const fade = n(rx / (u * 6), ry / (u * 1.2)) * 0.35 + hash2(cx, 0, o.seed) * 0.15;
        return warp ? mix(A, B, fade * 0.55) : mix(B, A, 0.2);
      });
    },
    mesh(ctx, w, h, o, A, B) {
      // Athletic mesh: rows of small holes (a) in the fabric (b).
      rotated(ctx, w, h, o.angle, (d) => {
        const g = Math.max(6, 16 * (o.scale / 100));
        ctx.fillStyle = css(A);
        for (let y = 0, r = 0; y < d + g; y += g * 0.87, r++) {
          for (let x = (r % 2) * g / 2; x < d + g; x += g) { ctx.beginPath(); ctx.ellipse(x, y, g * 0.3, g * 0.24, 0, 0, Math.PI * 2); ctx.fill(); }
        }
      });
    },
    burlap(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), t = Math.max(3, u / 3.2), n = noise2(o.seed);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const cx = Math.floor(rx / t), cy = Math.floor(ry / t);
        const fx = rx / t - cx, fy = ry / t - cy;
        const over = ((cx + cy) % 2 + 2) % 2 === 0;
        const across = over ? fy : fx;
        const round = 1 - Math.pow(Math.abs(across - 0.5) * 2, 2); // thread is rounder in the middle
        const gap = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.06 ? 0.3 : 0;
        const fiber = (n(rx / (u * 0.25), ry / (u * 0.25)) - 0.5) * 0.4;
        return mix(mix(A, B, clamp01(round * 0.8 + fiber)), BLACK, gap);
      });
    },
    // ----- animal -----
    tiger(ctx, w, h, o, A, B, u) { bandStripes(ctx, w, h, o, A, B, u, { period: 1.8, bend: 5, warp: 2.6, taper: 2.4, base: -0.06, vary: 0.62 }); },
    tabby(ctx, w, h, o, A, B, u) { bandStripes(ctx, w, h, o, A, B, u, { period: 0.9, bend: 3, warp: 3.4, taper: 1.6, base: 0.05, vary: 0.45 }); },
    zebra(ctx, w, h, o, A, B, u) { bandStripes(ctx, w, h, o, A, B, u, { period: 2.2, bend: 7, warp: 3.2, taper: 6, base: 0.36, vary: 0.3 }); },
    leopard(ctx, w, h, o, A, B, u) { spots(ctx, w, h, o, A, B, u, { cell: 1.5, r0: 0.3, r1: 0.12, ring: 0.62, gap: 0.42, wobble: 0.5, inner: 0.28 }); },
    jaguar(ctx, w, h, o, A, B, u) { spots(ctx, w, h, o, A, B, u, { cell: 2, r0: 0.32, r1: 0.1, ring: 0.7, gap: 0.38, wobble: 0.6, inner: 0.35, dot: true }); },
    cheetah(ctx, w, h, o, A, B, u) { spots(ctx, w, h, o, A, B, u, { type: 'solid', cell: 0.85, r0: 0.2, r1: 0.1, wobble: 0.25 }); },
    dalmatian(ctx, w, h, o, A, B, u) { spots(ctx, w, h, o, A, B, u, { type: 'solid', cell: 1.15, r0: 0.12, r1: 0.2, wobble: 0.45, keep: 0.78 }); },
    giraffe(ctx, w, h, o, A, B, u) {
      const v = voronoi(u * 2.3, o.seed, 0.95), n = noise2(o.seed + 2);
      pixels(ctx, w, h, (x, y) => {
        const [wx, wy] = wobble(n, x, y, u * 0.9, u * 0.7);
        const c = v(wx, wy);
        const patch = mix(A, BLACK, c.id * 0.18);
        return mix(B, patch, step(u * 0.24, c.d2 - c.d1, 2));
      });
    },
    cow(ctx, w, h, o, A, B, u) {
      const n = noise2(o.seed), n2 = noise2(o.seed + 9);
      pixels(ctx, w, h, (x, y) => {
        const v = n(x / (u * 2.6), y / (u * 2.6)) + (n2(x / (u * 0.8), y / (u * 0.8)) - 0.5) * 0.12;
        return mix(B, A, step(v, 0.55, 0.012));
      });
    },
    snake(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), n = noise2(o.seed), s = u * 0.62;
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const X = (rx + ry) / s, Y = (ry - rx) / s;
        const fx = X - Math.floor(X) - 0.5, fy = Y - Math.floor(Y) - 0.5;
        const inset = 0.5 - Math.max(Math.abs(fx), Math.abs(fy)); // 0 at a scale's edge
        const blotch = n(rx / (u * 2.6), ry / (u * 2.6));
        const base = blotch > 0.57 ? A : blotch > 0.52 ? mix(A, B, 0.5) : B;
        return mix(BLACK, base, 0.55 + 0.45 * Math.min(1, inset * 5));
      });
    },
    croc(ctx, w, h, o, A, B, u) {
      const v = voronoi(u * 1.5, o.seed, 0.7), n = noise2(o.seed + 4);
      pixels(ctx, w, h, (x, y) => {
        const [wx, wy] = wobble(n, x, y, u * 0.6, u * 0.25);
        const c = v(wx, wy);
        const bump = mix(B, A, clamp01(c.d1 / (u * 1.1)) * 0.6);
        return mix(mix(A, BLACK, 0.45), bump, step(u * 0.09, c.d2 - c.d1, 1.5));
      });
    },
    fishscales(ctx, w, h, o, A, B, u) {
      // Overlapping round scales, drawn bottom row first so each row tucks under the one above.
      rotated(ctx, w, h, o.angle, (d) => {
        const r = u * 0.6;
        ctx.lineWidth = Math.max(1, r * 0.08);
        ctx.strokeStyle = css(mix(A, BLACK, 0.3));
        for (let y = d + r, row = 0; y > -r * 2; y -= r * 0.75, row++) {
          for (let x = (row % 2) * r; x < d + r * 2; x += r * 2) {
            const g = ctx.createRadialGradient(x, y - r * 0.45, r * 0.05, x, y - r * 0.1, r * 1.05);
            g.addColorStop(0, css(B)); g.addColorStop(0.6, css(mix(B, A, 0.35))); g.addColorStop(1, css(A));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        }
      });
    },
    // ----- tribal & cultural -----
    flames(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        ctx.fillStyle = css(A);
        const row = u * 3.4;
        for (let base = row, r = 0; base < d + row; base += row, r++) {
          ctx.fillRect(0, base - u * 0.12, d, u * 0.3);
          for (let x = -u * 2 + (r % 2) * u * 0.6, i = 0; x < d + u * 2; x += u * 1.15, i++) {
            const tall = u * (1.6 + 1.3 * hash2(i, r, o.seed));
            const lean = u * (0.5 + 0.5 * hash2(i, r, o.seed + 3));
            ctx.beginPath();
            ctx.moveTo(x, base);
            ctx.bezierCurveTo(x - u * 0.15, base - tall * 0.45, x + lean * 0.9, base - tall * 0.55, x + lean, base - tall); // left edge up to the tip
            ctx.bezierCurveTo(x + lean * 0.55, base - tall * 0.62, x + u * 0.95, base - tall * 0.42, x + u * 0.7, base); // right edge, curling back
            ctx.closePath();
            ctx.fill();
          }
        }
      });
    },
    sharkteeth(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        ctx.fillStyle = css(A);
        const bh = u * 0.85, tw = u * 0.42;
        for (let y = 0, r = 0; y < d + bh; y += bh * 1.25, r++) {
          ctx.fillRect(0, y, d, Math.max(1, u * 0.07));
          const flip = r % 2;
          for (let x = 0; x < d + tw; x += tw) {
            ctx.beginPath();
            if (flip) { ctx.moveTo(x, y + bh * 0.12); ctx.lineTo(x + tw / 2, y + bh); ctx.lineTo(x + tw, y + bh * 0.12); }
            else { ctx.moveTo(x, y + bh); ctx.lineTo(x + tw / 2, y + bh * 0.12); ctx.lineTo(x + tw, y + bh); }
            ctx.closePath(); ctx.fill();
          }
          ctx.fillRect(0, y + bh * 1.07, d, Math.max(1, u * 0.07));
        }
      });
    },
    koru(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        ctx.strokeStyle = css(A);
        ctx.lineWidth = Math.max(1.5, u * 0.14);
        ctx.lineCap = 'round';
        const g = u * 2;
        for (let y = 0, r = 0; y < d + g; y += g, r++) {
          for (let x = (r % 2) * g / 2; x < d + g; x += g) {
            const turnDir = (Math.floor(x / g) + r) % 2 ? 1 : -1;
            ctx.beginPath();
            for (let t = 0; t <= 1; t += 0.02) {
              const a = t * Math.PI * 3.2 * turnDir, rad = g * 0.42 * (1 - t * 0.85);
              ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
            }
            ctx.stroke();
            ctx.beginPath(); ctx.arc(x + Math.cos(Math.PI * 3.2 * turnDir) * g * 0.063, y + Math.sin(Math.PI * 3.2 * turnDir) * g * 0.063, ctx.lineWidth * 0.9, 0, Math.PI * 2); ctx.fillStyle = css(A); ctx.fill();
          }
        }
      });
    },
    seigaiha(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        const r = u * 0.9;
        for (let y = -r, row = 0; y < d + r * 2; y += r * 0.5, row++) {
          for (let x = (row % 2) * r; x < d + r * 2; x += r * 2) {
            for (let k = 0; k < 5; k++) {
              ctx.fillStyle = css(k % 2 ? B : A);
              ctx.beginPath(); ctx.arc(x, y, r * (1 - k * 0.19), 0, Math.PI * 2); ctx.fill();
            }
          }
        }
      });
    },
    aztec(ctx, w, h, o, A, B, u) {
      // Step-pyramid diamonds: rings of stairs around each centre.
      const at = turn(w, h, o.angle), s2 = u * 2.4, mid = mix(A, B, 0.5), ring = [A, B, mid, B];
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const fx = Math.abs(rx / s2 - Math.floor(rx / s2) - 0.5), fy = Math.abs(ry / s2 - Math.floor(ry / s2) - 0.5);
        const q = Math.floor(fx * 9) + Math.floor(fy * 9); // stair-step distance from the centre
        return ring[Math.floor(q / 2) % ring.length]; // bands two stairs wide
      });
    },
    navajo(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), bh = u * 1.3, mid = mix(A, B, 0.5);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const band = ((Math.floor(ry / bh) % 4) + 4) % 4, fy = ry / bh - Math.floor(ry / bh);
        if (band === 0) { const t = Math.abs(((rx / (u * 0.65)) % 2 + 2) % 2 - 1); return fy > t * 0.8 + 0.1 ? A : B; }
        if (band === 2) {
          const fx = ((rx / (u * 1.3)) % 1 + 1) % 1;
          const m = Math.floor(Math.abs(fx - 0.5) * 10) / 10 + Math.floor(Math.abs(fy - 0.5) * 10) / 10;
          return m < 0.3 ? A : m < 0.42 ? mid : B;
        }
        return fy < 0.18 || fy > 0.82 ? mid : band === 1 ? B : mix(B, A, 0.15);
      });
    },
    greekkey(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        const g = u * 0.3;
        ctx.strokeStyle = css(A); ctx.lineWidth = g * 0.75; ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
        const pts = [[0, 4], [0, 0], [4, 0], [4, 3], [1, 3], [1, 1], [3, 1], [3, 2], [2, 2]];
        for (let y = g, r = 0; y < d + g * 6; y += g * 6, r++) {
          ctx.beginPath(); ctx.moveTo(0, y + g * 4.6); ctx.lineTo(d, y + g * 4.6); ctx.stroke();
          for (let x = 0; x < d + g * 5; x += g * 5) {
            ctx.beginPath(); pts.forEach(([a, b]) => ctx.lineTo(x + a * g, y + b * g)); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x, y + g * 4); ctx.lineTo(x, y + g * 4.6); ctx.stroke();
          }
        }
      });
    },
    // ----- camo -----
    tigercamo(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), n = noise2(o.seed), n2 = noise2(o.seed + 6), mid = mix(A, B, 0.45);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const v = n(rx / (u * 2.4), ry / (u * 0.45)) + (n2(rx / (u * 0.8), ry / (u * 0.2)) - 0.5) * 0.12;
        return v < 0.43 ? A : v < 0.5 ? mid : B;
      });
    },
    splinter(ctx, w, h, o, A, B, u) {
      const v = voronoi(u * 1.3, o.seed, 1), tones = [A, mix(A, B, 0.4), mix(A, B, 0.75), B];
      pixels(ctx, w, h, (x, y) => {
        const c = v(x + (y % 7) * 0.2, y);
        return tones[Math.floor(c.id * 4)];
      });
    },
    // ----- materials -----
    metal(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), n = noise2(o.seed);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const line = hash2(0, Math.floor(ry), o.seed) - 0.5;
        const v = 0.55 + line * 0.3 + (n(rx / (u * 25), ry / (u * 0.25)) - 0.5) * 0.35 + (n(rx / (u * 8), ry / (u * 8)) - 0.5) * 0.25;
        return mix(B, A, clamp01(v));
      });
    },
    chrome(ctx, w, h, o, A, B, u) {
      const n = noise2(o.seed), stops = [[0, A], [0.38, mix(A, B, 0.35)], [0.5, B], [0.53, mix(B, A, 0.15)], [0.62, A], [1, mix(A, B, 0.6)]];
      pixels(ctx, w, h, (x, y) => {
        const t = clamp01(y / h + (n(x / (u * 6), 1) - 0.5) * 0.08);
        let i = 0;
        while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
        const [t0, c0] = stops[i], [t1, c1] = stops[i + 1];
        return mix(c0, c1, clamp01((t - t0) / (t1 - t0)));
      });
    },
    marble(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), n = noise2(o.seed), n2 = noise2(o.seed + 8);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const vein = 1 - Math.abs(Math.sin(rx / (u * 1.7) + n(rx / (u * 4), ry / (u * 4)) * 8));
        const fine = 1 - Math.abs(Math.sin(ry / (u * 1.1) + n2(rx / (u * 2.2), ry / (u * 2.2)) * 10));
        return mix(B, A, clamp01(Math.pow(vein, 4) * 0.8 + Math.pow(fine, 12) * 0.4 + (n2(rx / u, ry / u) - 0.5) * 0.1));
      });
    },
    concrete(ctx, w, h, o, A, B, u) {
      const n = noise2(o.seed);
      pixels(ctx, w, h, (x, y) => {
        let c = mix(B, A, clamp01((n(x / (u * 0.12), y / (u * 0.12)) - 0.35) * 0.5 + (n(x / (u * 4), y / (u * 4)) - 0.4) * 0.6));
        if (hash2(x, y, o.seed) < 0.004) c = mix(c, BLACK, 0.4); // small pits
        return c;
      });
    },
    leather(ctx, w, h, o, A, B, u) {
      const v = voronoi(u * 0.32, o.seed, 1), n = noise2(o.seed + 1);
      pixels(ctx, w, h, (x, y) => {
        const c = v(x, y);
        const pebble = mix(B, A, clamp01(c.d1 / (u * 0.3)) * 0.45 + (n(x / (u * 3), y / (u * 3)) - 0.5) * 0.3);
        return mix(mix(A, pebble, 0.35), pebble, step(u * 0.018, c.d2 - c.d1, 1));
      });
    },
    terrazzo(ctx, w, h, o, A, B, u) {
      const v = voronoi(u * 0.7, o.seed, 1), chips = [A, mix(A, B, 0.45), mix(A, BLACK, 0.3)];
      pixels(ctx, w, h, (x, y) => {
        const c = v(x, y);
        if (c.id > 0.8) return hash2(x >> 1, y >> 1, o.seed) < 0.03 ? mix(B, A, 0.4) : B;
        const r = u * 0.7 * (0.16 + 0.26 * ((c.id * 9.7) % 1));
        const d = Math.abs(x - c.fx) + Math.abs(y - c.fy) * 1.2; // angular chips
        return mix(B, chips[Math.floor(((c.id * 13.3) % 1) * 3)], step(d, r, 1.5));
      });
    },
    glitter(ctx, w, h, o, A, B) {
      const cell = Math.max(2, Math.round(3 * (o.scale / 100)));
      pixels(ctx, w, h, (x, y) => {
        const s = hash2(Math.floor(x / cell), Math.floor(y / cell), o.seed);
        return mix(B, A, Math.pow(s, 5) * 1.2 > 1 ? 1 : Math.pow(s, 5) * 1.2);
      });
    },
    // ----- patriotic & sports, nature -----
    lightning(ctx, w, h, o, A, B, u) {
      rotated(ctx, w, h, o.angle, (d) => {
        ctx.fillStyle = css(A);
        const gx = u * 2.2, gy = u * 3.2;
        for (let y = 0, r = 0; y < d + gy; y += gy, r++) {
          for (let x = (r % 2) * gx / 2; x < d + gx; x += gx) {
            const s = u * (0.8 + 0.4 * hash2(Math.round(x), r, o.seed));
            const pts = [[0.35, -1.4], [-0.45, 0.15], [0.05, 0.15], [-0.35, 1.4], [0.5, -0.25], [0, -0.25], [0.45, -1.4]];
            ctx.beginPath(); pts.forEach(([a, b]) => ctx.lineTo(x + a * s, y + b * s)); ctx.closePath(); ctx.fill();
          }
        }
      });
    },
    sunburst(ctx, w, h, o, A) {
      const rays = Math.max(8, Math.round(24 * 100 / Math.max(20, o.scale)));
      const R = Math.hypot(w, h);
      ctx.fillStyle = css(A);
      for (let k = 0; k < rays; k++) {
        const a0 = (o.angle || 0) * Math.PI / 180 + (k * 2 * Math.PI) / rays;
        ctx.beginPath(); ctx.moveTo(w / 2, h / 2);
        ctx.arc(w / 2, h / 2, R, a0, a0 + Math.PI / rays);
        ctx.closePath(); ctx.fill();
      }
    },
    waves(ctx, w, h, o, A, B, u) {
      const at = turn(w, h, o.angle), mid = mix(A, B, 0.5);
      pixels(ctx, w, h, (x, y) => {
        const [rx, ry] = at(x, y);
        const v = (ry + Math.sin(rx / (u * 1.1)) * u * 0.45) / (u * 0.6);
        const k = ((Math.floor(v) % 3) + 3) % 3;
        return k === 0 ? A : k === 1 ? mid : B;
      });
    },
  };

  function drawOpaque(ctx, w, h, opts) {
    const o = Object.assign({ type: 'stripes', a: '#ffffff', b: '#000000', scale: 100, angle: 0, seed: 7 }, opts);
    const A = hex(o.a), B = hex(o.b);
    const u = Math.max(4, 40 * (o.scale / 100)); // base cell size in px
    ctx.save();
    ctx.fillStyle = css(B);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = css(A);
    ctx.strokeStyle = css(A);
    switch (o.type) {
      case 'stripes':
        rotated(ctx, w, h, o.angle, (d) => { for (let x = 0; x < d; x += u * 2) ctx.fillRect(x, 0, u, d); });
        break;
      case 'pinstripes':
        rotated(ctx, w, h, o.angle, (d) => { const lw = Math.max(1, u / 10); for (let x = 0; x < d; x += u) ctx.fillRect(x, 0, lw, d); });
        break;
      case 'chevron':
        rotated(ctx, w, h, o.angle, (d) => {
          ctx.lineWidth = u * 0.5; ctx.lineJoin = 'miter';
          for (let y = -u; y < d + u; y += u * 1.2) {
            ctx.beginPath();
            for (let x = 0, k = 0; x <= d + u; x += u, k++) ctx.lineTo(x, y + (k % 2 ? u * 0.6 : 0));
            ctx.stroke();
          }
        });
        break;
      case 'plaid':
        rotated(ctx, w, h, o.angle, (d) => {
          ctx.globalAlpha = 0.55;
          for (let x = 0; x < d; x += u * 3) { ctx.fillRect(x, 0, u * 1.2, d); ctx.fillRect(0, x, d, u * 1.2); }
          ctx.globalAlpha = 0.9;
          const lw = Math.max(1, u / 8);
          for (let x = u * 1.8; x < d; x += u * 3) { ctx.fillRect(x, 0, lw, d); ctx.fillRect(0, x, d, lw); }
          ctx.globalAlpha = 1;
        });
        break;
      case 'checker':
        rotated(ctx, w, h, o.angle, (d) => {
          for (let y = 0, r = 0; y < d; y += u, r++) for (let x = (r % 2) * u; x < d; x += u * 2) ctx.fillRect(x, y, u, u);
        });
        break;
      case 'diamonds': {
        // Argyle: a checkerboard turned 45° and stretched into tall diamonds, with thin crossing lines.
        const d = Math.ceil(Math.hypot(w, h)) * 2, s2 = u * 1.1;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate((o.angle || 0) * Math.PI / 180);
        ctx.scale(1, 1.6);
        ctx.rotate(Math.PI / 4);
        for (let y = -d, r = 0; y < d; y += s2, r++) for (let x = -d + (r % 2) * s2; x < d; x += s2 * 2) ctx.fillRect(x, y, s2, s2);
        ctx.strokeStyle = css(mix(A, B, 0.5));
        ctx.lineWidth = Math.max(1, u / 16);
        ctx.setLineDash([u / 5, u / 7]);
        for (let x = -d + s2 / 2; x < d; x += s2 * 2) {
          ctx.beginPath(); ctx.moveTo(x, -d); ctx.lineTo(x, d); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-d, x); ctx.lineTo(d, x); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'dots':
        rotated(ctx, w, h, o.angle, (d) => {
          for (let y = 0, r = 0; y < d + u; y += u, r++) {
            for (let x = (r % 2) * u / 2; x < d + u; x += u) { ctx.beginPath(); ctx.arc(x, y, u * 0.28, 0, Math.PI * 2); ctx.fill(); }
          }
        });
        break;
      case 'houndstooth':
        // The real weave: 2/2 twill with threads in bands of four light / four dark.
        rotated(ctx, w, h, o.angle, (d) => {
          const c = Math.max(1.5, u / 5);
          const n = Math.ceil(d / c);
          for (let cy = 0; cy < n; cy++) {
            for (let cx = 0; cx < n; cx++) {
              const warpUp = (cx + cy) % 4 < 2;
              if (warpUp ? cx % 8 < 4 : cy % 8 < 4) ctx.fillRect(cx * c, cy * c, c + 0.5, c + 0.5);
            }
          }
        });
        break;
      case 'crosshatch':
        rotated(ctx, w, h, o.angle, (d) => {
          ctx.lineWidth = Math.max(1, u / 9);
          for (let x = -d; x < d * 2; x += u * 0.7) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + d, d); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x + d, 0); ctx.lineTo(x, d); ctx.stroke();
          }
        });
        break;
      case 'honeycomb':
        rotated(ctx, w, h, o.angle, (d) => {
          const r = u * 0.6, hh = Math.sqrt(3) * r;
          ctx.lineWidth = Math.max(1, u / 10);
          for (let y = 0, row = 0; y < d + hh; y += hh / 2, row++) {
            for (let x = (row % 2) * 1.5 * r; x < d + 3 * r; x += 3 * r) {
              ctx.beginPath();
              for (let k = 0; k < 6; k++) ctx.lineTo(x + r * Math.cos(k * Math.PI / 3), y + r * Math.sin(k * Math.PI / 3));
              ctx.closePath(); ctx.stroke();
            }
          }
        });
        break;
      case 'carbon':
        rotated(ctx, w, h, o.angle, (d) => {
          const s = u * 0.5;
          for (let y = 0, r = 0; y < d; y += s, r++) {
            for (let x = 0, c = 0; x < d; x += s, c++) {
              const g = ctx.createLinearGradient(x, y, (r + c) % 2 ? x + s : x, (r + c) % 2 ? y : y + s);
              g.addColorStop(0, css(mix(B, A, 0.15))); g.addColorStop(0.5, css(mix(B, A, 0.75))); g.addColorStop(1, css(mix(B, A, 0.15)));
              ctx.fillStyle = g; ctx.fillRect(x, y, s, s);
            }
          }
        });
        break;
      case 'gradient':
        rotated(ctx, w, h, o.angle, (d) => {
          const g = ctx.createLinearGradient(0, 0, d, 0);
          g.addColorStop(0, css(A)); g.addColorStop(1, css(B));
          ctx.fillStyle = g; ctx.fillRect(0, 0, d, d);
        });
        break;
      case 'camo': {
        const n = noise2(o.seed), mid = mix(A, B, 0.5), dark = mix(B, [0, 0, 0], 0.35), k = 1 / (u * 2.2);
        pixels(ctx, w, h, (x, y) => { const v = n(x * k, y * k); return v < 0.42 ? A : v < 0.52 ? mid : v < 0.62 ? B : dark; });
        break;
      }
      case 'digicamo': {
        const n = noise2(o.seed), mid = mix(A, B, 0.5), dark = mix(B, [0, 0, 0], 0.35), px = Math.max(2, Math.round(u / 6)), k = 1 / (u * 2.2);
        pixels(ctx, w, h, (x, y) => {
          const qx = Math.floor(x / px) * px, qy = Math.floor(y / px) * px;
          const v = n(qx * k, qy * k);
          return v < 0.42 ? A : v < 0.52 ? mid : v < 0.62 ? B : dark;
        });
        break;
      }
      case 'topo': {
        const n = noise2(o.seed), k = 1 / (u * 3), levels = 14;
        pixels(ctx, w, h, (x, y) => {
          const v = n(x * k, y * k) * levels;
          const f = v - Math.floor(v);
          return f < 0.12 ? A : B;
        });
        break;
      }
      case 'speckle': {
        const n = noise2(o.seed);
        let s = o.seed * 7919 + 1;
        const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        const density = 0.08;
        pixels(ctx, w, h, (x, y) => {
          const v = n(x / (u * 1.5), y / (u * 1.5));
          const base = mix(B, A, v * 0.35);
          return rand() < density ? mix(A, base, rand() * 0.4) : base;
        });
        break;
      }
      case 'flannel': {
        // A tartan sett woven as 2/2 twill: each pixel shows the warp or the weft thread.
        const dark = mix(B, [0, 0, 0], 0.45), mid = mix(A, B, 0.5), light = mix(A, [255, 255, 255], 0.35);
        const sett = [[A, 8], [dark, 2], [A, 2], [dark, 2], [B, 10], [mid, 3], [B, 3], [light, 1], [B, 3], [mid, 3]];
        const band = [];
        sett.forEach(([c, n]) => { for (let i = 0; i < n; i++) band.push(c); });
        const t = Math.max(1, u / 14); // thread width
        const at = turn(w, h, o.angle);
        const L = band.length, wrap = (i) => ((i % L) + L) % L;
        pixels(ctx, w, h, (x, y) => {
          const [rx, ry] = at(x, y);
          const cx = Math.floor(rx / t), cy = Math.floor(ry / t);
          const warpUp = ((cx + cy) % 4 + 4) % 4 < 2;
          const top = band[wrap(warpUp ? cx : cy)], under = band[wrap(warpUp ? cy : cx)];
          return mix(top, under, 0.3); // brushed cotton: the thread below shows through
        });
        break;
      }
      case 'stars':
        rotated(ctx, w, h, o.angle, (d) => {
          const g = u * 1.5;
          for (let y = 0, r = 0; y < d + g; y += g * 0.8, r++) {
            for (let x = (r % 2) * g / 2; x < d + g; x += g) star(ctx, x, y, u * 0.4);
          }
        });
        break;
      case 'flag': {
        // Thirteen stripes with a canton of stars, sized to the canvas.
        const sh = h / 13;
        for (let i = 0; i < 13; i += 2) ctx.fillRect(0, i * sh, w, sh);
        const cw = w * 0.4, ch = sh * 7;
        ctx.fillStyle = css(mix(B, [0, 0, 0], 0.35));
        ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = css(A);
        const r = Math.min(cw / 12, ch / 10) * 0.42 * (o.scale / 100);
        for (let row = 0; row < 9; row++) {
          const n = row % 2 ? 5 : 6;
          for (let k = 0; k < n; k++) star(ctx, cw * ((k * 2 + (row % 2 ? 2 : 1)) / 12), ch * ((row + 1) / 10), r);
        }
        break;
      }
      case 'tribal':
        // Tribal band: a spine with thin, sharp, hooked thorns sweeping off both
        // sides, big and small alternating.
        rotated(ctx, w, h, o.angle, (d) => {
          const k = u * 1.1;
          const thorn = (x, y, size, up, dir) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(k * size * dir, k * size * (up ? 1 : -1));
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-0.05, -0.75, 0.55, -1.3, 1.55, -1.2); // outer edge out to the point
            ctx.bezierCurveTo(0.75, -1.0, 0.42, -0.6, 0.4, 0); // inner edge, tapering back
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          };
          const row = k * 3.6;
          for (let y = k * 1.8, r = 0; y < d + row; y += row, r++) {
            const dir = r % 2 ? -1 : 1;
            ctx.beginPath();
            ctx.ellipse(d / 2, y, d / 2 + k, k * 0.13, 0, 0, Math.PI * 2);
            ctx.fill();
            for (let x = -k * 3, i = 0; x < d + k * 3; x += k * 1.1, i++) {
              const big = i % 2 === 0;
              thorn(x, y, big ? 1 : 0.6, true, dir);
              thorn(x + k * 0.55 * dir, y, big ? 0.6 : 1, false, dir);
            }
          }
        });
        break;
      case 'woodgrain': {
        const n = noise2(o.seed), at = turn(w, h, o.angle), dark = mix(B, [0, 0, 0], 0.25);
        pixels(ctx, w, h, (x, y) => {
          const [rx, ry] = at(x, y);
          // Long grain along x: rings from noise stretched along the board, plus fine streaks.
          const v = n(rx / (u * 12), ry / (u * 1.2)) * 9 + ry / (u * 2.5);
          const ring = v - Math.floor(v);
          const streak = n(rx / (u * 0.6), ry / (u * 0.08)) * 0.35;
          const t = Math.min(1, Math.pow(ring, 3) * 1.4 + streak);
          return t > 0.85 ? dark : mix(B, A, t);
        });
        break;
      }
      default:
        if (EXTRA[o.type]) EXTRA[o.type](ctx, w, h, o, A, B, u);
        break;
    }
    ctx.restore();
  }

  root.TBPatterns = { TYPES, CATEGORIES, draw };
})(typeof window !== 'undefined' ? window : globalThis);

// Generated patterns for the Mask & Stripe Studio: each fills a whole canvas
// from two colors, a scale, an angle and (for the random ones) a seed.
//   TBPatterns.draw(ctx, w, h, { type, a, b, scale, angle, seed })
//   a / b: '#rrggbb' or 'transparent' (that part of the pattern is see-through)
//   TBPatterns.TYPES -> [{ id, label, angle, seed, defaultAngle }]   (angle/seed: which controls apply)
(function (root) {
  'use strict';

  const TYPES = [
    { id: 'stripes', label: 'Stripes', angle: true, defaultAngle: 45 },
    { id: 'pinstripes', label: 'Pinstripes', angle: true, defaultAngle: 0 },
    { id: 'chevron', label: 'Chevron', angle: true, defaultAngle: 0 },
    { id: 'plaid', label: 'Plaid', angle: true, defaultAngle: 0 },
    { id: 'checker', label: 'Checkerboard', angle: true, defaultAngle: 0 },
    { id: 'diamonds', label: 'Diamonds / argyle', angle: true, defaultAngle: 0 },
    { id: 'dots', label: 'Polka dots', angle: true, defaultAngle: 0 },
    { id: 'houndstooth', label: 'Houndstooth', angle: true, defaultAngle: 0 },
    { id: 'crosshatch', label: 'Crosshatch', angle: true, defaultAngle: 0 },
    { id: 'honeycomb', label: 'Honeycomb', angle: true, defaultAngle: 0 },
    { id: 'carbon', label: 'Carbon fiber', angle: true, defaultAngle: 0 },
    { id: 'gradient', label: 'Gradient', angle: true, defaultAngle: 90 },
    { id: 'camo', label: 'Camo', seed: true },
    { id: 'digicamo', label: 'Digital camo', seed: true },
    { id: 'topo', label: 'Topographic lines', seed: true },
    { id: 'speckle', label: 'Speckle / granite', seed: true },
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
      default:
        break;
    }
    ctx.restore();
  }

  root.TBPatterns = { TYPES, draw };
})(typeof window !== 'undefined' ? window : globalThis);

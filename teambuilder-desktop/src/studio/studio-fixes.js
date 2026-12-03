// Loaded before RBNBNKS' studio.js (see tools/import-design-studio.js).
// studio.js calls curveData() for Arch but doesn't define it, so arching
// text failed; this supplies the five arch shapes it offers.
(function () {
  'use strict';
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
})();

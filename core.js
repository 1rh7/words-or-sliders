// Shared image code (browser + Node, no dependencies, no canvas): procedural test images,
// the two-reference blend, and a colour-difference metric.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.WordsOrSliders = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CONTROLS = ["edges", "palette", "texture", "contrast"];
  const K_PALETTE = 6;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function hsl(h, s, l) {
    const f = (n) => {
      const k = (n + h * 12) % 12;
      return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [f(0) * 255, f(8) * 255, f(4) * 255];
  }

  // ───────────── Procedural test images ─────────────
  // Generated from a seed so the experiment needs no external (possibly copyrighted) images
  // and anyone can regenerate exactly the same set.

  /** A "shape" reference: sky, sun, three ridges and one foreground object. Greyish, strong silhouettes. */
  function makeShape(seed, w, h) {
    const r = mulberry32(seed * 7919 + 13);
    const hue = r();
    const skyTop = hsl(hue, 0.15 + r() * 0.2, 0.78 + r() * 0.12);
    const skyBottom = hsl(hue + 0.05, 0.2, 0.5 + r() * 0.15);
    const sun = { x: 0.15 + r() * 0.7, y: 0.15 + r() * 0.25, rad: 0.07 + r() * 0.08 };
    const ridges = [0, 1, 2].map((k) => ({
      base: 0.52 + k * 0.14 + r() * 0.05,
      amp: 0.16 - k * 0.04 + r() * 0.05,
      f1: 2 + r() * 4,
      f2: 7 + r() * 9,
      p1: r() * 6.28,
      p2: r() * 6.28,
      colour: hsl(hue + 0.02 * k, 0.18, 0.42 - k * 0.13),
    }));
    const kind = Math.floor(r() * 4); // 0 arch, 1 pillars, 2 block, 3 triangle
    const ox = 0.2 + r() * 0.5;
    const ow = 0.12 + r() * 0.1;
    const oh = 0.35 + r() * 0.25;
    const dark = hsl(hue, 0.2, 0.08);
    const inObject = (x, y) => {
      const u = (x - ox) / ow;
      const v = (1 - y) / oh;
      if (u < 0 || u > 1 || v < 0 || v > 1) return false;
      if (kind === 0) {
        const cx = u - 0.5;
        const cy = v - 0.72;
        const outer = v <= 0.72 ? Math.abs(cx) <= 0.5 : cx * cx + cy * cy * 3.2 <= 0.25;
        const inner = v <= 0.72 ? Math.abs(cx) <= 0.27 : cx * cx + cy * cy * 3.2 <= 0.073;
        return outer && !inner;
      }
      if (kind === 1) return u < 0.22 || u > 0.78 || v > 0.86;
      if (kind === 2) return v < 0.8 || Math.abs(u - 0.5) < 0.18;
      return Math.abs(u - 0.5) < (1 - v) * 0.5;
    };
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) {
      const y = j / (h - 1);
      for (let i = 0; i < w; i++) {
        const x = i / (w - 1);
        let c = [mix(skyTop[0], skyBottom[0], y), mix(skyTop[1], skyBottom[1], y), mix(skyTop[2], skyBottom[2], y)];
        const dx = (x - sun.x) * (w / h);
        if (dx * dx + (y - sun.y) ** 2 < sun.rad ** 2) c = [250, 246, 236];
        for (const g of ridges) {
          const top = g.base - Math.abs(Math.sin(x * g.f1 + g.p1) * g.amp + Math.sin(x * g.f2 + g.p2) * g.amp * 0.25);
          if (y > top) c = g.colour;
        }
        if (inObject(x, y)) c = dark;
        const p = (j * w + i) * 4;
        data[p] = c[0];
        data[p + 1] = c[1];
        data[p + 2] = c[2];
        data[p + 3] = 255;
      }
    }
    return { w, h, data };
  }

  /** A "material" reference: veined noise in a seeded colour ramp, with grain. Colourful, no silhouettes. */
  function makeMaterial(seed, w, h) {
    const r = mulberry32(seed * 104729 + 71);
    const h0 = r();
    const spread = 0.08 + r() * 0.35;
    const stops = Array.from({ length: 6 }, (_, k) => hsl(h0 + spread * (k / 5 - 0.5) + (k === 4 ? 0.45 * (r() - 0.3) : 0), 0.35 + r() * 0.45, 0.12 + k * 0.15 + r() * 0.04));
    const scale = 3 + r() * 5;
    const vein = 2 + r() * 7;
    const angle = r() * Math.PI;
    const grainAmp = 6 + r() * 22;
    const off = r() * 100;
    const hash = (x, y) => {
      const s = Math.sin(x * 127.1 + y * 311.7 + off) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x, y) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const xf = smooth(x - xi);
      const yf = smooth(y - yi);
      const a = hash(xi, yi);
      const b = hash(xi + 1, yi);
      const c = hash(xi, yi + 1);
      const d = hash(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
    const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2, y * 2) * 0.25 + noise(x * 4, y * 4) * 0.125 + noise(x * 8, y * 8) * 0.0625;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const x = (i / w) * scale * (w / h);
        const y = (j / h) * scale;
        const n = fbm(x, y);
        const v = clamp01(n * 0.9 + (1 - Math.abs(Math.sin((x * ca + y * sa) * vein * 0.35 + n * 6))) * 0.25);
        const pos = Math.min(4.999, v * 5);
        const k = Math.floor(pos);
        const f = pos - k;
        const g = (hash(i * 1.37, j * 1.91) - 0.5) * grainAmp;
        const p = (j * w + i) * 4;
        for (let ch = 0; ch < 3; ch++) data[p + ch] = mix(stops[k][ch], stops[k + 1][ch], f) + g;
        data[p + 3] = 255;
      }
    }
    return { w, h, data };
  }

  // ───────────── Analysis ─────────────

  function luminance(img) {
    const n = img.w * img.h;
    const lum = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) lum[i] = (0.2126 * img.data[p] + 0.7152 * img.data[p + 1] + 0.0722 * img.data[p + 2]) / 255;
    return lum;
  }

  function sobel(lum, w, h) {
    const e = new Float32Array(w * h);
    let max = 1e-6;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
        const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1];
        const m = Math.hypot(gx, gy);
        e[i] = m;
        if (m > max) max = m;
      }
    for (let i = 0; i < e.length; i++) e[i] = Math.min(1, Math.pow(e[i] / max, 0.6) * 1.15);
    return e;
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(src.length);
    const dst = new Float32Array(src.length);
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = acc / n;
        acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        dst[y * w + x] = acc / n;
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return dst;
  }

  /** k-means++ with a fixed seed on a pixel sample; colours sorted from dark to light. */
  function palette(img, k = K_PALETTE) {
    const total = img.w * img.h;
    const step = Math.max(1, Math.floor(total / 4000));
    const pts = [];
    for (let i = 0; i < total; i += step) pts.push([img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]]);
    const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    const rand = mulberry32(7);
    const centers = [pts[Math.floor(rand() * pts.length)].slice()];
    while (centers.length < k) {
      const dist = pts.map((p) => Math.min(...centers.map((c) => d2(p, c))));
      let r = rand() * (dist.reduce((a, b) => a + b, 0) || 1);
      let idx = 0;
      while (r > dist[idx] && idx < dist.length - 1) r -= dist[idx++];
      centers.push(pts[idx].slice());
    }
    for (let it = 0; it < 12; it++) {
      const acc = centers.map(() => [0, 0, 0, 0]);
      for (const p of pts) {
        let best = 0;
        let bd = Infinity;
        for (let c = 0; c < k; c++) {
          const d = d2(p, centers[c]);
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
        acc[best][0] += p[0];
        acc[best][1] += p[1];
        acc[best][2] += p[2];
        acc[best][3]++;
      }
      acc.forEach((a, c) => {
        if (a[3]) centers[c] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
      });
    }
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return centers.sort((p, q) => lum(p) - lum(q));
  }

  function analyse(img) {
    const lum = luminance(img);
    const blur = boxBlur(lum, img.w, img.h, 3);
    const detail = new Float32Array(lum.length);
    for (let i = 0; i < lum.length; i++) detail[i] = lum[i] - blur[i];
    return { w: img.w, h: img.h, img, lum, edges: sobel(lum, img.w, img.h), detail, pal: palette(img) };
  }

  // ───────────── The blend ─────────────

  /**
   * Shape of A, material of B. All four parameters are in [0, 1]:
   *  edges    0 = no contours            1 = strong dark contours along A's edges
   *  palette  0 = A's own colours        1 = B's colours (gradient map on A's lightness)
   *  texture  0 = smooth                 1 = B's fine detail fully added
   *  contrast 0 = flat (slope 0.5)       1 = harsh (slope 2) on A's lightness
   * Returns RGBA bytes.
   */
  function blend(A, B, p, out) {
    const n = A.w * A.h;
    const data = out ?? new Uint8ClampedArray(n * 4);
    const pal = A.pal.map((ca, i) => ca.map((v, j) => v * (1 - p.palette) + B.pal[i][j] * p.palette));
    const last = pal.length - 1;
    const slope = 0.5 + p.contrast * 1.5;
    const tex = p.texture * 300;
    const ink = p.edges * 0.85;
    for (let i = 0, q = 0; i < n; i++, q += 4) {
      const L = clamp01((A.lum[i] - 0.5) * slope + 0.5);
      const pos = L * last;
      const k = Math.min(last - 1, Math.floor(pos));
      const f = pos - k;
      const c0 = pal[k];
      const c1 = pal[k + 1];
      const t = B.detail[i] * tex;
      const m = 1 - A.edges[i] * ink;
      data[q] = (c0[0] + (c1[0] - c0[0]) * f + t) * m;
      data[q + 1] = (c0[1] + (c1[1] - c0[1]) * f + t) * m;
      data[q + 2] = (c0[2] + (c1[2] - c0[2]) * f + t) * m;
      data[q + 3] = 255;
    }
    return data;
  }

  // ───────────── Colour difference ─────────────

  const LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  const fLab = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  /** RGBA bytes → CIELAB (D65), as one Float32Array [L, a, b, L, a, b, …]. */
  function toLab(rgba, out) {
    const n = rgba.length / 4;
    const lab = out ?? new Float32Array(n * 3);
    for (let i = 0, p = 0, q = 0; i < n; i++, p += 4, q += 3) {
      const r = LIN[rgba[p]];
      const g = LIN[rgba[p + 1]];
      const b = LIN[rgba[p + 2]];
      const fx = fLab((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
      const fy = fLab(0.2126 * r + 0.7152 * g + 0.0722 * b);
      const fz = fLab((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
      lab[q] = 116 * fy - 16;
      lab[q + 1] = 500 * (fx - fy);
      lab[q + 2] = 200 * (fy - fz);
    }
    return lab;
  }

  /** Mean CIE76 colour difference (ΔE*ab) over all pixels; optional per-pixel map. */
  function meanDeltaE(lab1, lab2, map) {
    const n = lab1.length / 3;
    let sum = 0;
    for (let i = 0, q = 0; i < n; i++, q += 3) {
      const d = Math.sqrt((lab1[q] - lab2[q]) ** 2 + (lab1[q + 1] - lab2[q + 1]) ** 2 + (lab1[q + 2] - lab2[q + 2]) ** 2);
      if (map) map[i] = d;
      sum += d;
    }
    return sum / n;
  }

  // ───────────── Words ─────────────

  /** A verbal scale with k levels, endpoints included: k = 3 → 0, 0.5, 1 ("none", "half", "fully"). */
  const evenLevels = (k) => Array.from({ length: k }, (_, i) => i / (k - 1));
  /** Nearest level index. */
  const nearest = (levels, v) => levels.reduce((best, l, i) => (Math.abs(l - v) < Math.abs(levels[best] - v) ? i : best), 0);

  const WORDS = {
    2: ["no", "yes"],
    3: ["none", "half", "fully"],
    5: ["none", "a little", "half", "mostly", "fully"],
    7: ["none", "very little", "a little", "half", "quite a lot", "mostly", "fully"],
  };

  return { CONTROLS, WORDS, mulberry32, makeShape, makeMaterial, analyse, blend, toLab, meanDeltaE, evenLevels, nearest };
});

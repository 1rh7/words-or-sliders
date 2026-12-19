// External check (EXTERNAL_CHECK.md): the same experiment as run.mjs on real images
// (The Met Open Access, CC0, fetched by experiments/fetch-met.py into data/met/).
// Everything after the image loading is the code of run.mjs, unchanged.
// Usage: node experiments/run-real.mjs
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const W = require("../core.js");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Minimal PNG reader: 8-bit RGB or RGBA, not interlaced (what fetch-met.py writes). Returns {w, h, data: RGBA}. */
function readPng(file) {
  const b = fs.readFileSync(file);
  let p = 8;
  let w = 0;
  let h = 0;
  let channels = 0;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p);
    const type = b.toString("ascii", p + 4, p + 8);
    const body = b.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      if (body[8] !== 8 || (body[9] !== 2 && body[9] !== 6) || body[12] !== 0) throw new Error(`unsupported PNG: ${file}`);
      channels = body[9] === 2 ? 3 : 4;
    } else if (type === "IDAT") idat.push(body);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= channels ? px[y * stride + x - channels] : 0;
      const up = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? px[(y - 1) * stride + x - channels] : 0;
      let pred = 0;
      if (f === 1) pred = a;
      else if (f === 2) pred = up;
      else if (f === 3) pred = (a + up) >> 1;
      else if (f === 4) {
        const q = a + up - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - up);
        const pc = Math.abs(q - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      px[y * stride + x] = (v + pred) & 255;
    }
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = px[i * channels];
    data[i * 4 + 1] = px[i * channels + 1];
    data[i * 4 + 2] = px[i * channels + 2];
    data[i * 4 + 3] = 255;
  }
  return { w, h, data };
}

const SIZE = [240, 160];
const N_SHAPES = 16;
const N_MATERIALS = 16;
const SETTINGS_PER_PAIR = 12;
const KS = [2, 3, 5, 7];
const STEPS = 20;
const JND = 2.3;

const t0 = Date.now();
const load = (role, n) => Array.from({ length: n }, (_, i) => W.analyse(readPng(path.join(ROOT, "data", "met", `${role}${String(i + 1).padStart(2, "0")}.png`))));
const shapes = load("A", N_SHAPES);
const materials = load("B", N_MATERIALS);
const pairs = [];
for (let s = 0; s < N_SHAPES; s++) for (let m = 0; m < N_MATERIALS; m++) pairs.push({ A: shapes[s], B: materials[m], train: (s + m) % 2 === 0, id: `${s + 1}-${m + 1}` });

const n = SIZE[0] * SIZE[1];
const buf = new Uint8ClampedArray(n * 4);
const labOf = (A, B, p) => W.toLab(W.blend(A, B, p, buf), new Float32Array(n * 3));
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const sd = (a) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
const quantile = (a, q) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
const stats = (a) => ({ n: a.length, mean: r2(mean(a)), median: r2(quantile(a, 0.5)), p90: r2(quantile(a, 0.9)), belowJnd: r3(a.filter((x) => x <= JND).length / a.length) });

// ── Part A. How much does each control change the image, and how evenly along its range? ──
const sensitivity = {};
const trainCurves = {};
for (const c of W.CONTROLS) {
  const lengths = [];
  const unevenness = [];
  const curves = [];
  const curvesTrain = [];
  for (const pair of pairs) {
    const frames = [];
    for (let i = 0; i <= STEPS; i++) frames.push(labOf(pair.A, pair.B, { edges: 0.5, palette: 0.5, texture: 0.5, contrast: 0.5, [c]: i / STEPS }));
    const d = [];
    for (let i = 0; i < STEPS; i++) d.push(W.meanDeltaE(frames[i], frames[i + 1]));
    const total = d.reduce((a, b) => a + b, 0);
    lengths.push(total);
    unevenness.push(sd(d) / mean(d));
    const cum = [0];
    for (const x of d) cum.push(cum[cum.length - 1] + x / total);
    curves.push(cum);
    if (pair.train) curvesTrain.push(cum);
  }
  const avg = (cs) => cs[0].map((_, i) => mean(cs.map((cu) => cu[i])));
  sensitivity[c] = { pathLength: { mean: r2(mean(lengths)), sd: r2(sd(lengths)), min: r2(Math.min(...lengths)), max: r2(Math.max(...lengths)) }, stepUnevenness: r3(mean(unevenness)), cumulative: avg(curves).map(r3) };
  trainCurves[c] = avg(curvesTrain);
}

// Levels spaced evenly in *effect* rather than in value: invert the mean cumulative curve of the training pairs.
function evenEffectLevels(c, k) {
  const cum = trainCurves[c];
  return Array.from({ length: k }, (_, i) => {
    const target = i / (k - 1);
    let j = 0;
    while (j < STEPS - 1 && cum[j + 1] < target) j++;
    const f = cum[j + 1] === cum[j] ? 0 : (target - cum[j]) / (cum[j + 1] - cum[j]);
    return Math.min(1, Math.max(0, (j + f) / STEPS));
  });
}

// ── Part B. Reconstruction error when one control, or all four, are said with k words. ──
const errors = { perControl: {}, all: {}, allTestEven: {}, allTestEvenEffect: {} };
for (const c of W.CONTROLS) errors.perControl[c] = Object.fromEntries(KS.map((k) => [k, []]));
for (const k of KS) {
  errors.all[k] = [];
  errors.allTestEven[k] = [];
  errors.allTestEvenEffect[k] = [];
}
const levelsEven = Object.fromEntries(KS.map((k) => [k, W.evenLevels(k)]));
const levelsEffect = Object.fromEntries(KS.map((k) => [k, Object.fromEntries(W.CONTROLS.map((c) => [c, evenEffectLevels(c, k)]))]));
const snap = (levels, v) => levels[W.nearest(levels, v)];
const perPairAll5 = [];

pairs.forEach((pair, pi) => {
  const rnd = W.mulberry32(5000 + pi);
  const pairErr = [];
  for (let s = 0; s < SETTINGS_PER_PAIR; s++) {
    const setting = Object.fromEntries(W.CONTROLS.map((c) => [c, rnd()]));
    const intended = labOf(pair.A, pair.B, setting);
    for (const k of KS) {
      for (const c of W.CONTROLS) errors.perControl[c][k].push(W.meanDeltaE(intended, labOf(pair.A, pair.B, { ...setting, [c]: snap(levelsEven[k], setting[c]) })));
      const allEven = W.meanDeltaE(intended, labOf(pair.A, pair.B, Object.fromEntries(W.CONTROLS.map((c) => [c, snap(levelsEven[k], setting[c])]))));
      errors.all[k].push(allEven);
      if (k === 5) pairErr.push(allEven);
      if (!pair.train) {
        errors.allTestEven[k].push(allEven);
        errors.allTestEvenEffect[k].push(W.meanDeltaE(intended, labOf(pair.A, pair.B, Object.fromEntries(W.CONTROLS.map((c) => [c, snap(levelsEffect[k][c], setting[c])])))));
      }
    }
  }
  perPairAll5.push(mean(pairErr));
});

const out = {
  date: new Date().toISOString().slice(0, 10),
  setup: { images: "The Met Open Access (CC0), 32 rows drawn with seed 2026", imageSize: SIZE, shapes: N_SHAPES, materials: N_MATERIALS, pairs: pairs.length, settingsPerPair: SETTINGS_PER_PAIR, ks: KS, steps: STEPS, jnd: JND, metric: "mean CIE76 ΔE*ab over all pixels" },
  sensitivity,
  wordsOneControl: Object.fromEntries(W.CONTROLS.map((c) => [c, Object.fromEntries(KS.map((k) => [k, stats(errors.perControl[c][k])]))])),
  wordsAllControls: Object.fromEntries(KS.map((k) => [k, stats(errors.all[k])])),
  betweenPairs: { k: 5, meanOfPairMeans: r2(mean(perPairAll5)), sd: r2(sd(perPairAll5)), min: r2(Math.min(...perPairAll5)), max: r2(Math.max(...perPairAll5)) },
  heldOut: {
    note: "Level positions fitted on 32 pairs, error measured on the other 32.",
    evenInValue: Object.fromEntries(KS.map((k) => [k, stats(errors.allTestEven[k])])),
    evenInEffect: Object.fromEntries(KS.map((k) => [k, stats(errors.allTestEvenEffect[k])])),
    levels: Object.fromEntries(KS.map((k) => [k, Object.fromEntries(W.CONTROLS.map((c) => [c, levelsEffect[k][c].map(r3)]))])),
  },
  seconds: Math.round((Date.now() - t0) / 1000),
};
fs.writeFileSync(path.join(ROOT, "results", "results-real.json"), JSON.stringify(out, null, 1));

console.log(`${pairs.length} pairs × ${SETTINGS_PER_PAIR} settings, ${out.seconds} s\n`);
console.log("A. Sensitivity (ΔE travelled over the full range; unevenness = sd/mean of 20 steps)");
for (const c of W.CONTROLS) console.log(" ", c.padEnd(9), `path ${sensitivity[c].pathLength.mean} ± ${sensitivity[c].pathLength.sd}`, `uneven ${sensitivity[c].stepUnevenness}`);
console.log("\nB. Mean ΔE when ONE control is said with k words (others exact)");
console.log("  control   " + KS.map((k) => `k=${k}`.padEnd(8)).join(""));
for (const c of W.CONTROLS) console.log(" ", c.padEnd(9), KS.map((k) => String(out.wordsOneControl[c][k].mean).padEnd(8)).join(""));
console.log("  ALL four ", KS.map((k) => String(out.wordsAllControls[k].mean).padEnd(8)).join(""), " share ≤ JND:", KS.map((k) => out.wordsAllControls[k].belowJnd).join(" "));
console.log(`  between pairs (k=5): mean ${out.betweenPairs.meanOfPairMeans}, sd ${out.betweenPairs.sd}, range ${out.betweenPairs.min}–${out.betweenPairs.max}`);
console.log("\nC. Held-out pairs, all four controls: levels even in value vs even in effect");
for (const k of KS) console.log(`  k=${k}  value ${out.heldOut.evenInValue[k].mean}  effect ${out.heldOut.evenInEffect[k].mean}`);

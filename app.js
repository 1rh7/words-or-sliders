// Page logic: the interactive comparison (section 1) and the figures drawn from results/results.js (section 2).
"use strict";

const W = window.WordsOrSliders;
const R = window.RESULTS;
const SIZE = [480, 320];
const N_SEEDS = 8;
const LABELS = { edges: "contours", palette: "colours", texture: "texture", contrast: "contrast" };

const state = { a: { seed: 1 }, b: { seed: 1 }, k: 5 };
const $ = (id) => document.getElementById(id);
const sliders = Object.fromEntries(W.CONTROLS.map((c) => [c, $(c)]));

// ───────────── Section 1: sliders vs words ─────────────

function setReference(slot, img) {
  state[slot].analysis = W.analyse(img);
  const c = document.querySelector(`figure[data-slot="${slot}"] canvas`);
  // Thumbnail: draw the full-size image scaled down.
  const tmp = document.createElement("canvas");
  tmp.width = img.w;
  tmp.height = img.h;
  tmp.getContext("2d").putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
  c.getContext("2d").drawImage(tmp, 0, 0, c.width, c.height);
}

function loadSeed(slot) {
  const make = slot === "a" ? W.makeShape : W.makeMaterial;
  setReference(slot, make(state[slot].seed, ...SIZE));
}

function loadFile(slot, file) {
  if (!file || !file.type.startsWith("image/")) return;
  const url = URL.createObjectURL(file);
  const el = new Image();
  el.onload = () => {
    const c = document.createElement("canvas");
    [c.width, c.height] = SIZE;
    const g = c.getContext("2d", { willReadFrequently: true });
    const scale = Math.max(SIZE[0] / el.width, SIZE[1] / el.height);
    g.drawImage(el, (SIZE[0] - el.width * scale) / 2, (SIZE[1] - el.height * scale) / 2, el.width * scale, el.height * scale);
    const d = g.getImageData(0, 0, ...SIZE);
    setReference(slot, { w: SIZE[0], h: SIZE[1], data: d.data });
    URL.revokeObjectURL(url);
    render();
  };
  el.src = url;
}

function put(canvasId, rgba) {
  $(canvasId).getContext("2d").putImageData(new ImageData(rgba, ...SIZE), 0, 0);
}

function render() {
  const { a, b, k } = state;
  if (!a.analysis || !b.analysis) return;
  const exact = Object.fromEntries(W.CONTROLS.map((c) => [c, sliders[c].value / 100]));
  const levels = W.evenLevels(k);
  const index = Object.fromEntries(W.CONTROLS.map((c) => [c, W.nearest(levels, exact[c])]));
  const worded = Object.fromEntries(W.CONTROLS.map((c) => [c, levels[index[c]]]));

  const imgExact = W.blend(a.analysis, b.analysis, exact);
  const imgWorded = W.blend(a.analysis, b.analysis, worded);
  put("exact", imgExact);
  put("worded", imgWorded);

  const map = new Float32Array(SIZE[0] * SIZE[1]);
  const de = W.meanDeltaE(W.toLab(imgExact), W.toLab(imgWorded), map);
  const diff = new Uint8ClampedArray(map.length * 4);
  for (let i = 0, p = 0; i < map.length; i++, p += 4) {
    // White (no difference) → accent colour (ΔE ≥ 20).
    const t = Math.min(1, map[i] / 20);
    diff[p] = 255 - t * (255 - 180);
    diff[p + 1] = 255 - t * (255 - 70);
    diff[p + 2] = 255 - t * (255 - 27);
    diff[p + 3] = 255;
  }
  put("diff", diff);

  for (const c of W.CONTROLS) document.querySelector(`output[data-for="${c}"]`).textContent = `${sliders[c].value}%`;
  $("kLabel").textContent = k;
  $("sentence").textContent = W.CONTROLS.map((c) => `${LABELS[c]} ${W.WORDS[k][index[c]]} (${Math.round(worded[c] * 100)}%)`).join(" · ");
  $("de").textContent = de.toFixed(1);
  $("deNote").textContent = de <= R.setup.jnd ? "(under the 2.3 yardstick)" : "(above the 2.3 yardstick)";
}

for (const fig of document.querySelectorAll("figure[data-slot]")) {
  const slot = fig.dataset.slot;
  fig.querySelector("button").addEventListener("click", () => {
    state[slot].seed = (state[slot].seed % N_SEEDS) + 1;
    loadSeed(slot);
    render();
  });
  const input = fig.querySelector("input");
  input.addEventListener("change", () => loadFile(slot, input.files[0]));
}
let raf = 0;
for (const el of Object.values(sliders))
  el.addEventListener("input", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(render);
  });
for (const btn of document.querySelectorAll(".vocab button"))
  btn.addEventListener("click", () => {
    state.k = +btn.dataset.k;
    document.querySelectorAll(".vocab button").forEach((b) => b.classList.toggle("on", b === btn));
    render();
  });

// ───────────── Section 2: figures ─────────────

const INK = "#151515";
const GREY = "#8a8a8a";
const ACCENT = "#b4461b";
const STYLE = {
  palette: { stroke: ACCENT, dash: "" },
  contrast: { stroke: INK, dash: "" },
  texture: { stroke: GREY, dash: "" },
  edges: { stroke: GREY, dash: "4 3" },
};

function figureWords() {
  const w = 560;
  const h = 330;
  const m = { l: 46, r: 96, t: 28, b: 40 };
  const ks = R.setup.ks;
  const x = (i) => m.l + (i / (ks.length - 1)) * (w - m.l - m.r);
  const lo = Math.log10(0.15);
  const hi = Math.log10(20);
  const y = (v) => m.t + (1 - (Math.log10(v) - lo) / (hi - lo)) * (h - m.t - m.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Error when one setting is said with k words">`;
  for (const t of [0.2, 0.5, 1, 2, 5, 10, 20]) s += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="#ececec"/><text class="muted" x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
  s += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(R.setup.jnd)}" y2="${y(R.setup.jnd)}" stroke="${INK}" stroke-dasharray="2 4"/><text class="muted" x="${m.l + 4}" y="${y(R.setup.jnd) - 5}">ΔE = 2.3</text>`;
  ks.forEach((k, i) => (s += `<text x="${x(i)}" y="${h - m.b + 18}" text-anchor="middle">${k}</text>`));
  s += `<text class="muted" x="${(m.l + w - m.r) / 2}" y="${h - 4}" text-anchor="middle">words per setting (k)</text><text class="muted" x="${m.l - 8}" y="12" text-anchor="end">ΔE</text>`;
  for (const c of W.CONTROLS) {
    const pts = ks.map((k, i) => [x(i), y(R.wordsOneControl[c][k].mean)]);
    const st = STYLE[c];
    s += `<polyline fill="none" stroke="${st.stroke}" stroke-width="2" stroke-dasharray="${st.dash}" points="${pts.map((p) => p.join(",")).join(" ")}"/>`;
    for (const p of pts) s += `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${st.stroke}"/>`;
    // Direct labels; contours and texture end close together, so nudge them apart.
    const dy = c === "edges" ? 12 : c === "texture" ? -3 : 4;
    s += `<text x="${pts[pts.length - 1][0] + 8}" y="${pts[pts.length - 1][1] + dy}" fill="${st.stroke}" style="fill:${st.stroke}">${LABELS[c]}</text>`;
  }
  $("figWords").innerHTML = s + "</svg>";
}

function figureSensitivity() {
  const w = 440;
  const row = 44;
  const m = { l: 76, r: 44, t: 8, b: 34 };
  const order = [...W.CONTROLS].sort((a, b) => R.sensitivity[b].pathLength.mean - R.sensitivity[a].pathLength.mean);
  const h = m.t + order.length * row + m.b;
  const max = Math.max(...order.map((c) => R.sensitivity[c].pathLength.max));
  const x = (v) => m.l + (v / max) * (w - m.l - m.r);
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Total change per setting">`;
  for (const t of [0, 20, 40, 60, 80].filter((v) => v <= max)) s += `<line x1="${x(t)}" x2="${x(t)}" y1="${m.t}" y2="${h - m.b}" stroke="#ececec"/><text class="muted" x="${x(t)}" y="${h - m.b + 16}" text-anchor="middle">${t}</text>`;
  s += `<text class="muted" x="${(m.l + w - m.r) / 2}" y="${h - 2}" text-anchor="middle">ΔE travelled from 0% to 100%</text>`;
  order.forEach((c, i) => {
    const p = R.sensitivity[c].pathLength;
    const cy = m.t + i * row + row / 2;
    s += `<text x="${m.l - 10}" y="${cy + 4}" text-anchor="end">${LABELS[c]}</text>`;
    s += `<rect x="${m.l}" y="${cy - 9}" width="${x(p.mean) - m.l}" height="18" fill="${c === "palette" ? ACCENT : INK}"/>`;
    s += `<line x1="${x(p.min)}" x2="${x(p.max)}" y1="${cy}" y2="${cy}" stroke="${GREY}" stroke-width="1.5"/><line x1="${x(p.min)}" x2="${x(p.min)}" y1="${cy - 5}" y2="${cy + 5}" stroke="${GREY}"/><line x1="${x(p.max)}" x2="${x(p.max)}" y1="${cy - 5}" y2="${cy + 5}" stroke="${GREY}"/>`;
    s += `<text class="muted" x="${x(p.max) + 6}" y="${cy + 4}">${p.mean.toFixed(1)}</text>`;
  });
  $("figSens").innerHTML = s + "</svg>";
}

function findings() {
  const S = R.sensitivity;
  const one = R.wordsOneControl;
  const all = R.wordsAllControls;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const ratio = (S.palette.pathLength.mean / S.edges.pathLength.mean).toFixed(0);
  const ks = R.setup.ks;
  $("setupLine").textContent = `${R.setup.pairs} image pairs (${R.setup.shapes} shapes × ${R.setup.materials} materials, generated from seeds), ${R.setup.settingsPerPair} random settings per pair, images of ${R.setup.imageSize.join("×")} pixels. Difference is ${R.setup.metric}.`;
  const rows = W.CONTROLS.map((c) => `<tr><td>${LABELS[c]}</td>${ks.map((k) => `<td class="${one[c][k].mean <= R.setup.jnd ? "hi" : ""}">${one[c][k].mean.toFixed(2)}</td>`).join("")}</tr>`).join("");
  $("findings").innerHTML = `
    <ol>
      <li><b>The four settings are not equally worth a slider.</b> Over its full range, the colour setting moves the image by ${S.palette.pathLength.mean.toFixed(0)} ΔE, about ${ratio} times more than contours (${S.edges.pathLength.mean.toFixed(1)}) or texture (${S.texture.pathLength.mean.toFixed(1)}).</li>
      <li><b>For contours and texture, two words are enough by this metric.</b> A plain yes/no leaves a mean error of ${one.edges[2].mean.toFixed(2)} and ${one.texture[2].mean.toFixed(2)} ΔE, well under the 2.3 yardstick.</li>
      <li><b>For colours, words are not enough.</b> Five levels leave ${one.palette[5].mean.toFixed(2)} ΔE and seven still leave ${one.palette[7].mean.toFixed(2)}. Contrast sits in between: it needs about five.</li>
      <li><b>Errors add up when every setting is worded.</b> With all four settings at five levels the mean error is ${all[5].mean.toFixed(2)} ΔE and only ${pct(all[5].belowJnd)} of cases stay under 2.3 (${pct(all[7].belowJnd)} with seven levels). Across image pairs the mean ranges from ${R.betweenPairs.min} to ${R.betweenPairs.max}.</li>
      <li><b>A null result.</b> Placing the words at equal steps of <em>effect</em> instead of equal steps of <em>value</em> did not help on held-out pairs (${R.heldOut.evenInValue[5].mean.toFixed(2)} vs ${R.heldOut.evenInEffect[5].mean.toFixed(2)} ΔE at five levels). Three of the four settings already respond evenly; only contrast does not (step unevenness ${S.contrast.stepUnevenness.toFixed(2)} against ${S.edges.stepUnevenness.toFixed(2)} for contours).</li>
    </ol>
    <table>
      <caption>Mean ΔE when one setting is said with k words and the others stay exact. Shaded: at or under 2.3.</caption>
      <thead><tr><th>Setting worded</th>${ks.map((k) => `<th>k = ${k}</th>`).join("")}</tr></thead>
      <tbody>${rows}<tr><td>all four</td>${ks.map((k) => `<td class="${all[k].mean <= R.setup.jnd ? "hi" : ""}">${all[k].mean.toFixed(2)}</td>`).join("")}</tr></tbody>
    </table>
    <p>A design reading, to be tested with people rather than assumed: an interface for this kind of blend could let users <em>say</em> contours and texture, and keep a continuous control for colour.</p>`;
}

loadSeed("a");
loadSeed("b");
render();
figureWords();
figureSensitivity();
findings();

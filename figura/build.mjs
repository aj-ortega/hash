// node figura/build.mjs — dibuja el telurio mecánico de la portada.
// Escribe la figura en planetario/index.html (entre los marcadores), css/iso.css y js/tierra.js.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import * as G from "./kit/lathe.mjs";
import * as T from "./tierra-live.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DEG = Math.PI / 180;
const WIDTH = 640;
const HEIGHT = 600;
const L = T.LAYOUT;

// --- Cámara ---------------------------------------------------------------------------
const AZIMUTH = 52;
const ELEVATION = 24;
const probe = { origin: [0, 0], scale: 1, azimuth: AZIMUTH, elevation: ELEVATION };
const S0 = T.sky(probe);
const zg = S0.centre[2];
const reach = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  return [[Math.cos(a) * 156, Math.sin(a) * 156, -32], [Math.cos(a) * 160, Math.sin(a) * 160, zg + 12]];
}).flat();
const P = k.fitProjection([...reach, [-S0.centre[0], S0.centre[1], zg + 62], [0, 0, zg + 80]], WIDTH, HEIGHT, { pad: 22, azimuth: AZIMUTH, elevation: ELEVATION });
const S = T.sky(P);
const at = (p) => k.iso(p, P);
const Sd = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dt = (pts, style) => k.dotsSvg(pts, style);
const { sinA, cosA, sinE, k: K } = k.cameraOf(P);
const front = [cosA, sinA];
const right = [sinA, -cosA];
const dirAt = (deg) => [front[0] * Math.cos(deg * DEG) + right[0] * Math.sin(deg * DEG), front[1] * Math.cos(deg * DEG) + right[1] * Math.sin(deg * DEG)];
const plus = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const kitCentre = [S.centre[0], -S.centre[1], S.centre[2]];
const nKit = [S.n[0], -S.n[1], S.n[2]];
const pivot = [0, 0, L.pivot];
const along = (s) => [pivot[0] + nKit[0] * s, pivot[1] + nKit[1] * s, pivot[2] + nKit[2] * s];
const r2 = (v) => Math.round(v * 100) / 100;

// --- Tren de engranajes -----------------------------------------------------------------
const LEVEL = [2, 6, 10, 14, 18];
const GEAR_H = 2.4;
const m4 = 72 / (T.TEETH.moon2 + T.TEETH.h1);
const m5 = 72 / (T.TEETH.h2 + T.TEETH.sun);

function meet(a, ra, b, rb, side) {
  const d = dist(a, b);
  const x = (d * d + ra * ra - rb * rb) / (2 * d);
  const h = Math.sqrt(ra * ra - x * x);
  const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
  return [a[0] + ux * x - uy * h * side, a[1] + uy * x + ux * h * side];
}
const C = [0, 0];
const D = plus(C, dirAt(20), 62);
const I = meet(C, 36, D, 36, -1);
const E = meet(D, 31, C, 38, -1);
const H = plus(C, dirAt(-60), 36);
const B = plus(D, dirAt(-60), 60);
const ARBOR = { C, D, I, E, H, B };

// rate = vueltas por vuelta del árbol motor, con signo SVG (positivo = horario en pantalla)
const RATE = {
  D: -1, C: -1, I: T.TEETH.d / T.TEETH.idler, B: T.TEETH.d / T.TEETH.barrel,
  E: T.TEETH.d2 / T.TEETH.e1, M: -T.MOON_RATIO, H: T.MOON_RATIO * (T.TEETH.moon2 / T.TEETH.h1), Sn: -T.SUN_RATIO,
};
const GEARS = [
  { id: "d40", arbor: "D", spin: "D", level: 0, n: T.TEETH.d, m: 1.2 },
  { id: "i20", arbor: "I", spin: "I", level: 0, n: T.TEETH.idler, m: 1.2, from: "d40" },
  { id: "c40", arbor: "C", spin: "C", level: 0, n: T.TEETH.day, m: 1.2, from: "i20" },
  { id: "b60", arbor: "B", spin: "B", level: 0, n: T.TEETH.barrel, m: 1.2, from: "d40" },
  { id: "d11", arbor: "D", spin: "D", level: 1, n: T.TEETH.d2, m: 1, same: "d40" },
  { id: "e51", arbor: "E", spin: "E", level: 1, n: T.TEETH.e1, m: 1, from: "d11" },
  { id: "e11", arbor: "E", spin: "E", level: 2, n: T.TEETH.e2, m: 1, same: "e51" },
  { id: "m65", arbor: "C", spin: "M", level: 2, n: T.TEETH.moon, m: 1, from: "e11" },
  { id: "m12", arbor: "C", spin: "M", level: 3, n: T.TEETH.moon2, m: m4, same: "m65" },
  { id: "h55", arbor: "H", spin: "H", level: 3, n: T.TEETH.h1, m: m4, from: "m12" },
  { id: "h12", arbor: "H", spin: "H", level: 4, n: T.TEETH.h2, m: m5, same: "h55" },
  { id: "s35", arbor: "C", spin: "Sn", level: 4, n: T.TEETH.sun, m: m5, from: "h12" },
];
const byId = Object.fromEntries(GEARS.map((g) => [g.id, g]));
for (const g of GEARS) {
  g.at = ARBOR[g.arbor];
  g.rp = (g.m * g.n) / 2;
  g.ra = g.rp + g.m;
  g.rf = g.rp - 1.25 * g.m;
  g.z = LEVEL[g.level];
}
// La Luna arranca 19,2° por delante del Sol: esa fase ya la lleva la rueda de 65.
const BASE = { M: -360 * (19.2 / 360) };
const phaseOf = (g) => {
  if (g.phase !== undefined) return g.phase;
  if (g.same) return (g.phase = phaseOf(byId[g.same]));
  if (!g.from) return (g.phase = BASE[g.spin] ?? 0);
  const a = byId[g.from];
  const beta = Math.atan2(g.at[1] - a.at[1], g.at[0] - a.at[0]) / DEG;
  const pa = 360 / a.n, pb = 360 / g.n;
  const sa = phaseOf(a);
  const raw = beta + 180 - pb * (0.5 - (beta - sa) / pa);
  return (g.phase = ((raw % pb) + pb) % pb);
};
GEARS.forEach(phaseOf);

// Comprobaciones: engranes a la distancia exacta, sin choques entre ruedas ni con ejes.
for (const g of GEARS) if (g.from) {
  const a = byId[g.from];
  assert.ok(Math.abs(dist(a.at, g.at) - (a.rp + g.rp)) < 0.01, `${a.id}–${g.id} no engrana`);
  assert.equal(a.level, g.level);
}
for (const a of GEARS) for (const b of GEARS) {
  if (a === b || a.arbor === b.arbor) continue;
  const meshes = a.from === b.id || b.from === a.id;
  if (a.level === b.level && !meshes) assert.ok(dist(a.at, b.at) > a.ra + b.ra + 1, `${a.id} choca con ${b.id}`);
  assert.ok(dist(a.at, b.at) > a.ra + 2.2, `${a.id} choca con el eje de ${b.arbor}`);
}
const BARREL_R = 30;
for (const g of GEARS) if (g.level >= 1 && g.level <= 3 && g.arbor !== "B") assert.ok(dist(g.at, B) > BARREL_R + g.ra + 1, `${g.id} choca con el barrilete`);
for (const g of GEARS) assert.ok(Math.hypot(...g.at) + g.ra < 134, `${g.id} se sale de la platina`);

function toothRing(g) {
  const pts = [];
  const p = (Math.PI * 2) / g.n;
  for (let i = 0; i < g.n; i++) {
    const c = i * p;
    pts.push([g.rf, c - 0.32 * p], [g.ra, c - 0.15 * p], [g.ra, c + 0.15 * p], [g.rf, c + 0.32 * p], [g.rf, c + 0.5 * p]);
  }
  return k.pathOf(pts.map(([r, a]) => [r2(r * Math.cos(a)), r2(r * Math.sin(a))]), true);
}
const circle = (r, steps = 48) => k.pathOf(Array.from({ length: steps }, (_, i) => [r2(r * Math.cos((i / steps) * Math.PI * 2)), r2(r * Math.sin((i / steps) * Math.PI * 2))]), true);
function windows(g) {
  if (g.n < 30) return "";
  const rim = g.rf - 2.2 * g.m;
  const hub = Math.max(5.5, g.rp * 0.3);
  const spokes = g.n >= 50 ? 6 : 5;
  const half = (1.6 / hub) * 1.3;
  let d = "";
  for (let i = 0; i < spokes; i++) {
    const a0 = ((i + 0.5) / spokes) * Math.PI * 2;
    const span = Math.PI / spokes;
    const outer = Array.from({ length: 9 }, (_, j) => a0 - span + (1.6 / rim) + ((2 * span - 3.2 / rim) * j) / 8).map((a) => [rim * Math.cos(a), rim * Math.sin(a)]);
    const inner = Array.from({ length: 5 }, (_, j) => a0 + span - half - ((2 * span - 2 * half) * j) / 4).map((a) => [hub * Math.cos(a), hub * Math.sin(a)]);
    d += k.pathOf([...outer, ...inner].map(([x, y]) => [r2(x), r2(y)]), true);
  }
  return d;
}
const matrixAt = (x, y, z) => {
  const [e, f] = at([x, y, z]);
  return `matrix(${r2(K * sinA)} ${r2(K * cosA * sinE)} ${r2(-K * cosA)} ${r2(K * sinA * sinE)} ${r2(e)} ${r2(f)})`;
};
function gearSvg(g) {
  const teeth = toothRing(g);
  const rot = `rotate(${r2(spinAt(g, T_START))})`;
  const sides = [0, 0.6, 1.2, 1.8].map((dz, i) => `<g transform="${matrixAt(g.at[0], g.at[1], g.z + dz)}"><path data-spin transform="${rot}" class="tl-gear-side" data-shade="${i}" d="${teeth}"/></g>`).join("");
  const win = windows(g);
  const hub = Math.max(3.2, Math.min(5.5, g.rp * 0.3));
  const top = `<g transform="${matrixAt(g.at[0], g.at[1], g.z + GEAR_H)}"><g data-spin transform="${rot}"><path class="tl-gear-top" d="${teeth}"/>${win ? `<path class="tl-gear-win" d="${win}"/>` : ""}<path class="tl-gear-ring" d="${circle(hub, 24)}${g.n >= 30 ? circle(g.rf - 2.2 * g.m) : ""}"/><path class="tl-gear-mark" d="M${r2(hub)} 0L${r2(g.rf - (g.n >= 30 ? 2.2 * g.m : 0.6))} 0"/></g><path class="tl-blur" d="${circle(g.rp, 64)}" style="stroke-width:${r2(2 * g.m * K)}px"/></g>`;
  return `<g class="tl-gear" data-gear="${g.id}" data-rate="${RATE[g.spin]}" data-phase="${r2(g.phase)}">${sides}${top}</g>`;
}

const T_START = 0.32; // 20 mar 2026, 22:27 UTC
const spinAt = (g, t) => (360 * RATE[g.spin] * T.machine(t).drive + g.phase) % 360;

// --- Platina, pies, calendario --------------------------------------------------------
const PLINTH_R = 150;
function plinth() {
  const out = [`<path class="iso-halo" d="${k.haloOf({ x: -150, y: -150, w: 300, d: 300, r: 150 }, -32, 8, P)}"/>`];
  const feet = [45, 135, 225, 315].map((a) => plus([0, 0], dirAt(a), 122)).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of feet) {
    out.push(Sd(k.cylinder(x, y, 12, -32, 2, P, 40), { tone: "lo" }));
    out.push(Sd(k.cylinder(x, y, 10, -30, 6, P, 40), { tone: "lo" }));
  }
  out.push(Sd(k.cylinder(0, 0, 155, -24, 6, P, 160, 0.8), { tone: "lo" }));
  out.push(Sd(k.cylinder(0, 0, PLINTH_R, -18, 18, P, 160, 1.2), { tone: "mid", inner: Ln(k.sideArc(0, 0, PLINTH_R, -9, P, 120), { tone: "faint" }) + Ln(k.sideArc(0, 0, PLINTH_R, -7.6, P, 120), { tone: "faint" }) }));
  out.push(Ln(k.ring(0, 0, 148, 0, P, 160) + k.ring(0, 0, 135, 0, P, 160), { tone: "lo" }));
  return out.join("");
}

function calendar() {
  const out = [];
  const dayAngle = (days) => {
      const v = T.sunDir(S, days / 365.2422);
    return [v[0], -v[1]];
  };
  const startOfMonth = (y, m) => (Date.UTC(y, m, 1) - T.EPOCH) / 86400000;
  let minor = "", major = "";
  for (let d = 0; d < 365; d++) {
    const date = new Date(T.EPOCH + d * 86400000);
    const days = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - T.EPOCH) / 86400000;
    const u = dayAngle(days);
    const first = date.getUTCDate() === 1;
    const r0 = 135, r1 = first ? 148 : d % 5 === 0 ? 139.5 : 138;
    const seg = k.lineOnTop([u[0] * r0, u[1] * r0], [u[0] * r1, u[1] * r1], 0, P);
    if (first) major += seg; else minor += seg;
  }
  out.push(Ln(minor, { tone: "lo", free: "end" }), Ln(major, { tone: "mid" }));
  const names = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  for (let m = 0; m < 12; m++) {
    const days = (startOfMonth(m < 3 ? 2027 : 2026, m) + startOfMonth(m < 2 ? 2027 : 2026, m + 1)) / 2;
    const u = dayAngle(days);
    const p = [u[0] * 143.4, u[1] * 143.4];
    out.push(k.faceTextSvg(flatText(p, 0), names[m], { size: 4.2, tone: "lo", anchor: "middle" }));
  }
  // los cuatro puntos cardinales del año
  const marks = [0, 93.73, 186.39, 276.25].map((d) => dayAngle(d));
  out.push(Dt(marks.map((u) => at([u[0] * 141.6, u[1] * 141.6, 0])), { size: 0.9, tone: "hi" }));
  return out.join("");
}

// Texto acostado en la cara superior, alineado con la horizontal de pantalla.
function flatText([x, y], z) {
  const [e, f] = at([x, y, z]);
  const ax = at([x + right[0], y + right[1], z]), ay = at([x + front[0], y + front[1], z]);
  return `matrix(${r2(ax[0] - e)} ${r2(ax[1] - f)} ${r2(ay[0] - e)} ${r2(ay[1] - f)} ${r2(e)} ${r2(f + 1.2)})`;
}

function labelPlate() {
  const c = plus([0, 0], dirAt(44), 116);
  const corner = (u, v) => plus(plus(c, right, u), front, v);
  const ringPts = [corner(-21, -6), corner(21, -6), corner(21, 6), corner(-21, 6)];
  const out = [Sd(k.extrude(ringPts, 0, 1, P, { bevel: 0.4 }), { tone: "mid" })];
  out.push(k.faceTextSvg(flatText(plus(c, front, -1.4), 1), "HASH · 23,44°", { size: 3.4, tone: "mid", anchor: "middle" }));
  const rule = (v) => k.lineOnTop(plus(plus(c, right, -15), front, v), plus(plus(c, right, 15), front, v), 1, P);
  out.push(Ln(rule(2.2) + rule(3.6), { tone: "faint", free: true }));
  out.push(Dt([corner(-18.5, 0), corner(18.5, 0)].map((p) => at([...p, 1])), { size: 0.5, tone: "mid" }));
  return out.join("");
}

function crown() {
  const u = dirAt(96);
  const F = G.frameAlong([u[0] * PLINTH_R, u[1] * PLINTH_R, -9], [u[0], u[1], 0]);
  const out = [];
  out.push(Sd(G.solidOf([[0, 3], [5, 3]], F, P, { steps: 24 }), { tone: "mid" }));
  const knob = G.solidOf([[5, 6.5], [11, 6.5]], F, P, { steps: 40 });
  out.push(Sd(knob, { tone: "mid", inner: k.fadedSvg ? k.fadedSvg(G.ribsOf(F, 5.4, 10.6, 6.5, 36, P, { fade: [0.05, 0.4] }), { tone: "lo" }) : "" }));
  return out.join("");
}

function screws() {
  const clear = (a) => { const p = plus([0, 0], dirAt(a), 128); return GEARS.every((g) => dist(p, g.at) > g.ra + 3.5) && dist(p, B) > BARREL_R + 4 && Object.values(PILLARS).every((q) => dist(p, q) > 7); };
  const pts = [0, 60, 120, 180, 240, 300].map((a) => { for (let d = 0; d < 30; d += 2) for (const s of [a + d, a - d]) if (clear(s)) return plus([0, 0], dirAt(s), 128); return null; }).filter(Boolean);
  return Ln(pts.map(([x, y]) => k.ring(x, y, 2.4, 0, P, 18)).join(""), { tone: "lo" }) + Dt(pts.map(([x, y]) => at([x, y, 0])), { size: 0.55 });
}

// --- Puentes, pilares y ejes -------------------------------------------------------------
const BRIDGE_Z = 22.4;
const BRIDGE_H = 2.4;
function clearance(p) {
  let best = Infinity;
  for (const g of GEARS) best = Math.min(best, dist(p, g.at) - g.ra - 3.4);
  best = Math.min(best, dist(p, B) - (BARREL_R + 3.4), dist(p, C) - 16, 134 - Math.hypot(...p));
  return best;
}
function pillarNear(a, prefer) {
  for (let r = 16; r < 70; r += 1) for (let s = 0; s < 72; s++) {
    const p = plus(a, dirAt(prefer + ((s % 2 ? 1 : -1) * Math.ceil(s / 2) * 5)), r);
    if (clearance(p) > 0.5) return p;
  }
  throw new Error("sin sitio para un pilar");
}
const PILLARS = { D: pillarNear(D, 30), B: pillarNear(B, 90), H: pillarNear(H, -60), I: pillarNear(I, 0) };
function hull(circles) {
  const pts = circles.flatMap(([c, r]) => Array.from({ length: 24 }, (_, i) => [c[0] + r * Math.cos((i / 24) * Math.PI * 2), c[1] + r * Math.sin((i / 24) * Math.PI * 2)]));
  const flat = G.hullOf(pts.map(([x, y]) => [x, y]));
  return flat;
}
const BRIDGES = [
  { arbors: ["D", "E"], pillar: PILLARS.D },
  { arbors: ["B"], pillar: PILLARS.B },
  { arbors: ["H"], pillar: PILLARS.H },
  { arbors: ["I"], pillar: PILLARS.I },
];
// Tramo de eje o pilar sin tapas: sólo el costado y sus dos aristas, para que los tramos se unan.
function post(x, y, r, z0, z1) {
  const c = k.cylinder(x, y, r, z0, z1 - z0, P, 16);
  const sides = k.rise([x + right[0] * r, y + right[1] * r], z0, z1, P) + k.rise([x - right[0] * r, y - right[1] * r], z0, z1, P);
  return `<g class="iso-solid"><path class="iso-fill" d="${c.fill}"/>${c.shades.map((d, i) => (d ? `<path class="iso-shade" data-shade="${i}" d="${d}"/>` : "")).join("")}<path class="iso-line" data-tone="mid" d="${sides}"/></g>`;
}
function shafts(level) {
  const z1 = level === LEVEL.length ? BRIDGE_Z : LEVEL[level];
  const from = (arbor) => (level === 0 ? 0 : LEVEL[level - 1] + (GEARS.some((g) => g.arbor === arbor && g.level === level - 1) ? GEAR_H : 0));
  const out = [];
  for (const [name, p] of Object.entries(ARBOR)) {
    if (name === "C") continue;
    out.push([k.depthOf([...p, 0], P), post(p[0], p[1], 1.5, from(name), z1)]);
  }
  for (const p of Object.values(PILLARS)) out.push([k.depthOf([...p, 0], P), post(p[0], p[1], 2.8, from(null), z1)]);
  return out.sort((a, b) => a[0] - b[0]).map(([, s]) => s).join("");
}
function barrel() {
  const out = [];
  out.push(Sd(k.cylinder(B[0], B[1], BARREL_R, LEVEL[0] + GEAR_H, 11, P, 96, 0.6), { tone: "mid", inner: Ln(k.sideArc(B[0], B[1], BARREL_R, 9.5, P, 64), { tone: "faint" }) }));
  out.push(Ln(k.ring(B[0], B[1], BARREL_R - 3, LEVEL[0] + GEAR_H + 11, P, 80), { tone: "lo" }));
  // trinquete y su uña
  const ratchet = { spin: "B", phase: 0, z: LEVEL[0] + GEAR_H + 11 };
  const rot = `rotate(${r2(spinAt(ratchet, T_START))})`;
  const p = (Math.PI * 2) / 24;
  const saw = k.pathOf(Array.from({ length: 24 }, (_, i) => [[8.6, i * p], [11, i * p + 0.85 * p]]).flat().map(([r, a]) => [r2(r * Math.cos(a)), r2(r * Math.sin(a))]), true);
  const z = ratchet.z;
  out.push(`<g class="tl-gear" data-gear="r24" data-rate="${RATE.B}" data-phase="0">${[0, 0.8].map((dz, i) => `<g transform="${matrixAt(B[0], B[1], z + dz)}"><path data-spin transform="${rot}" class="tl-gear-side" data-shade="${i}" d="${saw}"/></g>`).join("")}<g transform="${matrixAt(B[0], B[1], z + 1.6)}"><g data-spin transform="${rot}"><path class="tl-gear-top" d="${saw}"/><path class="tl-gear-ring" d="${circle(4, 20)}"/><path class="tl-gear-mark" d="M4 0L8.6 0"/></g><path class="tl-blur" d="${circle(9.8, 48)}" style="stroke-width:${r2(2.4 * K)}px"/></g></g>`);
  const pawlBase = plus(B, dirAt(200), 19);
  const pawlTip = plus(B, dirAt(176), 10.6);
  const side = [-(pawlTip[1] - pawlBase[1]), pawlTip[0] - pawlBase[0]];
  const len = Math.hypot(...side);
  const n2 = [side[0] / len, side[1] / len];
  const pawl = [plus(pawlBase, n2, 2.6), plus(pawlTip, n2, 0.6), plus(pawlTip, n2, -0.6), plus(pawlBase, n2, -2.6)];
  out.push(Sd(k.extrude(pawl, z, 1.6, P, { bevel: 0.3 }), { tone: "mid" }));
  out.push(Sd(k.cylinder(pawlBase[0], pawlBase[1], 2.2, z + 1.6, 1.2, P, 16), { tone: "mid" }));
  out.push(Dt([at([...pawlBase, z + 2.8])], { size: 0.5, tone: "hi" }));
  return out.join("");
}
function bridges() {
  const out = [];
  for (const b of BRIDGES) {
    const ring = hull([[b.pillar, 6], ...b.arbors.map((a) => [ARBOR[a], 6.2])]);
    out.push(Sd(k.extrude(ring, BRIDGE_Z, BRIDGE_H, P, { bevel: 0.5 }), { tone: "mid" }));
    const z = BRIDGE_Z + BRIDGE_H;
    for (const a of b.arbors) {
      const p = ARBOR[a];
      out.push(Ln(k.ring(p[0], p[1], 2.6, z, P, 20), { tone: "lo" }));
      out.push(Dt([at([...p, z])], { size: 0.75, tone: "hi" }));
    }
    out.push(Ln(k.ring(b.pillar[0], b.pillar[1], 2.4, z, P, 18), { tone: "lo" }));
    out.push(Dt([at([...b.pillar, z])], { size: 0.5, tone: "mid" }));
  }
  // corona de cuerda sobre el árbol motor
  out.push(Sd(k.cylinder(D[0], D[1], 4.6, BRIDGE_Z + BRIDGE_H, 4, P, 32), { tone: "mid" }));
  out.push(Ln(k.knurl(D[0], D[1], 4.6, BRIDGE_Z + BRIDGE_H + 0.4, BRIDGE_Z + BRIDGE_H + 3.6, 28, P), { tone: "lo" }));
  return out.join("");
}

function movement() {
  const out = [];
  for (let level = 0; level < LEVEL.length; level++) {
    out.push(shafts(level));
    const gears = GEARS.filter((g) => g.level === level).sort((a, b) => k.depthOf([...a.at, 0], P) - k.depthOf([...b.at, 0], P));
    for (const g of gears) out.push(gearSvg(g));
    if (level === 0) out.push(barrel());
  }
  out.push(shafts(LEVEL.length));
  out.push(bridges());
  return out.join("");
}

// --- Columna, cojinete inclinado, globo y meridiano --------------------------------------
function column() {
  const out = [];
  const top5 = LEVEL[4] + GEAR_H;
  out.push(Sd(k.cylinder(0, 0, 9, top5, 26 - top5, P, 40), { tone: "mid", crease: "none" }));
  out.push(Sd(k.cylinder(0, 0, 13, 26, 7, P, 56, 0.6), { tone: "mid", inner: Ln(k.sideArc(0, 0, 13, 29.5, P, 40), { tone: "faint" }) }));
  out.push(Dt([at([...plus([0, 0], dirAt(-20), 13), 29.5])], { size: 0.55, tone: "hi" }));
  out.push(Sd(k.cylinder(0, 0, 6, 33, 37, P, 32), { tone: "mid", crease: "none", inner: Ln([44, 58].map((z) => k.sideArc(0, 0, 6, z, P, 20)).join(""), { tone: "faint" }) }));
  out.push(Sd(k.cylinder(0, 0, 9.5, 70, 6, P, 40, 0.5), { tone: "mid" }));
  out.push(Sd(k.cylinder(0, 0, 3.6, 76, 12, P, 20), { tone: "mid", crease: "none" }));
  out.push(Sd(k.cylinder(0, 0, 5, 82, 3, P, 24), { tone: "mid" }));
  const F = G.frameAlong(pivot, nKit);
  out.push(Sd(G.solidOf([[-6, 7.5], [4, 7.5]], F, P, { steps: 48 }), { tone: "mid", inner: Ln(G.arcOf(F, -1, 7.5, P), { tone: "faint" }) }));
  out.push(Sd(G.solidOf([[4, 2.4], [12.4, 2.4]], F, P, { steps: 20 }), { tone: "hi" }));
  return out.join("");
}

function meridian() {
  const c = kitCentre;
  const n = nKit;
  const vKit = G.viewOf(P);
  const uPrime = [-Math.cos(T.TILT * DEG) * right[0], -Math.cos(T.TILT * DEG) * right[1], Math.sin(T.TILT * DEG)];
  const w = [front[0], front[1], 0];
  const half = 1.5 * (G.dot3(w, vKit) > 0 ? 1 : -1);
  const point = (rho, beta, off) => [c[0] + rho * (Math.cos(beta) * n[0] + Math.sin(beta) * uPrime[0]) + w[0] * off, c[1] + rho * (Math.cos(beta) * n[1] + Math.sin(beta) * uPrime[1]) + w[1] * off, c[2] + rho * (Math.cos(beta) * n[2] + Math.sin(beta) * uPrime[2]) + w[2] * off];
  const rIn = L.ringR - L.ringW, rOut = L.ringR;
  const depthRel = (beta) => G.dot3(G.sub3(point(L.ringR, beta, 0), c), vKit);
  const band = (b0, b1) => {
    const steps = Math.max(8, Math.ceil(((b1 - b0) / Math.PI) * 90));
    const betas = Array.from({ length: steps + 1 }, (_, i) => b0 + ((b1 - b0) * i) / steps);
    const back = [...betas.map((b) => at(point(rOut, b, -half))), ...betas.reverse().map((b) => at(point(rIn, b, -half)))];
    betas.reverse();
    const outerRim = [...betas.map((b) => at(point(rOut, b, half))), ...[...betas].reverse().map((b) => at(point(rOut, b, -half)))];
    const face = [...betas.map((b) => at(point(rOut, b, half))), ...[...betas].reverse().map((b) => at(point(rIn, b, half)))];
    return `<g class="iso-solid"><path class="tl-ring-back" d="${k.pathOf(back, true)}"/><path class="tl-ring-rim" d="${k.pathOf(outerRim, true)}"/><path class="tl-ring-face" d="${k.pathOf(face, true)}"/></g>`;
  };
  // parte el aro donde cruza el plano del centro: lo de atrás va antes del globo
  const betas = Array.from({ length: 181 }, (_, i) => (i / 180) * Math.PI);
  const cuts = [0];
  for (let i = 1; i < betas.length; i++) if (Math.sign(depthRel(betas[i])) !== Math.sign(depthRel(betas[i - 1]))) cuts.push(betas[i]);
  cuts.push(Math.PI);
  const backParts = [], frontParts = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    (depthRel(mid) < 0 ? backParts : frontParts).push([cuts[i], cuts[i + 1]]);
  }
  let ticks = "", majors = "";
  for (let deg = -80; deg <= 80; deg += 10) {
    const beta = (90 - deg) * DEG;
    const big = deg % 30 === 0;
    const seg = k.pathOf([at(point(rOut - 0.3, beta, half)), at(point(rOut - (big ? 3 : 1.8), beta, half))]);
    if (big) majors += seg; else ticks += seg;
  }
  const tickSvg = Ln(ticks, { tone: "lo" }) + Ln(majors, { tone: "mid" });
  const F = G.frameAlong(c, n);
  const northPin = Sd(G.solidOf([[L.globeR - 0.4, 2], [rIn, 2]], F, P, { steps: 20 }), { tone: "hi" });
  const knob = Sd(G.solidOf([[rOut, 3.4], [rOut + 2.4, 3.4, 1], [rOut + 4.6, 2.2, 1], [rOut + 5.4, 0]], F, P, { steps: 32 }), { tone: "mid" });
  return {
    back: backParts.map(([a, b]) => band(a, b)).join(""),
    front: frontParts.map(([a, b]) => band(a, b)).join("") + tickSvg + northPin + knob,
  };
}

function globeStatic() {
  return Sd(G.sphereOf(kitCentre, L.globeR, P, { steps: 96 }), { tone: "hi" });
}

const sunPaths = [
  Sd(k.cylinder(0, 0, 5.4, L.sunArmZ - 1.5, 6, P, 32, 0.4), { tone: "mid" }),
  Sd(k.cylinder(0, 0, 2.4, L.sunArmZ + 4.5, zg - 9 - (L.sunArmZ + 4.5) - 3, P, 16), { tone: "mid", crease: "none" }),
  Sd(k.cylinder(0, 0, 3.8, zg - 14, 3, P, 24), { tone: "mid" }),
  Sd(G.sphereOf([0, 0, zg - 8.4], 3.6, P, { steps: 32 }), { tone: "mid" }),
].join("");
const moonPaths = [
  Sd(k.cylinder(0, 0, 3.4, L.moonArmZ - 1, 4.6, P, 24, 0.3), { tone: "mid" }),
  Sd(k.cylinder(0, 0, 1.3, L.moonArmZ + 3.6, zg - L.moonSize - L.moonArmZ - 3.2, P, 12), { tone: "mid", crease: "none" }),
  Sd(G.sphereOf([0, 0, zg], L.moonSize, P, { steps: 48 }), { tone: "hi" }),
].join("");

// --- Primer cuadro (también sin JS) -------------------------------------------------------
const frame = T.globeFrame(T_START, S);
const sunF = T.sunFrame(T_START, S, sunPaths);
const moonF = T.moonFrame(T_START, S, moonPaths);
const centreDepth = k.depthOf(kitCentre, P);
const units = [["sun", sunF], ["moon", moonF]];
const slot = (side) => units.filter(([, u]) => (side === "back" ? u.depth < centreDepth : u.depth >= centreDepth)).sort((a, b) => a[1].depth - b[1].depth).map(([name, u]) => `<g data-unit="${name}">${u.svg}</g>`).join("");
const ring = meridian();

const art = movement();

const globeLive = (f) => `<path class="tl-land" data-g="land" d="${f.land}"/><path class="iso-line tl-grid" data-tone="faint" data-g="grid" d="${f.grid}"/><path class="iso-line tl-circles" data-tone="faint" data-dashed data-g="circles" d="${f.circles}"/><path class="tl-day" data-g="day" d="${f.day}"/>${f.dusk.map((d, i) => `<path class="tl-dusk" data-g="dusk${i}" d="${d}"/>`).join("")}${f.glare.map((d, i) => `<path class="tl-glare" data-g="glare${i}" d="${d}"/>`).join("")}<path class="iso-line" data-tone="lit" data-g="terminator" d="${f.terminator}"/>`;

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "Telurio mecánico: un globo terráqueo inclinado 23,44 grados sobre una columna, rodeado por un brazo con una lámpara que hace de Sol y otro con la Luna. Debajo, en la platina, un tren de doce ruedas dentadas reparte el giro: el globo da una vuelta por día sidéreo, la Luna una cada 27,32 días y el Sol una cada 365,24 días. La línea amarilla separa el día de la noche.",
  body: [
    plinth(),
    calendar(),
    labelPlate(),
    screws(),
    crown(),
    `<g data-part="movement">${art}</g>`,
    `<g data-slot="back">${slot("back")}</g>`,
    column(),
    ring.back,
    globeStatic(),
    `<g data-part="globe">${globeLive(frame)}</g>`,
    ring.front,
    `<g data-slot="front">${slot("front")}</g>`,
  ].join(""),
});

const caption = `El globo gira sobre un eje inclinado ${T.TILT}°, como la Tierra. Un árbol motor de una vuelta por día sidéreo (23 h 56 min) mueve todo: una rueda loca de 20 dientes lo pasa 1:1 al globo; dos pares 11/51 y 11/65 llevan la Luna (una vuelta cada ${T.MOON_DAYS.toFixed(2).replace(".", ",")} días, real 27,32), y dos pares más, 12/55 y 12/35, el Sol (una vuelta cada ${T.YEAR_DAYS.toFixed(2).replace(".", ",")} días, real 365,24). Como el eje no cambia de dirección mientras el Sol da la vuelta, cambia la luz: en junio el polo norte mira a la lámpara y en diciembre le da la espalda.`;

const body = k.plateHtml({
  fig: "Fig 1",
  title: "Telurio mecánico",
  hint: "Cursor: el año · flechas: días y horas",
  readout: T.readoutOf(T_START, frame.clock),
  keys: [
    { mark: "lit", label: "Sol: la lámpara y la línea entre el día y la noche" },
    { mark: "raised", label: "Doce ruedas: día 1:1 · Luna 1:27,4 · año 1:366,2 (en días sidéreos)" },
  ],
  caption,
  body: `<div class="iso-stage tl-stage" tabindex="0" role="slider" aria-label="Telurio: mueve el cursor o usa las flechas para cambiar la fecha y la hora" aria-valuemin="0" aria-valuemax="365" aria-valuenow="0">${svg}</div>`,
});

// --- Empaquetado del JS -------------------------------------------------------------------
const exportsOf = (src) => [...src.matchAll(/^export (?:const|function|let|class) (\w+)/gm)].map((m) => m[1]);
const kitSrc = readFileSync(join(HERE, "kit", "iso-kit.mjs"), "utf8");
const latheSrc = readFileSync(join(HERE, "kit", "lathe.mjs"), "utf8").replace(/^import .*$/m, "const { cameraOf, iso, pathOf } = k;");
const liveSrc = readFileSync(join(HERE, "tierra-live.mjs"), "utf8").replace(/^import .*$/gm, "");
const ns = (src, names) => `(() => {\n${src.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})()`;
const DATA = {
  P, T_START, centreDepth, gears: GEARS.map((g) => ({ id: g.id, rate: RATE[g.spin], phase: r2(g.phase) })).concat([{ id: "r24", rate: RATE.B, phase: 0 }]),
  sunPaths, moonPaths,
  stops: [0, 93.73, 186.39, 276.25].map((d) => d + 0.36),
};
const runtime = readFileSync(join(HERE, "tierra-runtime.js"), "utf8");
const bundle = `// Generado por figura/build.mjs; no editar a mano.\nconst k = ${ns(kitSrc, exportsOf(kitSrc))};\nconst G = ${ns(latheSrc, exportsOf(latheSrc))};\nconst L = ${ns(liveSrc, exportsOf(liveSrc))};\nconst DATA = ${JSON.stringify(DATA)};\n${runtime}`;
writeFileSync(join(ROOT, "js", "tierra.js"), bundle);
writeFileSync(join(ROOT, "css", "iso.css"), `/* Generado por figura/build.mjs desde el kit isométrico; no editar a mano. */\n${k.ISO_CSS.replaceAll('.iso[data-theme="light"]', ':is(.iso[data-theme="light"], [data-theme="claro"] .iso)')}`);

const indexPath = join(ROOT, "planetario", "index.html");
const index = readFileSync(indexPath, "utf8");
const START = "<!-- figura:inicio -->", END = "<!-- figura:fin -->";
const a = index.indexOf(START), b = index.indexOf(END);
assert.ok(a > 0 && b > a, "faltan los marcadores de la figura en planetario/index.html");
writeFileSync(indexPath, index.slice(0, a + START.length) + "\n" + body + "\n      " + index.slice(b));
console.log(`figura: ${GEARS.length + 1} ruedas, luna ${T.MOON_DAYS.toFixed(4)} d, año ${T.YEAR_DAYS.toFixed(4)} d, ${(body.length / 1024).toFixed(0)} KB`);

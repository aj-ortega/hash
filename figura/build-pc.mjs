// node figura/build-pc.mjs — la computadora de escritorio que se arma en laptop, pieza por pieza.
// Escribe la figura en index.html (entre los marcadores) y js/pc.js.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import * as G from "./kit/lathe.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const WIDTH = 600, HEIGHT = 500;
const DEG = Math.PI / 180;
const r2 = (v) => Math.round(v * 100) / 100;

// --- Mundo (unidades ≈ 1,5 mm): x a la derecha, y hacia el lector, z arriba ---------------
const PLATE = { x: -114, y: -102, w: 270, d: 228, r: 10 };
const CASE = { x: -100, y: -90, w: 200, d: 130, r: 4 }; // gabinete horizontal
const FLOOR = 2, WALL = 3, RIM = 39, COVER_H = 3; // pies 0–2, piso 2–5, paredes hasta 39, tapa 39–42
const FRONT = CASE.y + CASE.d, SIDE = CASE.x + CASE.w;
const LIFT = 32; // la tapa sube con el monitor encima

const LAP = { x: -85, y: -48.25, w: 170, d: 110.5, r: 6 }; // = gabinete × 0,85
const S_CASE = 0.85;
const PAN_H = 8, DECK_Z = PAN_H + COVER_H * S_CASE; // 10,55
const LFRONT = LAP.y + LAP.d, LSIDE = LAP.x + LAP.w;

const TILT = 10 * DEG; // el panel del monitor y la tapa de la laptop comparten la inclinación
const PANEL = { w: 180, h: 115, t: 6 };
const PB = [0, 22, 56]; // centro del borde inferior del frente (tubo y tapa)
const CRT_D = 134; // fondo del tubo: bien culón
const HINGE = [0, -45.6, DECK_Z];
const S_LID = 170 / 180;

const KB = { x: -92, y: 56, w: 184, d: 62, r: 4 };
const U = 11, KEYS_X = -U * 7.5, KEYS_Y = 60;
const ROWS = [
  [[1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2]],
  [[1.5], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1.5]],
  [[1.75], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2.25]],
  [[2.25], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2.75]],
  [[1.5], [1.5], [9], [1.5], [1.5]],
];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -14, 0), [-90, -32, 170 + LIFT], [90, -32, 170 + LIFT], [-60, -112, 150 + LIFT], [60, -112, 150 + LIFT], [-90, -12, 56], [140, 92, 12]],
  WIDTH, HEIGHT, { pad: 14, azimuth: 50, elevation: 28 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dt = (pts, style) => k.dotsSvg(pts, style);
const box = (plan, z, h, tone = "mid", bevel = 0.4, extra = {}) => S(k.slabOf(plan, z, h, P, plan.r > 2 ? 6 : 3, bevel), { tone, ...extra });
const deep = (items, centre) => items.map((it) => [k.depthOf(centre(it), P), it]).sort((a, b) => a[0] - b[0]).map(([, it]) => it);
const seg = (a, b) => k.pathOf([at(a), at(b)]);
const topLine = (a, b, z) => seg([a[0], a[1], z], [b[0], b[1], z]);
// plano cualquiera: coordenadas locales (u, -v) = o + u·U + v·V
const plane = (o, Uv, Vv) => {
  const [e, f] = at(o), [a, b] = at(o.map((c, i) => c + Uv[i])), [c, d] = at(o.map((c, i) => c + Vv[i]));
  return `matrix(${r2(a - e)} ${r2(b - f)} ${r2(-(c - e))} ${r2(-(d - f))} ${r2(e)} ${r2(f)})`;
};
const rect = (u0, v0, u1, v1, r = 0) => k.pathOf(k.roundedPlan({ x: u0, y: v0, w: u1 - u0, d: v1 - v0, r }, r ? 4 : 1).map(([u, v]) => [r2(u), r2(-v)]), true);
const circ = (cu, cv, r, n = 28) => k.pathOf(Array.from({ length: n }, (_, i) => [r2(cu + r * Math.cos((i / n) * 2 * Math.PI)), r2(-(cv + r * Math.sin((i / n) * 2 * Math.PI)))]), true);
const onPlane = (m, inner) => `<g transform="${m}">${inner}</g>`;
const L = (d, tone = "lo", extra = {}) => `<path class="iso-line" data-tone="${tone}"${extra.free ? ' data-free="true"' : ""} d="${d}"/>`;

// --- Base: la mesa de trabajo -----------------------------------------------------------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -14, 8, P)}"/>`];
  for (const [x, y] of deep(k.corners(PLATE, 22), ([x, y]) => [x, y, 0])) {
    out.push(S(k.cylinder(x, y, 8, -14, 1.6, P, 28), { tone: "lo" }), S(k.cylinder(x, y, 6, -12.4, 2.4, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -10, 10, P, 8, 1.6), { tone: "mid", inner: Ln(k.sideSeam(PLATE, -5, P, 8), { tone: "faint" }) }));
  out.push(Ln(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(Ln(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }), Dt(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  const strip = { x: PLATE.x + 16, y: PLATE.y + PLATE.d - 13, w: 120, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.6, 0.6, [1.8, 3.4], P);
  out.push(Ln(ticks.minor, { tone: "lo", free: "end" }), Ln(ticks.major, { tone: "mid", free: "end" }));
  const label = { x: 100, y: PLATE.y + PLATE.d - 15, w: 44, d: 9, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3, 0.3), { tone: "mid" }));
  out.push(k.faceTextSvg(k.topMatrix([label.x + label.w / 2, label.y + 4.2], 0.8, P, "x"), "HASH · 2 EN 1", { size: 2.8, tone: "mid", anchor: "middle" }));
  out.push(Dt([at([label.x + 2.4, label.y + 4.5, 0.8]), at([label.x + label.w - 2.4, label.y + 4.5, 0.8])], { size: 0.4 }));
  return out.join("");
}

// --- Gabinete (atrás y adelante, para que las piezas queden adentro) -----------------------
const frontM = plane([0, FRONT, 0], [1, 0, 0], [0, 0, 1]);
const sideM = plane([SIDE, 0, 0], [0, 1, 0], [0, 0, 1]);
function caseBack() {
  const out = [`<path class="iso-halo" d="${k.haloOf(CASE, 0, 6, P)}"/>`];
  for (const [x, y] of deep(k.corners(CASE, 12), ([x, y]) => [x, y, 0])) out.push(S(k.cylinder(x, y, 5, 0, FLOOR, P, 20), { tone: "lo" }));
  out.push(box(CASE, FLOOR, WALL, "lo", 0.6));
  out.push(box({ x: CASE.x, y: CASE.y, w: CASE.w, d: WALL, r: 1 }, FLOOR + WALL, RIM - FLOOR - WALL, "mid"));
  out.push(box({ x: CASE.x, y: CASE.y + WALL, w: WALL, d: CASE.d - WALL, r: 1 }, FLOOR + WALL, RIM - FLOOR - WALL, "mid"));
  // tornillos del piso y separadores de la placa
  out.push(Dt([[-84, -76], [18, -76], [-84, 18], [18, 18]].map(([x, y]) => at([x, y, FLOOR + WALL])), { size: 0.5 }));
  return out.join("");
}
function caseFront() {
  const out = [];
  const right = { x: SIDE - WALL, y: CASE.y, w: WALL, d: CASE.d - WALL, r: 1 };
  const vents = Array.from({ length: 12 }, (_, i) => rect(-70 + i * 5, 14, -68.4 + i * 5, 30, 0.8)).join("");
  out.push(box(right, FLOOR + WALL, RIM - FLOOR - WALL, "mid", 0.4, { inner: onPlane(sideM, L(vents, "faint")) }));
  const front = { x: CASE.x, y: FRONT - WALL, w: CASE.w, d: WALL, r: 1 };
  const face = [
    L(rect(-88, 20, -22, 31, 1.2), "lo"), L(rect(-86, 24.6, -24, 26.4, 0.9), "faint"), // bahía de 5,25"
    L(rect(-88, 9, -48, 16, 1), "lo"), L(rect(-58, 11.6, -52, 13.4, 0.8), "faint"), // bahía de 3,5"
    L(Array.from({ length: 9 }, (_, i) => rect(4 + i * 4, 10, 5.6 + i * 4, 30, 0.8)).join(""), "faint"), // rejilla
    L(rect(60, 22, 84, 30, 1), "lo"), // placa
  ].join("");
  out.push(box(front, FLOOR + WALL, RIM - FLOOR - WALL, "mid", 0.4, { inner: onPlane(frontM, face) }));
  out.push(onPlane(frontM, `<path class="pc-print" d="${rect(63, 24.6, 81, 25.6)}${rect(63, 26.8, 76, 27.6)}"/>`));
  const btn = G.frameOf([72, FRONT, 13], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  out.push(S(G.solidOf([[0, 4.6], [1.2, 4.6], [1.8, 3.6, 1], [2.2, 0]], btn, P, { steps: 32 }), { tone: "mid" }));
  out.push(Dt([at([60, FRONT, 13])], { size: 0.7, tone: "hi" }), Dt([at([-82, FRONT, 6]), at([82, FRONT, 6]), at([-82, FRONT, 35]), at([82, FRONT, 35])], { size: 0.45 }));
  return out.join("");
}

// --- Bandeja de la laptop (también en dos mitades) -----------------------------------------
const lfrontM = plane([0, LFRONT, 0], [1, 0, 0], [0, 0, 1]);
const lsideM = plane([LSIDE, 0, 0], [0, 1, 0], [0, 0, 1]);
function panBack() {
  const out = [`<path class="iso-halo" d="${k.haloOf(LAP, 0, 4, P)}"/>`];
  for (const y of [LAP.y + 10, LAP.y + LAP.d - 10]) out.push(S(k.slabOf({ x: LAP.x + 14, y: y - 2.4, w: LAP.w - 28, d: 4.8, r: 2.4 }, 0, 1, P, 4), { tone: "lo" }));
  out.push(box(LAP, 1, 1.5, "lo", 0.4));
  out.push(box({ x: LAP.x, y: LAP.y, w: LAP.w, d: 2, r: 1 }, 2.5, PAN_H - 2.5, "mid", 0.3));
  out.push(box({ x: LAP.x, y: LAP.y + 2, w: 2, d: LAP.d - 2, r: 1 }, 2.5, PAN_H - 2.5, "mid", 0.3));
  return out.join("");
}
function panFront() {
  const out = [];
  const ports = [L(rect(-26, 3.6, -16, 6.4, 0.6) + rect(-12, 3.6, -2, 6.4, 0.6) + rect(6, 3.4, 14, 6.6, 1.2), "lo"), L(circ(28, 5, 1.6, 16), "lo")].join("");
  out.push(box({ x: LSIDE - 2, y: LAP.y + 2, w: 2, d: LAP.d - 4, r: 1 }, 2.5, PAN_H - 2.5, "mid", 0.3, { inner: onPlane(lsideM, ports) }));
  out.push(box({ x: LAP.x, y: LFRONT - 2, w: LAP.w, d: 2, r: 1 }, 2.5, PAN_H - 2.5, "mid", 0.3, { inner: onPlane(lfrontM, L(rect(-22, 6.2, 22, 8.6, 1.2), "lo")) }));
  out.push(Dt([at([-60, LFRONT, 4.4])], { size: 0.6, tone: "hi" }));
  return out.join("");
}

// --- Piezas internas: de escritorio y de laptop -------------------------------------------
const Z0 = FLOOR + WALL; // piso interior del gabinete
const LZ = 2.5; // piso interior de la bandeja
const fanLines = (cx, cy, z, r, blades = 7) => {
  let d = k.ring(cx, cy, r, z, P, 40) + k.ring(cx, cy, r * 0.32, z, P, 20);
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * 2 * Math.PI, b = a + 0.7;
    d += k.pathOf([at([cx + r * 0.32 * Math.cos(a), cy + r * 0.32 * Math.sin(a), z]), at([cx + r * 0.68 * Math.cos(a + 0.35), cy + r * 0.68 * Math.sin(a + 0.35), z]), at([cx + r * Math.cos(b), cy + r * Math.sin(b), z])]);
  }
  return d;
};
const internals = {
  board: {
    d: () => {
      const b = { x: -92, y: -84, w: 118, d: 110, r: 2 };
      const out = [box(b, Z0, 1.6, "lo", 0.2)];
      const zt = Z0 + 1.6;
      out.push(Ln(topLine([-88, -20], [20, -20], zt) + topLine([-88, -14], [20, -14], zt) + topLine([-30, -80], [-30, -24], zt) + topLine([-24, -80], [-24, -24], zt), { tone: "faint" }));
      out.push(Dt([[-88, -80], [22, -80], [-88, 22], [22, 22]].map(([x, y]) => at([x, y, zt])), { size: 0.5 }));
      out.push(box({ x: -90, y: -84, w: 36, d: 9, r: 1 }, zt, 15, "mid"));
      out.push(box({ x: -6, y: -8, w: 16, d: 16, r: 1.5 }, zt, 4, "mid", 0.5));
      out.push(Ln(Array.from({ length: 4 }, (_, i) => topLine([-4 + i * 4, -6], [-4 + i * 4, 6], zt + 4)).join(""), { tone: "lo" }));
      out.push(S(k.cylinder(14, 16, 4, zt, 1, P, 20), { tone: "hi" }));
      return out.join("");
    },
    l: () => {
      const b = { x: -76, y: -43, w: 100, d: 42, r: 2 };
      const out = [box(b, LZ, 1, "lo", 0.2)];
      const zt = LZ + 1;
      out.push(Ln(topLine([-72, -10], [20, -10], zt) + topLine([-50, -40], [-50, -12], zt), { tone: "faint" }));
      out.push(box({ x: -36, y: -30, w: 12, d: 12, r: 1 }, zt, 1, "mid", 0.3));
      out.push(box({ x: -14, y: -38, w: 9, d: 9, r: 1 }, zt, 0.8, "mid", 0.2), box({ x: -14, y: -26, w: 9, d: 9, r: 1 }, zt, 0.8, "mid", 0.2));
      out.push(Dt([[-72, -39], [20, -39], [-72, -5], [20, -5]].map(([x, y]) => at([x, y, zt])), { size: 0.45 }));
      return out.join("");
    },
    a: [-33, -29, Z0], b: [-26, -22, LZ], s: 0.6, win: [2, 3], lift: 10,
  },
  ram: {
    d: () => {
      const zt = Z0 + 1.6;
      const sticks = [0, 1, 2, 3].map((i) => ({ x: -46 + i * 5.5, y: -80, w: 2.2, d: 54, r: 0.5 }));
      return deep(sticks, (p) => [p.x, p.y + 27, zt]).map((p) => box({ x: p.x - 1, y: p.y - 3, w: 4.2, d: 3, r: 0.5 }, zt, 5, "lo", 0.2) + box(p, zt, 22, "hi", 0.2, { inner: Ln(k.sideSeam(p, zt + 14, P, 3), { tone: "faint" }) }) + box({ x: p.x - 1, y: p.y + p.d, w: 4.2, d: 3, r: 0.5 }, zt, 5, "lo", 0.2)).join("");
    },
    l: () => [-40, -26].map((y) => box({ x: -2, y, w: 30, d: 11, r: 0.6 }, LZ + 1, 1.2, "hi", 0.2) + Ln(Array.from({ length: 4 }, (_, i) => k.planOutline({ x: 1 + i * 6.6, y: y + 2.5, w: 5, d: 6, r: 0.5 }, LZ + 2.2, P, 2)).join(""), { tone: "lo" })).join(""),
    a: [-37, -53, Z0], b: [13, -27, LZ], s: 0.5, win: [2.6, 3.6], lift: 26,
  },
  cooler: {
    d: () => {
      const zt = Z0 + 1.6;
      const out = [box({ x: -82, y: -66, w: 28, d: 28, r: 2 }, zt, 3, "mid", 0.4)];
      const fin = { x: -84, y: -62, w: 32, d: 18, r: 1 };
      let lines = "";
      for (let z = zt + 6; z < zt + 30; z += 2.2) lines += seg([fin.x + fin.w, fin.y, z], [fin.x + fin.w, fin.y + fin.d, z]);
      out.push(box(fin, zt + 3, 29, "mid", 0.3, { inner: Ln(lines, { tone: "faint" }) }));
      const m = plane([-68, fin.y + fin.d, zt + 18], [1, 0, 0], [0, 0, 1]);
      let blades = "";
      for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * Math.PI; blades += `M${r2(3.4 * Math.cos(a))} ${r2(-3.4 * Math.sin(a))}Q${r2(8 * Math.cos(a + 0.5))} ${r2(-8 * Math.sin(a + 0.5))} ${r2(11 * Math.cos(a + 0.9))} ${r2(-11 * Math.sin(a + 0.9))}`; }
      out.push(onPlane(m, `<path class="pc-fan" d="${rect(-15, -14, 15, 14, 2)}"/>` + L(circ(0, 0, 12.4, 40), "lo") + L(blades, "faint") + `<path class="pc-hub" d="${circ(0, 0, 3.4, 20)}"/>` + L(circ(0, 0, 3.4, 20), "lo")));
      out.push(Dt([[-14, -12], [14, -12], [-14, 12], [14, 12]].map(([u, v]) => at([-68 + u, fin.y + fin.d, zt + 18 + v])), { size: 0.45 }));
      return out.join("");
    },
    l: () => [S(k.cylinder(52, -20, 16, LZ, 4.5, P, 40), { tone: "mid" }), Ln(fanLines(52, -20, LZ + 4.5, 15), { tone: "lo" }), box({ x: -30, y: -26, w: 70, d: 4.6, r: 2 }, LZ + 1, 1.4, "hi", 0.3)].join(""),
    a: [-68, -52, Z0], b: [52, -20, LZ], s: 0.55, win: [3.2, 4.2], lift: 30,
  },
  gpu: {
    d: () => {
      const zt = Z0 + 1.6;
      const g = { x: -86, y: 4, w: 104, d: 20, r: 1.5 };
      return box({ x: -90, y: 2, w: 4, d: 24, r: 0.5 }, zt, 22, "lo", 0.2) + box(g, zt + 1, 15, "mid", 0.4) + Ln(fanLines(-60, 14, zt + 16, 8.2) + fanLines(-26, 14, zt + 16, 8.2), { tone: "lo" }) + Ln(topLine([-6, 6], [-6, 22], zt + 16) + topLine([-2, 6], [-2, 22], zt + 16), { tone: "faint" });
    },
    l: () => box({ x: -60, y: -39, w: 14, d: 14, r: 1.2 }, LZ + 1, 1.2, "hi", 0.3) + box({ x: -60, y: -22, w: 6, d: 6, r: 0.6 }, LZ + 1, 0.8, "mid", 0.2) + box({ x: -52, y: -22, w: 6, d: 6, r: 0.6 }, LZ + 1, 0.8, "mid", 0.2),
    a: [-34, 14, Z0], b: [-53, -32, LZ], s: 0.3, win: [3.8, 4.8], lift: 22,
  },
  hdd: {
    d: () => {
      const h = { x: 36, y: -26, w: 48, d: 64, r: 2 };
      return box(h, Z0, 13, "mid", 0.6) + box(k.insetPlan(h, 7), Z0 + 13, 0.4, "lo", 0) + Ln(k.ring(60, 6, 12, Z0 + 13.4, P, 36), { tone: "faint" }) + Dt(k.corners(h, 3).map(([x, y]) => at([x, y, Z0 + 13])), { size: 0.45 }) + box({ x: 48, y: -29, w: 20, d: 3, r: 0.5 }, Z0 + 3, 5, "lo", 0.2);
    },
    l: () => box({ x: 30, y: 0, w: 36, d: 9, r: 1 }, LZ + 1, 1, "mid", 0.2) + Ln(k.planOutline({ x: 40, y: 2, w: 18, d: 5, r: 0.5 }, LZ + 2, P, 2), { tone: "lo" }) + Dt([at([64, 4.5, LZ + 2])], { size: 0.45 }),
    a: [60, 6, Z0], b: [48, 4.5, LZ], s: 0.45, win: [4.4, 5.4], lift: 20,
  },
  psu: {
    d: () => {
      const p = { x: 32, y: -86, w: 60, d: 50, r: 2 };
      const z = Z0 + 31;
      let grille = k.ring(62, -61, 19, z, P, 48) + k.ring(62, -61, 13, z, P, 40) + k.ring(62, -61, 7, z, P, 28);
      grille += topLine([43, -61], [81, -61], z) + topLine([62, -80], [62, -42], z);
      return box(p, Z0, 31, "mid", 0.6, { inner: Ln(k.sideSeam(p, Z0 + 8, P, 6), { tone: "faint" }) }) + Ln(grille, { tone: "lo" }) + Dt(k.corners(p, 3).map(([x, y]) => at([x, y, z])), { size: 0.45 });
    },
    l: () => {
      const b = { x: -76, y: 6, w: 152, d: 48, r: 2 };
      return box(b, LZ, 4.5, "mid", 0.4) + Ln([-38, 0, 38].map((x) => topLine([x, 7.5], [x, 52.5], LZ + 4.5)).join(""), { tone: "lo" }) + box({ x: -8, y: 1, w: 16, d: 5, r: 0.8 }, LZ, 2.4, "lo", 0.2);
    },
    a: [62, -61, Z0], b: [0, 30, LZ], s: 0.8, win: [5, 6], lift: 36,
  },
};

// --- Tapa del gabinete → cubierta de la laptop -------------------------------------------
function cover() {
  const out = [box(CASE, RIM, COVER_H, "mid", 0.8)];
  const z = RIM + COVER_H;
  out.push(Ln(k.planOutline(k.insetPlan(CASE, 5), z, P, 6), { tone: "faint" }));
  out.push(Ln(k.ring(CASE.x + 8, CASE.y + 8, 2, z, P, 14) + k.ring(SIDE - 8, CASE.y + 8, 2, z, P, 14) + k.ring(CASE.x + 8, FRONT - 8, 2, z, P, 14) + k.ring(SIDE - 8, FRONT - 8, 2, z, P, 14), { tone: "lo" }));
  out.push(Dt(k.corners(CASE, 8).map(([x, y]) => at([x, y, z])), { size: 0.5 }));
  return out.join("");
}

// --- Teclado de escritorio → teclado de laptop -------------------------------------------
function keysOf(x0, y0, u, zTop, hOf, tone, gap) {
  const plans = [];
  ROWS.forEach((row, r) => {
    let x = x0;
    for (const [w] of row) { plans.push({ plan: { x: x + gap, y: y0 + r * u + gap, w: w * u - gap * 2, d: u - gap * 2, r: Math.min(1.4, u * 0.14) }, h: hOf(r) }); x += w * u; }
  });
  return deep(plans, ({ plan }) => [plan.x + plan.w / 2, plan.y + plan.d / 2, zTop]).map(({ plan, h }) => S(k.slabOf(plan, zTop, h, P, 3, Math.min(0.6, h * 0.25)), { tone })).join("");
}
function keyboard() {
  const out = [`<path class="iso-halo" d="${k.haloOf(KB, 0, 4, P)}"/>`];
  for (const [x, y] of deep(k.corners(KB, 8), ([x, y]) => [x, y, 0])) out.push(S(k.cylinder(x, y, 3, 0, 1.6, P, 16), { tone: "lo" }));
  out.push(box(KB, 1.6, 5, "mid", 1));
  out.push(Ln(k.planOutline({ x: KEYS_X - 1.5, y: KEYS_Y - 1.5, w: U * 15 + 3, d: U * 5 + 3, r: 2 }, 6.6, P, 4), { tone: "lo" }));
  out.push(Dt([at([KB.x + 5, KB.y + 2.4, 6.6]), at([KB.x + KB.w - 5, KB.y + 2.4, 6.6])], { size: 0.45 }));
  out.push(keysOf(KEYS_X, KEYS_Y, U, 6.6, (r) => [4, 3.7, 3.4, 3.1, 2.8][r], "hi", 0.8));
  return out.join("");
}
const LU = 9.4, LKX = -LU * 7.5, LKY = -40;
function lapKeys() {
  const well = { x: LKX - 1.6, y: LKY - 1.6, w: LU * 15 + 3.2, d: LU * 5 + 3.2, r: 2 };
  return Ln(k.planOutline(well, DECK_Z, P, 4), { tone: "lo" }) + keysOf(LKX, LKY, LU, DECK_Z, () => 0.9, "hi", 0.9);
}

// --- Ratón → panel táctil -----------------------------------------------------------------
const MOUSE = { x: 116, y: 70, w: 24, d: 38, r: 11 };
function mouse() {
  const out = [`<path class="iso-halo" d="${k.haloOf(MOUSE, 0, 3, P)}"/>`];
  out.push(box(MOUSE, 0, 7, "mid", 2.4));
  out.push(Ln(k.planOutline(k.insetPlan(MOUSE, 2.4), 7, P, 6), { tone: "faint" }));
  out.push(Ln(topLine([128, 72.4], [128, 86], 7) + topLine([118.4, 86], [137.6, 86], 7), { tone: "lo" }));
  out.push(box({ x: 126.6, y: 76, w: 2.8, d: 6, r: 1.2 }, 7, 1.6, "hi", 0.5));
  return out.join("");
}
const PAD = { x: -32, y: 20, w: 64, d: 36, r: 3 };
const trackpad = () => box(PAD, DECK_Z, 0.5, "mid", 0.2) + Ln(topLine([PAD.x + 0.2, PAD.y + PAD.d - 7], [PAD.x + PAD.w - 0.2, PAD.y + PAD.d - 7], DECK_Z + 0.5), { tone: "faint" });

// --- Pie del monitor → bisagra -------------------------------------------------------------
// base giratoria del monitor de tubo
const STA = [0, -46, RIM + COVER_H];
function stand() {
  const z = RIM + COVER_H, [cx, cy] = STA;
  return S(k.cylinder(cx, cy, 30, z, 2.4, P, 48, 0.8), { tone: "mid" }) + Ln(k.ring(cx, cy, 25, z + 2.4, P, 44), { tone: "faint" })
    + S(k.cylinder(cx, cy, 20, z + 2.4, 4, P, 40, 0.8), { tone: "mid" }) + Dt([0, 1, 2, 3].map((i) => at([cx + 25 * Math.cos(i * Math.PI / 2 + 0.6), cy + 25 * Math.sin(i * Math.PI / 2 + 0.6), z + 2.4])), { size: 0.45 })
    + box({ x: cx - 12, y: cy - 9, w: 24, d: 18, r: 3 }, z + 6.4, 17, "mid", 0.6);
}
function hinge() {
  const F = G.frameOf([-64, HINGE[1], HINGE[2] + 2.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const F2 = G.frameOf([40, HINGE[1], HINGE[2] + 2.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return S(G.solidOf([[0, 2.6], [24, 2.6]], F, P, { steps: 24 }), { tone: "mid" }) + S(G.solidOf([[0, 2.6], [24, 2.6]], F2, P, { steps: 24 }), { tone: "mid" });
}

// --- Monitor de tubo: mismo frente que la tapa, con el caparazón escalonado detrás ---------
function crt() {
  const n = [0, 1, 0], v = [0, 0, 1], u = [1, 0, 0]; // el tubo va derecho; la tapa plana se inclina
  const F = G.frameOf(PB, n, u, v);
  const { w, h } = PANEL, vc = h / 2 + 4;
  const steps = [[66, 50, 118, CRT_D], [112, 80, 98, 118], [146, 96, 72, 98], [166, 106, 36, 72], [174, 111, 8, 36]];
  const out = [];
  steps.forEach(([sw, sh, s0, s1], i) => {
    const vtop = vc + sh / 2;
    const pt = (uu, vv, ss) => at(PB.map((c, j) => c + u[j] * uu + v[j] * vv - n[j] * ss));
    let vents = "";
    if (i >= 1 && i <= 3) for (let x = -sw / 2 + 12; x <= sw / 2 - 12; x += 6) vents += k.pathOf([pt(x, vtop, s0 + 3), pt(x, vtop, s1 - 3)]);
    out.push(S(G.prismOf(F, k.roundedPlan({ x: -sw / 2, y: vc - sh / 2, w: sw, d: sh, r: 9 }, 5), -s1, -s0, P), { tone: "mid", inner: vents ? Ln(vents, { tone: "faint", free: true }) : "" }));
  });
  out.push(S(G.prismOf(F, k.roundedPlan({ x: -w / 2, y: 0, w, d: h, r: 6 }, 4), -10, 0, P), { tone: "mid" }));
  const m = plane(PB, u, v);
  const sw = 132, sh = 90, s0 = 15, lw = 84, lh = lw * (1012 / 2836);
  const face = [
    L(rect(-w / 2 + 3, 3, w / 2 - 3, h - 3, 4), "faint"),
    `<path class="pc-tube" d="${rect(-sw / 2 - 5, s0 - 5, sw / 2 + 5, s0 + sh + 5, 12)}"/>`,
    L(rect(-sw / 2 - 5, s0 - 5, sw / 2 + 5, s0 + sh + 5, 12), "lo"),
    `<path class="pc-screen" d="${rect(-sw / 2, s0, sw / 2, s0 + sh, 10)}"/>`,
    L(rect(-sw / 2, s0, sw / 2, s0 + sh, 10), "lo"),
    `<path class="pc-bulge" d="${rect(-sw / 2 + 6, s0 + 6, sw / 2 - 6, s0 + sh - 6, 16)}"/>`,
    `<g class="pc-logo" transform="translate(${r2(-lw / 2)} ${r2(-(s0 + sh / 2 + lh / 2))}) scale(${r2(lw / 2836)}) translate(-75 -34)">${logo}</g>`,
    L(Array.from({ length: 6 }, (_, i) => rect(-80 + i * 3.4, 3.6, -78.6 + i * 3.4, 8.4, 0.6)).join(""), "faint"),
    `<circle class="pc-led" cx="70" cy="-6" r="1"/>`,
    L(circ(78, 6, 2.4, 18), "lo"),
  ].join("");
  return out.join("") + onPlane(m, face);
}

// --- Panel: monitor y tapa son la misma pieza ---------------------------------------------
const logo = readFileSync(join(HERE, "pc-logo.svg"), "utf8");
function panel() {
  const n = [0, Math.cos(TILT), Math.sin(TILT)], v = [0, -Math.sin(TILT), Math.cos(TILT)], u = [1, 0, 0];
  const F = G.frameOf(PB, n, u, v);
  const { w, h, t } = PANEL;
  const body = S(G.prismOf(F, k.roundedPlan({ x: -w / 2, y: 0, w, d: h, r: 5 }, 4), -t, 0, P), { tone: "mid" });
  const m = plane(PB, u, v);
  const sw = w - 14, sh = h - 18, lw = 92, lh = lw * (1012 / 2836);
  const screen = [
    L(rect(-w / 2 + 2.5, 2.5, w / 2 - 2.5, h - 2.5, 3.4), "faint"),
    `<path class="pc-screen" d="${rect(-sw / 2, 11, sw / 2, 11 + sh, 1.4)}"/>`,
    L(rect(-sw / 2, 11, sw / 2, 11 + sh, 1.4), "lo"),
    `<g class="pc-logo" transform="translate(${r2(-lw / 2)} ${r2(-(11 + sh / 2 + lh / 2))}) scale(${r2(lw / 2836)}) translate(-75 -34)">${logo}</g>`,
    `<circle class="pc-led" cx="0" cy="-5.5" r="0.9"/>`,
    `<circle class="pc-cam" cx="0" cy="${-(h - 5.5)}" r="1.1"/>`,
  ].join("");
  return body + onPlane(m, screen);
}

// --- Coreografía ---------------------------------------------------------------------------
// u va de 0 (escritorio) a U_END (laptop); cada pieza tiene sus claves y su ventana de fundido.
const add = (a, b, f = 1) => a.map((c, i) => c + b[i] * f);
const CA = [0, -25, RIM], CL = [0, 7, PAN_H]; // ancla de la tapa
const CUP = add(CA, [0, 0, LIFT]);
const ride = (p, s) => add(CL, p.map((c, i) => c - CA[i]), s); // dónde queda un punto que viaja sobre la tapa
const parts = [];
const part = (name, dsvg, lsvg, keys, fade, a, b, sEnd = keys[keys.length - 1].s) => parts.push({ name, dsvg, lsvg, keys, fade, a, b, sEnd });
const key = (u, p, s = 1, lift = 0) => ({ u, p, s, lift });

part("caja", caseBack(), panBack(), [key(1, [0, -25, 0]), key(2, [0, 7, 0], S_CASE)], [1.3, 1.7], [0, -25, 0], [0, 7, 0]);
for (const [name, it] of Object.entries(internals)) {
  part(name, it.d(), it.l(), [key(it.win[0], it.a), key(it.win[1], it.b, it.s, it.lift)], [it.win[0] + 0.35, it.win[0] + 0.7], it.a, it.b);
}
part("frente", caseFront(), panFront(), [key(1, [0, -25, 0]), key(2, [0, 7, 0], S_CASE)], [1.3, 1.7], [0, -25, 0], [0, 7, 0]);
part("tapa", cover(), "", [key(0, CA), key(1, CUP), key(6, CUP), key(7, CL, S_CASE)], null, CA, CL);
part("teclado", keyboard(), lapKeys(), [key(7.6, [0, 87, 0]), key(8.6, [0, -16, DECK_Z], 0.85, 26)], [8.0, 8.4], [0, 87, 0], [0, -16, DECK_Z]);
part("raton", mouse(), trackpad(), [key(8.2, [128, 89, 0]), key(9.2, [0, 38, DECK_Z], 1, 22)], [8.55, 8.9], [128, 89, 0], [0, 38, DECK_Z]);
const STU = add(STA, [0, 0, LIFT]);
part("pie", stand(), hinge(), [key(0, STA), key(1, STU), key(6, STU), key(7, ride(STA, S_CASE), S_CASE), key(7.6, HINGE, 1)], [7.1, 7.5], STA, HINGE);
const PBU = add(PB, [0, 0, LIFT]);
part("panel", crt(), panel(), [key(0, PB), key(1, PBU), key(6, PBU), key(7, ride(PB, S_CASE), S_CASE), key(7.8, HINGE, S_LID, 6)], [6.3, 6.9], PB, PB, 1);
const U_END = 9.4;

// --- Primer cuadro: escritorio armado ------------------------------------------------------
const body = [
  plate(),
  ...parts.map((p, i) => `<g data-pc="${i}">${p.dsvg ? `<g data-d>${p.dsvg}</g>` : ""}${p.lsvg ? `<g data-l style="opacity:0">${p.lsvg}</g>` : ""}</g>`),
].join("");
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "Una computadora de escritorio, con gabinete, monitor, teclado y ratón, se desarma y vuelve a armarse en una laptop pieza por pieza: la tapa del gabinete sube con el monitor, la placa, la memoria, el disipador, la tarjeta de video, el disco y la fuente se encogen hasta su lugar en la laptop, la tapa baja como cubierta, el teclado y el ratón se vuelven teclado y panel táctil, y el monitor queda como pantalla.",
  body,
});
const figure = `<div class="iso-stage pc-stage" tabindex="0" role="button" aria-pressed="false" aria-label="Computadora que se convierte en laptop: clic o Enter para cambiar">${svg}</div>`;

// --- Empaquetado ---------------------------------------------------------------------------
const exportsOf = (src) => [...src.matchAll(/^export (?:const|function|let|class) (\w+)/gm)].map((m) => m[1]);
const ns = (src, names) => `(() => {\n${src.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})()`;
const kitSrc = readFileSync(join(HERE, "kit", "iso-kit.mjs"), "utf8");
const DATA = { P, U_END, parts: parts.map(({ keys, fade, a, b, sEnd }) => ({ keys, fade, a, b, sEnd })) };
writeFileSync(join(ROOT, "js", "pc.js"), `// Generado por figura/build-pc.mjs; no editar a mano.\nconst k = ${ns(kitSrc, exportsOf(kitSrc))};\nconst DATA = ${JSON.stringify(DATA)};\n${readFileSync(join(HERE, "pc-runtime.js"), "utf8")}`);

const indexPath = join(ROOT, "index.html");
const index = readFileSync(indexPath, "utf8");
const START = "<!-- figura:inicio -->", END = "<!-- figura:fin -->";
const a0 = index.indexOf(START), b0 = index.indexOf(END);
assert.ok(a0 > 0 && b0 > a0, "faltan los marcadores de la figura en index.html");
writeFileSync(indexPath, index.slice(0, a0 + START.length) + "\n" + figure + "\n      " + index.slice(b0));
console.log(`pc: ${(figure.length / 1024).toFixed(0)} KB, ${parts.length} piezas móviles`);

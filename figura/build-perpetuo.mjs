// node figura/build-perpetuo.mjs — dibuja la máquina "perpetua" de la portada.
// Escribe la figura en perpetueta/index.html (entre los marcadores) y js/perpetuo.js.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import * as G from "./kit/lathe.mjs";
import * as M from "./perpetuo-live.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DEG = Math.PI / 180;
const WIDTH = 600, HEIGHT = 450;
const r2 = (v) => Math.round(v * 100) / 100;

// --- Cámara: la cara de la rueda mira al lector ------------------------------------------
const BASE = { x: -128, y: -46, w: 362, d: 92, r: 6 };
const P = k.fitProjection([...k.boxCorners(BASE, -20, 0), [0, 0, 226], [0, 0, 14], [-108, 0, 120], [M.LIFT.x, 0, 222], [0, 32, 26], [BASE.x + BASE.w, 0, 222]], WIDTH, HEIGHT, { pad: 18, azimuth: 64, elevation: 18 });
const at = (p) => k.iso(p, P);
const { sinA, cosA, sinE, cosE, k: K } = k.cameraOf(P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dt = (pts, style) => k.dotsSvg(pts, style);
const AX = M.AXLE;

// Plano vertical x–z a la profundidad y: coordenadas locales = (x, z) del mundo.
const planeAt = (y) => { const [e, f] = at([0, y, 0]); return `matrix(${r2(K * sinA)} ${r2(K * cosA * sinE)} 0 ${r2(-K * cosE)} ${r2(e)} ${r2(f)})`; };
const pathOf = (pts, closed = true) => k.pathOf(pts.map(([x, z]) => [r2(x), r2(z)]), closed);
const circle = (cx, cz, r, n = 48) => pathOf(Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cz + r * Math.sin((i / n) * 2 * Math.PI)]));
// Pieza plana con grosor: copias del contorno de atrás hacia adelante, la última es la cara.
function plate({ d, y0, y1, transform = "", part, top = "", cls = "", data = "" }) {
  const n = Math.max(2, Math.ceil((y1 - y0) / 0.7) + 1);
  const copies = Array.from({ length: n - 1 }, (_, i) => `<g transform="${planeAt(y0 + ((y1 - y0) * i) / (n - 1))}"><path class="pp-side" data-shade="${Math.min(3, i)}" data-move transform="${transform}" d="${d}"/></g>`).join("");
  return `<g class="pp ${cls}"${part ? ` data-part="${part}"` : ""}${data}>${copies}<g transform="${planeAt(y1)}"><g data-move transform="${transform}"><path class="pp-top" d="${d}"/>${top}</g></g></g>`;
}
const frameY = (x, y, z) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);

// --- Base ---------------------------------------------------------------------------------
function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BASE, -20, 6, P)}"/>`];
  const feet = k.corners(BASE, 16).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of feet) {
    out.push(S(k.cylinder(x, y, 9, -20, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 7, -18.4, 4.4, P, 28), { tone: "lo" }));
  }
  out.push(S(k.slabOf(BASE, -14, 14, P, 8, 1.2), { tone: "mid", inner: Ln(k.sideSeam(BASE, -7, P, 8), { tone: "faint" }) }));
  out.push(Ln(k.planOutline(k.insetPlan(BASE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(BASE, 10);
  out.push(Ln(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }), Dt(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  const strip = { x: BASE.x + 22, y: BASE.y + BASE.d - 13, w: 150, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.6, 0.6, [1.8, 3.4], P);
  out.push(Ln(ticks.minor, { tone: "lo", free: "end" }), Ln(ticks.major, { tone: "mid", free: "end" }));
  out.push(Dt([at([strip.x + 2, strip.y + 3, 0.6]), at([strip.x + strip.w - 2, strip.y + 3, 0.6])], { size: 0.45 }));
  const label = { x: 116, y: BASE.y + BASE.d - 18, w: 56, d: 11, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 1, P, 3, 0.4), { tone: "mid" }));
  out.push(k.faceTextSvg(k.topMatrix([label.x + label.w / 2, label.y + 4.6], 1, P, "x"), "HASH · PERPETUUM", { size: 3.2, tone: "mid", anchor: "middle" }));
  out.push(Ln([7.2, 8.6].map((y) => k.lineOnTop([label.x + 6, label.y + y], [label.x + label.w - 6, label.y + y], 1, P)).join(""), { tone: "faint", free: true }));
  out.push(Dt([at([label.x + 2.6, label.y + 5.5, 1]), at([label.x + label.w - 2.6, label.y + 5.5, 1])], { size: 0.45 }));
  return out.join("");
}

// --- Bastidores: dos pórticos a cada lado de la rueda ---------------------------------------
function frame(yFront, back) {
  const out = [];
  const posts = [-50, 50].map((x) => ({ x: x - 4, y: yFront - 4, w: 8, d: 8, r: 1 }));
  for (const p of posts) {
    out.push(S(k.slabOf({ x: p.x - 4, y: p.y - 3, w: 16, d: 14, r: 1.5 }, 0, 5, P, 3, 0.5), { tone: "mid" }));
    out.push(Dt([at([p.x - 1.5, p.y + 4, 5]), at([p.x + 9.5, p.y + 4, 5])], { size: 0.45 }));
    out.push(S(k.slabOf(p, 5, 163, P, 3, 0.5), { tone: "mid", inner: Ln(k.sideSeam(p, 60, P, 3), { tone: "faint" }) }));
  }
  const bar = { x: -58, y: yFront - 4, w: 116, d: 8, r: 1.5 };
  out.push(S(k.slabOf(bar, 168, 7, P, 4, 0.6), { tone: "mid" }));
  out.push(Dt([-50, -20, 20, 50].map((x) => at([x, yFront, 175])), { size: 0.45 }));
  // la placa colgante que sostiene el eje (y, delante, el áncora)
  const F = frameY(0, yFront - 2, 0);
  out.push(S(G.prismOf(F, [[-6, 108], [6, 108], [6, 168], [-6, 168]], 0, 4, P), { tone: "mid" }));
  out.push(Dt([at([0, yFront + 2, 164])], { size: 0.5, tone: "mid" }));
  out.push(S(G.solidOf([[0, 7], [5.6, 7]], frameY(AX[0], yFront - (back ? 3.6 : 0), AX[1]), P, { steps: 40 }), { tone: "mid" }));
  if (!back) out.push(S(G.solidOf([[0, 4.6], [5, 4.6]], frameY(0, yFront + 0.2, M.PIVOT_Z), P, { steps: 32 }), { tone: "mid" }));
  return out.join("");
}

// --- Rueda: dos platos con radios, brazos articulados y pesas --------------------------------
const plateD = (() => {
  let d = circle(AX[0], AX[1], 80, 96) + circle(AX[0], AX[1], 73, 96);
  for (let i = 0; i < M.ARMS; i++) {
    const a = ((i + 0.5) / M.ARMS) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), w = 1.6;
    d += pathOf([[AX[0] + 12 * c - w * s, AX[1] + 12 * s + w * c], [AX[0] + 73.5 * c - w * s, AX[1] + 73.5 * s + w * c], [AX[0] + 73.5 * c + w * s, AX[1] + 73.5 * s - w * c], [AX[0] + 12 * c + w * s, AX[1] + 12 * s - w * c]]);
  }
  return d;
})();
const plateTop = (() => {
  const pins = [], stops = [];
  for (let i = 0; i < M.ARMS; i++) {
    const a = (i / M.ARMS) * 2 * Math.PI;
    pins.push(circle(AX[0] + M.RIM * Math.cos(a), AX[1] + M.RIM * Math.sin(a), 1.6, 12));
    const b = a + 0.5;
    stops.push([AX[0] + 76.5 * Math.cos(b), AX[1] + 76.5 * Math.sin(b)]);
  }
  return `<path class="pp-pin" d="${pins.join("")}"/><path class="pp-groove" d="${circle(AX[0], AX[1], 76.5, 120)}"/><path class="pp-dot" d="${stops.map(([x, z]) => `M${r2(x)} ${r2(z)}h0`).join("")}"/>`;
})();
const rotAt = (deg, cx = AX[0], cz = AX[1]) => `rotate(${r2(deg)} ${cx} ${cz})`;
const armD = pathOf([[0, -1.8], [M.ARM, -1.4], [M.ARM, 1.4], [0, 1.8]]) + circle(0, 0, 2.8, 16);
const armPose = (hinge, deg) => `translate(${r2(hinge[0])} ${r2(hinge[1])}) rotate(${r2(deg)})`;
const weightPaths = S(G.sphereOf([0, 0, 0], M.WEIGHT, P, { steps: 40 }), { tone: "hi" });
const ballPaths = S(G.sphereOf([0, 0, 0], M.BALL, P, { steps: 36 }), { tone: "hi" });
const shiftOf = ([x, z], y = 0) => k.translateAlong(P, [x, y, z]);

function wheel(state) {
  const back = plate({ d: plateD, y0: -8, y1: -6, transform: rotAt(state.wheel), part: "plate", top: plateTop });
  const hubBack = S(G.solidOf([[-11, 12], [-6, 12]], frameY(AX[0], 0, AX[1]), P, { steps: 48 }), { tone: "mid" });
  const arms = [], weights = [];
  for (let i = 0; i < M.ARMS; i++) {
    const h = M.hingeOf(state.wheel, i);
    const deg = M.armTarget(h[2]);
    arms.push(plate({ d: armD, y0: -2, y1: 2, transform: armPose(h, deg), data: ` data-arm="${i}"`, top: `<path class="pp-dot" d="M0 0h0"/>` }));
    weights.push(`<g class="pp-steel" data-weight="${i}" transform="${shiftOf(M.tipOf(h, deg))}">${weightPaths}</g>`);
  }
  const front = plate({ d: plateD, y0: 6, y1: 8, transform: rotAt(state.wheel), part: "plate", top: plateTop });
  const hubF = frameY(AX[0], 0, AX[1]);
  const hubFront = S(G.solidOf([[6, 12], [11, 12]], hubF, P, { steps: 48 }), { tone: "mid" }) + Dt(G.dotsOf(hubF, 11, 8, 6, P, { all: true }), { size: 0.5, tone: "mid" });
  return { back: back + hubBack, arms: arms.join(""), weights: weights.join(""), front: front + hubFront };
}

// --- Escape de áncora, péndulo, eje ------------------------------------------------------------
const escD = (() => {
  const pts = [];
  for (let i = 0; i < M.TEETH; i++) {
    const a = (i / M.TEETH) * 2 * Math.PI, p = (2 * Math.PI) / M.TEETH;
    pts.push([18.6, a], [22, a + 0.15 * p], [21.6, a + 0.3 * p], [18.6, a + 0.62 * p]);
  }
  let d = pathOf(pts.map(([r, a]) => [AX[0] + r * Math.cos(a), AX[1] + r * Math.sin(a)]));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 2 * Math.PI + Math.PI / 4;
    const win = Array.from({ length: 9 }, (_, j) => a - 0.55 + (1.1 * j) / 8).map((t) => [AX[0] + 15.6 * Math.cos(t), AX[1] + 15.6 * Math.sin(t)]);
    const inner = Array.from({ length: 5 }, (_, j) => a + 0.35 - (0.7 * j) / 4).map((t) => [AX[0] + 6 * Math.cos(t), AX[1] + 6 * Math.sin(t)]);
    d += pathOf([...win, ...inner]);
  }
  return d;
})();
const anchorD = (() => {
  const px = 0, pz = M.PIVOT_Z, ex = AX[0], ez = AX[1];
  const reach = (deg) => [ex + 23 * Math.cos(deg * DEG), ez + 23 * Math.sin(deg * DEG)];
  const L = reach(132), R = reach(48);
  const body = pathOf([[px - 4, pz + 2], [px + 4, pz + 2], [R[0] + 2.5, R[1] + 4], [R[0] + 0.6, R[1] - 1.2], [R[0] - 2.2, R[1] + 1], [px, pz - 8], [L[0] + 2.2, L[1] + 1], [L[0] - 0.6, L[1] - 1.2], [L[0] - 2.5, L[1] + 4]]);
  return { body, pallets: pathOf([[R[0] + 0.6, R[1] - 1.2], [R[0] - 2.2, R[1] + 1], [R[0] - 1.4, R[1] + 2.4], [R[0] + 1.6, R[1] + 0.4]]) + pathOf([[L[0] - 0.6, L[1] - 1.2], [L[0] + 2.2, L[1] + 1], [L[0] + 1.4, L[1] + 2.4], [L[0] - 1.6, L[1] + 0.4]]) };
})();
const rodD = pathOf([[-1.3, M.PIVOT_Z], [1.3, M.PIVOT_Z], [1.1, M.BOB_Z], [-1.1, M.BOB_Z]]) + circle(0, M.PIVOT_Z, 3.2, 20);
const bobPaths = S(G.solidOf([[-2.2, 10.5], [-1.2, 11.6, 1], [1.2, 11.6, 1], [2.2, 10.5]], frameY(0, 30, 0), P, { steps: 56 }), { tone: "hi", lit: true });
const bobShift = (swing) => { const a = swing * DEG; return shiftOf([M.LENGTH * Math.sin(a), M.PIVOT_Z - M.LENGTH * Math.cos(a)]); };

function escapement(state) {
  const wheelEsc = plate({ d: escD, y0: 12, y1: 14, transform: rotAt(state.wheel), part: "escape", top: `<path class="pp-groove" d="${circle(AX[0], AX[1], 18.6, 60)}"/>` });
  const anchor = plate({ d: anchorD.body, y0: 14.4, y1: 16.4, transform: rotAt(state.swing, 0, M.PIVOT_Z), part: "anchor", top: `<path class="pp-jewel" d="${anchorD.pallets}"/><path class="pp-dot" d="M0 ${M.PIVOT_Z}h0"/>` });
  return wheelEsc + anchor;
}
function pendulum(state) {
  const arbor = S(G.solidOf([[0, 1.8], [6.4, 1.8]], frameY(0, 24.4, M.PIVOT_Z), P, { steps: 16 }), { tone: "mid" });
  const rod = plate({ d: rodD, y0: 29.2, y1: 30.8, transform: rotAt(state.swing, 0, M.PIVOT_Z), part: "rod", top: `<path class="pp-dot" d="M0 ${M.PIVOT_Z}h0"/>` });
  return arbor + rod + `<g class="pp-brass" data-part="bob" transform="${bobShift(state.swing)}">${bobPaths}</g>`;
}
const axle = (s0, s1) => S(G.solidOf([[s0, 3], [s1, 3]], frameY(AX[0], 0, AX[1]), P, { steps: 24 }), { tone: "mid", crease: "none" });

// --- Correa al elevador -----------------------------------------------------------------------
const BELT_Y = -32;
const TOP = [M.LIFT.x, M.LIFT.z1];
function beltLoop() {
  const [r1, r2b] = M.PULLEY;
  const dx = TOP[0] - AX[0], dz = TOP[1] - AX[1], d = Math.hypot(dx, dz);
  const base = Math.atan2(dz, dx), off = Math.acos((r1 - r2b) / d);
  const pts = [];
  const arc = (c, r, from, to, n) => { for (let i = 0; i <= n; i++) { const t = from + ((to - from) * i) / n; pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } };
  arc(TOP, r2b, base - off, base + off, 12);
  arc(AX, r1, base + off, base - off + 2 * Math.PI, 48);
  return pts;
}
const BELT = beltLoop();
const pulleyD = (c, r, spokes) => {
  let d = circle(c[0], c[1], r, 64) + circle(c[0], c[1], r - 2, 64);
  if (spokes) for (let i = 0; i < spokes; i++) { const a = (i / spokes) * 2 * Math.PI; d += pathOf([[c[0] + 4 * Math.cos(a - 0.3), c[1] + 4 * Math.sin(a - 0.3)], [c[0] + (r - 2) * Math.cos(a - 0.08), c[1] + (r - 2) * Math.sin(a - 0.08)], [c[0] + (r - 2) * Math.cos(a + 0.08), c[1] + (r - 2) * Math.sin(a + 0.08)], [c[0] + 4 * Math.cos(a + 0.3), c[1] + 4 * Math.sin(a + 0.3)]]); }
  return d;
};
function belt(state) {
  const main = plate({ d: pulleyD(AX, M.PULLEY[0], 5), y0: -34, y1: -30, transform: rotAt(state.wheel), part: "pulley", top: `<path class="pp-groove" d="${circle(AX[0], AX[1], M.PULLEY[0] - 1, 64)}"/>` });
  const small = plate({ d: pulleyD(TOP, M.PULLEY[1] + 1.2, 0), y0: -34, y1: -30, transform: rotAt(state.sprocket, TOP[0], TOP[1]), part: "pulley", data: ` data-ratio="${M.PULLEY[0] / M.PULLEY[1]}"` });
  const strap = `<g transform="${planeAt(BELT_Y)}"><path class="pp-belt" d="${pathOf(BELT)}"/><path class="pp-belt-mark" data-part="belt-marks" d=""/></g>`;
  return axleStub() + main + small + strap;
}
const axleStub = () => axle(-35, -8);

// --- Elevador de cangilones -------------------------------------------------------------------
const LX = M.LIFT.x;
const sprocketD = (c) => {
  const pts = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI, p = Math.PI / 6; pts.push([c[0] + 8.6 * Math.cos(a - 0.3 * p), c[1] + 8.6 * Math.sin(a - 0.3 * p)], [c[0] + 11.2 * Math.cos(a - 0.1 * p), c[1] + 11.2 * Math.sin(a - 0.1 * p)], [c[0] + 11.2 * Math.cos(a + 0.1 * p), c[1] + 11.2 * Math.sin(a + 0.1 * p)], [c[0] + 8.6 * Math.cos(a + 0.3 * p), c[1] + 8.6 * Math.sin(a + 0.3 * p)]); }
  return pathOf(pts) + circle(c[0], c[1], 3.2, 16);
};
const cupD = pathOf([[-1, -4.2], [1, -4.2], [1, -1.2], [-6.2, -1.2], [-6.2, 4.2], [-8, 4.2], [-8, -2.8], [-1, -2.8]]);
const cupPose = (c) => `translate(${r2(c.at[0])} ${r2(c.at[1])}) rotate(${r2(c.tan - 90)})`;
function liftBack() {
  const out = [];
  const post = { x: LX - 3, y: -15, w: 6, d: 4, r: 0.8 };
  out.push(S(k.slabOf({ x: LX - 8, y: -18, w: 16, d: 10, r: 1.2 }, 0, 4, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf(post, 4, 208, P, 3, 0.4), { tone: "mid" }));
  // apoyos de la rampa
  for (const x of [111, 179]) {
    const p = { x: x - 1.6, y: -11.6, w: 3.2, d: 3.2, r: 0.6 };
    out.push(S(k.slabOf({ x: x - 4, y: -14, w: 8, d: 8, r: 1 }, 0, 3, P, 3, 0.3), { tone: "mid" }));
    out.push(S(k.slabOf(p, 3, 200, P, 2, 0.3), { tone: "mid" }));
  }
  for (const [x, z] of turnPoints) {
    const xx = x < 143 ? 111 : 179;
    const arm = { x: Math.min(xx, x) - 1, y: -11, w: Math.abs(x - xx) + 2, d: 2, r: 0.4 };
    out.push(S(k.slabOf({ x: xx - 1.4, y: -10, w: 2.8, d: 7, r: 0.5 }, z - 7.6, 2, P, 2), { tone: "mid" }));
  }
  return out.join("");
}
const turnPoints = [];
for (let i = 1; i < M.RAMP.length - 1; i++) {
  const [a, b, c] = [M.RAMP[i - 1], M.RAMP[i], M.RAMP[i + 1]];
  if (Math.abs(b[1] - a[1]) > 0 && i % 9 === 5) turnPoints.push(b);
}
function liftMid(state) {
  const out = [];
  out.push(S(G.solidOf([[-14, 3], [14, 3]], frameY(LX, 0, M.LIFT.z0), P, { steps: 20 }), { tone: "mid", crease: "none" }));
  out.push(S(G.solidOf([[-34, 3], [14, 3]], frameY(LX, 0, M.LIFT.z1), P, { steps: 20 }), { tone: "mid", crease: "none" }));
  for (const z of [M.LIFT.z0, M.LIFT.z1]) out.push(plate({ d: sprocketD([LX, z]), y0: -1.4, y1: 1.4, transform: rotAt(state.sprocket, LX, z), part: "sprocket" }));
  out.push(`<g transform="${planeAt(0)}"><path class="pp-chain" d="${chainD}"/><path class="pp-rollers" data-part="rollers" d=""/></g>`);
  out.push(M.cupsAt(state.chain).map((c, i) => plate({ d: cupD, y0: -2.6, y1: 2.6, transform: cupPose(c), data: ` data-cup="${i}"` })).join(""));
  return out.join("");
}
const chainD = (() => { const pts = []; for (let s = 0; s < M.CHAIN_LENGTH; s += 2) pts.push(M.chainPoint(s).at); return pathOf(pts); })();
// rieles: dos varillas bajo el recorrido de las bolas
const railPts = (() => M.RAMP.map((p, i) => {
  const a = M.RAMP[Math.max(0, i - 1)], b = M.RAMP[Math.min(M.RAMP.length - 1, i + 1)];
  const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
  let nx = -tz / l, nz = tx / l;
  if (nz < 0) { nx = -nx; nz = -nz; }
  if (nz < 0.5) return [p[0] + 4 * Math.sign(p[0] - 143), p[1]];
  return [p[0] - nx * 4, p[1] - nz * 4];
}))();
const rail = (y) => `<g transform="${planeAt(y)}"><path class="pp-rail" d="${pathOf(railPts, false)}"/><path class="pp-rail-hi" d="${pathOf(railPts, false)}"/></g>`;
function guides() {
  return [-3, 3].map((y) => `<g transform="${planeAt(y)}"><path class="pp-rail" d="M${LX - 23} 24L${LX - 23} ${M.LIFT.z1 - 4}"/><path class="pp-rail-hi" d="M${LX - 23} 24L${LX - 23} ${M.LIFT.z1 - 4}"/></g>`).join("");
}
function liftFront() {
  const out = [];
  const post = { x: LX - 3, y: 11, w: 6, d: 4, r: 0.8 };
  out.push(S(k.slabOf({ x: LX - 8, y: 8, w: 16, d: 10, r: 1.2 }, 0, 4, P, 3, 0.4), { tone: "mid" }));
  out.push(Dt([at([LX - 5, 13, 4]), at([LX + 5, 13, 4])], { size: 0.45 }));
  out.push(S(k.slabOf(post, 4, 208, P, 3, 0.4), { tone: "mid", inner: Ln(k.sideSeam(post, 100, P, 3), { tone: "faint" }) }));
  out.push(S(k.slabOf({ x: LX - 4, y: -16, w: 8, d: 32, r: 1 }, 208, 4, P, 3, 0.4), { tone: "mid" }));
  out.push(Dt([at([LX, -12, 212]), at([LX, 12, 212])], { size: 0.45 }));
  for (const z of [M.LIFT.z0, M.LIFT.z1]) out.push(S(G.solidOf([[14, 4.2], [16.4, 4.2]], frameY(LX, 0, z), P, { steps: 24 }), { tone: "mid" }));
  return out.join("");
}

// --- Primer cuadro ---------------------------------------------------------------------------
const T_START = 240;
const balls = M.createBalls();
let lifted = 0;
for (let t = 0; t < T_START; t += 1 / 60) { const before = balls.filter((b) => b.lifted).length; M.stepBalls(balls, M.machineAt(t).chain, M.machineAt(t + 1 / 60).chain, 1 / 60); }
for (const b of balls) { if (b.lifted) lifted++; delete b.lifted; }
const state = M.machineAt(T_START);
const wh = wheel(state);
const ballLayer = `<g data-part="balls">${balls.map((b, i) => `<g class="pp-steel" data-ball="${i}" transform="${shiftOf(M.ballAt(b, state.chain))}">${ballPaths}</g>`).join("")}</g>`;

const body = [
  base(),
  belt(state),
  frame(-22, true),
  liftBack(),
  wh.back,
  wh.arms,
  wh.weights,
  wh.front,
  axle(11, 20.4),
  escapement(state),
  frame(22, false),
  liftMid(state),
  rail(-3),
  ballLayer,
  rail(3),
  guides(),
  liftFront(),
  pendulum(state),
].join("");

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "Máquina de movimiento perpetuo: una rueda de doce brazos articulados con pesas, que se extienden al bajar y se pliegan al subir, gira paso a paso regulada por un péndulo de segundos y un escape de áncora. Una correa mueve un elevador de cangilones que sube bolas de acero; arriba las suelta en una rampa en zigzag que las devuelve abajo, y el ciclo vuelve a empezar.",
  body,
});

const figure = `<div class="iso-stage pp-stage" tabindex="0" role="button" aria-pressed="false" aria-label="Máquina perpetua: clic o Enter para frenarla y soltarla">${svg}</div>`;

// --- Empaquetado ------------------------------------------------------------------------------
const exportsOf = (src) => [...src.matchAll(/^export (?:const|function|let|class) (\w+)/gm)].map((m) => m[1]);
const ns = (src, names) => `(() => {\n${src.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})()`;
const kitSrc = readFileSync(join(HERE, "kit", "iso-kit.mjs"), "utf8");
const liveSrc = readFileSync(join(HERE, "perpetuo-live.mjs"), "utf8");
const DATA = { P, T_START, balls, lifted: 0, belt: BELT, beltY: BELT_Y };
const runtime = readFileSync(join(HERE, "perpetuo-runtime.js"), "utf8");
writeFileSync(join(ROOT, "js", "perpetuo.js"), `// Generado por figura/build-perpetuo.mjs; no editar a mano.\nconst k = ${ns(kitSrc, exportsOf(kitSrc))};\nconst M = ${ns(liveSrc, exportsOf(liveSrc))};\nconst DATA = ${JSON.stringify(DATA)};\n${runtime}`);

const indexPath = join(ROOT, "perpetueta", "index.html");
const index = readFileSync(indexPath, "utf8");
const START = "<!-- figura:inicio -->", END = "<!-- figura:fin -->";
const a = index.indexOf(START), b = index.indexOf(END);
assert.ok(a > 0 && b > a, "faltan los marcadores de la figura en index.html");
writeFileSync(indexPath, index.slice(0, a + START.length) + "\n" + figure + "\n      " + index.slice(b));
console.log(`perpetuo: ${(figure.length / 1024).toFixed(0)} KB, periodo ${M.PERIOD.toFixed(3)} s, ${lifted} bolas subidas al arrancar`);

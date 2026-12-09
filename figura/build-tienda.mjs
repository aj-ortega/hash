// node figura/build-tienda.mjs — "Mi negocio" se abre, se deshace en cubos y se arma como una laptop con su tienda en línea.
// Escribe la figura en index.html (entre los marcadores) y js/tienda.js.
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

// --- Mundo (unidades ≈ 1,5 mm de laptop): x a la derecha, y hacia el lector, z arriba --------
// La tienda: banqueta, piso, cuatro muros, mostrador al frente con toldo, techo y letrero.
const SHOP = { x: -100, y: -75, w: 200, d: 150, r: 2 };
const PLINTH = { x: -106, y: -81, w: 212, d: 162, r: 3 };
const FRONT = SHOP.y + SHOP.d, SIDE = SHOP.x + SHOP.w;
const WALL = 4, Z0 = 7, H = 100, ROOF_H = 6; // banqueta 0–6, piso 6–7, muros 7–100, techo 100–106
const SLIDE = 52, LIFT = 40; // los muros se abren hacia los lados, el techo sube

// La laptop (misma que la de build-pc.mjs)
const LAP = { x: -85, y: -48.25, w: 170, d: 110.5, r: 6 };
const PAN_H = 8, DECK_Z = PAN_H + 2.55;
const LFRONT = LAP.y + LAP.d, LSIDE = LAP.x + LAP.w;
const TILT = 10 * DEG;
const PANEL = { w: 180, h: 115, t: 6 };
const PB = [0, 22, 56]; // borde inferior del panel tal como se dibuja
const HINGE = [0, -45.6, DECK_Z];
const S_LID = 170 / 180;
const ROWS = [
  [[1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2]],
  [[1.5], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1.5]],
  [[1.75], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2.25]],
  [[2.25], [1], [1], [1], [1], [1], [1], [1], [1], [1], [1], [2.75]],
  [[1.5], [1.5], [9], [1.5], [1.5]],
];

const P = k.fitProjection(
  [...k.boxCorners({ x: -106 - SLIDE, y: -81, w: 212 + SLIDE * 2, d: 180 }, 0, 0), [-104, -79, H + ROOF_H + LIFT], [104, -79, H + ROOF_H + LIFT], [-62, 44, 136 + LIFT], [62, 44, 136 + LIFT], [-100 - SLIDE, -75, H], [100 + SLIDE, 69, H]],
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
const plane = (o, Uv, Vv) => {
  const [e, f] = at(o), [a, b] = at(o.map((c, i) => c + Uv[i])), [c, d] = at(o.map((c, i) => c + Vv[i]));
  return `matrix(${r2(a - e)} ${r2(b - f)} ${r2(-(c - e))} ${r2(-(d - f))} ${r2(e)} ${r2(f)})`;
};
const rect = (u0, v0, u1, v1, r = 0) => k.pathOf(k.roundedPlan({ x: u0, y: v0, w: u1 - u0, d: v1 - v0, r }, r ? 4 : 1).map(([u, v]) => [r2(u), r2(-v)]), true);
const circ = (cu, cv, r, n = 28) => k.pathOf(Array.from({ length: n }, (_, i) => [r2(cu + r * Math.cos((i / n) * 2 * Math.PI)), r2(-(cv + r * Math.sin((i / n) * 2 * Math.PI)))]), true);
const onPlane = (m, inner) => `<g transform="${m}">${inner}</g>`;
const L = (d, tone = "lo", extra = {}) => `<path class="iso-line" data-tone="${tone}"${extra.free ? ' data-free="true"' : ""} d="${d}"/>`;
const txt = (cls, x, y, size, s, anchor = "start") => `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// --- Banqueta, piso y muro del fondo --------------------------------------------------------
function ground() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLINTH, 0, 10, P)}"/>`];
  out.push(box(PLINTH, 0, 6, "lo", 1, { inner: Ln(k.sideSeam(PLINTH, 3, P, 6), { tone: "faint" }) }));
  // juntas de la banqueta al frente y al lado
  let joints = "";
  for (let x = -86; x < 106; x += 24) joints += topLine([x, FRONT], [x, PLINTH.y + PLINTH.d], 6);
  for (let y = -61; y < 81; y += 24) joints += topLine([SIDE, y], [PLINTH.x + PLINTH.w, y], 6);
  out.push(Ln(joints, { tone: "faint" }));
  out.push(box(SHOP, 6, 1, "lo", 0.2));
  // loseta del piso
  let tiles = "";
  for (let x = -84; x < 96; x += 16) tiles += topLine([x, -71], [x, 69], Z0);
  for (let y = -59; y < 69; y += 16) tiles += topLine([-96, y], [96, y], Z0);
  out.push(Ln(tiles, { tone: "faint" }));
  out.push(box({ x: SHOP.x, y: SHOP.y, w: SHOP.w, d: WALL, r: 1 }, Z0, H - Z0, "mid", 0.4, { inner: Ln(k.sideSeam({ x: SHOP.x, y: SHOP.y, w: SHOP.w, d: WALL, r: 1 }, 20, P, 3), { tone: "faint" }) }));
  return out.join("");
}

// --- Muro izquierdo (se va hacia atrás a la izquierda) --------------------------------------
const LWALL = { x: SHOP.x, y: SHOP.y + WALL, w: WALL, d: SHOP.d - WALL - 6, r: 1 };
const leftWall = () => box(LWALL, Z0, H - Z0, "mid", 0.4, { inner: Ln(k.sideSeam(LWALL, 20, P, 3), { tone: "faint" }) }) + Dt([at([LWALL.x + 2, LWALL.y + 6, H]), at([LWALL.x + 2, LWALL.y + LWALL.d - 6, H])], { size: 0.45 });

// --- Anaquel del fondo con mercancía, y huacales en el piso --------------------------------
const BOARDS = [22, 44, 66, 88];
function product(x, y, z, kind) {
  if (kind === 0) return S(k.cylinder(x, y, 3.4, z, 7.5, P, 20, 0.5), { tone: "mid" }) + S(k.cylinder(x, y, 3.6, z + 7.5, 1.4, P, 20, 0.3), { tone: "lo" }); // frasco
  if (kind === 1) return box({ x: x - 3.2, y: y - 2.6, w: 6.4, d: 5.2, r: 0.4 }, z, 10, "mid", 0.3, { inner: Ln(k.sideSeam({ x: x - 3.2, y: y - 2.6, w: 6.4, d: 5.2, r: 0.4 }, z + 6, P, 1), { tone: "faint" }) }); // caja
  if (kind === 2) return S(k.cylinder(x, y, 2.2, z, 10, P, 18, 0.4), { tone: "hi" }) + S(k.cylinder(x, y, 1, z + 10, 3, P, 12, 0.2), { tone: "mid" }); // botella
  return box({ x: x - 4, y: y - 3, w: 8, d: 6, r: 1.2 }, z, 5, "lo", 0.6); // bolsa
}
function shelves() {
  const out = [];
  const ux = [-88, 58];
  for (const x of ux) out.push(box({ x, y: -71, w: 3, d: 22, r: 0.4 }, Z0, 86 - Z0 + 2, "lo", 0.3));
  for (const z of BOARDS) {
    out.push(box({ x: -88, y: -71, w: 149, d: 22, r: 0.6 }, z - 2, 2, "mid", 0.3));
    if (z === 88) continue;
    const items = [];
    for (let x = -82; x < 56;) {
      const kind = Math.floor(rnd() * 4), w = [7.6, 7, 5.2, 9][kind];
      items.push({ x: x + w / 2, y: -64 + rnd() * 6, kind });
      x += w + 1 + rnd() * 2;
    }
    out.push(...deep(items, (it) => [it.x, it.y, z]).map((it) => product(it.x, it.y, z, it.kind)));
    out.push(Ln(topLine([-88, -49.2], [61, -49.2], z), { tone: "faint" })); // canto del entrepaño
  }
  out.push(Dt(BOARDS.flatMap((z) => [at([-86.5, -49, z - 1]), at([59.5, -49, z - 1])]), { size: 0.4 }));
  // huacales apilados en el piso
  const crate = (x, y, z) => {
    const c = { x, y, w: 26, d: 20, r: 0.6 };
    let slats = "";
    for (let zz = z + 4; zz < z + 14; zz += 4) slats += seg([x + 26, y, zz], [x + 26, y + 20, zz]) + seg([x, y + 20, zz], [x + 26, y + 20, zz]);
    return box(c, z, 14, "mid", 0.3, { inner: Ln(slats, { tone: "faint" }) }) + deep([[x + 6, y + 6], [x + 14, y + 12], [x + 20, y + 6]], ([a, b]) => [a, b, z + 14]).map(([a, b]) => S(k.cylinder(a, b, 3.6, z + 14, 3, P, 18, 0.6), { tone: "hi" })).join("");
  };
  out.push(crate(30, -18, Z0), crate(58, -18, Z0), crate(44, -14, Z0 + 14));
  return out.join("");
}

// --- Muro derecho: ventana y puerta (se va hacia el frente a la derecha) ---------------------
const RWALL = { x: SIDE - WALL, y: SHOP.y + WALL, w: WALL, d: SHOP.d - WALL - 6, r: 1 };
const sideM = plane([SIDE, 0, 0], [0, 1, 0], [0, 0, 1]);
function rightWall() {
  const face = [
    `<path class="tienda-vidrio" d="${rect(-52, 46, -8, 82, 1)}"/>`,
    L(rect(-54, 44, -6, 84, 1.2), "lo"), L(rect(-52, 46, -8, 82, 1), "lo"),
    L(`M-30 -46V-82M-52 -64H-8`, "lo"),
    L(rect(16, Z0, 50, 72, 1), "lo"), L(rect(19, 40, 47, 68, 0.8) + rect(19, 12, 47, 36, 0.8), "faint"),
    L(rect(60, 52, 68, 58, 0.6), "lo"), // número
  ].join("");
  const out = [box(RWALL, Z0, H - Z0, "mid", 0.4, { inner: onPlane(sideM, face) + Ln(k.sideSeam(RWALL, 92, P, 3), { tone: "faint" }) })];
  out.push(onPlane(sideM, `<path class="tienda-print" d="${rect(61.5, 54.2, 66.5, 55.8)}"/>`));
  out.push(box({ x: SIDE, y: -55, w: 3, d: 50, r: 0.4 }, 42, 2, "mid", 0.3)); // repisa de la ventana
  out.push(Dt([at([SIDE, 44, 40])], { size: 0.9, tone: "hi" })); // manija
  out.push(box({ x: SIDE, y: 14, w: 5.5, d: 38, r: 0.6 }, 6, 1.4, "lo", 0.3)); // escalón
  // lámpara de pared sobre la puerta
  const F = G.frameOf([SIDE, 33, 80], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(S(G.solidOf([[0, 3], [1.2, 3], [4, 2.2, 1], [4.6, 0]], F, P, { steps: 28 }), { tone: "mid" }));
  return out.join("");
}

// --- Mostrador con frascos y caja registradora --------------------------------------------
const frontM = plane([0, FRONT, 0], [1, 0, 0], [0, 0, 1]);
function counter() {
  const out = [];
  const body = { x: -94, y: FRONT - 6, w: 188, d: 6, r: 0.6 };
  let slats = "";
  for (let x = -86; x <= 86; x += 8) slats += `M${x} -12V-34`;
  out.push(box(body, Z0, 38 - Z0, "mid", 0.4, { inner: onPlane(frontM, L(rect(-90, 10, 90, 36, 1), "lo") + L(slats, "faint")) }));
  out.push(box({ x: -94, y: FRONT - 13, w: 188, d: 14, r: 1 }, 38, 3, "hi", 0.6));
  const jars = deep([-82, -70, -58, -46, -34].map((x, i) => [x, FRONT - 6 + (i % 2) * 1.5]), ([x, y]) => [x, y, 41]);
  for (const [x, y] of jars) out.push(S(k.cylinder(x, y, 5, 41, 11, P, 28, 0.8), { tone: "mid", inner: Ln(k.ring(x, y, 5, 46, P, 28).replace(/Z$/, ""), { tone: "faint" }) }), S(k.cylinder(x, y, 5.4, 52, 2, P, 28, 0.4), { tone: "lo" }), S(k.cylinder(x, y, 1.6, 54, 1.4, P, 14, 0.3), { tone: "hi" }));
  // registradora: cuerpo, cajón, pantalla
  out.push(box({ x: 34, y: FRONT - 11, w: 26, d: 9, r: 1 }, 41, 4, "lo", 0.4));
  out.push(box({ x: 36, y: FRONT - 12, w: 22, d: 8, r: 1 }, 45, 6, "mid", 0.5, { inner: Ln(k.sideSeam({ x: 36, y: FRONT - 12, w: 22, d: 8, r: 1 }, 48, P, 3), { tone: "faint" }) }));
  out.push(Ln([38, 42, 46, 50, 54].map((x) => topLine([x, FRONT - 10], [x, FRONT - 6], 51)).join(""), { tone: "lo" }));
  out.push(box({ x: 40, y: FRONT - 13, w: 14, d: 2.4, r: 0.4 }, 51, 8, "mid", 0.3));
  out.push(onPlane(plane([0, FRONT - 10.6, 0], [1, 0, 0], [0, 0, 1]), `<path class="tienda-negro" d="${rect(41.4, 52.6, 52.6, 57.6, 0.6)}"/>`));
  // báscula
  out.push(box({ x: 6, y: FRONT - 11, w: 16, d: 9, r: 1.4 }, 41, 3, "mid", 0.5), S(k.cylinder(14, FRONT - 6.5, 6, 44, 1, P, 28, 0.3), { tone: "hi" }));
  return out.join("");
}

// --- Fachada: postes, marquesina, toldo de rayas y foco ----------------------------------
function facade() {
  const out = [];
  for (const x of [SHOP.x, SIDE - 6]) out.push(box({ x, y: FRONT - 6, w: 6, d: 6, r: 0.6 }, Z0, 88 - Z0, "mid", 0.4));
  const fascia = { x: SHOP.x, y: FRONT - 6, w: SHOP.w, d: 6, r: 0.6 };
  out.push(box(fascia, 88, H - 88, "mid", 0.4, { inner: onPlane(frontM, L(rect(-96, 90, 96, 98, 0.8), "faint")) }));
  // foco colgando bajo la marquesina
  out.push(Ln(seg([62, FRONT - 3, 88], [62, FRONT - 3, 77]), { tone: "lo" }));
  out.push(S(k.cylinder(62, FRONT - 3, 1.4, 76, 1.4, P, 12, 0.2), { tone: "mid" }));
  const bulb = G.frameOf([62, FRONT - 3, 76], [0, 0, -1], [1, 0, 0], [0, 1, 0]);
  out.push(S(G.solidOf([[0, 1.4], [1.6, 2.6, 1], [3.4, 2.4, 1], [4.6, 0]], bulb, P, { steps: 28 }), { tone: "hi", lit: true }));
  // toldo: rayas como prismas inclinados, con faldón al frente
  const y0 = FRONT, z0 = 90, run = 22, drop = 13;
  const stripes = [];
  for (let i = 0; i < 10; i++) stripes.push(i);
  for (const i of stripes) {
    const F = G.frameOf([SHOP.x + i * 20, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    const poly = [[y0, z0], [y0 + run, z0 - drop], [y0 + run, z0 - drop - 1.2], [y0, z0 - 1.2]];
    out.push(S(G.prismOf(F, poly, 0, 20, P), { tone: i % 2 ? "lo" : "mid", className: i % 2 ? "tienda-raya" : "" }));
  }
  const val = { x: SHOP.x, y: y0 + run - 1.2, w: SHOP.w, d: 1.4, r: 0 };
  const valM = plane([0, y0 + run + 0.2, 0], [1, 0, 0], [0, 0, 1]);
  let scallops = "";
  for (let i = 0; i < 10; i++) scallops += `<path class="${i % 2 ? "tienda-raya-f" : "tienda-blanco-f"}" d="${rect(SHOP.x + i * 20 + 0.3, z0 - drop - 6, SHOP.x + i * 20 + 19.7, z0 - drop - 1.4)}"/>`;
  out.push(box(val, z0 - drop - 6, 6, "mid", 0.2, { inner: onPlane(valM, scallops + L(Array.from({ length: 9 }, (_, i) => `M${SHOP.x + (i + 1) * 20} ${-(z0 - drop - 6)}V${-(z0 - drop - 1.4)}`).join(""), "faint")) }));
  // brazos del toldo
  for (const x of [SHOP.x + 3, SIDE - 3]) out.push(k.wireSvg(at([x, FRONT, 70]), at([x, FRONT + run - 2, z0 - drop - 1]), { tone: "lo", size: 0.7 }));
  out.push(Dt([at([SHOP.x + 3, FRONT, 94]), at([SIDE - 3, FRONT, 94])], { size: 0.45 }));
  return out.join("");
}

// --- Techo con clima, tubo y letrero ------------------------------------------------------
const ROOF = { x: -104, y: -79, w: 208, d: 158, r: 2 };
const signM = plane([0, 48, 0], [1, 0, 0], [0, 0, 1]);
function roof() {
  const out = [box(ROOF, H, ROOF_H, "mid", 0.8)];
  const z = H + ROOF_H;
  out.push(Ln(k.planOutline(k.insetPlan(ROOF, 5), z, P, 6), { tone: "faint" }));
  out.push(Dt(k.corners(ROOF, 8).map(([x, y]) => at([x, y, z])), { size: 0.5 }));
  // unidad de clima
  const ac = { x: -86, y: -66, w: 44, d: 32, r: 1.5 };
  out.push(box({ x: -84, y: -64, w: 40, d: 28, r: 1 }, z, 2, "lo", 0.3));
  let fins = "";
  for (let zz = z + 5; zz < z + 16; zz += 2.4) fins += seg([ac.x + ac.w, ac.y + 3, zz], [ac.x + ac.w, ac.y + ac.d - 3, zz]);
  out.push(box(ac, z + 2, 16, "mid", 0.5, { inner: Ln(fins, { tone: "faint" }) }));
  let fan = k.ring(-64, -50, 11, z + 18, P, 40) + k.ring(-64, -50, 3, z + 18, P, 16);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; fan += topLine([-64 + 11 * Math.cos(a), -50 + 11 * Math.sin(a)], [-64 - 11 * Math.cos(a), -50 - 11 * Math.sin(a)], z + 18); }
  out.push(Ln(fan, { tone: "lo" }), Dt(k.corners(ac, 3).map(([x, y]) => at([x, y, z + 18])), { size: 0.45 }));
  // respiradero
  out.push(S(k.cylinder(60, -50, 4, z, 12, P, 24, 0.4), { tone: "mid" }), S(k.cylinder(60, -50, 6, z + 12, 2, P, 28, 0.5), { tone: "lo" }));
  // letrero sobre patas
  for (const x of [-48, 45]) out.push(box({ x, y: 42, w: 3, d: 3, r: 0.4 }, z, 8, "lo", 0.3));
  const board = { x: -62, y: 44, w: 124, d: 4, r: 1 };
  out.push(box(board, z + 6, 24, "mid", 0.5));
  out.push(onPlane(signM, `<path class="tienda-negro" d="${rect(-60.5, z + 7.5, 60.5, z + 28.5, 2)}"/>` + txt("tienda-letrero", 0, -(z + 13.6), 11, "MI NEGOCIO", "middle")));
  out.push(Dt([at([-58, 48, z + 18]), at([58, 48, z + 18])], { size: 0.45 }));
  return out.join("");
}

// --- La laptop ---------------------------------------------------------------------------
const lfrontM = plane([0, LFRONT, 0], [1, 0, 0], [0, 0, 1]);
const lsideM = plane([LSIDE, 0, 0], [0, 1, 0], [0, 0, 1]);
function laptopBase() {
  const out = [`<path class="iso-halo" d="${k.haloOf(LAP, 0, 4, P)}"/>`];
  for (const y of [LAP.y + 10, LAP.y + LAP.d - 10]) out.push(S(k.slabOf({ x: LAP.x + 14, y: y - 2.4, w: LAP.w - 28, d: 4.8, r: 2.4 }, 0, 1, P, 4), { tone: "lo" }));
  out.push(box(LAP, 1, 1.5, "lo", 0.4));
  const ports = [L(rect(-26, 3.6, -16, 6.4, 0.6) + rect(-12, 3.6, -2, 6.4, 0.6) + rect(6, 3.4, 14, 6.6, 1.2), "lo"), L(circ(28, 5, 1.6, 16), "lo")].join("");
  out.push(S(k.slabOf(LAP, 2.5, PAN_H - 2.5, P, 6, 0.3), { tone: "mid", inner: onPlane(lsideM, ports) + onPlane(lfrontM, L(rect(-22, 6.2, 22, 8.6, 1.2), "lo")) }));
  out.push(box(LAP, PAN_H, DECK_Z - PAN_H, "mid", 0.8));
  out.push(Ln(k.planOutline(k.insetPlan(LAP, 4), DECK_Z, P, 6), { tone: "faint" }));
  out.push(Dt([at([-60, LFRONT, 4.4])], { size: 0.6, tone: "hi" }));
  return out.join("");
}
const LU = 9.4, LKX = -LU * 7.5, LKY = -40;
function lapKeys() {
  const well = { x: LKX - 1.6, y: LKY - 1.6, w: LU * 15 + 3.2, d: LU * 5 + 3.2, r: 2 };
  const plans = [];
  ROWS.forEach((row, r) => {
    let x = LKX;
    for (const [w] of row) { plans.push({ x: x + 0.9, y: LKY + r * LU + 0.9, w: w * LU - 1.8, d: LU - 1.8, r: 1.3 }); x += w * LU; }
  });
  return Ln(k.planOutline(well, DECK_Z, P, 4), { tone: "lo" }) + deep(plans, (p) => [p.x + p.w / 2, p.y + p.d / 2, DECK_Z]).map((p) => S(k.slabOf(p, DECK_Z, 0.9, P, 3, 0.22), { tone: "hi" })).join("");
}
const PAD = { x: -32, y: 20, w: 64, d: 36, r: 3 };
const trackpad = () => box(PAD, DECK_Z, 0.5, "mid", 0.2) + Ln(topLine([PAD.x + 0.2, PAD.y + PAD.d - 7], [PAD.x + PAD.w - 0.2, PAD.y + PAD.d - 7], DECK_Z + 0.5), { tone: "faint" });
function hinge() {
  const F = G.frameOf([-64, HINGE[1], HINGE[2] + 2.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const F2 = G.frameOf([40, HINGE[1], HINGE[2] + 2.2], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return S(G.solidOf([[0, 2.6], [24, 2.6]], F, P, { steps: 24 }), { tone: "mid" }) + S(G.solidOf([[0, 2.6], [24, 2.6]], F2, P, { steps: 24 }), { tone: "mid" });
}
const PU = [1, 0, 0], PV = [0, -Math.sin(TILT), Math.cos(TILT)], PN = [0, Math.cos(TILT), Math.sin(TILT)];
const screenM = plane(PB, PU, PV);
const SW = PANEL.w - 14, SH = PANEL.h - 18, SV = 11; // pantalla dentro del bisel
function panel() {
  const F = G.frameOf(PB, PN, PU, PV);
  const { w, h, t } = PANEL;
  const body = S(G.prismOf(F, k.roundedPlan({ x: -w / 2, y: 0, w, d: h, r: 5 }, 4), -t, 0, P), { tone: "mid" });
  const screen = [
    L(rect(-w / 2 + 2.5, 2.5, w / 2 - 2.5, h - 2.5, 3.4), "faint"),
    `<path class="tienda-negro" d="${rect(-SW / 2, SV, SW / 2, SV + SH, 1.4)}"/>`,
    L(rect(-SW / 2, SV, SW / 2, SV + SH, 1.4), "lo"),
    `<circle class="tienda-led" cx="0" cy="-5.5" r="0.9"/>`,
    `<circle class="tienda-cam" cx="0" cy="${-(h - 5.5)}" r="1.1"/>`,
  ].join("");
  return body + onPlane(screenM, screen);
}

// --- La tienda en línea, en el plano de la pantalla ---------------------------------------
// Coordenadas locales: x a la derecha desde el centro, y hacia abajo desde el borde superior de la pantalla.
function website() {
  const x0 = -SW / 2, top = -(SV + SH), W = SW, Hh = SH;
  const X = (f) => r2(x0 + f), Y = (f) => r2(top + f);
  const R = (cls, x, y, w, h, r = 0) => `<rect class="${cls}" x="${X(x)}" y="${Y(y)}" width="${w}" height="${h}" rx="${r}"/>`;
  const out = [`<clipPath id="tienda-clip"><rect x="${X(0)}" y="${Y(0)}" width="${W}" height="${Hh}" rx="1.4"/></clipPath>`, `<g clip-path="url(#tienda-clip)">`];
  out.push(R("web-fondo", 0, 0, W, Hh));
  // barra superior
  out.push(R("web-tinta", 6, 5, 4.6, 4.6, 1), txt("web-marca", X(12.6), Y(8.8), 3.6, "Mi negocio"));
  for (const [i, w] of [[0, 10], [1, 12], [2, 9], [3, 11]]) out.push(R("web-gris", 74 + i * 15, 6.6, w, 1.4, 0.7));
  out.push(R("web-amarillo", W - 28, 4.4, 22, 6, 3), txt("web-boton", X(W - 17), Y(8.5), 2.6, "Pedir ahora", "middle"));
  out.push(R("web-linea", 0, 14, W, 0.3));
  // portada
  out.push(R("web-gris", 8, 21, 22, 1.6, 0.8));
  out.push(txt("web-titulo", X(8), Y(33), 7.6, "Tu tienda de siempre,"), txt("web-titulo", X(8), Y(42.5), 7.6, "ahora en internet."));
  out.push(R("web-gris", 8, 47.5, 64, 1.5, 0.7), R("web-gris", 8, 51, 50, 1.5, 0.7));
  out.push(R("web-tinta", 8, 56, 26, 7, 3.5), txt("web-boton-b", X(21), Y(60.6), 2.6, "Ver productos", "middle"));
  out.push(txt("web-enlace", X(38), Y(60.6), 2.6, "Cómo pedir →"));
  // tarjeta de pedido a la derecha
  out.push(R("web-tarjeta", 104, 20, 56, 42, 2.4), R("web-gris-c", 108, 24, 48, 22, 1.6));
  out.push(`<path class="web-trazo" d="M${X(124)} ${Y(40)}l6 -8 5 6 3 -3 6 5Z"/>`, `<circle class="web-amarillo" cx="${X(146)}" cy="${Y(29)}" r="2.4"/>`);
  out.push(R("web-gris", 108, 50, 26, 1.6, 0.8), R("web-gris", 108, 54, 18, 1.4, 0.7), R("web-tinta", 140, 50, 16, 7, 1.4), txt("web-boton-b", X(148), Y(54.6), 2.4, "$ 89", "middle"));
  // productos
  out.push(txt("web-sub", X(8), Y(71), 3, "Lo más pedido"), R("web-gris", W - 26, 68.6, 18, 1.4, 0.7));
  for (let i = 0; i < 5; i++) {
    const cx = 8 + i * 30.5;
    out.push(R("web-tarjeta", cx, 74, 27, 20, 1.8), R("web-gris-c", cx + 2, 76, 23, 10, 1.2));
    out.push(`<path class="web-trazo" d="M${X(cx + 10.5)} ${Y(84.5)}h6v-5.6h-1v-1.2h-4v1.2h-1Z"/>`);
    out.push(R("web-gris", cx + 2, 88.4, 12, 1.4, 0.7), R("web-amarillo", cx + 19, 87.6, 6, 3, 1.5));
  }
  out.push(`</g>`);
  return onPlane(screenM, out.join(""));
}

// --- Coreografía ---------------------------------------------------------------------------
// u va de 0 (tienda cerrada) a U_END (laptop con la tienda en línea).
const add = (a, b, f = 1) => a.map((c, i) => c + b[i] * f);
const parts = [];
const part = (name, dsvg, lsvg, keys, fade, a, b, sEnd = keys[keys.length - 1].s) => parts.push({ name, dsvg, lsvg, keys, fade, a, b, sEnd });
const key = (u, p, s = 1, lift = 0) => ({ u, p, s, lift });
const O = [0, 0, 0];
const RA = [0, 0, H], RUP = add(RA, [0, 0, LIFT]);

part("suelo", ground(), laptopBase(), [key(2.2, O), key(3.4, [0, 7, 0], 0.82)], [2.5, 3.1], O, [0, 7, 0]);
part("muro-izq", leftWall(), "", [key(0.5, O), key(1.5, [-SLIDE, 0, 0])], [2.15, 2.6], O, O);
part("anaquel", shelves(), lapKeys(), [key(3.4, [-14, -60, Z0]), key(4.4, [0, -16, DECK_Z + 22], 0.94, 30), key(4.9, [0, -16, DECK_Z], 0.94)], [3.9, 4.4], [-14, -60, Z0], [0, -16, DECK_Z]);
part("muro-der", rightWall(), "", [key(0.5, O), key(1.5, [SLIDE, 0, 0])], [2.2, 2.65], O, O);
part("mostrador", counter(), trackpad(), [key(3.8, [0, FRONT - 4, Z0]), key(4.9, [0, 38, DECK_Z], 0.4, 24)], [4.25, 4.7], [0, FRONT - 4, Z0], [0, 38, DECK_Z]);
part("fachada", facade(), "", [key(0, O)], [2.3, 2.8], O, O);
part("bisagra", "", hinge(), [key(0, HINGE)], [5.4, 5.8], HINGE, HINGE);
part("techo", roof(), panel(), [key(0, RA), key(1.1, RUP), key(4.5, RUP), key(5.6, HINGE, S_LID, 14)], [4.9, 5.4], RA, PB, 1);
part("web", "", website(), [key(0, HINGE, S_LID)], [6.1, 6.9], PB, PB, 1);
const U_END = 7.3;

// --- Cubos: los muros y la fachada se deshacen y vuelan a la laptop -----------------------
const CUBE = 6;
const cubeSvg = S(k.slabOf({ x: -CUBE / 2, y: -CUBE / 2, w: CUBE, d: CUBE, r: 0 }, -CUBE / 2, CUBE, P, 1, 0.3), { tone: "mid" });
const inBox = (x0, x1, y0, y1, z0, z1) => [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), z0 + rnd() * (z1 - z0)];
const lidPoint = () => { const uu = (rnd() - 0.5) * 160, vv = 8 + rnd() * 100; return add(HINGE, add(PU.map((c) => c * uu), PV.map((c) => c * vv)), S_LID); };
const deckPoint = () => [(rnd() - 0.5) * 150, -40 + rnd() * 96, DECK_Z + 3];
const cubes = [];
const source = (n, from) => { for (let i = 0; i < n; i++) cubes.push(from()); };
source(34, () => inBox(-100 - SLIDE, -96 - SLIDE, -71, 69, Z0, H));
source(34, () => inBox(96 + SLIDE, 100 + SLIDE, -71, 69, Z0, H));
source(30, () => inBox(-100, 100, FRONT - 6, FRONT + 18, 72, H));
source(26, () => inBox(-100, 100, -75, -71, Z0, H));
source(14, () => inBox(-100, 100, FRONT - 6, FRONT, Z0, 88));
const CUBES = cubes.map((a, i) => {
  const b = i % 5 < 2 ? lidPoint() : deckPoint();
  const j = rnd();
  const mid = add(add(a, b, 1).map((c) => c / 2), [(rnd() - 0.5) * 70, (rnd() - 0.5) * 70, 40 + rnd() * 50]);
  return { a: a.map(r2), b: b.map(r2), m: mid.map(r2), on: r2(2.05 + j * 0.55), go: r2(2.7 + j * 1.6 + rnd() * 0.3) };
});
const CUBE_FLY = 1.3;

// --- Primer cuadro: la tienda cerrada -------------------------------------------------------
const body = [
  ...parts.map((p, i) => `<g data-tienda="${i}">${p.dsvg ? `<g data-d>${p.dsvg}</g>` : ""}${p.lsvg ? `<g data-l style="opacity:0;visibility:hidden">${p.lsvg}</g>` : ""}</g>`),
  `<g class="tienda-cubos">${CUBES.map(() => `<g data-cubo style="opacity:0;visibility:hidden">${cubeSvg}</g>`).join("")}</g>`,
].join("");
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "Una tiendita con letrero de Mi negocio, toldo de rayas, mostrador con frascos y anaqueles llenos se abre: el techo sube con su letrero y los muros se apartan. Los muros y la fachada se deshacen en cubos que vuelan y se juntan en una laptop: la banqueta se vuelve la base, el anaquel el teclado, el mostrador el panel táctil y el techo con su letrero negro la pantalla, que se enciende con la tienda en línea: Tu tienda de siempre, ahora en internet.",
  body,
});
const figure = `<div class="iso-stage tienda-stage" tabindex="0" role="button" aria-pressed="false" aria-label="Tu negocio que se convierte en laptop con tienda en línea: clic o Enter para cambiar">${svg}</div>`;

// --- Empaquetado ---------------------------------------------------------------------------
const exportsOf = (src) => [...src.matchAll(/^export (?:const|function|let|class) (\w+)/gm)].map((m) => m[1]);
const ns = (src, names) => `(() => {\n${src.replace(/^export /gm, "")}\nreturn { ${names.join(", ")} };\n})()`;
const kitSrc = readFileSync(join(HERE, "kit", "iso-kit.mjs"), "utf8");
const DATA = { P, U_END, CUBE_FLY, cubes: CUBES, parts: parts.map(({ keys, fade, a, b, sEnd }) => ({ keys, fade, a, b, sEnd })) };
assert.equal(CUBES.length, 138);
writeFileSync(join(ROOT, "js", "tienda.js"), `// Generado por figura/build-tienda.mjs; no editar a mano.\nconst k = ${ns(kitSrc, exportsOf(kitSrc))};\nconst DATA = ${JSON.stringify(DATA)};\n${readFileSync(join(HERE, "tienda-runtime.js"), "utf8")}`);

const indexPath = join(ROOT, "index.html");
const index = readFileSync(indexPath, "utf8");
const START = "<!-- figura:inicio -->", END = "<!-- figura:fin -->";
const a0 = index.indexOf(START), b0 = index.indexOf(END);
assert.ok(a0 > 0 && b0 > a0, "faltan los marcadores de la figura en index.html");
writeFileSync(indexPath, index.slice(0, a0 + START.length) + "\n" + figure + "\n      " + index.slice(b0));
console.log(`tienda: ${(figure.length / 1024).toFixed(0)} KB, ${parts.length} piezas móviles, ${CUBES.length} cubos`);

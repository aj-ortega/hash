// Genera la figura isométrica del inicio: cuatro puestos manuales (persona + computadora)
// que se reemplazan por racks de servidores mientras los chats se convierten en pedidos.
// Uso: node figura/build.mjs  → reescribe el bloque de figura en index.html, js/automatizacion.js y css/iso.css
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit/iso-kit.mjs";
import { sphereOf } from "./kit/lathe.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const WIDTH = 740;
const HEIGHT = 352;

// Cuatro estaciones con carriles propios. X separa los puestos, Y sigue cada chat.
const PLATE = { x: -250, y: -83, w: 500, d: 242, r: 8 };
const PLATE_H = 10;
const FOOT_H = 5;
const STATIONS = [-180, -60, 60, 180];
const BELT = { from: -5, to: 143, halfWidth: 21, top: 16 };
const INLET = 128;
const GATE = 59;
const RECEIVER = 11;
const QUEUE_STOP = 83;
const RACK_H = 92;

const P = k.fitProjection(
  [
    ...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0),
    [-216, -60, RACK_H + 4],
    [180, -22, RACK_H + 4],
  ],
  WIDTH,
  HEIGHT,
  { pad: 15, azimuth: 69, elevation: 29 },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const slab = (plan, z, h, steps = 3, bevel = 0) => k.slabOf(plan, z, h, P, steps, bevel);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const quad = (pts) => k.pathOf(k.pointsAt(pts, P), true);
// Segmento sobre la cara +x de una caja
const onX = (x, y0, y1, z) => k.segment([x, y0, z], [x, y1, z], P);

// --- Base ---------------------------------------------------------------------------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 26))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 11);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.4, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.55 }));
  // Regla al frente
  const strip = { x: -250, y: PLATE.y + PLATE.d - 15, w: 360, d: 7, r: 1 };
  out.push(S(slab(strip, 0, 0.6), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 5, 5, strip.y + 0.8, 0.6, [2, 3.8], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }));
  // Placa de identificación con tres renglones
  const tag = { x: 160, y: PLATE.y + PLATE.d - 18, w: 46, d: 11, r: 1.2 };
  out.push(S(slab(tag, 0, 0.8), { tone: "lo" }));
  for (const [i, len] of [30, 22, 26].entries()) {
    out.push(L(k.lineOnTop([tag.x + 4, tag.y + 3 + i * 2.6], [tag.x + 4 + len, tag.y + 3 + i * 2.6], 0.8, P), { tone: "faint", free: true }));
  }
  out.push(D(k.corners(tag, 1.8).map(([x, y]) => at([x, y, 0.8])), { size: 0.35 }));
  return out.join("");
}

// --- Escritorio con persona (puesto manual) ---------------------------------------------
const DESK_TOP = 27;
function desk(sx, i) {
  const out = [];
  const top = { x: sx - 34, y: -58, w: 40, d: 34, r: 1.5 };
  out.push(`<path class="iso-halo" d="${k.haloOf(k.insetPlan(top, 4), 0, 0.1, P)}" style="filter:blur(5px)"/>`);
  // Pedestal de cajones bajo el extremo -x
  const ped = { x: sx - 33, y: -57, w: 13, d: 16, r: 1 };
  const legs = byDepth([[sx - 4, -56], [sx - 4, -27.5]]);
  out.push(S(slab(ped, 0, DESK_TOP, 3, 0.4), { tone: "mid", inner: L([9, 18].map((z) => k.sideSeam(ped, z, P, 3)).join(""), { tone: "lo" }) }));
  out.push(D([4.5, 13.5, 22.5].map((z) => at([ped.x + ped.w, ped.y + ped.d / 2, z])), { size: 0.5, tone: "hi" }));
  for (const [x, y] of legs) out.push(S(slab({ x: x - 1.2, y: y - 1.2, w: 2.4, d: 2.4, r: 0.6 }, 0, DESK_TOP, 2), { tone: "mid", crease: "none" }));
  out.push(S(slab(top, DESK_TOP, 2.5, 4, 0.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(top, 3), DESK_TOP + 2.5, P, 3), { tone: "faint" }));
  const T = DESK_TOP + 2.5;
  // Monitor CRT: base, cuello, cuerpo trasero y marco con pantalla en su cara +x
  out.push(S(k.cylinder(sx - 22, -42, 4.6, T, 1.2, P, 24), { tone: "mid" }));
  out.push(S(k.cylinder(sx - 22, -42, 1.6, T + 1.2, 2.4, P, 16), { tone: "mid", crease: "none" }));
  const back = { x: sx - 31, y: -48.5, w: 10, d: 13, r: 2 };
  out.push(S(slab(back, T + 3.4, 13, 4, 0.4), { tone: "mid" }));
  out.push(D(k.dotGrid(back.x + 2.5, back.y + 2.5, 3, 4, 2.6, T + 16.4, P), { tone: "lo", size: 0.4 }));
  const bezel = { x: sx - 22, y: -51, w: 8, d: 18, r: 1.4 };
  const SZ0 = T + 2.6, SZ1 = T + 19.6;
  out.push(S(slab(bezel, SZ0, SZ1 - SZ0, 4, 0.5), { tone: "hi", crease: "lo" }));
  const SX = bezel.x + bezel.w + 0.05;
  const scr = [-49, -36.4, SZ0 + 3, SZ1 - 2.4];
  out.push(`<path class="hf-screen" d="${quad([[SX, scr[0], scr[2]], [SX, scr[1], scr[2]], [SX, scr[1], scr[3]], [SX, scr[0], scr[3]]])}"/>`);
  out.push(D([at([SX, -34.4, SZ0 + 1.6])], { size: 0.6, tone: "hi" }));
  out.push(`<path class="iso-line" data-tone="hi" data-part="type-${i}" data-free="" d=""/>`);
  // Teclado, ratón y papeles
  const kb = { x: sx - 12, y: -50, w: 8, d: 16, r: 1 };
  out.push(S(slab(kb, T, 1.3, 2, 0.3), { tone: "mid" }));
  out.push(D(k.dotGrid(kb.x + 1.6, kb.y + 1.6, 3, 9, 1.6, T + 1.3, P), { tone: "lo", size: 0.4 }));
  out.push(S(slab({ x: sx - 10, y: -31, w: 4, d: 2.8, r: 1.2 }, T, 1.2, 3), { tone: "mid" }));
  out.push(S(slab({ x: sx - 30, y: -32, w: 9, d: 7, r: 0.4 }, T, 1.8, 2), { tone: "hi", inner: L(k.sideSeam({ x: sx - 30, y: -32, w: 9, d: 7, r: 0.4 }, T + 0.9, P, 2), { tone: "faint" }) }));
  return out.join("");
}

function person(sx, i) {
  const out = [];
  const px = sx + 10, py = -42;
  const legs = [py - 5, py + 1.6];
  // Silla
  out.push(S(k.cylinder(px + 2, py, 7, 0, 1.2, P, 28), { tone: "lo" }));
  out.push(D(Array.from({ length: 5 }, (_, n) => at([px + 2 + Math.cos(n * 1.2566) * 6, py + Math.sin(n * 1.2566) * 6, 1.2])), { size: 0.5, tone: "mid" }));
  out.push(S(k.cylinder(px + 2, py, 1, 1.2, 15.8, P, 12), { tone: "mid", crease: "none" }));
  // Piernas: zapato, espinilla
  for (const y of legs) {
    out.push(S(slab({ x: px - 14, y: y - 0.3, w: 6, d: 4, r: 1.5 }, 0, 2, 3), { tone: "mid" }));
    out.push(S(slab({ x: px - 11, y, w: 3, d: 3.4, r: 1 }, 2, 18, 3), { tone: "mid" }));
  }
  out.push(S(slab({ x: px - 6, y: py - 7, w: 14, d: 14, r: 2 }, 17, 3, 4, 0.4), { tone: "mid" }));
  for (const y of legs) out.push(S(slab({ x: px - 11, y, w: 14, d: 3.4, r: 1.4 }, 20, 3.6, 3), { tone: "mid" }));
  // Brazo lejano
  const far = py - 9.6, near = py + 7;
  const arm = (y) => S(slab({ x: px - 2, y, w: 3.4, d: 2.6, r: 1.2 }, 30, 10.5, 3), { tone: "mid" });
  const fore = (y) =>
    S(slab({ x: px - 13.6, y, w: 13, d: 2.6, r: 1.2 }, 30, 2.6, 3), { tone: "mid" }) +
    S(slab({ x: px - 17, y: y - 0.2, w: 3.8, d: 3, r: 1.3 }, 30.2, 2, 3), { tone: "hi" });
  out.push(arm(far), `<g data-part="hand-${i}-0">${fore(far)}</g>`);
  // Torso, cuello y cabeza
  const torso = { x: px - 2, y: py - 7, w: 8, d: 14, r: 3.2 };
  out.push(S(slab(torso, 20, 21, 6, 0.6), { tone: "hi", crease: "lo", inner: L(k.sideSeam(torso, 24, P, 6), { tone: "faint" }) }));
  out.push(S(k.cylinder(px + 1.6, py, 1.8, 41, 2.6, P, 16), { tone: "mid", crease: "none" }));
  out.push(S(sphereOf([px + 1.4, py, 48], 5.2, P), { tone: "hi" }));
  out.push(arm(near), `<g data-part="hand-${i}-1">${fore(near)}</g>`);
  // Respaldo
  out.push(S(slab({ x: px + 8.2, y: py - 1, w: 1.6, d: 2, r: 0.5 }, 20, 7, 2), { tone: "mid", crease: "none" }));
  out.push(S(slab({ x: px + 8, y: py - 7, w: 2.6, d: 14, r: 1.2 }, 26, 15, 4, 0.4), { tone: "mid" }));
  return out.join("");
}

// --- Rack de servidores (puesto automatizado) ---------------------------------------------
function rack(sx) {
  const out = [];
  const plan = { x: sx - 34, y: -60, w: 36, d: 38, r: 1.5 };
  out.push(`<path class="iso-halo" d="${k.haloOf(k.insetPlan(plan, 2), 0, 0.1, P)}"/>`);
  for (const [x, y] of byDepth(k.corners(plan, 4))) out.push(S(k.cylinder(x, y, 2, 0, 3, P, 16), { tone: "lo" }));
  out.push(S(slab(k.insetPlan(plan, 1), 3, 3, 3), { tone: "lo" }));
  const units = Array.from({ length: 10 }, (_, n) => 8 + n * 8.2);
  const FX = plan.x + plan.w; // cara frontal (+x)
  const FY0 = plan.y + 3.5;
  out.push(S(slab(plan, 6, RACK_H - 6, 4, 0.8), { tone: "mid" }));
  // Paneles de servidor en la cara +x: líneas de unidad, bahías y LEDs
  const lines = [];
  for (const z of units) lines.push(onX(FX + 0.05, plan.y + 1.4, plan.y + plan.d - 1.4, z));
  out.push(L(lines.join(""), { tone: "lo" }));
  const bays = [];
  const leds = [];
  units.slice(0, -1).forEach((z) => {
    for (let b = 0; b < 3; b++) {
      const y0 = FY0 + 9 + b * 7.6, y1 = y0 + 6;
      bays.push(quad([[FX + 0.05, y0, z + 2], [FX + 0.05, y1, z + 2], [FX + 0.05, y1, z + 6.2], [FX + 0.05, y0, z + 6.2]]));
    }
    for (let b = 0; b < 2; b++) {
      const [cx, cy] = at([FX + 0.05, FY0 + 2.6 + b * 3, z + 4.1]);
      leds.push(`<circle class="hf-led" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="0.85"/>`);
    }
  });
  out.push(L(bays.join(""), { tone: "faint" }));
  out.push(`<g class="hf-leds">${leds.join("")}</g>`);
  // Orejas del rack con tornillos
  for (const y of [plan.y + 0.6, plan.y + plan.d - 3.1]) {
    out.push(S(slab({ x: FX, y, w: 1.4, d: 2.5, r: 0.3 }, 7, RACK_H - 8, 2), { tone: "mid", crease: "none" }));
    out.push(D(units.map((z) => at([FX + 1.4, y + 1.25, z + 4])), { size: 0.4, tone: "lo" }));
  }
  // Rejillas en el costado +y: ranuras cerradas
  const SY = plan.y + plan.d + 0.05;
  const slots = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 2; c++) {
      const x0 = plan.x + 6 + c * 13, z0 = 20 + r * 16;
      slots.push(quad([[x0, SY, z0], [x0 + 10, SY, z0], [x0 + 10, SY, z0 + 1.6], [x0, SY, z0 + 1.6]]));
    }
  out.push(L(slots.join(""), { tone: "lo" }));
  // Techo: rejilla de ventilación y bandeja de cables
  out.push(L(k.planOutline(k.insetPlan(plan, 4), RACK_H, P, 3), { tone: "faint" }));
  out.push(D(k.dotGrid(plan.x + 9, plan.y + 9, 6, 6, 4, RACK_H, P), { size: 0.45, tone: "lo" }));
  out.push(S(k.cylinder(plan.x + 6, plan.y + plan.d - 6, 2.4, RACK_H, 2.4, P, 18), { tone: "mid" }));
  return out.join("");
}

// Cada cinta tiene sus propios apoyos, rieles, lector y bandeja de recepción.
function lane(sx, i) {
  const band = { x: sx - BELT.halfWidth, y: BELT.from, w: BELT.halfWidth * 2, d: BELT.to - BELT.from, r: 2 };
  const rail = (x) => ({ x, y: band.y, w: 3, d: band.d, r: 0.8 });
  const right = rail(sx + BELT.halfWidth);
  const support = [5, 94].map((y) => S(slab({ x: band.x - 3, y, w: band.w + 6, d: 8, r: 1.2 }, 0, 12), { tone: "lo" }));
  const slats = [];
  for (let y = 30; y < 141; y += 8) {
    slats.push(k.segment([band.x, y, BELT.top], [band.x + band.w, y, BELT.top], P));
  }
  const tray = { x: band.x, y: band.y, w: band.w, d: 30, r: 1.3 };
  const rim = { ...tray, d: 3 };
  const post = { x: right.x, y: GATE + 2, w: 5, d: 6, r: 0.8 };
  const reader = { x: sx - 8, y: post.y, w: right.x + 5 - (sx - 8), d: 6, r: 1.1 };
  return [
    ...support,
    S(slab(rail(band.x - 3), 12, 8), { tone: "mid" }),
    S(slab(band, 12, 4), { tone: "lo" }),
    L(slats.join(""), { tone: "faint" }),
    S(slab(tray, BELT.top, 0.8), { tone: "mid" }),
    L(k.planOutline(k.insetPlan(tray, 3), BELT.top + 0.8, P), { tone: "faint" }),
    S(slab(rim, BELT.top + 0.8, 5), { tone: "mid" }),
    `<g data-part="backlog-${i}" opacity="0">${[45, 65].map((y) =>
      S(slab({ x: sx - 10, y: y - 8, w: 20, d: 16, r: 1.6 }, BELT.top, 3, 3, 0.4), { tone: "hi" })
    ).join("")}</g>`,
    `<g class="hf-message" data-part="message-${i}" opacity="0">${packetSvg}</g>`,
    S(slab(right, 12, 8), { tone: "mid" }),
    S(slab(post, 20, 17), { tone: "mid" }),
    S(slab(reader, 37, 5), { tone: "hi" }),
    D([at([reader.x + 3, reader.y + 3, 42]), at([right.x + 2, reader.y + 3, 42])], { size: 0.55, tone: "mid" }),
    `<path class="hf-lamp" data-part="lamp-${i}" d="${k.ring(sx + 6, reader.y + 3, 1.6, 42, P, 14)}"/>`,
  ].join("");
}

const card = { x: -12, y: -8, w: 24, d: 16, r: 1.6 };
const cardTop = BELT.top + 3;
const mark = (points) => k.pathOf(points.map(([x, y]) => at([x * 1.45, y - 26, cardTop])));
const packetSvg =
  S(slab(card, BELT.top, 3, 3, 0.4), { tone: "lo", className: "hf-pk" }) +
  `<path class="hf-chat-mark" d="${mark([[-5, 22], [5, 22], [5, 29], [0, 29], [-3, 32], [-3, 29], [-5, 29], [-5, 22]])}"/>` +
  `<path class="hf-check-mark" d="${mark([[-5, 26], [-1, 30], [5, 22]])}"/>` +
  `<path class="hf-expired-mark" d="${mark([[-5, 22], [5, 30]])}${mark([[-5, 30], [5, 22]])}"/>`;

const windowSeconds = 8;
const approach = 1;
const maxWait = 3;
function schedule(backlogs, service) {
  return backlogs.map((backlog) => {
    const start = approach + backlog;
    if (backlog >= maxWait) return { backlog, expired: approach + maxWait };
    return { backlog, start, confirmed: start + service };
  });
}
const rounds = {
  manual: schedule([0, 4.5, 0, 5.2], 3.45),
  automatic: schedule([0, 0, 0, 0], 1.2),
};
assert.equal(STATIONS.length, rounds.manual.length);
assert.deepEqual(rounds.manual.map((chat) => chat.confirmed ?? "expired"), [4.45, "expired", 4.45, "expired"]);
assert(rounds.automatic.every((chat) => chat.start === approach && chat.confirmed <= windowSeconds));

const stations = STATIONS.map((sx, i) => {
  const [x, y] = at([sx, -43, 0]);
  return `<g>` +
    `<g data-part="desk-${i}" transform="translate(${x} ${y}) scale(1.18) translate(${-x} ${-y})">${desk(sx, i)}${person(sx, i)}</g>` +
    `<g data-part="rack-${i}" opacity="0">${rack(sx)}</g>` +
    lane(sx, i) +
    `</g>`;
});

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label: "Cuatro mensajes de clientes entran a la vez por el frente y avanzan hacia sus puestos. Dos vencen en la cola manual. Los cuatro llegan a sus servidores en modo automático y se confirman en el punto de recepción.",
  body: [plate(), ...stations],
});

const body = `<figure class="iso-figure" aria-labelledby="demo-title">
  <div class="iso-plate">
    <div class="demo-header">
      <h2 id="demo-title">Así llegan los pedidos por chat</h2>
      <button type="button" data-play>Pausar</button>
    </div>
    <div class="demo-modes" role="group" aria-label="Modo de atención">
      <button type="button" data-mode="manual" aria-pressed="true">Manual</button>
      <button type="button" data-mode="automatic" aria-pressed="false">Automática</button>
    </div>
    <div class="iso-stage">${svg}</div>
    <div class="demo-readout">
      <div class="demo-chat">
        <span>Quiero pedir una unidad.</span>
        <span data-reply>Esperando respuesta</span>
      </div>
      <div class="demo-orders">
        <span>Pedidos confirmados</span>
        <strong data-readout>0 de ${STATIONS.length}</strong>
        <span class="demo-queue" data-queue>0 en espera · 0 vencidos</span>
        <div class="demo-meter" aria-hidden="true">${STATIONS.map(() => "<span></span>").join("")}</div>
      </div>
    </div>
    <span class="demo-status" role="status"></span>
  </div>
  <figcaption>Los clientes inician el chat. Los cuatro mensajes entran a la vez, uno por carril.</figcaption>
</figure>`;

// --- Animación en vivo -------------------------------------------------------------
const live = `
const P = ${JSON.stringify(P)};
const STATIONS = ${JSON.stringify(STATIONS)};
const INLET = ${INLET}, RECEIVER = ${RECEIVER}, QUEUE_STOP = ${QUEUE_STOP};
const rounds = ${JSON.stringify(rounds)};
const windowSeconds = ${windowSeconds};

const demo = document.querySelector(".hero-figure");
if (demo) {
  const part = (name) => demo.querySelector('[data-part="' + name + '"]');
  const play = demo.querySelector("[data-play]");
  const modes = [...demo.querySelectorAll("[data-mode]")];
  const readout = demo.querySelector("[data-readout]");
  const reply = demo.querySelector("[data-reply]");
  const queue = demo.querySelector("[data-queue]");
  const meter = [...demo.querySelectorAll(".demo-meter span")];
  const status = demo.querySelector("[role=status]");
  const stage = demo.querySelector(".iso-stage");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const stations = STATIONS.map((x, i) => ({
    x, from: 0, mix: 0, desk: part("desk-" + i), rack: part("rack-" + i),
    screen: part("type-" + i), lamp: part("lamp-" + i),
    message: part("message-" + i), backlog: part("backlog-" + i),
    hands: [part("hand-" + i + "-0"), part("hand-" + i + "-1")],
  }));
  let mode = "manual", time = 0, playing = !reduce.matches, tour = playing;
  let visible = false, last = null, frame = 0, announced = false;

  function draw() {
    const auto = mode === "automatic";
    const elapsed = Math.min(windowSeconds, Math.max(0, time));
    const chats = rounds[mode];
    stations.forEach((s, i) => {
      const chat = chats[i];
      const target = Number(auto);
      const transition = clamp((time + 1.1 - i * 0.12) / 0.72);
      const mix = reduce.matches ? target : s.from + (target - s.from) * (transition ** 2 * (3 - 2 * transition));
      s.mix = mix;
      s.desk.setAttribute("opacity", 1 - clamp(mix * 2));
      s.rack.setAttribute("opacity", clamp((mix - 0.5) * 2));
      s.rack.setAttribute("transform", translateAlong(P, [0, 0, (1 - mix) * 39]));

      const confirmed = elapsed >= chat.confirmed;
      const expired = elapsed >= chat.expired;
      const approach = clamp(elapsed / ${approach});
      const stop = chat.backlog ? QUEUE_STOP : RECEIVER;
      const y = INLET + approach * (stop - INLET);
      const fade = expired ? clamp((elapsed - chat.expired - 0.55) / 0.35) : 0;
      s.message.toggleAttribute("data-confirmed", confirmed);
      s.message.toggleAttribute("data-expired", expired);
      s.message.setAttribute("opacity", clamp(elapsed * 4) * (1 - fade));
      s.message.setAttribute("transform", translateAlong(P, [s.x, y, 0.8 * clamp((33 - y) / 13)]));
      const backlog = rounds.manual[i].backlog;
      const remaining = ${approach} + backlog - elapsed;
      s.backlog.setAttribute("opacity", (1 - mix) * Number(backlog > 0) * clamp(remaining / 0.45));

      const active = time >= 0 && (chat.backlog ? elapsed < ${approach} + chat.backlog : elapsed >= chat.start && elapsed < chat.confirmed);
      s.lamp.toggleAttribute("data-on", active);
      s.rack.toggleAttribute("data-on", active);
      s.hands.forEach((hand, k) => hand.setAttribute("transform", active && !reduce.matches ? translateAlong(P, [0, 0, 0.6 * Math.max(0, Math.sin(elapsed * 17 + k * 2.1))]) : ""));
      const progress = clamp((elapsed + i * 0.32) / 2);
      s.screen.setAttribute("d", [46, 43.2, 40.4].map((z, row) => {
        const start = row === 1 ? -43 : -48;
        const width = row === 1 ? 6.5 : 8.2;
        const x = s.x - 13.95;
        const end = start + width * (row === 1 && active ? progress : 1);
        return segment([x, start, z], [x, end, z], P);
      }).join(""));
      s.screen.toggleAttribute("data-on", active);
    });

    const waiting = chats.filter((chat) => elapsed >= ${approach} && elapsed < (chat.start ?? chat.expired)).length;
    const expired = chats.filter((chat) => elapsed >= chat.expired).length;
    const total = chats.filter((chat) => elapsed >= chat.confirmed).length;
    const count = total + " de " + chats.length;
    const queueText = waiting + " en espera · " + expired + (expired === 1 ? " vencido" : " vencidos");
    if (readout.textContent !== count) readout.textContent = count;
    if (queue.textContent !== queueText) queue.textContent = queueText;
    meter.forEach((bar, i) => {
      bar.toggleAttribute("data-on", elapsed >= chats[i].confirmed);
      bar.toggleAttribute("data-expired", elapsed >= chats[i].expired);
    });
    const message = total > 0 ? "✓ Tu pedido está confirmado."
      : elapsed >= chats[0].start ? "Revisando el pedido." : "Esperando respuesta";
    if (reply.textContent !== message) reply.textContent = message;
  }

  function select(next, initial = false) {
    stations.forEach((station) => { station.from = station.mix; });
    const changing = stations.some((station) => station.from !== Number(next === "automatic"));
    time = reduce.matches ? windowSeconds : changing ? -1.1 : initial ? -0.65 : 0;
    mode = next;
    announced = false;
    modes.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.mode === mode)));
    draw();
    if (reduce.matches) announce();
  }

  function announce() {
    if (announced) return;
    announced = true;
    status.textContent = (mode === "manual" ? "Atención manual" : "Atención automática") +
      ". " + readout.textContent + " pedidos confirmados. " + queue.textContent + ".";
  }

  function tick(now) {
    frame = 0;
    if (!playing || !visible) return;
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 1 / 20);
    last = now;
    time += dt * 1.7;
    if (tour && time >= windowSeconds + 2.8) select(mode === "manual" ? "automatic" : "manual");
    draw();
    if (time >= windowSeconds && !tour) {
      announce();
      playing = false;
      updatePlay();
    }
    run();
  }

  const root = document.documentElement;
  function run() {
    if (!frame && playing && visible && root.dataset.intro === "complete") frame = requestAnimationFrame(tick);
  }

  if (root.dataset.intro !== "complete") {
    const intro = new MutationObserver(() => {
      if (root.dataset.intro !== "complete") return;
      intro.disconnect();
      run();
    });
    intro.observe(root, { attributeFilter: ["data-intro"] });
  }

  function updatePlay() {
    play.textContent = playing ? "Pausar" : time >= windowSeconds ? "Repetir" : "Continuar";
    play.hidden = reduce.matches;
  }

  modes.forEach((button) => button.addEventListener("click", () => {
    tour = false;
    playing = !reduce.matches;
    select(button.dataset.mode);
    last = null;
    updatePlay();
    run();
  }));
  play.addEventListener("click", () => {
    if (!playing && time >= windowSeconds) select(mode);
    playing = !playing;
    last = null;
    updatePlay();
    run();
  });
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    last = null;
    run();
  }).observe(stage);
  reduce.addEventListener("change", () => {
    playing = !reduce.matches;
    tour = playing;
    select(mode, true);
    last = null;
    updatePlay();
    run();
  });

  select(mode, true);
  updatePlay();
}
`;

// --- Escritura -------------------------------------------------------------------
const kitSource = readFileSync(join(HERE, "kit", "iso-kit.mjs"), "utf8").replace(/^export /gm, "");
writeFileSync(join(ROOT, "js", "automatizacion.js"), `// Generado por figura/build.mjs; no editar a mano.\n${kitSource}\n${live}`);
writeFileSync(join(ROOT, "css", "iso.css"), `/* Generado por figura/build.mjs desde el kit isométrico; no editar a mano. */\n${k.ISO_CSS}`);

const indexPath = join(ROOT, "index.html");
const index = readFileSync(indexPath, "utf8");
const START = "<!-- figura:inicio -->", END = "<!-- figura:fin -->";
const a = index.indexOf(START), b = index.indexOf(END);
if (a < 0 || b < a) throw new Error("index.html: faltan los marcadores " + START + " / " + END);
writeFileSync(indexPath, index.slice(0, a + START.length) + "\n" + body + "\n      " + index.slice(b));
console.log("figura escrita en index.html, js/automatizacion.js y css/iso.css");

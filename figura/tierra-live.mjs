// Modelo y dibujo en vivo del telurio. Lo usan figura/build.mjs (primer cuadro, sin JS)
// y js/tierra.js (empaquetado por el build). Todo número visible sale de aquí.
import * as k from "./kit/iso-kit.mjs";
import * as G from "./kit/lathe.mjs";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// --- Verdad astronómica y tren de engranajes ------------------------------------------
// t = días solares desde el equinoccio de marzo de 2026 (20 mar, 14:46 UTC).
export const EPOCH = Date.UTC(2026, 2, 20, 14, 46);
export const SIDEREAL = 1.0027379093; // vueltas del globo respecto a las estrellas por día solar
export const TILT = 23.44;
export const TEETH = {
  d: 40, idler: 20, day: 40, barrel: 60,          // nivel 1: día 1:1 por rueda loca, barrilete
  d2: 11, e1: 51, e2: 11, moon: 65,               // niveles 2–3: Luna sidérea
  moon2: 12, h1: 55, h2: 12, sun: 35,             // niveles 4–5: año
};
export const MOON_RATIO = (TEETH.d2 / TEETH.e1) * (TEETH.e2 / TEETH.moon);
export const SUN_RATIO = MOON_RATIO * (TEETH.moon2 / TEETH.h1) * (TEETH.h2 / TEETH.sun);
export const MOON_DAYS = 1 / (MOON_RATIO * SIDEREAL); // 27,3217 d (real 27,32166)
export const YEAR_DAYS = 1 / (SUN_RATIO * SIDEREAL);  // 365,2393 d (real 365,2422)
const MOON_LEAD = 19.2 / 360; // luna nueva el 19 mar 2026 01:23 UTC: 1,56 d antes del equinoccio
const G0 = 41.5;              // 14:46 UTC: Greenwich 41,5° al este del Sol

export function machine(t) {
  const drive = t * SIDEREAL;                  // vueltas del árbol motor = vueltas del globo
  return { drive, moon: drive * MOON_RATIO + MOON_LEAD, sun: drive * SUN_RATIO };
}

// --- Marco diestro para el cielo: el kit usa y invertida -------------------------------
const flip = ([x, y, z]) => [x, -y, z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));
const rot90 = ([x, y]) => [-y, x, 0];

export const LAYOUT = {
  pivot: 92, globeR: 60, stem: 12, ringR: 68, ringW: 4.4, moonR: 108, moonSize: 9,
  moonArmZ: 71, sunR: 150, sunArmZ: 28, lampR: 9,
};

export function sky(P) {
  const { sinA, cosA } = k.cameraOf(P);
  const right = [sinA, cosA, 0];
  const n = unit(add(mul([0, 0, 1], Math.cos(TILT * DEG)), mul(right, Math.sin(TILT * DEG))));
  const b1 = [cosA, -sinA, 0];             // equinoccio de marzo: el Sol mira al lector
  const b2 = cross(n, b1);
  const v = flip(G.viewOf(P));
  const L = LAYOUT;
  const pivot = [0, 0, L.pivot];
  const centre = add(pivot, mul(n, L.globeR + L.stem));
  const e1 = unit(cross(v, [0, 0, 1]));
  const e2 = cross(v, e1);
  return { P, n, b1, b2, ecl: rot90(b1), v, right, pivot, centre, e1, e2, scale: G.scaleOf(P) };
}

export const sunDir = (S, sunTurns) => {
  const a = sunTurns * TAU;
  return add(mul(S.b1, Math.cos(a)), mul(S.ecl, Math.sin(a)));
};

export function clock(t, S) {
  const m = machine(t);
  const s = sunDir(S, m.sun);
  const psi = Math.atan2(dot(s, S.b2), dot(s, S.b1)) / DEG;
  const phi = ((m.drive * 360 + G0 - psi) % 360 + 360) % 360;
  const elong = ((m.moon - m.sun) % 1 + 1) % 1;
  return { ...m, s, hours: (12 + phi / 15) % 24, elong, lit: (1 - Math.cos(elong * TAU)) / 2 };
}

// --- Recorte al hemisferio visible ------------------------------------------------------
// Anillo cerrado de vectores unitarios, antihorario visto desde fuera alrededor de su interior.
function frontRuns(ring, v, closed) {
  const count = ring.length;
  const d = ring.map((p) => dot(p, v));
  const visible = d.map((x) => x > 0);
  if (visible.every(Boolean)) return { all: true };
  if (!visible.some(Boolean)) return { none: true };
  const cut = (i, j) => unit(add(ring[i], mul(add(ring[j], mul(ring[i], -1)), d[i] / (d[i] - d[j]))));
  const runs = [];
  const start = closed ? visible.findIndex((x, i) => x && !visible[(i - 1 + count) % count]) : 0;
  let run = null;
  for (let step = 0; step < count; step++) {
    const i = (start + step) % count;
    if (!visible[i]) continue;
    if (!run) {
      run = [];
      if (closed || i > 0) {
        const prev = (i - 1 + count) % count;
        if (!visible[prev]) run.push(cut(prev, i));
      }
    }
    run.push(ring[i]);
    if (!closed && i === count - 1) { runs.push(run); run = null; continue; }
    const next = (i + 1) % count;
    if (!visible[next]) { run.push(cut(i, next)); runs.push(run); run = null; }
  }
  if (run) runs.push(run);
  return { runs };
}

function limbAngle(p, S) {
  return Math.atan2(dot(p, S.e2), dot(p, S.e1));
}

function stitch(runs, S) {
  const items = runs.map((pts) => ({ pts, inA: limbAngle(pts[0], S), outA: limbAngle(pts[pts.length - 1], S) }));
  const used = new Set();
  const polys = [];
  for (const first of items) {
    if (used.has(first)) continue;
    const poly = [];
    let item = first;
    for (let guard = 0; guard < items.length + 1; guard++) {
      used.add(item);
      poly.push(...item.pts);
      let best = null, gap = Infinity;
      for (const other of items) {
        const delta = ((other.inA - item.outA) % TAU + TAU) % TAU;
        if (delta < gap && (other === first || !used.has(other))) { gap = delta; best = other; }
      }
      const steps = Math.ceil(gap / (4 * DEG));
      for (let j = 1; j < steps; j++) {
        const a = item.outA + (gap * j) / steps;
        poly.push(add(mul(S.e1, Math.cos(a)), mul(S.e2, Math.sin(a))));
      }
      if (!best || best === first) break;
      item = best;
    }
    polys.push(poly);
  }
  return polys;
}

const screenOf = (S, centre, r) => (p) => k.iso(flip(add(centre, mul(p, r))), S.P);
const pathFrom = (pts, closed) => k.pathOf(pts, closed);

export function areaOnFront(ring, S, centre, r, insideFront) {
  const out = frontRuns(ring, S.v, true);
  const toScreen = screenOf(S, centre, r);
  if (out.all) return pathFrom(ring.map(toScreen), true);
  if (out.none) {
    if (!insideFront) return "";
    const disc = Array.from({ length: 90 }, (_, i) => add(mul(S.e1, Math.cos((i / 90) * TAU)), mul(S.e2, Math.sin((i / 90) * TAU))));
    return pathFrom(disc.map(toScreen), true);
  }
  return stitch(out.runs, S).map((poly) => pathFrom(poly.map(toScreen), true)).join("");
}

export function linesOnFront(line, S, centre, r, closed = false) {
  const out = frontRuns(line, S.v, closed);
  const toScreen = screenOf(S, centre, r);
  if (out.all) return pathFrom(line.map(toScreen), closed);
  if (out.none) return "";
  return out.runs.map((run) => pathFrom(run.map(toScreen), false)).join("");
}

// Casquete {p · axis > c} como anillo antihorario visto desde fuera.
export function capRing(axis, c, count = 120) {
  const helper = Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const e1 = unit(cross(helper, axis));
  const e2 = cross(axis, e1);
  const rho = Math.sqrt(Math.max(0, 1 - c * c));
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU;
    return add(mul(axis, c), add(mul(e1, rho * Math.cos(a)), mul(e2, rho * Math.sin(a))));
  });
}

export function capOnFront(axis, c, S, centre, r) {
  return areaOnFront(capRing(axis, c), S, centre, r, dot(axis, S.v) > c);
}

// --- Continentes (longitud, latitud), simplificados a mano ------------------------------
const LAND = [
  // Norteamérica
  [[-167,66],[-160,60],[-151,60],[-140,59],[-134,55],[-130,54],[-127,50],[-124,47],[-124,41],[-121,36],[-117,33],[-114,30],[-112,25],[-109,23],[-110,28],[-106,24],[-105,20],[-101,17],[-97,16],[-94,18],[-91,19],[-90,22],[-87,21],[-88,17],[-86,15],[-83,15],[-83,10],[-80,8],[-77,8],[-77,6],[-83,8],[-87,12],[-92,15],[-97,19],[-97,23],[-97,27],[-94,29],[-89,29],[-86,30],[-83,29],[-81,25],[-80,26],[-81,32],[-78,34],[-76,36],[-75,40],[-71,42],[-69,45],[-65,44],[-61,47],[-59,51],[-63,50],[-67,48],[-72,47],[-67,52],[-59,54],[-61,59],[-65,58],[-70,60],[-77,62],[-80,59],[-78,55],[-80,53],[-83,55],[-88,56],[-93,58],[-95,62],[-90,66],[-98,67],[-104,69],[-113,68],[-122,69],[-133,69],[-141,70],[-152,71],[-160,71]],
  // Sudamérica
  [[-81,9],[-78,9],[-75,11],[-71,12],[-70,10],[-65,10],[-61,10],[-59,8],[-59,6],[-55,5],[-52,4],[-49,0],[-46,-1],[-43,-3],[-38,-4],[-34,-7],[-36,-12],[-39,-16],[-39,-20],[-41,-23],[-47,-25],[-49,-28],[-52,-33],[-54,-35],[-58,-36],[-62,-39],[-64,-43],[-66,-45],[-66,-49],[-70,-52],[-72,-53],[-75,-50],[-74,-47],[-74,-43],[-73,-38],[-72,-33],[-71,-28],[-70,-23],[-71,-18],[-76,-14],[-78,-9],[-81,-5],[-80,-1],[-78,2],[-77,5]],
  // Groenlandia, islas árticas y Caribe
  [[-73,79],[-67,82],[-48,83],[-28,82],[-20,77],[-20,71],[-25,67],[-33,66],[-42,60],[-48,60],[-53,65],[-55,70],[-59,74],[-65,76]],
  [[-90,73],[-84,77],[-74,77],[-70,73],[-64,69],[-68,65],[-74,68],[-81,69],[-87,71]],
  [[-101,73],[-108,76],[-105,80],[-95,81],[-90,78],[-95,75]],
  [[-85,22],[-82,23],[-79,22],[-75,21],[-77,20],[-81,21]],
  [[-74,20],[-70,20],[-68,19],[-70,18],[-74,18]],
  [[-67,-54],[-63,-55],[-67,-56],[-71,-55]],
  // Eurasia
  [[-9,37],[-9,43],[-2,43.5],[-1,46],[-4.5,48.5],[-1,49.5],[2,51],[4,52],[5,53.5],[8.5,54],[8,57],[10.5,57.7],[10.5,56],[12.5,55.5],[11,54],[14,54],[19,54.5],[21,57],[24,57.5],[24,59.5],[29,60],[23,60],[21.5,61.5],[22,64],[25.5,65],[22,65.8],[21,64.5],[19,63],[17.5,61],[19,60],[18,59],[16.5,57],[16,56.2],[14,55.5],[12.8,56],[12,57.7],[11.2,59],[10,59],[8,58],[5.5,58.5],[5,60.5],[5,62],[8,63.5],[12,65],[14,67],[16,68.5],[19,70],[24,71],[28,71],[31,70],[36,69],[41,67],[39,66],[34,66.5],[36,64.5],[38,64.5],[44,66],[44,68],[53,68.5],[55,68],[60,69],[66,70],[69,73],[73,72.5],[73,68],[78,72],[83,70],[87,74],[95,76],[104,77.7],[113,73.5],[120,73],[129,72],[131,71],[140,72.5],[150,71.5],[160,70],[170,70],[180,69],[185,67],[190,66],[180,65],[178,62.5],[173,61],[166,60],[163,58],[162,56],[156,51],[156,57],[160,61],[154,59.5],[143,59.3],[137,54],[141,53],[140,48],[135,43.5],[130,42.5],[129,35],[127,38],[126,37],[124.5,40],[121.5,41],[118,39],[119,37],[122,37],[120,35],[121,32],[122,30],[120,27],[117,23.5],[113,22.3],[110,21],[109,22],[106,20],[106,18],[109,15],[109,11.5],[105,8.8],[104,10.5],[100,13.5],[100,9],[103,5],[104,1.3],[101,2.8],[98,8],[98.5,13],[97.5,16.5],[94,16],[94,19],[92,22],[90,22],[87,21.5],[86.5,20],[84,18],[80,15.5],[80,10],[78,8],[76.5,8.5],[74,14],[73,19],[72.6,21.5],[70,22.5],[68,23.7],[66.5,25.3],[61.5,25],[57.5,25.7],[56.5,27],[54,26.7],[51.5,27.9],[50,30],[48.5,29.8],[47.7,29],[48.5,28],[50,26],[51.5,24.5],[51.6,25.9],[53,24],[56,26],[56.4,24.8],[58.7,23.6],[59.8,22.4],[58.5,20.4],[57.7,19],[55,17],[52,15.6],[49,14],[45,12.7],[43.5,12.7],[42.7,15],[42.6,16.8],[40.8,19.5],[39,21.6],[38.4,24],[36,26.7],[34.5,28],[32.5,30],[34.2,31.3],[35,33],[35.9,35.5],[36,36.8],[34,36.3],[32,36.1],[30.5,36.4],[28,36.7],[26.5,38.2],[26.2,39.5],[27,40.4],[29,41],[30,41.2],[32,41.8],[35,42],[38,41],[41.5,41.6],[39.5,44],[37,45],[39.5,47],[38,47],[36.5,45.2],[34,44.4],[32.5,44.5],[33,46],[30,45.6],[28,43.3],[28,41.9],[29,41.1],[26.5,40.7],[24,40.8],[23.5,38],[22,36.5],[21,38.5],[19.5,40.5],[19,42],[16,43.5],[13.7,45.5],[12.4,45],[12.4,44.2],[14,42],[16,41.5],[18,40.3],[16.6,38.4],[15.7,40],[13.5,41.2],[12,41.8],[10.5,43],[8.7,44.4],[7,43.6],[4.8,43.4],[3.1,43],[3.2,41.9],[0.5,40.5],[-0.3,39.5],[0,38.7],[-0.8,37.6],[-2.1,36.7],[-5.4,36.1],[-6.3,36.8],[-7.5,37.2]],
  // África y Madagascar
  [[-17,21],[-16,24],[-13,27.5],[-10,29.5],[-9.5,32],[-6.5,34],[-5.5,35.8],[-2,35],[1,36.5],[5,36.8],[10,37.3],[11,36.8],[10.3,34],[11.5,33.2],[15,32.3],[19.5,30.5],[20,32],[23,32.7],[25,32],[29,30.9],[32,31.2],[32.5,30],[33,28],[34,26],[35.5,24],[37,21],[37.3,18.5],[38.5,17.5],[39.5,15.5],[41.5,13.5],[43.3,12.3],[44,10.5],[46,10.7],[51.2,11.8],[51,10.4],[49,6],[46,2],[42,-1],[40,-3],[39,-6],[39.5,-9],[40.5,-11],[40.5,-15],[37,-17.5],[35,-20],[35.5,-24],[33,-25.5],[32.8,-28.5],[30.5,-31],[27.5,-33.5],[25,-34],[22,-34.2],[20,-34.8],[18.5,-34],[17.8,-32],[15.5,-27],[14.5,-23],[13.5,-21],[11.8,-17],[12.3,-13],[13.7,-11],[12,-6],[12.2,-5],[9.3,-1],[9.5,2],[9.7,3.8],[8.5,4.5],[6,4.3],[4.5,6.3],[2,6.3],[-2,4.8],[-4,5.2],[-7.5,4.4],[-9,5],[-11.5,6.8],[-13,8],[-15,11],[-16.8,12.5],[-17.4,14.7],[-16.5,16.5],[-16,19]],
  [[49.3,-12],[50.4,-15.5],[49.7,-17],[47.5,-24.8],[45.2,-25.5],[43.6,-23.5],[44.4,-20],[44,-17],[46.3,-15.7],[48,-13.5]],
  // Islas británicas, Islandia, Japón
  [[-5.7,50],[1.3,51.2],[1.7,52.7],[0,53.5],[-1.5,55.6],[-2,57],[-3.5,58.6],[-5,58.6],[-6,57.5],[-5,55.5],[-3,54.9],[-3.3,53.4],[-4.6,53.1],[-4.2,52.3],[-5.2,51.7],[-3.3,51.4],[-4.2,51.2]],
  [[-6,52],[-6,54.3],[-7.3,55.3],[-8.5,54.5],[-10,53.5],[-10.2,52],[-8,51.5]],
  [[-22,64],[-24,65.5],[-22,66.4],[-16,66.5],[-13.5,65.2],[-15,64.2],[-18.7,63.4]],
  [[130,31.2],[131.5,31.5],[132,33.8],[135,33.5],[136.8,34.3],[139.8,35],[141,36.5],[141.5,38.5],[142,40],[141.4,41.4],[140,40.5],[139.8,38],[137,37],[136,35.7],[133,35.5],[131,34.3],[130,33.5]],
  [[140,42],[141.2,41.8],[143.3,42],[145.5,43.3],[144,44.2],[141.8,45.4],[141.4,43.3]],
  // Sudeste asiático
  [[95.3,5.6],[98,4],[100.5,1.5],[104,-1],[106,-3],[105.8,-5.8],[104.5,-5.9],[102,-4],[100,-1],[98.5,1.7]],
  [[105.2,-6.8],[108,-6.2],[111,-6.5],[114.5,-7.7],[114.4,-8.7],[110,-8.1],[106,-7.4]],
  [[109,1.5],[110.5,1.6],[114,4.5],[116,6.9],[117.6,6.3],[119,5],[118,1],[117.5,0.5],[116.5,-3.5],[114.5,-3.6],[110.2,-3],[110,-1.5],[109,0]],
  [[131,-1],[134,-0.8],[138,-1.6],[141,-2.6],[144.5,-3.8],[147.5,-6.2],[147.2,-8],[150,-10.3],[147,-10.1],[144,-7.8],[141,-9],[138.5,-8.3],[137.5,-5],[135,-4.4],[132.5,-3.7],[132,-2.5]],
  [[120,18.5],[122.3,18.4],[121.5,15],[124,13],[124,11],[126.3,9],[126,6.5],[125,5.9],[123.5,7.5],[122,7],[122.5,9],[121.5,12],[120.5,14.5],[120,16]],
  [[120.2,23],[121,25.3],[122,25],[121,22]],
  [[79.8,6.1],[80,9.8],[81.9,7.3],[81,6]],
  // Oceanía
  [[113.5,-22],[114,-26],[115,-30],[115,-33.6],[117.9,-35.1],[123,-33.9],[126,-32.3],[131,-31.5],[134,-32.8],[135.6,-34.8],[137.6,-33],[137.8,-35.8],[140,-37.5],[143.5,-38.8],[146.3,-39],[150,-37.5],[151.2,-33.8],[153.1,-30],[153.2,-26],[150.8,-22.5],[146.3,-19],[145.4,-15],[143.5,-14],[142.5,-10.7],[141.6,-13],[141.5,-16.5],[140.6,-17.5],[139,-16.8],[136.5,-15.6],[135.9,-13.3],[136.8,-12],[132.6,-11.5],[131,-12.2],[129.5,-14.9],[127,-14],[125.2,-14.6],[122.2,-17.2],[121.6,-19],[118.8,-20.3],[116.7,-20.6]],
  [[144.6,-40.7],[148.3,-40.9],[148,-43.2],[146,-43.6],[145.2,-42.2]],
  [[172.7,-34.4],[174.5,-36],[175.9,-37.4],[178.5,-37.7],[177,-39.3],[175,-41.6],[174.6,-41.2],[174.6,-39.8],[173.8,-39.2],[174.5,-37.2]],
  [[172.7,-40.5],[174.3,-41.7],[173.3,-43.5],[171.2,-44.5],[170.6,-45.9],[168.4,-46.6],[166.5,-45.8],[168.5,-44],[170.5,-43],[172,-41.5]],
  // Antártida
  [[-180,-78],[-160,-77],[-150,-76],[-140,-75],[-125,-74],[-110,-74],[-100,-73],[-90,-72.5],[-75,-71.5],[-68,-68],[-62,-64],[-58,-63.2],[-62,-66],[-61,-70],[-60,-74],[-45,-78],[-35,-77.5],[-25,-75],[-15,-72],[0,-70],[15,-69.8],[30,-69.5],[45,-67.5],[60,-67],[70,-68.5],[80,-66.8],[95,-66.3],[110,-66],[120,-66.8],[135,-66],[150,-68.5],[160,-70],[170,-72],[165,-75],[165,-78]],
];

// Coordenadas del cuerpo: x hacia (0°, 0°), y hacia (90° E, 0°), z al polo norte.
const body = (lon, lat) => [Math.cos(lat * DEG) * Math.cos(lon * DEG), Math.cos(lat * DEG) * Math.sin(lon * DEG), Math.sin(lat * DEG)];

function densify(points, closed, stepDeg = 2.5) {
  const out = [];
  const count = points.length;
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const a = points[i], b = points[(i + 1) % count];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / stepDeg));
    for (let j = 0; j < n; j++) out.push(body(a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n));
  }
  if (!closed) out.push(body(...points[count - 1]));
  return out;
}

function counterClockwise(ring) {
  const c = unit(ring.reduce((sum, p) => add(sum, p), [0, 0, 0]));
  let total = 0;
  ring.forEach((p, i) => { total += dot(c, cross(p, ring[(i + 1) % ring.length])); });
  return total > 0 ? ring : [...ring].reverse();
}

const LAND_BODY = LAND.map((ring) => counterClockwise(densify(ring, true)));
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const MERIDIANS = range(0, 330, 30).map((lon) => densify(range(-90, 90, 6).map((lat) => [lon, lat]), false, 3));
const PARALLELS = [-60, -30, 0, 30, 60].map((lat) => densify(range(-180, 176, 4).map((lon) => [lon, lat]), true, 4));
const CIRCLES = [-66.56, -TILT, TILT, 66.56].map((lat) => densify(range(-180, 176, 4).map((lon) => [lon, lat]), true, 4));

function spun(S, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = add(mul(S.b1, c), mul(S.b2, s));
  const y = add(mul(S.b1, -s), mul(S.b2, c));
  return (p) => add(add(mul(x, p[0]), mul(y, p[1])), mul(S.n, p[2]));
}

// Todo lo que cambia en la cara del globo para un instante t.
export function globeFrame(t, S) {
  const c = clock(t, S);
  const turn = spun(S, (c.drive * 360 + G0) * DEG);
  const R = LAYOUT.globeR;
  const centre = S.centre;
  const land = LAND_BODY.map((ring) => areaOnFront(ring.map(turn), S, centre, R, false)).join("");
  const grid = [...MERIDIANS.map((line) => linesOnFront(line.map(turn), S, centre, R, false)), ...PARALLELS.map((line) => linesOnFront(line.map(turn), S, centre, R, true))].join("");
  const circles = CIRCLES.map((line) => linesOnFront(line.map(turn), S, centre, R, true)).join("");
  const night = mul(c.s, -1);
  return {
    clock: c,
    land,
    grid,
    circles,
    day: capOnFront(c.s, -0.02, S, centre, R),
    dusk: [0.1, 0, -0.1].map((edge) => capOnFront(night, edge, S, centre, R)),
    glare: [0.55, 0.8, 0.93].map((edge) => capOnFront(c.s, edge, S, centre, R)),
    terminator: linesOnFront(capRing(night, 0, 144), S, centre, R, true),
  };
}

// --- Brazos del Sol y de la Luna ----------------------------------------------------------
const kitPoint = (p) => flip(p);

export function moonFrame(t, S, moonPaths) {
  const c = clock(t, S);
  const L = LAYOUT;
  const a = c.moon * TAU;
  const dir = add(mul(S.b1, Math.cos(a)), mul(S.ecl, Math.sin(a)));
  const tip = kitPoint(mul(dir, L.moonR));
  const centre = add(mul(dir, L.moonR), [0, 0, S.centre[2]]);
  const kdir = kitPoint(dir);
  const side = [-kdir[1], kdir[0]];
  const armRing = [[9.5, -2], [L.moonR - 3, -2], [L.moonR - 3, 2], [9.5, 2]].map(([r, w]) => [kdir[0] * r + side[0] * w, kdir[1] * r + side[1] * w]);
  const arm = k.solidSvg(k.extrude(armRing, L.moonArmZ, 2.6, S.P, { bevel: 0.4 }), { tone: "mid" });
  const shift = k.translateAlong(S.P, [tip[0], tip[1], 0]);
  const shade = capOnFront(mul(c.s, -1), 0, S, centre, L.moonSize);
  const lit = capOnFront(c.s, 0, S, centre, L.moonSize);
  return {
    depth: k.depthOf([tip[0], tip[1], S.centre[2]], S.P),
    svg: `${arm}<g transform="${shift}">${moonPaths}</g><path class="tl-moon-day" d="${lit}"/><path class="tl-moon-night" d="${shade}"/>`,
  };
}

export function sunFrame(t, S, sunPaths) {
  const c = clock(t, S);
  const L = LAYOUT;
  const kdir = kitPoint(c.s);
  const tip = [kdir[0] * L.sunR, kdir[1] * L.sunR];
  const side = [-kdir[1], kdir[0]];
  const armRing = [[12, -3.2], [L.sunR - 4, -3.2], [L.sunR - 4, 3.2], [12, 3.2]].map(([r, w]) => [kdir[0] * r + side[0] * w, kdir[1] * r + side[1] * w]);
  const arm = k.solidSvg(k.extrude(armRing, L.sunArmZ, 3, S.P, { bevel: 0.5 }), { tone: "mid" });
  const index = k.lineOnTop([kdir[0] * (L.sunR - 22), kdir[1] * (L.sunR - 22)], [kdir[0] * (L.sunR - 4), kdir[1] * (L.sunR - 4)], L.sunArmZ + 3, S.P);
  const z = S.centre[2];
  const head = [tip[0], tip[1], z];
  const F = G.frameAlong(head, [-kdir[0], -kdir[1], 0]);
  const housing = G.solidOf([[-11, 6], [-6, L.lampR], [5, L.lampR]], F, S.P, { steps: 40 });
  const bezel = G.solidOf([[5, L.lampR + 0.6], [7, L.lampR + 0.6]], F, S.P, { steps: 40 });
  const lens = G.circleOf(F, 7.05, L.lampR - 1.2, S.P, 40);
  const backCap = G.circleOf(F, -11, 4.2, S.P, 32);
  const lensFaces = k.depthOf(G.pointOf(F, 8, 0, 0), S.P) > k.depthOf(head, S.P);
  const lamp = k.solidSvg(housing, { tone: "hi" }) + k.solidSvg(bezel, { tone: "mid" }) +
    (lensFaces ? `<path class="tl-lens" d="${lens}"/>` : k.lineSvg(backCap, { tone: "lo" }) + k.dotsSvg([k.iso(G.pointOf(F, -11, 0, 0), S.P)], { size: 0.6, tone: "mid" }));
  const shift = k.translateAlong(S.P, [tip[0], tip[1], 0]);
  return {
    depth: k.depthOf([tip[0], tip[1], z], S.P),
    svg: `${arm}${k.lineSvg(index, { tone: "hi", free: "start" })}<g transform="${shift}">${sunPaths}</g>${lamp}`,
  };
}

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function readoutOf(t, c) {
  const date = new Date(EPOCH + t * 86400000);
  const pad = (n) => String(n).padStart(2, "0");
  const phase = c.lit < 0.03 ? "Luna nueva" : c.lit > 0.97 ? "Luna llena" : `Luna ${Math.round(c.lit * 100)} % ${c.elong < 0.5 ? "creciente" : "menguante"}`;
  const h = Math.floor(c.hours), m = Math.floor((c.hours - h) * 60);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} · ${pad(h)}:${pad(m)} UTC · ${phase}`;
}

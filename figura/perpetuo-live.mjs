// Modelo de la máquina "perpetua" de la portada. Lo usan figura/build-perpetuo.mjs (primer
// cuadro) y js/perpetuo.js (empaquetado). Todas las piezas se mueven desde machineAt(t).
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// Escala: 1 unidad = 8,4 mm. El péndulo mide 118 u = 0,99 m y bate segundos.
export const MM = 8.4;
export const G_U = 9810 / MM;                       // gravedad en unidades/s²
export const PIVOT_Z = 156;
export const BOB_Z = 38;
export const LENGTH = PIVOT_Z - BOB_Z;
export const PERIOD = TAU * Math.sqrt(LENGTH / G_U); // 2,00 s
export const SWING = 6;                              // grados de amplitud

export const AXLE = [0, 120];          // centro de la rueda (x, z)
export const RIM = 76;                 // radio de las bisagras
export const ARM = 22;                 // bisagra → centro de la pesa
export const ARMS = 12;
export const WEIGHT = 6;               // radio de las pesas
export const TEETH = 30;               // rueda de escape
export const STEP = 360 / (2 * TEETH); // 6° por batida
export const PULLEY = [16, 4];         // eje principal → elevador: 4 vueltas por vuelta
export const SPROCKET = 10;
export const LIFT = { x: 210, z0: 16, z1: 196 };
export const CUPS = 16;
export const BALL = 5;
export const BALLS = 10;

// Batidas: el escape suelta un diente al cruzar el centro; el avance dura 0,14 s.
export function machineAt(t) {
  const half = PERIOD / 2;
  const phase = t / half + 0.5;
  const k = Math.floor(phase);
  const f = phase - k;
  const ease = f < 0.07 ? 0.5 - 0.5 * Math.cos((Math.PI * f) / 0.07) : 1;
  const beats = k - 1 + ease;
  const wheel = -STEP * beats;                       // grados, horario en pantalla
  const sprocket = wheel * (PULLEY[0] / PULLEY[1]);
  return {
    beats,
    swing: SWING * Math.sin((TAU * t) / PERIOD),
    wheel,
    sprocket,
    chain: (-sprocket * DEG) * SPROCKET,             // avance de la cadena (u)
    turns: -wheel / 360,
  };
}

// Brazo articulado: cuelga libre entre dos topes, 0° (extendido) y 110° (plegado).
export function armTarget(radialDeg) {
  let free = -90 - radialDeg;
  free = ((free + 180) % 360 + 360) % 360 - 180;
  return radialDeg + Math.min(110, Math.max(0, free));
}
export const hingeOf = (wheelDeg, i) => {
  const a = (wheelDeg + (360 / ARMS) * i) * DEG;
  return [AXLE[0] + RIM * Math.cos(a), AXLE[1] + RIM * Math.sin(a), wheelDeg + (360 / ARMS) * i];
};
export const tipOf = (hinge, armDeg) => [hinge[0] + ARM * Math.cos(armDeg * DEG), hinge[1] + ARM * Math.sin(armDeg * DEG)];

// --- Cadena del elevador: sube por la izquierda (x = 190) y baja por la derecha ---------
const UP = LIFT.z1 - LIFT.z0;
const ARC = Math.PI * SPROCKET;
export const CHAIN_LENGTH = 2 * UP + 2 * ARC;
export function chainPoint(p) {
  p = ((p % CHAIN_LENGTH) + CHAIN_LENGTH) % CHAIN_LENGTH;
  const { x, z0, z1 } = LIFT;
  if (p < UP) return { at: [x - SPROCKET, z0 + p], out: [-1, 0], tan: 90 };
  p -= UP;
  if (p < ARC) { const a = Math.PI - p / SPROCKET; return { at: [x + SPROCKET * Math.cos(a), z1 + SPROCKET * Math.sin(a)], out: [Math.cos(a), Math.sin(a)], tan: (a / DEG) - 90 }; }
  p -= ARC;
  if (p < UP) return { at: [x + SPROCKET, z1 - p], out: [1, 0], tan: -90 };
  p -= UP;
  const a = -p / SPROCKET;
  return { at: [x + SPROCKET * Math.cos(a), z0 + SPROCKET * Math.sin(a)], out: [Math.cos(a), Math.sin(a)], tan: (a / DEG) - 90 };
}

// --- Rampa en zigzag: seis tramos de 60 u, vueltas en U de radio 4 -----------------------
const RAMP_X = [116, 170];
const DROP = 24, TURN = 4;
function rampCentre() {
  const pts = [];
  let z = LIFT.z1 + 4, x = 186, dir = -1;
  pts.push([x, z]);
  for (let seg = 0; seg < 6; seg++) {
    const endX = seg === 5 ? LIFT.x - SPROCKET - BALL - 2 : dir < 0 ? RAMP_X[0] : RAMP_X[1];
    const endZ = seg === 5 ? LIFT.z0 : z - DROP;
    pts.push([endX, endZ]);
    x = endX; z = endZ;
    if (seg < 5) {
      for (let j = 1; j <= 8; j++) {
        const a = (j / 8) * Math.PI;
        pts.push([x + dir * TURN * Math.sin(a), z - TURN + TURN * Math.cos(a)]);
      }
      z -= 2 * TURN; dir = -dir;
    }
  }
  return pts;
}
export const RAMP = rampCentre();                    // recorrido del centro de las bolas
const segLen = RAMP.slice(1).map((p, i) => Math.hypot(p[0] - RAMP[i][0], p[1] - RAMP[i][1]));
export const RAMP_LENGTH = segLen.reduce((a, b) => a + b, 0);
export function rampPoint(s) {
  s = Math.max(0, Math.min(RAMP_LENGTH, s));
  for (let i = 0; i < segLen.length; i++) {
    if (s <= segLen[i] || i === segLen.length - 1) {
      const a = RAMP[i], b = RAMP[i + 1], f = segLen[i] ? Math.min(1, s / segLen[i]) : 0;
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], slope: (a[1] - b[1]) / (segLen[i] || 1) };
    }
    s -= segLen[i];
  }
}

// --- Bolas: suben en los cangilones y bajan rodando ---------------------------------------
const ROLL = 5 / 7;          // esfera maciza que rueda sin deslizar
const TERMINAL = 90;         // u/s: el rozamiento de los rieles limita la velocidad
const GAP = 2 * BALL + 0.4;

export function createBalls() {
  return Array.from({ length: BALLS }, (_, i) => ({ mode: "ramp", s: RAMP_LENGTH - i * GAP, v: 0, cup: -1 }));
}

const cupP = (k, chain) => (k * CHAIN_LENGTH) / CUPS + chain;
export function stepBalls(balls, chain0, chain1, dt) {
  // al subir: el cangilón suelta la bola al llegar arriba
  for (const b of balls) if (b.mode === "lift") {
    const p = cupP(b.cup, chain1) - b.lap;
    if (p >= UP) { b.mode = "ramp"; b.s = 0; b.v = 12; b.cup = -1; }
  }
  // rodando: cada bola acelera con la pendiente y no adelanta a la de delante
  const rolling = balls.filter((b) => b.mode === "ramp").sort((a, b) => b.s - a.s);
  let ahead = Infinity, vAhead = Infinity;
  for (const b of rolling) {
    const { slope } = rampPoint(b.s);
    const a = G_U * slope * ROLL - (G_U * 0.37 * ROLL / (TERMINAL * TERMINAL)) * b.v * b.v;
    b.v = Math.max(0, b.v + a * dt);
    b.s = Math.min(b.s + b.v * dt, RAMP_LENGTH, ahead - GAP);
    if (b.s >= ahead - GAP - 0.01) b.v = Math.min(b.v, vAhead);
    if (b.s >= RAMP_LENGTH) b.v = 0;
    ahead = b.s; vAhead = b.v;
  }
  // abajo: un cangilón que pasa por el punto de carga recoge la primera de la fila
  const head = rolling[0];
  if (head && head.s >= RAMP_LENGTH - 0.01) {
    for (let k = 0; k < CUPS; k++) {
      const p0 = cupP(k, chain0), p1 = cupP(k, chain1);
      const lap = Math.floor(p1 / CHAIN_LENGTH) * CHAIN_LENGTH;
      if (p0 < lap && p1 >= lap && !balls.some((b) => b.mode === "lift" && b.cup === k)) {
        head.mode = "lift"; head.cup = k; head.lap = lap; head.lifted = true;
        break;
      }
    }
  }
}

export function ballAt(b, chain) {
  if (b.mode === "lift") {
    const c = chainPoint(cupP(b.cup, chain) - b.lap);
    return [c.at[0] + c.out[0] * (BALL + 2), c.at[1] + c.out[1] * (BALL + 2)];
  }
  return rampPoint(b.s).at;
}

export function cupsAt(chain) {
  return Array.from({ length: CUPS }, (_, k) => chainPoint(cupP(k, chain)));
}

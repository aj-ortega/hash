// Vida de la tienda → laptop: la página la recibe dentro de js/tienda.js, después de k y DATA.
const stage = document.querySelector(".tienda-stage");
if (stage) {
  const P = DATA.P;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const els = DATA.parts.map((p, i) => {
    const g = stage.querySelector(`[data-tienda="${i}"]`);
    return { ...p, d: g.querySelector("[data-d]"), l: g.querySelector("[data-l]"), A: k.iso(p.a, P), B: k.iso(p.b, P) };
  });
  const layer = stage.querySelector(".tienda-cubos");
  const cubes = DATA.cubes.map((c, i) => ({ ...c, i, el: layer.children[i] }));
  const O = k.iso([0, 0, 0], P);
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const r2 = (v) => Math.round(v * 100) / 100;

  function pose(keys, u) {
    if (u <= keys[0].u) return { p: keys[0].p, s: keys[0].s };
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (u < b.u) {
        const f = ease((u - a.u) / (b.u - a.u));
        const p = a.p.map((c, j) => c + (b.p[j] - c) * f);
        p[2] += b.lift * Math.sin(Math.PI * f);
        return { p, s: a.s + (b.s - a.s) * f };
      }
    }
    const last = keys[keys.length - 1];
    return { p: last.p, s: last.s };
  }

  // un cubo: aparece donde estaba el muro, vuela por una curva y se encoge al llegar a su pieza
  let order = "";
  function drawCubes(u) {
    const live = [];
    for (const c of cubes) {
      const on = clamp((u - c.on) / 0.35), f = clamp((u - c.go) / DATA.CUBE_FLY);
      const gone = f >= 1 || on <= 0;
      c.el.style.visibility = gone ? "hidden" : "";
      if (gone) continue;
      const e = ease(f), w = 1 - e;
      const p = c.a.map((v, j) => w * w * v + 2 * w * e * c.m[j] + e * e * c.b[j]);
      const s = Math.min(ease(on), 1 - ease(clamp((f - 0.7) / 0.3)));
      const [qx, qy] = k.iso(p, P);
      c.el.setAttribute("transform", `translate(${r2(qx)} ${r2(qy)}) scale(${r2(Math.max(s, 0.01) * 100) / 100}) translate(${r2(-O[0])} ${r2(-O[1])})`);
      c.el.style.opacity = String(ease(on));
      live.push([k.depthOf(p, P), c]);
    }
    live.sort((a, b) => a[0] - b[0]);
    const now = live.map(([, c]) => c.i).join();
    if (now !== order) { order = now; for (const [, c] of live) layer.appendChild(c.el); }
  }

  function draw(u) {
    for (const e of els) {
      const { p, s } = pose(e.keys, u);
      const [qx, qy] = k.iso(p, P);
      const mix = e.fade ? ease(clamp((u - e.fade[0]) / (e.fade[1] - e.fade[0]))) : 0;
      if (e.d) {
        e.d.setAttribute("transform", `translate(${r2(qx - s * e.A[0])} ${r2(qy - s * e.A[1])}) scale(${r2(s * 1000) / 1000})`);
        e.d.style.opacity = e.fade ? String(1 - mix) : "";
        e.d.style.visibility = e.fade && mix >= 1 ? "hidden" : "";
      }
      if (e.l) {
        const sl = s / e.sEnd;
        e.l.setAttribute("transform", `translate(${r2(qx - sl * e.B[0])} ${r2(qy - sl * e.B[1])}) scale(${r2(sl * 1000) / 1000})`);
        e.l.style.opacity = String(mix);
        e.l.style.visibility = mix <= 0 ? "hidden" : "";
      }
    }
    drawCubes(u);
  }

  // recorrido: abrir y armar (u sube), mostrar la laptop, desarmar, mostrar la tienda
  const SPEED = 0.9, HOLD = [2.2, 3.6];
  let u = 0, dir = 1, wait = HOLD[0], frame = 0, last = 0, visible = false, drawn = -1;
  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    if (wait > 0) wait -= dt;
    else {
      u += dir * SPEED * dt;
      if (u >= DATA.U_END || u <= 0) { u = clamp(u / DATA.U_END) * DATA.U_END; dir = -dir; wait = HOLD[u > 0 ? 1 : 0]; }
    }
    if (u !== drawn) { draw(u); drawn = u; }
    stage.setAttribute("aria-pressed", String(dir < 0 || u >= DATA.U_END));
    frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
  const flip = () => { dir = u >= DATA.U_END ? -1 : u <= 0 ? 1 : -dir; wait = 0; run(); };
  stage.addEventListener("click", flip);
  stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  still.addEventListener("change", () => { if (still.matches) draw(u = DATA.U_END); run(); });
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "80px 0px" }).observe(stage);
  stage.tiendaAt = (v) => { visible = false; draw(u = v); }; // para capturas
  draw(still.matches ? (u = DATA.U_END) : 0);
}

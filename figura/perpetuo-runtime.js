// Vida de la máquina perpetua: la página la recibe dentro de js/perpetuo.js, después de k, M y DATA.
const stage = document.querySelector(".pp-stage");
if (stage) {
  const svg = stage.querySelector("svg");
  const P = DATA.P;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const all = (sel) => [...svg.querySelectorAll(sel)];
  const movers = (sel) => all(sel).map((el) => [...el.querySelectorAll("[data-move]")]);
  const centreOf = (el) => el.querySelector("[data-move]").getAttribute("transform").replace(/^rotate\([^ ]+ /, "").replace(")", "");
  const plates = all('[data-part="plate"], [data-part="escape"], [data-part="pulley"]').map((el) => ({ moves: [...el.querySelectorAll("[data-move]")], centre: centreOf(el), ratio: Number(el.dataset.ratio || 1) }));
  const sprockets = all('[data-part="sprocket"]').map((el) => ({ moves: [...el.querySelectorAll("[data-move]")], centre: el.querySelector("[data-move]").getAttribute("transform").replace(/^rotate\([^ ]+ /, "").replace(")", "") }));
  const anchor = movers('[data-part="anchor"], [data-part="rod"]');
  const arms = all("[data-arm]").map((el) => [...el.querySelectorAll("[data-move]")]);
  const weights = all("[data-weight]");
  const cups = all("[data-cup]").map((el) => [...el.querySelectorAll("[data-move]")]);
  const bob = svg.querySelector('[data-part="bob"]');
  const ballEls = all("[data-ball]");
  const rollers = svg.querySelector('[data-part="rollers"]');
  const marks = svg.querySelector('[data-part="belt-marks"]');
  const DEG = Math.PI / 180;
  const r2 = (v) => Math.round(v * 100) / 100;
  const shift = ([x, z]) => k.translateAlong(P, [x, 0, z]);

  const beltLen = [];
  let total = 0;
  DATA.belt.forEach((p, i) => { const q = DATA.belt[(i + 1) % DATA.belt.length]; beltLen.push(total); total += Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const beltAt = (s) => {
    s = ((s % total) + total) % total;
    let i = 0;
    while (i < beltLen.length - 1 && beltLen[i + 1] <= s) i++;
    const p = DATA.belt[i], q = DATA.belt[(i + 1) % DATA.belt.length];
    const seg = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, f = (s - beltLen[i]) / seg;
    return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
  };

  const balls = DATA.balls.map((b) => ({ ...b }));
  let t = DATA.T_START, lifted = DATA.lifted, runFor = 0, warp = 1, warpTarget = 1, braked = false;
  const angles = [];
  let frame = 0, last = 0, visible = false;

  function draw(m) {
    plates.forEach((p) => { const deg = m.wheel * p.ratio; p.moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(deg)} ${p.centre})`)); });
    sprockets.forEach((s) => s.moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(m.sprocket)} ${s.centre})`)));
    anchor.forEach((moves) => moves.forEach((el) => el.setAttribute("transform", `rotate(${r2(m.swing)} 0 ${M.PIVOT_Z})`)));
    const a = m.swing * DEG;
    bob.setAttribute("transform", shift([M.LENGTH * Math.sin(a), M.PIVOT_Z - M.LENGTH * Math.cos(a)]));
    for (let i = 0; i < M.ARMS; i++) {
      const h = M.hingeOf(m.wheel, i);
      const deg = angles[i];
      arms[i].forEach((el) => el.setAttribute("transform", `translate(${r2(h[0])} ${r2(h[1])}) rotate(${r2(deg)})`));
      weights[i].setAttribute("transform", shift(M.tipOf(h, deg)));
    }
    M.cupsAt(m.chain).forEach((c, i) => cups[i].forEach((el) => el.setAttribute("transform", `translate(${r2(c.at[0])} ${r2(c.at[1])}) rotate(${r2(c.tan - 90)})`)));
    let d = "";
    for (let s = ((m.chain % 5) + 5) % 5; s < M.CHAIN_LENGTH; s += 5) { const p = M.chainPoint(s).at; d += `M${r2(p[0])} ${r2(p[1])}h0`; }
    rollers.setAttribute("d", d);
    let b = "";
    const travel = -m.wheel * DEG * M.PULLEY[0];
    for (let s = travel % 9; s < total; s += 9) { const p = beltAt(s); b += `M${r2(p[0])} ${r2(p[1])}h0`; }
    marks.setAttribute("d", b);
    balls.forEach((ball, i) => ballEls[i].setAttribute("transform", shift(M.ballAt(ball, m.chain))));
  }

  // brazos: caen hacia su tope con un resorte amortiguado
  const armState = Array.from({ length: M.ARMS }, () => ({ v: 0 }));
  function settleArms(m, dt, calm) {
    for (let i = 0; i < M.ARMS; i++) {
      const target = M.armTarget(M.hingeOf(m.wheel, i)[2]);
      if (angles[i] === undefined || calm) { angles[i] = target; continue; }
      let diff = target - angles[i];
      diff = ((diff + 180) % 360 + 360) % 360 - 180;
      const s = armState[i];
      s.v += (diff * 140 - s.v * 14) * dt;
      angles[i] += s.v * dt;
    }
  }

  function step(dt) {
    warp += (warpTarget - warp) * (1 - Math.exp(-dt / 0.6));
    const speed = braked ? 0 : warp;
    const h = (dt * speed) / 2;
    for (let i = 0; i < 2; i++) {
      const c0 = M.machineAt(t).chain;
      t += h;
      const c1 = M.machineAt(t).chain;
      const before = balls.filter((b) => b.mode === "lift").length;
      M.stepBalls(balls, c0, c1, h);
      lifted += Math.max(0, balls.filter((b) => b.mode === "lift").length - before);
      runFor += h;
    }
  }

  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    step(dt);
    const m = M.machineAt(t);
    settleArms(m, dt * (braked ? 1 : warp), false);
    draw(m);
    frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible && !still.matches) { last = 0; frame = requestAnimationFrame(tick); } };
  const brake = () => { braked = !braked; stage.setAttribute("aria-pressed", String(braked)); run(); };
  stage.addEventListener("click", brake);
  stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); brake(); } });
  still.addEventListener("change", run);
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "80px 0px" }).observe(stage);
  const m0 = M.machineAt(t);
  settleArms(m0, 0, true);
  draw(m0);
}

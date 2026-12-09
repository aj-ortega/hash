// Vida del telurio: la página la recibe dentro de js/tierra.js, después de k, G, L y DATA.
const stage = document.querySelector(".tl-stage");
if (stage) {
  const svg = stage.querySelector("svg");
  const figure = stage.closest(".iso-figure");
  const readout = figure.querySelector("[data-readout]");
  const S = L.sky(DATA.P);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const paths = Object.fromEntries([...svg.querySelectorAll("[data-g]")].map((el) => [el.dataset.g, el]));
  const slots = { back: svg.querySelector('[data-slot="back"]'), front: svg.querySelector('[data-slot="front"]') };
  const units = {};
  for (const name of ["sun", "moon"]) {
    units[name] = svg.querySelector(`[data-unit="${name}"]`) || Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "g"), {});
    units[name].setAttribute("data-unit", name);
  }
  const gears = DATA.gears.map((g) => {
    const el = svg.querySelector(`[data-gear="${g.id}"]`);
    return { ...g, spins: [...el.querySelectorAll("[data-spin]")], blur: el.querySelector(".tl-blur"), teeth: [...el.querySelectorAll("[data-spin]")] };
  });
  const YEAR = 365.2422;
  const DAY = 86400000;
  const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const KEY_DATES = [[0, "equinoccio de marzo"], [93.73, "solsticio de junio"], [186.39, "equinoccio de septiembre"], [276.25, "solsticio de diciembre"]];
  const SEASONS = ["primavera en el norte", "verano en el norte", "otoño en el norte", "invierno en el norte"];

  let t = DATA.T_START, target = t, rate = 0;
  let touring = !still.matches, stop = 0, dwell = 0, leg = null;
  let frame = 0, last = 0, visible = false, idle = 0;
  const pad = (n) => String(n).padStart(2, "0");

  function say(c) {
    const date = new Date(L.EPOCH + t * DAY);
    const cycle = ((t % YEAR) + YEAR) % YEAR;
    const near = KEY_DATES.find(([d]) => Math.abs(cycle - d) < 1.2 || Math.abs(cycle - d - YEAR) < 1.2);
    const season = near ? near[1] : SEASONS[Math.floor(((c.sun % 1) + 1) % 1 * 4)];
    const phase = c.lit < 0.03 ? "Luna nueva" : c.lit > 0.97 ? "Luna llena" : `Luna ${Math.round(c.lit * 100)} % ${c.elong < 0.5 ? "creciente" : "menguante"}`;
    const hours = Math.floor(c.hours), minutes = Math.floor((c.hours - hours) * 60);
    const text = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()} · ${pad(hours)}:${pad(minutes)} UTC · ${season} · ${phase}`;
    const short = L.readoutOf(t, c);
    if (readout.textContent !== short) readout.textContent = short;
    stage.setAttribute("aria-valuenow", String(Math.round(cycle)));
    stage.setAttribute("aria-valuetext", text);
  }

  function draw(speed) {
    const f = L.globeFrame(t, S);
    paths.land.setAttribute("d", f.land);
    paths.grid.setAttribute("d", f.grid);
    paths.circles.setAttribute("d", f.circles);
    f.dusk.forEach((d, i) => paths[`dusk${i}`].setAttribute("d", d));
    f.glare.forEach((d, i) => paths[`glare${i}`].setAttribute("d", d));
    paths.terminator.setAttribute("d", f.terminator);
    paths.day.setAttribute("d", f.day);
    // a más de una vuelta por segundo el ojo ya no ve continentes: se funden como en un trompo
    const spin = Math.abs(speed) * 1.0027;
    const blur = Math.min(1, Math.max(0, (spin - 0.6) / 1.6));
    paths.land.style.opacity = String(1 - 0.85 * blur);
    paths.grid.style.opacity = String(1 - blur);

    const sun = L.sunFrame(t, S, DATA.sunPaths);
    const moon = L.moonFrame(t, S, DATA.moonPaths);
    units.sun.innerHTML = sun.svg;
    units.moon.innerHTML = moon.svg;
    const order = [["sun", sun.depth], ["moon", moon.depth]].sort((a, b) => a[1] - b[1]);
    for (const [name, depth] of order) {
      const slot = depth < DATA.centreDepth ? slots.back : slots.front;
      slot.appendChild(units[name]);
    }

    const drive = L.machine(t).drive;
    for (const g of gears) {
      const deg = ((360 * g.rate * drive + g.phase) % 360).toFixed(2);
      for (const el of g.spins) el.setAttribute("transform", `rotate(${deg})`);
      const turns = Math.abs(g.rate * speed * 1.0027);
      const b = Math.min(1, Math.max(0, (turns - 0.8) / 1.6));
      g.spins.forEach((el) => { el.style.opacity = el.classList.contains("tl-gear-side") ? "" : String(1 - b); });
      if (g.blur) g.blur.style.opacity = String(b * 0.5);
    }
    say(f.clock);
  }

  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
  function tourStep(dt) {
    if (leg) {
      leg.time += dt;
      const x = leg.time / leg.length;
      t = leg.from + (leg.to - leg.from) * ease(x);
      if (x >= 1) { leg = null; dwell = 0; }
      return;
    }
    dwell += dt;
    t += dt / 10; // 2,4 h por segundo: un día en 10 s
    if (dwell > 6) {
      const base = Math.floor((t - DATA.stops[0]) / YEAR) * YEAR;
      stop = (stop + 1) % 4;
      let to = base + DATA.stops[stop] + (stop === 0 ? YEAR : 0);
      while (to < t + 20) to += YEAR;
      leg = { from: t, to, time: 0, length: 3.2 };
    }
  }

  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    const before = t;
    if (touring) tourStep(dt);
    else if (still.matches) t = target;
    else {
      t += (target - t) * (1 - Math.exp(-dt / 0.45));
      if (Math.abs(target - t) < 1e-4) t = target;
    }
    rate += ((t - before) / dt - rate) * (1 - Math.exp(-dt / 0.12));
    draw(rate);
    const settled = !touring && t === target && Math.abs(rate) < 1e-3;
    frame = visible && !settled ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
  const steer = (next) => {
    if (touring) { touring = false; leg = null; }
    target = next;
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (still.matches) return;
      touring = true; dwell = 0;
      const cycle = ((t % YEAR) + YEAR) % YEAR;
      stop = KEY_DATES.reduce((best, [d], i) => (d <= cycle ? i : best), 0);
      run();
    }, 5000);
    if (still.matches) { t = target; rate = 0; draw(0); return; }
    run();
  };

  stage.addEventListener("pointermove", (event) => {
    const box = svg.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const start = Math.floor(t / YEAR) * YEAR;
    const hour = ((t % 1) + 1) % 1;
    steer(start + Math.min(364, Math.round(share * 364)) + hour);
  });
  stage.addEventListener("keydown", (event) => {
    const base = touring ? t : target;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1 / 24, ArrowDown: -1 / 24, PageUp: 30, PageDown: -30 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    steer(base + step);
  });
  still.addEventListener("change", () => { touring = !still.matches; run(); });
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  }, { rootMargin: "80px 0px" }).observe(stage);
  draw(0);
}

/**
 * Hash · Proceso en 4 pasos (scroll pinning + scroll scrubbing)
 *
 * .proceso es alta (≈420vh) y .proceso-pin se queda fijo con position: sticky.
 * El avance del scroll dentro de la sección se traduce a un tiempo del video,
 * hacia adelante o hacia atrás. El video está codificado con todos los cuadros
 * como keyframe (-g 1), así que cada seek es inmediato en ambas direcciones.
 *
 * Cada paso empieza a la mitad del remolino de cubos que destruye la escena
 * anterior y construye la siguiente (data-inicio en segundos).
 */

const section = document.getElementById('proceso');

if (section) {
  const video = section.querySelector('.proceso-video');
  const pasos = [...section.querySelectorAll('.paso')];
  const barras = [...section.querySelectorAll('.proceso-barra span')];
  const inicios = pasos.map((paso) => Number(paso.dataset.inicio) || 0);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // márgenes del scroll en los que el video se queda quieto al entrar y al salir
  const HOLD = 0.04;

  let duration = 0;
  let target = 0;
  let current = 0;
  let seeking = false;
  let frame = 0;
  let activo = -1;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function scrollProgress() {
    const rect = section.getBoundingClientRect();
    const recorrido = rect.height - window.innerHeight;
    return recorrido > 0 ? clamp(-rect.top / recorrido, 0, 1) : 0;
  }

  const timeFromProgress = (p) => clamp((p - HOLD) / (1 - 2 * HOLD), 0, 1) * duration;
  const progressFromTime = (t) => HOLD + (t / duration) * (1 - 2 * HOLD);

  function pasoEn(t) {
    let i = 0;
    while (i + 1 < inicios.length && t >= inicios[i + 1]) i += 1;
    return i;
  }

  function pintar(t) {
    const i = pasoEn(t);
    if (i !== activo) {
      activo = i;
      pasos.forEach((paso, n) => {
        paso.classList.toggle('is-activo', n === i);
        paso.querySelector('.paso-boton').setAttribute('aria-current', n === i ? 'step' : 'false');
      });
    }
    barras.forEach((barra, n) => {
      const fin = inicios[n + 1] ?? duration;
      barra.style.setProperty('--f', clamp((t - inicios[n]) / (fin - inicios[n]), 0, 1).toFixed(3));
    });
  }

  function tick() {
    frame = 0;
    const k = reducedMotion.matches ? 1 : 0.2;
    current += (target - current) * k;
    if (Math.abs(target - current) < 0.005) current = target;

    // un solo seek a la vez: el siguiente sale cuando el video avisa 'seeked'
    if (!seeking && Math.abs(video.currentTime - current) > 0.001) {
      seeking = true;
      video.currentTime = current;
    }
    pintar(current);

    if (current !== target || seeking) frame = requestAnimationFrame(tick);
  }

  function onScroll() {
    if (!duration) return;
    target = timeFromProgress(scrollProgress());
    if (!frame) frame = requestAnimationFrame(tick);
  }

  video.addEventListener('seeked', () => {
    seeking = false;
    if (!frame) frame = requestAnimationFrame(tick);
  });

  function iniciar() {
    duration = video.duration || 0;
    if (!duration) return;
    target = current = timeFromProgress(scrollProgress());
    video.currentTime = current;
    pintar(current);
  }

  video.addEventListener('loadedmetadata', iniciar);
  if (video.readyState >= 1) iniciar();

  // iOS no pinta cuadros tras un seek hasta que el video se reprodujo una vez
  const desbloquear = () => {
    video.play().then(() => video.pause()).catch(() => {});
    window.removeEventListener('touchstart', desbloquear);
  };
  window.addEventListener('touchstart', desbloquear, { passive: true });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  // clic en un paso: baja hasta el punto del scroll donde arranca ese paso
  pasos.forEach((paso, n) => {
    paso.querySelector('.paso-boton').addEventListener('click', () => {
      if (!duration) return;
      const recorrido = section.offsetHeight - window.innerHeight;
      const top = section.getBoundingClientRect().top + window.scrollY;
      const t = n === 0 ? 0 : inicios[n] + 1.8; // cuando el remolino ya armó la escena
      window.scrollTo({
        top: top + progressFromTime(t) * recorrido,
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    });
  });
}

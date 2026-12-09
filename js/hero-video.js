/**
 * Hash · Video principal del Hero ("Mi negocio → tienda en línea")
 *
 * Arquitectura de doble buffer (slot A + slot B) sin cortes ni tirones de seek:
 * 1. Sincroniza el arranque con el final de la animación inicial del logo (data-intro),
 *    para que el espectador vea desde el segundo 0 cómo abre y se transforma "Mi negocio".
 * 2. Reproduce una sola vez el tramo de transformación (intro, 0 → 16.53 s) mientras
 *    pre-decodifica en segundo plano el cuadro 0 del clip de loop continuo (4.97 s).
 * 3. Al terminar el intro, alterna entre los dos <video> pre-posicionados en t = 0:
 *    el cambio ocurre entre dos fotogramas consecutivos idénticos sin hacer seek en
 *    el video visible (0 ms de pausa o parpadeo entre repeticiones).
 * 4. Si el usuario cambia entre modo claro y oscuro, carga y posiciona el nuevo tema
 *    en el buffer oculto antes de mostrarlo para evitar destellos en blanco/negro.
 */

const stage = document.getElementById('hero-video-stage');

if (stage) {
  const root = document.documentElement;
  const slotA = document.getElementById('hero-video-a');
  const slotB = document.getElementById('hero-video-b');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const SOURCES = {
    claro: {
      intro: stage.dataset.claroIntro,
      loop: stage.dataset.claroLoop,
    },
    oscuro: {
      intro: stage.dataset.oscuroIntro,
      loop: stage.dataset.oscuroLoop,
    },
  };

  let currentTheme = root.dataset.theme === 'oscuro' ? 'oscuro' : 'claro';
  let phase = 'intro'; // 'intro' | 'loop'
  let frontSlot = slotA;
  let backSlot = slotB;
  let hasStarted = false;
  let isInViewport = true;
  let isSwapping = false;
  let themeSwapToken = 0;

  function getSources(theme = currentTheme) {
    return SOURCES[theme] || SOURCES.claro;
  }

  function setFront(nextFront) {
    const nextBack = nextFront === slotA ? slotB : slotA;
    nextFront.classList.add('is-front');
    nextBack.classList.remove('is-front');
    frontSlot = nextFront;
    backSlot = nextBack;
  }

  function loadSlot(video, src, startTime = 0) {
    return new Promise((resolve) => {
      if (!video || !src) {
        resolve();
        return;
      }

      const currentAttr = video.getAttribute('data-loaded-src');
      if (currentAttr === src && video.readyState >= 2) {
        if (Math.abs(video.currentTime - startTime) > 0.02) {
          const onSeeked = () => resolve();
          video.addEventListener('seeked', onSeeked, { once: true });
          try {
            video.currentTime = startTime;
          } catch {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          }
        } else {
          resolve();
        }
        return;
      }

      const cleanup = () => {
        video.removeEventListener('loadeddata', onLoaded);
        video.removeEventListener('error', onError);
      };

      const onError = () => {
        cleanup();
        resolve();
      };

      const onLoaded = () => {
        cleanup();
        video.setAttribute('data-ready', 'true');
        if (startTime > 0.02) {
          const onSeeked = () => resolve();
          video.addEventListener('seeked', onSeeked, { once: true });
          try {
            video.currentTime = startTime;
          } catch {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          }
        } else {
          resolve();
        }
      };

      video.removeAttribute('data-ready');
      video.addEventListener('loadeddata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.setAttribute('data-loaded-src', src);
      video.src = src;
      video.load();
    });
  }

  function armRelayWatcher(video) {
    if (!video) return;

    const triggerRelay = () => {
      if (video !== frontSlot || isSwapping || reducedMotion.matches) return;
      relayToBackSlot();
    };

    if (typeof video.requestVideoFrameCallback === 'function') {
      const checkFrame = (_now, meta) => {
        if (video !== frontSlot) return;
        const dur = video.duration;
        if (Number.isFinite(dur) && dur > 0 && meta.mediaTime >= dur - 0.045) {
          triggerRelay();
          return;
        }
        video.requestVideoFrameCallback(checkFrame);
      };
      video.requestVideoFrameCallback(checkFrame);
    }

    video.onended = triggerRelay;
    video.ontimeupdate = () => {
      if (video !== frontSlot) return;
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0 && video.currentTime >= dur - 0.045) {
        triggerRelay();
      }
    };
  }

  async function relayToBackSlot() {
    if (isSwapping) return;
    isSwapping = true;

    const incoming = backSlot;
    const outgoing = frontSlot;
    const { loop: loopSrc } = getSources();

    phase = 'loop';

    // Asegura que el slot entrante tenga el loop cargado en t = 0
    if (incoming.getAttribute('data-loaded-src') !== loopSrc) {
      await loadSlot(incoming, loopSrc, 0);
    } else if (incoming.currentTime > 0.05) {
      try {
        incoming.currentTime = 0;
      } catch {}
    }

    if (isInViewport && !document.hidden && !reducedMotion.matches) {
      await incoming.play().catch(() => {});
    }

    setFront(incoming);
    armRelayWatcher(incoming);

    // Prepara el slot saliente en segundo plano en t = 0 del loop para el siguiente relevo
    window.setTimeout(async () => {
      outgoing.onended = null;
      outgoing.ontimeupdate = null;
      outgoing.pause();
      await loadSlot(outgoing, getSources().loop, 0);
      isSwapping = false;
    }, 90);
  }

  async function syncPlaybackState() {
    if (!hasStarted) return;
    if (reducedMotion.matches) {
      frontSlot.pause();
      backSlot.pause();
      return;
    }

    if (isInViewport && !document.hidden) {
      await frontSlot.play().catch(() => {});
      armRelayWatcher(frontSlot);
    } else {
      frontSlot.pause();
    }
  }

  async function startHeroSequence() {
    if (hasStarted) return;
    hasStarted = true;

    const { intro: introSrc, loop: loopSrc } = getSources();

    if (reducedMotion.matches) {
      phase = 'loop';
      await loadSlot(frontSlot, loopSrc, 0);
      setFront(frontSlot);
      return;
    }

    await loadSlot(frontSlot, introSrc, 0);
    setFront(frontSlot);
    // Pre-carga el loop en el buffer secundario mientras corre el intro
    loadSlot(backSlot, loopSrc, 0);

    await syncPlaybackState();
  }

  async function handleThemeChange() {
    const nextTheme = root.dataset.theme === 'oscuro' ? 'oscuro' : 'claro';
    if (nextTheme === currentTheme) return;
    currentTheme = nextTheme;

    const token = ++themeSwapToken;
    const { intro: introSrc, loop: loopSrc } = getSources(nextTheme);

    // Si aún no arranca (durante la intro del logo), solo actualiza la fuente en espera
    if (!hasStarted) {
      const targetSrc = reducedMotion.matches ? loopSrc : introSrc;
      await loadSlot(frontSlot, targetSrc, 0);
      if (!reducedMotion.matches) {
        loadSlot(backSlot, loopSrc, 0);
      }
      return;
    }

    const activeSrc = phase === 'intro' ? introSrc : loopSrc;
    const resumeTime = frontSlot.currentTime || 0;
    const staging = backSlot;
    const previous = frontSlot;

    isSwapping = true;
    await loadSlot(staging, activeSrc, resumeTime);
    if (token !== themeSwapToken) return;

    if (isInViewport && !document.hidden && !reducedMotion.matches) {
      // Compensa el pequeño tiempo de carga para mantener continuidad de movimiento
      const syncedTime = previous.paused ? resumeTime : previous.currentTime || resumeTime;
      if (Math.abs(staging.currentTime - syncedTime) > 0.08) {
        try {
          staging.currentTime = syncedTime;
        } catch {}
      }
      await staging.play().catch(() => {});
    }

    setFront(staging);
    armRelayWatcher(staging);

    window.setTimeout(async () => {
      if (token !== themeSwapToken) return;
      previous.onended = null;
      previous.ontimeupdate = null;
      previous.pause();
      await loadSlot(previous, loopSrc, 0);
      isSwapping = false;
    }, 90);
  }

  // Pre-carga el fotograma 0 desde ya para que la tienda esté pintada cuando se revele el hero
  const initialSources = getSources();
  setFront(slotA);
  loadSlot(slotA, reducedMotion.matches ? initialSources.loop : initialSources.intro, 0);
  if (!reducedMotion.matches) {
    loadSlot(slotB, initialSources.loop, 0);
  }

  // Arranca justo cuando el hero comienza a revelarse tras el vuelo del logo
  const heroEl = document.querySelector('.hero');
  const checkIntroReady = () => {
    const introState = root.dataset.intro;
    if (
      introState === 'complete' ||
      heroEl?.classList.contains('is-revealing')
    ) {
      startHeroSequence();
      return true;
    }
    return false;
  };

  if (!checkIntroReady()) {
    const introObserver = new MutationObserver(() => {
      if (checkIntroReady()) {
        introObserver.disconnect();
      }
    });
    introObserver.observe(root, { attributes: true, attributeFilter: ['data-intro'] });
    if (heroEl) {
      introObserver.observe(heroEl, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // Observa cambios de tema claro / oscuro
  new MutationObserver(handleThemeChange).observe(root, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // Pausa fuera de pantalla o en pestaña oculta para ahorrar batería y GPU
  new IntersectionObserver(
    (entries) => {
      isInViewport = entries[entries.length - 1].isIntersecting;
      syncPlaybackState();
    },
    { rootMargin: '100px 0px' }
  ).observe(stage);

  document.addEventListener('visibilitychange', syncPlaybackState);
  reducedMotion.addEventListener('change', async () => {
    if (reducedMotion.matches) {
      phase = 'loop';
      frontSlot.pause();
      backSlot.pause();
      await loadSlot(frontSlot, getSources().loop, 0);
    } else {
      syncPlaybackState();
    }
  });
}

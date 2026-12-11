/**
 * Hash · Scrollytelling del proceso con reproducción continua y loop por paso
 *
 * Arquitectura de doble buffer (`slotA` + `slotB`) sin cortes ni congelamientos:
 * 1. Cada uno de los 4 pasos cuenta con su propio clip de entrada/transición (`intro`)
 *    y su propio clip de bucle continuo (`loop`), tanto en modo claro (`#F1F3F6`) como
 *    en modo oscuro (`#000000`).
 * 2. Al entrar en un paso, el video reproduce su animación completa y pasa mediante
 *    relevo de 0 ms al `loop` de esa etapa, permaneciendo siempre en movimiento vivo
 *    (nunca se queda pausado mientras el usuario lee).
 * 3. Cuando el usuario decide avanzar o retroceder haciendo scroll nativo (o pulsando
 *    `01–04`), el segundo buffer arranca en movimiento la transición de cubos del
 *    nuevo paso y funde suavemente sin cortar en seco la escena saliente.
 */

const section = document.getElementById('proceso');

if (section) {
  const root = document.documentElement;
  const visor = section.querySelector('.proceso-visor');
  const escena = document.getElementById('proceso-escena');
  const slotA = document.getElementById('proceso-video-a');
  const slotB = document.getElementById('proceso-video-b');
  const pasos = [...section.querySelectorAll('.paso')];
  const botonesIndice = [...section.querySelectorAll('[data-ir-paso]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileQuery = window.matchMedia('(max-width: 900px)');

  if (escena && slotA && slotB && pasos.length) {
    const baseUrl = escena.dataset.base || '/assets/videos/proceso-paso';
    const posters = {
      claro: escena.dataset.posterClaro || '',
      oscuro: escena.dataset.posterOscuro || '',
    };
    const saltos = pasos.map((el) => Number(el.dataset.salto || 0));

    let currentTheme = root.dataset.theme === 'oscuro' ? 'oscuro' : 'claro';
    let frontSlot = slotA;
    let backSlot = slotB;

    let pasoActivo = 0;       // Paso actualmente centrado en el scroll
    let renderedStep = -1;    // Paso cuya animación está activa en el reproductor
    let phase = 'intro';      // 'intro' | 'loop'
    let hasStarted = false;
    let isInViewport = false;
    let isSwapping = false;
    let transitionToken = 0;
    let scrollSettleTimer = 0;

    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

    function clipUrl(stepIndex, kind, theme = currentTheme) {
      return `${baseUrl}-${stepIndex + 1}-${kind}-${theme}.mp4`;
    }

    function applyPosters(theme = currentTheme) {
      const poster = posters[theme] || posters.claro;
      if (!poster) return;
      if (slotA.getAttribute('poster') !== poster) slotA.setAttribute('poster', poster);
      if (slotB.getAttribute('poster') !== poster) slotB.setAttribute('poster', poster);
    }

    function setFront(nextFront) {
      const nextBack = nextFront === slotA ? slotB : slotA;
      nextFront.classList.remove('is-staging', 'is-fading-in');
      nextBack.classList.remove('is-staging', 'is-fading-in');
      nextFront.classList.add('is-front');
      nextBack.classList.remove('is-front');
      frontSlot = nextFront;
      backSlot = nextBack;
    }

    function wait(ms) {
      return new Promise((resolve) => {
        window.setTimeout(resolve, ms);
      });
    }

    function loadSlot(video, src, startTime = 0) {
      return new Promise((resolve) => {
        if (!video || !src) {
          resolve();
          return;
        }

        const loadedSrc = video.getAttribute('data-loaded-src');
        if (loadedSrc === src && video.readyState >= 2) {
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration - 0.05 : 99;
          const target = clamp(startTime, 0, Math.max(0, dur));
          if (Math.abs(video.currentTime - target) > 0.03) {
            const timer = window.setTimeout(resolve, 180);
            video.addEventListener(
              'seeked',
              () => {
                window.clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
            try {
              video.currentTime = target;
            } catch {
              window.clearTimeout(timer);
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
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration - 0.05 : 99;
          const target = clamp(startTime, 0, Math.max(0, dur));
          if (target > 0.03) {
            const timer = window.setTimeout(resolve, 200);
            video.addEventListener(
              'seeked',
              () => {
                window.clearTimeout(timer);
                resolve();
              },
              { once: true }
            );
            try {
              video.currentTime = target;
            } catch {
              window.clearTimeout(timer);
              resolve();
            }
          } else {
            resolve();
          }
        };

        video.onended = null;
        video.ontimeupdate = null;
        video.removeAttribute('data-ready');
        video.addEventListener('loadeddata', onLoaded, { once: true });
        video.addEventListener('error', onError, { once: true });
        video.setAttribute('data-loaded-src', src);
        video.preload = 'auto';
        video.src = src;
        video.load();
      });
    }

    function armRelayWatcher(video, stepIndex) {
      if (!video) return;

      const triggerRelay = () => {
        if (
          video !== frontSlot ||
          stepIndex !== renderedStep ||
          isSwapping ||
          reducedMotion.matches
        ) {
          return;
        }
        relayToStepLoop(stepIndex);
      };

      if (typeof video.requestVideoFrameCallback === 'function') {
        const checkFrame = (_now, meta) => {
          if (video !== frontSlot || stepIndex !== renderedStep) return;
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
        if (video !== frontSlot || stepIndex !== renderedStep) return;
        const dur = video.duration;
        if (Number.isFinite(dur) && dur > 0 && video.currentTime >= dur - 0.045) {
          triggerRelay();
        }
      };
    }

    async function relayToStepLoop(stepIndex) {
      if (isSwapping || stepIndex !== renderedStep) return;
      isSwapping = true;

      const token = transitionToken;
      const incoming = backSlot;
      const outgoing = frontSlot;
      const loopSrc = clipUrl(stepIndex, 'loop', currentTheme);

      phase = 'loop';

      if (incoming.getAttribute('data-loaded-src') !== loopSrc) {
        await loadSlot(incoming, loopSrc, 0);
      } else if (incoming.currentTime > 0.05) {
        try {
          incoming.currentTime = 0;
        } catch {}
      }

      if (token !== transitionToken) {
        isSwapping = false;
        return;
      }

      incoming.defaultPlaybackRate = 1.0;
      incoming.playbackRate = 1.0;

      if (isInViewport && !document.hidden && !reducedMotion.matches) {
        await incoming.play().catch(() => {});
      }

      if (token !== transitionToken) {
        isSwapping = false;
        return;
      }

      setFront(incoming);
      armRelayWatcher(incoming, stepIndex);

      window.setTimeout(async () => {
        if (token !== transitionToken) return;
        outgoing.onended = null;
        outgoing.ontimeupdate = null;
        outgoing.pause();
        await loadSlot(outgoing, clipUrl(stepIndex, 'loop', currentTheme), 0);
        if (token === transitionToken) {
          isSwapping = false;
        }
      }, 75);
    }

    async function transitionToStep(nextStep) {
      if (nextStep < 0 || nextStep >= pasos.length) return;
      if (hasStarted && nextStep === renderedStep) return;

      const token = ++transitionToken;
      hasStarted = true;
      isSwapping = true;

      slotA.classList.remove('is-staging', 'is-fading-in');
      slotB.classList.remove('is-staging', 'is-fading-in');

      const fromStep = renderedStep;
      const isFirst = fromStep === -1;
      const isSequentialForward = !isFirst && nextStep === fromStep + 1;

      const staging = backSlot;
      const outgoing = frontSlot;

      if (reducedMotion.matches) {
        const loopSrc = clipUrl(nextStep, 'loop', currentTheme);
        await loadSlot(staging, loopSrc, 0);
        if (token !== transitionToken) return;
        staging.pause();
        renderedStep = nextStep;
        phase = 'loop';
        setFront(staging);
        outgoing.pause();
        isSwapping = false;
        return;
      }

      const introSrc = clipUrl(nextStep, 'intro', currentTheme);
      const loopSrc = clipUrl(nextStep, 'loop', currentTheme);

      const startOffset = isFirst
        ? nextStep === 0
          ? 0
          : saltos[nextStep]
        : isSequentialForward
          ? 0
          : saltos[nextStep];

      const introSpeed = nextStep === 0 && startOffset === 0 ? 1.05 : 1.18;
      const fadeMs = isFirst ? 0 : isSequentialForward ? 180 : 280;

      await loadSlot(staging, introSrc, startOffset);
      if (token !== transitionToken) return;

      staging.defaultPlaybackRate = introSpeed;
      staging.playbackRate = introSpeed;

      if (isInViewport && !document.hidden) {
        await staging.play().catch(() => {});
      }
      if (token !== transitionToken) return;

      if (fadeMs > 0) {
        staging.style.setProperty('--fade-ms', `${fadeMs}ms`);
        staging.classList.add('is-staging');
        void staging.offsetWidth;
        staging.classList.add('is-fading-in');
        await wait(fadeMs + 25);
        if (token !== transitionToken) return;
      }

      renderedStep = nextStep;
      phase = 'intro';
      setFront(staging);
      armRelayWatcher(staging, nextStep);

      outgoing.onended = null;
      outgoing.ontimeupdate = null;
      outgoing.pause();

      await loadSlot(outgoing, loopSrc, 0);
      if (token === transitionToken) {
        isSwapping = false;
      }
    }

    async function syncPlaybackState() {
      if (!hasStarted || renderedStep < 0) return;
      if (reducedMotion.matches) {
        frontSlot.pause();
        backSlot.pause();
        return;
      }

      if (isInViewport && !document.hidden) {
        if (frontSlot.paused) {
          await frontSlot.play().catch(() => {});
        }
        armRelayWatcher(frontSlot, renderedStep);
      } else {
        frontSlot.pause();
      }
    }

    async function handleThemeChange() {
      const nextTheme = root.dataset.theme === 'oscuro' ? 'oscuro' : 'claro';
      if (nextTheme === currentTheme) return;
      currentTheme = nextTheme;
      applyPosters(nextTheme);

      if (!hasStarted || renderedStep < 0) return;

      const token = ++transitionToken;
      isSwapping = true;

      slotA.classList.remove('is-staging', 'is-fading-in');
      slotB.classList.remove('is-staging', 'is-fading-in');

      const stepIdx = renderedStep;
      const activeKind = reducedMotion.matches ? 'loop' : phase;
      const activeSrc = clipUrl(stepIdx, activeKind, nextTheme);
      const loopSrc = clipUrl(stepIdx, 'loop', nextTheme);
      const resumeAt = reducedMotion.matches ? 0 : frontSlot.currentTime || 0;
      const activeRate = frontSlot.playbackRate || 1.0;

      const staging = backSlot;
      const outgoing = frontSlot;

      await loadSlot(staging, activeSrc, resumeAt);
      if (token !== transitionToken) return;

      staging.defaultPlaybackRate = activeRate;
      staging.playbackRate = activeRate;

      if (isInViewport && !document.hidden && !reducedMotion.matches) {
        const synced = outgoing.paused ? resumeAt : outgoing.currentTime || resumeAt;
        if (Math.abs(staging.currentTime - synced) > 0.08) {
          try {
            staging.currentTime = synced;
          } catch {}
        }
        await staging.play().catch(() => {});
      }
      if (token !== transitionToken) return;

      setFront(staging);
      if (!reducedMotion.matches) {
        armRelayWatcher(staging, stepIdx);
      }

      outgoing.onended = null;
      outgoing.ontimeupdate = null;
      outgoing.pause();

      if (!reducedMotion.matches) {
        await loadSlot(outgoing, loopSrc, 0);
      }
      if (token === transitionToken) {
        isSwapping = false;
      }
    }

    function updateActiveUI(index, progress) {
      pasos.forEach((el, i) => {
        el.classList.toggle('is-activo', i === index);
        el.classList.toggle('is-completado', i < index);
      });
      botonesIndice.forEach((btn, i) => {
        const active = i === index;
        btn.classList.toggle('is-activo', active);
        if (active) {
          btn.setAttribute('aria-current', 'step');
        } else {
          btn.removeAttribute('aria-current');
        }
      });
      section.style.setProperty('--proceso-progreso', progress.toFixed(4));
    }

    function computeScrollStep() {
      const vh = window.innerHeight || 800;
      let anchorY = vh * 0.52;

      if (mobileQuery.matches && visor) {
        const visorRect = visor.getBoundingClientRect();
        const freeSpace = Math.max(180, vh - Math.max(0, visorRect.bottom));
        anchorY = Math.max(0, visorRect.bottom) + freeSpace * 0.44;
      }

      const centers = pasos.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + Math.min(r.height * 0.45, 140);
      });

      let nearest = 0;
      let minDist = Infinity;
      for (let i = 0; i < centers.length; i += 1) {
        const d = Math.abs(centers[i] - anchorY);
        if (d < minDist) {
          minDist = d;
          nearest = i;
        }
      }

      const lastIdx = centers.length - 1;
      let progress = 0;
      if (centers[0] >= anchorY) {
        progress = 0;
      } else if (centers[lastIdx] <= anchorY) {
        progress = 1;
      } else {
        for (let i = 0; i < lastIdx; i += 1) {
          if (anchorY >= centers[i] && anchorY <= centers[i + 1]) {
            const span = Math.max(1, centers[i + 1] - centers[i]);
            progress = (i + clamp((anchorY - centers[i]) / span, 0, 1)) / lastIdx;
            break;
          }
        }
      }

      return { nearest, progress };
    }

    function scheduleStepVideo(targetStep, immediate = false) {
      if (scrollSettleTimer) {
        window.clearTimeout(scrollSettleTimer);
        scrollSettleTimer = 0;
      }

      if (!isInViewport && !hasStarted) return;

      if (immediate) {
        transitionToStep(targetStep);
      } else {
        scrollSettleTimer = window.setTimeout(() => {
          scrollSettleTimer = 0;
          transitionToStep(targetStep);
        }, 80);
      }
    }

    function onScrollOrResize() {
      const { nearest, progress } = computeScrollStep();
      const stepChanged = nearest !== pasoActivo;
      pasoActivo = nearest;
      updateActiveUI(nearest, progress);

      if (stepChanged && (hasStarted || isInViewport)) {
        scheduleStepVideo(nearest, false);
      }
    }

    function scrollToStep(index) {
      const targetEl = pasos[index];
      if (!targetEl) return;

      const vh = window.innerHeight || 800;
      let anchorY = vh * 0.52;
      if (mobileQuery.matches && visor) {
        const visorRect = visor.getBoundingClientRect();
        const freeSpace = Math.max(180, vh - Math.max(0, visorRect.bottom));
        anchorY = Math.max(0, visorRect.bottom) + freeSpace * 0.44;
      }

      const r = targetEl.getBoundingClientRect();
      const targetCenter = r.top + Math.min(r.height * 0.45, 140);
      const destY = window.scrollY + (targetCenter - anchorY);

      pasoActivo = index;
      updateActiveUI(index, pasos.length > 1 ? index / (pasos.length - 1) : 0);
      scheduleStepVideo(index, true);

      window.scrollTo({
        top: Math.max(0, destY),
        behavior: reducedMotion.matches ? 'auto' : 'smooth',
      });
    }

    botonesIndice.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.irPaso);
        if (Number.isInteger(idx)) scrollToStep(idx);
      });
    });

    pasos.forEach((el, idx) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        if (idx !== pasoActivo) scrollToStep(idx);
      });
    });

    applyPosters(currentTheme);
    setFront(slotA);
    const initial = computeScrollStep();
    pasoActivo = initial.nearest;
    updateActiveUI(initial.nearest, initial.progress);

    const maybeWarmup = () => {
      if (root.dataset.intro === 'complete' && !hasStarted) {
        transitionToStep(pasoActivo);
        return true;
      }
      return false;
    };

    if (!maybeWarmup()) {
      const introObs = new MutationObserver(() => {
        if (maybeWarmup()) introObs.disconnect();
      });
      introObs.observe(root, { attributes: true, attributeFilter: ['data-intro'] });
    }

    new IntersectionObserver(
      ([entry]) => {
        isInViewport = entry.isIntersecting;
        if (isInViewport && !hasStarted) {
          transitionToStep(pasoActivo);
        } else {
          syncPlaybackState();
        }
      },
      { rootMargin: '300px 0px' }
    ).observe(section);

    new MutationObserver(handleThemeChange).observe(root, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    document.addEventListener('visibilitychange', syncPlaybackState);
    reducedMotion.addEventListener('change', () => {
      if (hasStarted) {
        const current = pasoActivo;
        renderedStep = -1;
        transitionToStep(current);
      }
    });
  }
}

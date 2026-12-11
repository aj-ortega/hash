/**
 * Hash · Orquestación de primera impresión
 *
 * 1. Reproduce el video horizontal del tema activo (fondo #FFFFFF en claro,
 *    fondo #000000 en oscuro, 1080p60 a 1.5x) hasta el fotograma exacto donde
 *    termina el morph hacia el logo horizontal (~5.04 s).
 * 2. Empata con precisión sub-píxel el SVG vectorial original sobre el último
 *    fotograma del video y libera el decodificador de video.
 * 3. Traslada el SVG mediante compositor GPU (translate3d + scale hacia abajo,
 *    sin repintados ni pérdida de nitidez) hasta la esquina superior izquierda
 *    del navbar, revelando los enlaces de navegación.
 */

const INTRO_SPEED = 1.5;
const SETTLE_TIME_SECONDS = 5.04;
const HANDOFF_FADE_MS = Math.round(110 / INTRO_SPEED);
const FLIGHT_DURATION_MS = Math.round(820 / INTRO_SPEED);
const NAV_REVEAL_DELAY_MS = Math.round(320 / INTRO_SPEED);
const FLIGHT_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Proporción geométrica medida entre la caja SVG (viewBox="75 34 2836 1012")
 * y el fotograma final 1920x1080 de HASH morph fondo negro 1080p.mp4.
 */
const LOGO_BOX_IN_VIDEO = Object.freeze({
  x: 276.48 / 1920,
  y: 293.57 / 1080,
  w: 1368.01 / 1920,
  h: 488.16 / 1080,
});

const root = document.documentElement;
const introStage = document.getElementById('intro-stage');
const introFrame = document.getElementById('intro-frame');
const introVideo = document.getElementById('intro-video');
const flightLogo = document.getElementById('intro-flight-logo');
const navbarLogo = document.getElementById('navbar-logo');
const siteNav = document.getElementById('site-nav');
const heroSection = document.querySelector('.hero');
const heroCta = document.querySelector('.hero-cta-wrap');
const navToggle = document.getElementById('nav-toggle');
const navList = document.getElementById('nav-list');

let hasStartedFlight = false;
let isComplete = false;
let activeAnimation = null;

function setupNavInteractions() {
  const navLinks = [...document.querySelectorAll('.nav-link')];

  const setCurrentNav = (href) => {
    navLinks.forEach((item) => {
      const match = item.getAttribute('href') === href;
      item.classList.toggle('is-current', match);
      if (match) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  };

  document.querySelectorAll('[data-nav-noop]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const href = link.getAttribute('href') || '';
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (navToggle && navList?.classList.contains('is-open')) {
        closeMobileMenu();
      }

      if (href === '#') {
        setCurrentNav('#');
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        return;
      }

      const target =
        href.startsWith('#') && href.length > 1
          ? document.querySelector(href)
          : null;

      if (target) {
        if (navLinks.some((item) => item.getAttribute('href') === href)) {
          setCurrentNav(href);
        }
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  // Evita navegar a URLs marcador como [URL_LINKEDIN], [WHATSAPP] o [CORREO] en vista local
  document.querySelectorAll('a[href*="["]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const contacto = document.getElementById('contacto');
      if (contacto && !contacto.contains(link)) {
        contacto.focus({ preventScroll: true });
        contacto.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  // Sincroniza el enlace activo en el navbar según la sección en lectura
  const observedTargets = [
    { el: document.querySelector('.hero'), href: '#' },
    { el: document.getElementById('casos'), href: '#casos' },
    { el: document.getElementById('nosotros'), href: '#nosotros' },
    { el: document.getElementById('contacto'), href: '#contacto' },
  ].filter((item) => item.el);

  // solo en el inicio: en /nosotros el enlace activo es fijo
  if (heroSection && observedTargets.length && 'IntersectionObserver' in window) {
    const visibleRatios = new Map();
    const navObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let best = null;
        let bestRatio = 0;
        for (const item of observedTargets) {
          const ratio = visibleRatios.get(item.el) || 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            best = item;
          }
        }
        if (best) setCurrentNav(best.href);
      },
      { threshold: [0.15, 0.35, 0.6] }
    );
    observedTargets.forEach((item) => navObserver.observe(item.el));
  }

  if (navToggle && navList) {
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      navList.classList.toggle('is-open', !expanded);
    });

    document.addEventListener('click', (event) => {
      if (
        navList.classList.contains('is-open') &&
        !siteNav.contains(event.target)
      ) {
        closeMobileMenu();
      }
    });
  }
}

function closeMobileMenu() {
  if (!navToggle || !navList) return;
  navToggle.setAttribute('aria-expanded', 'false');
  navList.classList.remove('is-open');
}

function releaseVideoResources() {
  if (!introVideo) return;
  try {
    introVideo.pause();
    introVideo.removeAttribute('src');
    introVideo.load();
  } catch {
    // Ignorar en caso de desmontaje previo
  }
}

function finishIntro() {
  if (isComplete) return;
  isComplete = true;

  root.dataset.intro = 'complete';
  siteNav?.classList.remove('is-revealing');
  heroSection?.classList.remove('is-revealing');
  heroCta?.classList.remove('is-revealing');

  if (introStage) {
    introStage.hidden = true;
  }

  if (activeAnimation) {
    activeAnimation.cancel();
    activeAnimation = null;
  }

  releaseVideoResources();
}

function placeFlightLogoOverVideo() {
  const frameRect = introFrame.getBoundingClientRect();
  const startRect = {
    left: frameRect.left + frameRect.width * LOGO_BOX_IN_VIDEO.x,
    top: frameRect.top + frameRect.height * LOGO_BOX_IN_VIDEO.y,
    width: frameRect.width * LOGO_BOX_IN_VIDEO.w,
    height: frameRect.height * LOGO_BOX_IN_VIDEO.h,
  };

  flightLogo.style.left = `${startRect.left}px`;
  flightLogo.style.top = `${startRect.top}px`;
  flightLogo.style.width = `${startRect.width}px`;
  flightLogo.style.height = `${startRect.height}px`;
  flightLogo.style.transform = 'translate3d(0, 0, 0) scale(1)';

  return startRect;
}

async function transitionLogoToNavbar({ skipCrossfade = false } = {}) {
  if (hasStartedFlight || isComplete) return;
  hasStartedFlight = true;
  root.dataset.intro = 'flying';

  const startRect = placeFlightLogoOverVideo();

  if (skipCrossfade) {
    flightLogo.style.opacity = '1';
    if (introVideo) introVideo.style.opacity = '0';
  } else {
    const handoff = flightLogo.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: HANDOFF_FADE_MS, easing: 'linear', fill: 'forwards' }
    );
    await handoff.finished.catch(() => {});
    flightLogo.style.opacity = '1';
    handoff.cancel();
    if (introVideo) {
      introVideo.style.opacity = '0';
      introVideo.pause();
    }
  }

  // Libera el fondo del escenario para fundirse suavemente con el lienzo del tema activo
  introStage.classList.add('is-released');

  const targetRect = navbarLogo.getBoundingClientRect();
  const dx = targetRect.left - startRect.left;
  const dy = targetRect.top - startRect.top;
  const scale = targetRect.width / startRect.width;

  const navRevealTimer = window.setTimeout(() => {
    siteNav?.classList.add('is-revealing');
    heroSection?.classList.add('is-revealing');
    heroCta?.classList.add('is-revealing');
  }, NAV_REVEAL_DELAY_MS);

  activeAnimation = flightLogo.animate(
    [
      { transform: 'translate3d(0px, 0px, 0) scale(1)' },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scale})` },
    ],
    {
      duration: FLIGHT_DURATION_MS,
      easing: FLIGHT_EASING,
      fill: 'forwards',
    }
  );

  try {
    await activeAnimation.finished;
  } catch {
    // Cancelado por resize o tecla Escape
  } finally {
    window.clearTimeout(navRevealTimer);
    finishIntro();
  }
}

function monitorVideoProgress() {
  if (typeof introVideo.requestVideoFrameCallback === 'function') {
    const onFrame = (_now, metadata) => {
      if (hasStartedFlight || isComplete) return;
      if (metadata.mediaTime >= SETTLE_TIME_SECONDS) {
        transitionLogoToNavbar();
        return;
      }
      introVideo.requestVideoFrameCallback(onFrame);
    };
    introVideo.requestVideoFrameCallback(onFrame);
  }

  introVideo.addEventListener('timeupdate', () => {
    if (!hasStartedFlight && introVideo.currentTime >= SETTLE_TIME_SECONDS) {
      transitionLogoToNavbar();
    }
  });

  introVideo.addEventListener('ended', () => {
    transitionLogoToNavbar();
  }, { once: true });

  introVideo.addEventListener('error', () => {
    transitionLogoToNavbar({ skipCrossfade: true });
  }, { once: true });
}

function getThemeVideoSrc() {
  if (!introVideo) return '';
  const isDark = root.dataset.theme === 'oscuro';
  return (isDark ? introVideo.dataset.srcOscuro : introVideo.dataset.srcClaro) || '';
}

function initIntro() {
  setupNavInteractions();

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion || !introVideo || !flightLogo || !navbarLogo) {
    finishIntro();
    return;
  }

  const initialSrc = getThemeVideoSrc();
  if (!initialSrc) {
    finishIntro();
    return;
  }

  root.dataset.intro = 'playing';
  introVideo.src = initialSrc;
  introVideo.defaultPlaybackRate = INTRO_SPEED;
  introVideo.playbackRate = INTRO_SPEED;
  introVideo.addEventListener('loadedmetadata', () => {
    introVideo.playbackRate = INTRO_SPEED;
  }, { once: true });

  // Si el tema del sistema cambia mientras corre el video, sincroniza la variante correspondiente
  const themeObserver = new MutationObserver(() => {
    if (hasStartedFlight || isComplete) {
      themeObserver.disconnect();
      return;
    }
    const nextSrc = getThemeVideoSrc();
    if (nextSrc && !introVideo.src.endsWith(nextSrc)) {
      const resumeAt = introVideo.currentTime || 0;
      introVideo.src = nextSrc;
      introVideo.defaultPlaybackRate = INTRO_SPEED;
      introVideo.addEventListener('loadedmetadata', () => {
        introVideo.currentTime = resumeAt;
        introVideo.playbackRate = INTRO_SPEED;
        introVideo.play().catch(() => {});
      }, { once: true });
    }
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  monitorVideoProgress();

  const playPromise = introVideo.play();
  if (playPromise !== undefined) {
    playPromise
      .then(() => {
        introVideo.playbackRate = INTRO_SPEED;
      })
      .catch(() => {
        // Si el navegador bloquea autoplay (modo ahorro extremo), muestra el SVG y vuela al navbar
        window.setTimeout(() => {
          transitionLogoToNavbar({ skipCrossfade: true });
        }, Math.round(350 / INTRO_SPEED));
      });
  }

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!isComplete) {
        finishIntro();
      } else {
        closeMobileMenu();
      }
    }
  });

  window.addEventListener('resize', () => {
    if (hasStartedFlight && !isComplete) {
      finishIntro();
    }
  }, { passive: true });
}

// "Descubre cómo lo hacemos" desaparece al pasar la mitad de la pantalla y vuelve al subir
const heroScroll = document.querySelector('.hero-scroll');
if (heroScroll) {
  let pendiente = false;
  const actualizar = () => {
    pendiente = false;
    heroScroll.classList.toggle('is-oculto', window.scrollY > window.innerHeight / 2);
  };
  window.addEventListener('scroll', () => {
    if (!pendiente) {
      pendiente = true;
      requestAnimationFrame(actualizar);
    }
  }, { passive: true });
  actualizar();
}

initIntro();

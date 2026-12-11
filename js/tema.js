// Tema claro/oscuro: se carga en el <head> sin defer para pintar ya con el tema correcto.
(() => {
  const root = document.documentElement;
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  const guardado = () => { try { return localStorage.getItem('tema'); } catch { return null; } };
  const aplicar = (tema) => {
    root.dataset.theme = tema;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'oscuro' ? '#000000' : '#F6F7F9');
    const boton = document.getElementById('theme-toggle');
    if (boton) {
      boton.setAttribute('aria-pressed', String(tema === 'oscuro'));
      boton.setAttribute('aria-label', tema === 'oscuro' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    }
  };
  const actual = () => guardado() || (sistema.matches ? 'oscuro' : 'claro');
  const inicial = actual();
  aplicar(inicial);

  if (
    root.dataset.intro === 'pending' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    const preload = document.createElement('link');
    preload.rel = 'preload';
    preload.as = 'video';
    preload.type = 'video/mp4';
    preload.href =
      inicial === 'oscuro'
        ? '/assets/videos/hash-morph-negro-1080p.mp4'
        : '/assets/videos/hash-morph-blanco-1080p.mp4';
    document.head.appendChild(preload);
  }
  sistema.addEventListener('change', () => { if (!guardado()) aplicar(actual()); });
  document.addEventListener('DOMContentLoaded', () => {
    aplicar(actual());
    document.getElementById('theme-toggle')?.addEventListener('click', () => {
      const tema = root.dataset.theme === 'oscuro' ? 'claro' : 'oscuro';
      try { localStorage.setItem('tema', tema); } catch {}
      aplicar(tema);
    });
  });
})();

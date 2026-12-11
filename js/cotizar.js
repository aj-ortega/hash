/**
 * Hash · Cotizar
 *
 * Valida el formulario de #contacto al salir de cada campo y al enviar, y lo manda a /api/contacto.
 * ?servicio=sitio-web|app|automatizacion|ia|sistema marca ese chip al cargar.
 */

const seccion = document.querySelector('.cotizar');

if (seccion) {
  // página de origen para el mensaje: de dónde vino y con qué servicio
  const origen = () => {
    const partes = [document.referrer || 'entrada directa'];
    const servicio = new URLSearchParams(location.search).get('servicio');
    if (servicio) partes.push(`servicio=${servicio}`);
    return partes.join(' · ');
  };

  const form = seccion.querySelector('.cotizar-form');
  const enviar = form.querySelector('.cotizar-enviar');
  const alertaError = form.querySelector('.cotizar-alerta-error');
  const exito = seccion.querySelector('.cotizar-exito');
  const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const reglas = {
    nombre: (v) => (v ? '' : 'Escribe tu nombre.'),
    correo: (v) => (CORREO_RE.test(v) ? '' : 'Revisa tu correo.'),
    mensaje: (v) => (v.length >= 20 ? '' : 'Cuéntanos un poco más (mínimo 20 caracteres).'),
  };

  const icono =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>';

  const validar = (campo) => {
    const mensaje = reglas[campo.name](campo.value.trim());
    const error = document.getElementById(`${campo.id}-error`);
    if (mensaje) {
      error.innerHTML = `${icono}<span>${mensaje}</span>`;
      error.hidden = false;
      campo.setAttribute('aria-invalid', 'true');
      campo.setAttribute('aria-describedby', error.id);
    } else {
      error.hidden = true;
      campo.removeAttribute('aria-invalid');
      campo.removeAttribute('aria-describedby');
    }
    return !mensaje;
  };

  const validables = Object.keys(reglas).map((nombre) => form.elements[nombre]);
  for (const campo of validables) {
    campo.addEventListener('blur', () => validar(campo));
    // ya marcado con error: se corrige mientras escribe
    campo.addEventListener('input', () => {
      if (campo.getAttribute('aria-invalid') === 'true') validar(campo);
    });
  }

  // ?servicio=sitio-web|app|automatizacion|ia|sistema marca ese chip
  const servicio = new URLSearchParams(location.search).get('servicio');
  const chip = servicio && form.querySelector(`input[name="servicios"][value="${CSS.escape(servicio)}"]`);
  if (chip && servicio !== 'no-seguro') chip.checked = true;

  const ponerEnviando = (enviando) => {
    enviar.disabled = enviando;
    enviar.textContent = enviando ? 'Enviando…' : 'Enviar solicitud';
    if (enviando) enviar.setAttribute('aria-busy', 'true');
    else enviar.removeAttribute('aria-busy');
  };

  const mostrarExito = () => {
    form.hidden = true;
    exito.hidden = false;
    // centrada para que el header fijo no la tape
    const titulo = exito.querySelector('h3');
    titulo.focus({ preventScroll: true });
    exito.scrollIntoView({ block: 'center' });
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    alertaError.hidden = true;

    const invalidos = validables.filter((campo) => !validar(campo));
    if (invalidos.length) {
      invalidos[0].focus();
      return;
    }

    const datos = {
      nombre: form.elements.nombre.value.trim(),
      correo: form.elements.correo.value.trim(),
      telefono: form.elements.telefono.value.trim(),
      servicios: [...form.querySelectorAll('input[name="servicios"]:checked')].map((c) => c.value),
      mensaje: form.elements.mensaje.value.trim(),
      sitio_web: form.elements.sitio_web.value,
      origen: origen(),
    };

    // honeypot lleno: se finge el éxito sin enviar nada
    if (datos.sitio_web) {
      mostrarExito();
      return;
    }

    ponerEnviando(true);
    try {
      const respuesta = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      form.reset();
      mostrarExito();
    } catch {
      alertaError.hidden = false;
    } finally {
      ponerEnviando(false);
    }
  });

}

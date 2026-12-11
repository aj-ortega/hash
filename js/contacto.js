/**
 * Hash · Contacto
 *
 * Llena los enlaces de WhatsApp ([data-whatsapp]) y los canales ([data-canal]) desde
 * /js/contacto-datos.js en cualquier página. Lo que siga con corchetes queda oculto.
 */

import { contacto } from './contacto-datos.js';

const listo = (valor) => Boolean(valor) && !/[[\]]/.test(valor);

const whatsappListo = listo(contacto.whatsapp);
const whatsappHref = `https://wa.me/${contacto.whatsapp}?text=${encodeURIComponent(contacto.mensajeWhatsapp)}`;
for (const enlace of document.querySelectorAll('[data-whatsapp]')) {
  if (whatsappListo) {
    enlace.href = whatsappHref;
    enlace.hidden = false;
  } else if (enlace.hasAttribute('data-siempre')) {
    // data-siempre: el botón se ve aunque falte el número; el clic no navega hasta llenarlo
    enlace.href = whatsappHref;
    enlace.addEventListener('click', (event) => event.preventDefault());
  }
}

for (const fila of document.querySelectorAll('[data-canal]')) {
  const valor = contacto[fila.dataset.canal];
  if (!listo(valor)) continue;
  const destino = fila.querySelector('[data-valor]');
  destino.textContent = valor;
  if (fila.dataset.canal === 'correo') destino.href = `mailto:${valor}`;
  fila.hidden = false;
}

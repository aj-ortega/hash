/**
 * Hash · Casos
 *
 * Pinta los casos de /js/casos-datos.js y los filtra por categoría.
 * Los destacados van a todo el ancho antes de la cuadrícula.
 * Los filtros salen de las categorías en uso y solo se muestran si hay más de una.
 */

import { casos } from './casos-datos.js';

const NOMBRES = {
  'sitios-web': 'Sitios web',
  apps: 'Apps',
  automatizacion: 'Automatización',
  ia: 'IA',
};

const seccion = document.getElementById('casos');

if (seccion) {
  const lista = seccion.querySelector('.casos-lista');
  const grupoFiltros = seccion.querySelector('.casos-filtros');
  const vacio = seccion.querySelector('.casos-vacio');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const etiquetas = (caso) =>
    `<div class="caso-etiquetas">${caso.etiquetas
      .map((e) => `<span class="caso-etiqueta${e.variante === 'ia' ? ' caso-etiqueta-ia' : ''}">${esc(e.texto)}</span>`)
      .join('')}</div>`;

  const imagen = (caso) => `
      <a class="caso-media" href="${esc(caso.href)}" aria-label="Ver el caso ${esc(caso.titulo)}">
        <img src="${esc(caso.imagen)}" alt="${esc(caso.alt)}" width="${caso.ancho || 1920}" height="${caso.alto || 1080}" loading="lazy" decoding="async">
      </a>`;

  const enlaces = (caso, texto) => {
    const id = `caso-${esc(caso.id)}`;
    return `
        <div class="caso-enlaces">
          <a class="caso-enlace" href="${esc(caso.href)}" aria-describedby="${id}">${texto} <span aria-hidden="true">→</span></a>
          ${caso.sitio ? `<a class="caso-enlace caso-enlace-sitio" href="${esc(caso.sitio)}" target="_blank" rel="noopener noreferrer" aria-describedby="${id}">Visitar sitio <span aria-hidden="true">↗</span><span class="casos-oculto"> (se abre en otra pestaña)</span></a>` : ''}
        </div>`;
  };

  const destacado = (caso) => `
    <article class="caso caso-destacado" data-categorias="${esc(caso.categorias.join(' '))}" aria-labelledby="caso-${esc(caso.id)}">
      ${imagen(caso)}
      <div class="caso-cuerpo">
        <div class="caso-destacado-intro">
          <p class="caso-antetitulo">Caso destacado</p>
          <h3 id="caso-${esc(caso.id)}">${esc(caso.titulo)}</h3>
          ${caso.cliente ? `<p class="caso-cliente">Cliente: ${esc(caso.cliente)}</p>` : ''}
          ${etiquetas(caso)}
          ${enlaces(caso, 'Ver el caso completo')}
        </div>
        <div class="caso-bloques">
          <div class="caso-bloque"><h4>El reto</h4><p>${esc(caso.reto)}</p></div>
          <div class="caso-bloque"><h4>Lo que hicimos</h4><p>${esc(caso.hicimos)}</p></div>
          <div class="caso-bloque"><h4>Resultado</h4><p>${esc(caso.resultado)}</p></div>
        </div>
      </div>
    </article>`;

  const tarjeta = (caso) => `
    <article class="caso" data-categorias="${esc(caso.categorias.join(' '))}" aria-labelledby="caso-${esc(caso.id)}">
      ${imagen(caso)}
      <div class="caso-cuerpo">
        ${etiquetas(caso)}
        <h3 id="caso-${esc(caso.id)}">${esc(caso.titulo)}</h3>
        ${caso.cliente ? `<p class="caso-cliente">${esc(caso.cliente)}</p>` : ''}
        <p class="caso-descripcion">${esc(caso.descripcion)}</p>
        ${enlaces(caso, 'Ver el caso')}
      </div>
    </article>`;

  lista.innerHTML =
    casos.filter((c) => c.destacado).map(destacado).join('') +
    `<div class="casos-grid">${casos.filter((c) => !c.destacado).map(tarjeta).join('')}</div>`;

  const grid = lista.querySelector('.casos-grid');
  const articulos = [...lista.querySelectorAll('.caso')];

  const enUso = Object.keys(NOMBRES).filter((cat) => casos.some((c) => c.categorias.includes(cat)));
  grupoFiltros.innerHTML = ['todos', ...enUso]
    .map((cat) => `<button class="casos-filtro" type="button" data-filtro="${cat}" aria-pressed="false">${NOMBRES[cat] || 'Todos'}</button>`)
    .join('');
  grupoFiltros.hidden = enUso.length < 2;
  const filtros = [...grupoFiltros.querySelectorAll('.casos-filtro')];

  const filtrar = (filtro) => {
    let visibles = 0;
    for (const art of articulos) {
      const coincide = filtro === 'todos' || art.dataset.categorias.split(' ').includes(filtro);
      art.hidden = !coincide;
      if (coincide) visibles += 1;
    }
    grid.hidden = !grid.querySelector('.caso:not([hidden])');
    vacio.hidden = visibles > 0;
    for (const boton of filtros) {
      boton.setAttribute('aria-pressed', String(boton.dataset.filtro === filtro));
    }
  };

  for (const boton of filtros) {
    boton.addEventListener('click', () => filtrar(boton.dataset.filtro));
  }

  vacio.querySelector('button').addEventListener('click', () => {
    filtrar('todos');
    filtros[0].focus();
  });

  filtrar('todos');
}

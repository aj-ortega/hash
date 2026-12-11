/**
 * Hash · Casos
 *
 * Para publicar un caso nuevo, agrega un objeto a este arreglo.
 * - categorias: "sitios-web" | "apps" | "automatizacion" | "ia". Los filtros salen
 *   de las categorías en uso; con una sola categoría no se muestran.
 * - etiquetas: [{ texto, variante? }]; variante "ia" la pinta en azul.
 * - imagen: portada 1920×1080 (16:9) en /assets/casos/. Otra medida: indica ancho y alto.
 * - href: página del caso. sitio (opcional): URL del sitio publicado; vacío no muestra el enlace.
 * - destacado: true lo muestra a todo el ancho antes de la cuadrícula, con reto, hicimos y resultado.
 */
export const casos = [
  {
    id: 'panel-ventas-ia',
    titulo: 'Panel de ventas con asistente de IA',
    cliente: 'Mi negocio, tienda de barrio',
    descripcion: '',
    categorias: ['automatizacion', 'ia'],
    etiquetas: [{ texto: 'Sistema a la medida' }, { texto: 'IA', variante: 'ia' }],
    imagen: '/assets/casos/caso-panel-admin.webp',
    alt: 'Monitor con el panel de ventas y teléfono con el chat de IA',
    ancho: 1400,
    alto: 788,
    href: '#',
    sitio: '',
    destacado: true,
    reto: 'Los pedidos llegaban por WhatsApp, por teléfono y en papel, y nadie sabía cuánto se vendía al día.',
    hicimos: 'Un panel con ventas del día, pedidos por estado y un asistente de IA que responde el chat y deja los pedidos listos.',
    resultado: '[Resultado medible del cliente, por ejemplo tiempo de respuesta o ventas en línea]',
  },
  {
    id: 'scalu',
    titulo: 'SCALU',
    cliente: 'Suri García Marín, orquestadora empresarial',
    descripcion: 'Sitio web para reunir servicios, recursos, contenido y cursos en un solo lugar.',
    categorias: ['sitios-web'],
    etiquetas: [{ texto: 'Sitio web' }, { texto: 'Marca personal' }],
    imagen: '/assets/casos/caso-scalu.webp',
    alt: 'Portada del caso SCALU: laptop con el sitio web sobre fondo violeta',
    href: '#',
    sitio: '',
    destacado: false,
  },
  {
    id: 'jawi',
    titulo: 'Taller de costura Jawi',
    cliente: 'Taller de costura Jawi',
    descripcion:
      'Sitio web para un taller que hace vestidos de novia y de fiesta, y trajes de superhéroe, anime o película a la medida.',
    categorias: ['sitios-web'],
    etiquetas: [{ texto: 'Sitio web' }, { texto: 'Moda a la medida' }],
    imagen: '/assets/casos/caso-jawi.webp',
    alt: 'Portada del caso Jawi: monitor con el sitio web sobre fondo celeste',
    href: '#',
    sitio: '',
    destacado: false,
  },
];

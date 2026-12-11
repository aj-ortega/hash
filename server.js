const PORT = Number(process.env.PORT || 4321);
const ROOT = import.meta.dir;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
};

function getMimeType(pathname) {
  const dotIndex = pathname.lastIndexOf('.');
  const ext = dotIndex >= 0 ? pathname.slice(dotIndex).toLowerCase() : '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

// --- Formulario de contacto ---------------------------------------------------
// Valida y reenvía el mensaje a CONTACTO_WEBHOOK_URL (Formspree, Make, Zapier, etc.).
// Sin esa variable responde 503 y la página muestra el error con el enlace a WhatsApp.
const SERVICIOS = {
  'sitio-web': 'Sitio web',
  app: 'App',
  automatizacion: 'Automatización',
  ia: 'IA',
  sistema: 'Sistema a la medida',
  'no-seguro': 'Aún no estoy seguro',
};
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

async function manejarContacto(req) {
  if (req.method !== 'POST') return json(405, { ok: false });
  if (Number(req.headers.get('content-length') || 0) > 20_000) return json(413, { ok: false });

  let datos;
  try {
    datos = await req.json();
  } catch {
    return json(400, { ok: false });
  }
  const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // honeypot lleno: se responde como si hubiera salido bien y no se reenvía
  if (texto(datos.sitio_web, 200)) return json(200, { ok: true });

  const nombre = texto(datos.nombre, 120);
  const correo = texto(datos.correo, 200);
  const telefono = texto(datos.telefono, 40);
  const mensaje = texto(datos.mensaje, 5000);
  const origen = texto(datos.origen, 300);
  const servicios = (Array.isArray(datos.servicios) ? datos.servicios : [])
    .filter((s) => s in SERVICIOS)
    .map((s) => SERVICIOS[s]);

  if (!nombre || !CORREO_RE.test(correo) || mensaje.length < 20) return json(422, { ok: false });

  const destino = process.env.CONTACTO_WEBHOOK_URL;
  if (!destino) {
    console.error('Contacto: falta CONTACTO_WEBHOOK_URL; el mensaje no se envió.');
    return json(503, { ok: false });
  }

  const resumen = [
    `Nombre: ${nombre}`,
    `Correo: ${correo}`,
    `WhatsApp o teléfono: ${telefono || '—'}`,
    `Qué necesita: ${servicios.join(', ') || '—'}`,
    `Página de origen: ${origen || '—'}`,
    '',
    mensaje,
  ].join('\n');

  try {
    const r = await fetch(destino, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Nueva solicitud de cotización de ${nombre}`,
        nombre, correo, telefono, servicios: servicios.join(', '), mensaje, origen,
        resumen,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return json(200, { ok: true });
  } catch (error) {
    console.error('Contacto: el servicio de envío falló:', error.message);
    return json(502, { ok: false });
  }
}

// --- Configuración de Firebase ------------------------------------------------
// Sale de .env (Bun lo carga solo) para que las llaves no vivan en el repo.
// Ojo: el navegador la recibe igual; protegerla es tarea de las restricciones de la key.
function firebaseConfig() {
  const e = process.env;
  const config = e.FIREBASE_API_KEY
    ? {
        apiKey: e.FIREBASE_API_KEY,
        authDomain: e.FIREBASE_AUTH_DOMAIN,
        projectId: e.FIREBASE_PROJECT_ID,
        storageBucket: e.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID,
        appId: e.FIREBASE_APP_ID,
        measurementId: e.FIREBASE_MEASUREMENT_ID,
      }
    : null;
  return new Response(`export default ${JSON.stringify(config)};\n`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/contacto') return manejarContacto(req);
    if (url.pathname === '/js/firebase-config.js') return firebaseConfig();
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    else if (!/\.[a-z0-9]+$/i.test(pathname)) pathname = pathname.replace(/\/$/, '') + '/index.html';

    // Evitar traversal fuera de la raíz del proyecto
    const safePath = pathname.replace(/^\/+/, '');
    if (safePath.includes('..')) {
      return new Response('Forbidden', { status: 403 });
    }
    // no servir archivos ocultos (.env, .git): ahí puede estar CONTACTO_WEBHOOK_URL
    if (safePath.split('/').some((parte) => parte.startsWith('.'))) {
      return new Response('Not Found', { status: 404 });
    }

    const file = Bun.file(`${ROOT}/${safePath}`);
    if (!(await file.exists())) {
      return new Response('Not Found', { status: 404 });
    }

    const totalSize = file.size;
    const contentType = getMimeType(safePath);
    const rangeHeader = req.headers.get('range');

    if (rangeHeader && totalSize > 0) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;

        if (start >= 0 && start <= end && start < totalSize) {
          return new Response(file.slice(start, end + 1), {
            status: 206,
            headers: {
              'Content-Type': contentType,
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': String(end - start + 1),
              'Cache-Control': 'no-cache',
            },
          });
        }
      }
    }

    return new Response(file, {
      headers: {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      },
    });
  },
});

console.log(`Hash presentation server listening on http://localhost:${server.port}`);

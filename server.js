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
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
};

function getMimeType(pathname) {
  const dotIndex = pathname.lastIndexOf('.');
  const ext = dotIndex >= 0 ? pathname.slice(dotIndex).toLowerCase() : '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    else if (!/\.[a-z0-9]+$/i.test(pathname)) pathname = pathname.replace(/\/$/, '') + '/index.html';

    // Evitar traversal fuera de la raíz del proyecto
    const safePath = pathname.replace(/^\/+/, '');
    if (safePath.includes('..')) {
      return new Response('Forbidden', { status: 403 });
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

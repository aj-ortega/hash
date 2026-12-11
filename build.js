// Arma dist/ para Firebase Hosting: copia el sitio y genera js/firebase-config.js desde .env
// (en Hosting no corre server.js, así que la config se escribe como archivo estático).
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';

const SITIO = ['index.html', 'site.webmanifest', 'nosotros', 'css', 'js', 'assets'];
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const ruta of SITIO) cpSync(ruta, `dist/${ruta}`, { recursive: true });

const e = process.env;
if (!e.FIREBASE_API_KEY) throw new Error('Falta FIREBASE_API_KEY en .env');
const config = {
  apiKey: e.FIREBASE_API_KEY,
  authDomain: e.FIREBASE_AUTH_DOMAIN,
  projectId: e.FIREBASE_PROJECT_ID,
  storageBucket: e.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID,
  appId: e.FIREBASE_APP_ID,
  measurementId: e.FIREBASE_MEASUREMENT_ID,
};
writeFileSync('dist/js/firebase-config.js', `export default ${JSON.stringify(config)};\n`);
console.log('dist/ listo');

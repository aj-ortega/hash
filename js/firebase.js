import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAnalytics, isSupported } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js';
// la configuración la arma server.js con las variables de .env
import firebaseConfig from '/js/firebase-config.js';

// sin .env no hay config: el sitio sigue funcionando, solo sin Analytics
if (firebaseConfig) {
  const app = initializeApp(firebaseConfig);
  if (await isSupported()) getAnalytics(app);
}

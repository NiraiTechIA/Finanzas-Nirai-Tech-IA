#!/usr/bin/env node
// Arma la versión PERSONAL (sin marca, sin prueba gratis ni ventas) a partir de v2/.
// Uso: node tools/build-personal.js <carpeta-destino> <url-publica> [nombre]
// Ej.:  node tools/build-personal.js ../finanzas https://zaukoronin.github.io/Finanzas/ "Mis finanzas"
const fs = require('fs'), path = require('path');
const [dest, url, brand = 'Mis finanzas'] = process.argv.slice(2);
if (!dest || !url) { console.error('Uso: node tools/build-personal.js <destino> <url> [nombre]'); process.exit(1); }
const SRC = path.join(__dirname, '..', 'v2');
const FILES = ['index.html', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'manifest.webmanifest', 'css/app.css', 'js/api.js', 'js/app.js', 'js/core.js', 'js/gdrive.js', 'js/parsers.js', 'js/vendor/pdf.min.js', 'js/vendor/pdf.worker.min.js', 'js/vendor/xlsx.full.min.js'];
const cfgSrc = fs.readFileSync(path.join(SRC, 'js/config.js'), 'utf8');
const clientId = (cfgSrc.match(/GOOGLE_CLIENT_ID:\s*'([^']*)'/) || [])[1] || '';
const rebrand = s => s.replace(/FINANZAS <b>NIRAI TECH IA<\/b>/g, esc(brand)).replace(/FINANZAS NIRAI TECH IA/g, brand).replace(/finanzas-nirai-/g, 'finanzas-');
function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

for (const f of FILES) {
  const from = path.join(SRC, f), to = path.join(dest, f);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (/vendor\//.test(f) || /\.(svg|png)$/.test(f)) { fs.copyFileSync(from, to); continue; }
  let s = rebrand(fs.readFileSync(from, 'utf8'));
  if (f === 'index.html') s = s.replace(/<footer class="legal">[\s\S]*?<\/footer>\n?/, '');
  if (f === 'manifest.webmanifest') s = s.replace(/"short_name": "[^"]*"/, '"short_name": ' + JSON.stringify(brand));
  fs.writeFileSync(to, s);
}
fs.writeFileSync(path.join(dest, 'js/config.js'), `/* Configuración de la versión personal (todo esto es público; no va ninguna clave secreta acá). */
window.NIRAI_CONFIG = {
  PERSONAL: true,                     // sin marca, sin prueba gratis ni ventas; el modo directo no pide código
  BRAND: ${JSON.stringify(brand)},
  BACKEND_URL: '',
  GOOGLE_CLIENT_ID: ${JSON.stringify(clientId)},
  TRIAL_URL: ${JSON.stringify(url)}
};
`);
console.log('Versión personal armada en', dest);

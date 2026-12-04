#!/usr/bin/env node
// Arma una copia COMERCIAL de la app con otra marca (prueba gratis, precios, términos, código de activación,
// contacto mensual), sin ninguna mención a la marca original.
// Uso: node tools/build-marca.js <marca.json> <carpeta-destino>
// marca.json: { "marca": "Mis finanzas", "marcaHtml": "Mis <b>finanzas</b>", "url": "https://…/", "whatsapp": "5491168572180",
//               "telefono": "11 6857-2180", "email": "…", "clientId": "…apps.googleusercontent.com", "licenseKey": { "x": "…", "y": "…" },
//               "precio": 20000 }
const fs = require('fs'), path = require('path');
const [cfgPath, dest] = process.argv.slice(2);
if (!cfgPath || !dest) { console.error('Uso: node tools/build-marca.js <marca.json> <destino>'); process.exit(1); }
const M = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const SRC = path.join(__dirname, '..', 'v2');
const SKIP = /^(media\/|img\/guia\/|js\/config\.js$)/;   // las fotos de la guía se sacan aparte con tools/guide-shots.js
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const brandParts = (M.marcaHtml || esc(M.marca)).match(/^(.*?)<b>(.*?)<\/b>(.*)$/) || [null, esc(M.marca), '', ''];

function rebrand(s, file) {
  const R = [
    [/FINANZAS <b>NIRAI TECH IA<\/b>/g, M.marcaHtml || esc(M.marca)],
    [/FINANZAS (<[^>]+>)NIRAI TECH IA(<\/[^>]+>)/g, brandParts[1] + '$1' + brandParts[2] + '$2' + brandParts[3]],
    [/, bajo el nombre comercial <b>Nirai Tech IA<\/b>,/g, ','],
    [/la marca «Nirai Tech IA»/g, 'la marca «' + M.marca + '»'],
    [/al número oficial de (<b>)?Nirai Tech IA(<\/b>)?/g, 'a nuestro WhatsApp'],
    [/(el )?número oficial de (<b>)?Nirai Tech IA(<\/b>)?/g, 'nuestro WhatsApp'],
    [/Hola Nirai Tech IA([,.]) /g, 'Hola$1 '],
    [/FINANZAS NIRAI TECH IA/g, M.marca],
    [/Finanzas Nirai/g, M.marca],
    [/Nirai Tech IA/g, M.marca],
    [/https:\/\/niraitechia\.github\.io\/Finanzas-Nirai-Tech-IA\/v2\//g, M.url],
    [/https:\/\/niraitechia\.github\.io\/Finanzas-Nirai-Tech-IA\//g, M.url],
    [/5491172373270/g, M.whatsapp],
    [/11 7237-3270/g, M.telefono],
    [/1172373270/g, M.whatsapp.replace(/^549/, '')],
    [/finanzas-nirai-v2/g, 'finanzas-v2'],
    [/finanzas-nirai-/g, 'finanzas-'],
    [/NIRAI_/g, 'APP_'],
    [/nirai_/g, 'mf_']
  ];
  R.forEach(([a, b]) => { s = s.replace(a, b); });
  if (file === 'planes.html') s = s.replace(/<video class="promo"[^>]*><\/video>\n*/, '');
  if (file === 'manifest.webmanifest') s = s.replace(/"short_name": "[^"]*"/, '"short_name": ' + JSON.stringify(M.marca));
  return s;
}

function walk(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.posix.join(rel, e.name);
    if (SKIP.test(r + (e.isDirectory() ? '/' : ''))) continue;
    if (e.isDirectory()) { walk(dir, r); continue; }
    const to = path.join(dest, r); fs.mkdirSync(path.dirname(to), { recursive: true });
    if (/vendor\/|\.(svg|png|jpg|mp4)$/.test(r)) { fs.copyFileSync(path.join(dir, r), to); continue; }
    fs.writeFileSync(to, rebrand(fs.readFileSync(path.join(dir, r), 'utf8'), r));
  }
}
walk(SRC);
fs.writeFileSync(path.join(dest, 'js/config.js'), `/* Configuración pública de ${M.marca}. Nada de esto es secreto. */
window.APP_CONFIG = {
  BACKEND_URL: '',
  GOOGLE_CLIENT_ID: ${JSON.stringify(M.clientId || '')},
  CONTACT_EMAIL: ${JSON.stringify(M.email || '')},
  SUPPORT_PHONE: ${JSON.stringify(M.telefono)},
  SUPPORT_WHATSAPP: ${JSON.stringify(M.whatsapp)},
  BRAND: ${JSON.stringify(M.marca)},
  TRIAL_URL: ${JSON.stringify(M.url)},
  // Clave PÚBLICA para verificar los códigos de activación (la privada la tiene solo el dueño; nunca va acá)
  LICENSE_KEY: { kty: 'EC', crv: 'P-256', x: ${JSON.stringify(M.licenseKey.x)}, y: ${JSON.stringify(M.licenseKey.y)} },
  PRICES: { unico: ${Number(M.precio) || 20000} }
};
`);
// control: no puede quedar ninguna mención a la marca original
const left = [];
(function check(rel = '') {
  for (const e of fs.readdirSync(path.join(dest, rel), { withFileTypes: true })) {
    const r = path.posix.join(rel, e.name);
    if (e.isDirectory()) { if (!/^(\.git|v1)$/.test(r)) check(r); continue; }
    if (/vendor\/|\.(svg|png|jpg|mp4)$/.test(r) || /^(README\.md|\.marca\.json)$/.test(r)) continue;
    const t = fs.readFileSync(path.join(dest, r), 'utf8'), m = t.match(/nirai|7237|niraitechia/i);
    if (m) left.push(r + ': …' + t.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\n/g, ' ') + '…');
  }
})();
if (left.length) { console.error('Quedó la marca original en:\n' + left.join('\n')); process.exit(2); }
console.log('Listo:', M.marca, '→', dest);

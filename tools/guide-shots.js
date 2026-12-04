#!/usr/bin/env node
// Genera las fotos de la guía de activación (img/guia/*.jpg) para un sitio armado.
// Pantallas de la app: capturas reales (Drive emulado). Pantallas de Google, Safari y Android: ilustraciones.
// Uso: node tools/guide-shots.js <carpeta-del-sitio>      (ej.: v2  o  ../finanzas)
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const { makeGoogle } = require(path.join(__dirname, '..', 'tests', 'google-fake'));
const SITE = path.resolve(process.argv[2] || path.join(__dirname, '..', 'v2')), OUT = path.join(SITE, 'img', 'guia');
const PORT = 8790, URL = 'http://localhost:' + PORT + '/';
const cfgFile = fs.readFileSync(path.join(SITE, 'js', 'config.js'), 'utf8');
const CFGVAR = /APP_CONFIG/.test(cfgFile) ? 'APP_CONFIG' : 'NIRAI_CONFIG', LSP = CFGVAR === 'APP_CONFIG' ? 'mf_' : 'nirai_';
const BRAND = (cfgFile.match(/BRAND:\s*'([^']*)'|BRAND:\s*"([^"]*)"/) || []).slice(1).find(Boolean) || 'FINANZAS NIRAI TECH IA';
const KP = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), PUB = KP.publicKey.export({ format: 'jwk' });
const EMAIL = 'tucuenta@gmail.com';
const lic = () => { const d = Buffer.from('v1|' + EMAIL + '|2026-12-04'); return d.toString('base64url') + '.' + crypto.sign('sha256', d, { key: KP.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url'); };
const ICON = 'data:image/png;base64,' + fs.readFileSync(path.join(SITE, 'apple-touch-icon.png')).toString('base64');

// ---------- ilustraciones (HTML simple que imita la pantalla) ----------
const phone = (inner, bg) => `<html><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:390px;font:15px -apple-system,'Inter',Arial,sans-serif;background:${bg || '#fff'};color:#202124}
.hl{outline:4px solid #f29900;outline-offset:3px;border-radius:10px}.tag{position:absolute;right:10px;bottom:8px;font-size:11px;color:#888;background:rgba(255,255,255,.85);padding:2px 6px;border-radius:6px}</style></head><body style="position:relative">${inner}<div class="tag">Ilustración</div></body></html>`;
const ILL = {
  'google-cuenta': phone(`<div style="padding:28px 22px 40px"><div style="font-size:22px;color:#4285f4;font-weight:700;letter-spacing:-.5px">Google</div>
    <h2 style="font-weight:400;font-size:24px;margin:18px 0 4px">Elegí una cuenta</h2><div style="color:#5f6368">para ir a ${BRAND}</div>
    <div class="hl" style="display:flex;gap:12px;align-items:center;border-bottom:1px solid #e0e0e0;padding:14px 8px;margin-top:22px"><div style="width:34px;height:34px;border-radius:50%;background:#7e57c2;color:#fff;display:grid;place-items:center;font-weight:700">T</div><div><div style="font-weight:600">Tu nombre</div><div style="color:#5f6368;font-size:13px">${EMAIL}</div></div></div>
    <div style="display:flex;gap:12px;align-items:center;padding:14px 8px;color:#5f6368"><div style="width:34px;height:34px;border-radius:50%;border:1px solid #ccc;display:grid;place-items:center">👤</div>Usar otra cuenta</div></div>`),
  'google-permiso': phone(`<div style="padding:28px 22px 40px"><div style="font-size:22px;color:#4285f4;font-weight:700">Google</div>
    <h2 style="font-weight:400;font-size:21px;margin:18px 0 6px">${BRAND} quiere acceder a tu Cuenta de Google</h2><div style="color:#5f6368;font-size:13px">${EMAIL}</div>
    <p style="margin:18px 0 8px">Esto permitirá que ${BRAND} haga lo siguiente:</p>
    <div class="hl" style="display:flex;gap:12px;align-items:flex-start;background:#e8f0fe;padding:12px;border-radius:10px"><div style="width:22px;height:22px;border-radius:4px;background:#1a73e8;color:#fff;display:grid;place-items:center;flex:none">✓</div><div>Ver, editar, crear y borrar solo los archivos específicos de Google Drive que uses con esta app</div></div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:26px"><span style="padding:9px 18px;color:#1a73e8">Cancelar</span><span class="hl" style="padding:9px 22px;background:#1a73e8;color:#fff;border-radius:20px;font-weight:600">Continuar</span></div></div>`),
  'iphone-compartir': phone(`<div style="height:300px;background:#f6f7f9;display:grid;place-items:center;color:#888">(la app abierta en Safari)</div>
    <div style="background:#f2f2f7;border-top:1px solid #d1d1d6;padding:10px 14px 26px"><div style="background:#fff;border-radius:12px;padding:9px;text-align:center;color:#333;font-size:14px">🔒 ${URL.replace(/^https?:\/\//, '').replace('localhost:' + PORT, 'tu-app')}</div>
    <div style="display:flex;justify-content:space-around;align-items:center;font-size:24px;color:#007aff;margin-top:12px"><span>‹</span><span>›</span><span class="hl" style="padding:2px 10px"><svg width="22" height="28" viewBox="0 0 22 28"><path d="M11 2v15M5 8l6-6 6 6" fill="none" stroke="#007aff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 12H3v14h16V12h-3" fill="none" stroke="#007aff" stroke-width="2.4" stroke-linejoin="round"/></svg></span><span>📖</span><span>⧉</span></div></div>`, '#f6f7f9'),
  'iphone-agregar': phone(`<div style="background:#f2f2f7;padding:16px 14px 30px"><div style="display:flex;gap:10px;align-items:center;background:#fff;border-radius:12px;padding:10px"><img src="${ICON}" width="42" style="border-radius:10px"><div><b>${BRAND}</b><div style="font-size:12px;color:#888">Opciones ›</div></div></div>
    <div style="background:#fff;border-radius:12px;margin-top:14px">${['Copiar', 'Agregar a la lista de lectura', 'Agregar marcador', 'Agregar a favoritos'].map(t => `<div style="padding:13px 14px;border-bottom:1px solid #eee">${t}</div>`).join('')}
    <div class="hl" style="padding:13px 14px;display:flex;justify-content:space-between;background:#fff"><b>Agregar a inicio</b><span>⊞</span></div>${['Buscar en la página', 'Editar acciones…'].map(t => `<div style="padding:13px 14px;border-top:1px solid #eee;color:${/Editar/.test(t) ? '#007aff' : 'inherit'}">${t}</div>`).join('')}</div></div>`, '#f2f2f7'),
  'iphone-inicio': phone(`<div style="height:330px;background:linear-gradient(160deg,#1d2b64,#0b1430);padding:40px 26px;display:flex;gap:28px;align-items:flex-start"><div style="text-align:center;color:#fff;font-size:12px;opacity:.55"><div style="width:62px;height:62px;border-radius:15px;background:#8e8e93"></div><div style="margin-top:6px">Fotos</div></div>
    <div style="text-align:center;color:#fff;font-size:12px"><img class="hl" src="${ICON}" width="62" style="border-radius:15px;display:block"><div style="margin-top:6px">Finanzas</div></div><div style="text-align:center;color:#fff;font-size:12px;opacity:.55"><div style="width:62px;height:62px;border-radius:15px;background:#34c759"></div><div style="margin-top:6px">WhatsApp</div></div></div>`, '#0b1430'),
  'android-menu': phone(`<div style="height:420px;background:#f6f7f9;position:relative"><div style="background:#fff;padding:12px;display:flex;gap:10px;align-items:center;border-bottom:1px solid #e0e0e0"><div style="flex:1;background:#f1f3f4;border-radius:20px;padding:8px 14px;color:#555;font-size:14px">tu-app</div><span class="hl" style="font-size:22px;padding:0 8px">⋮</span></div>
    <div style="position:absolute;right:8px;top:56px;width:250px;background:#fff;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.25);padding:6px 0">${['Nueva pestaña', 'Historial', 'Descargas', 'Compartir…', 'Buscar en la página'].map(t => `<div style="padding:11px 16px">${t}</div>`).join('')}<div class="hl" style="padding:11px 16px;font-weight:600;background:#fff">📲 Instalar app</div><div style="padding:11px 16px">Sitio de escritorio</div></div></div>`, '#f6f7f9')
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(SITE, p); if (!f.startsWith(SITE) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(PORT);
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const shot = async (page, name, clip) => { await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 82, clip, fullPage: !clip }); };

  // ilustraciones
  const ip = await browser.newPage({ viewport: { width: 390, height: 300 }, deviceScaleFactor: 2 });
  for (const [n, html] of Object.entries(ILL)) { await ip.setContent(html); await ip.waitForTimeout(150); await ip.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 82, fullPage: true }); }

  // capturas reales de la app
  const G = makeGoogle({ email: EMAIL });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' });
  await G.attach(ctx);
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'text/javascript', body: "window.google = { accounts: { oauth2: { initTokenClient: function (c) { window.__gis = c; return { requestAccessToken: function () {} }; }, hasGrantedAllScopes: function () { return true; } } } };" }));
  await ctx.route('**/js/config.js', async r => { const res = await r.fetch(); const body = (await res.text()).replace(/GOOGLE_CLIENT_ID:\s*['"][^'"]*['"]/, "GOOGLE_CLIENT_ID: 'guia.apps.googleusercontent.com'").replace(/LICENSE_KEY:\s*\{[^}]*\}/, 'LICENSE_KEY: ' + JSON.stringify({ kty: 'EC', crv: 'P-256', x: PUB.x, y: PUB.y })); r.fulfill({ contentType: 'text/javascript', body }); });
  const p = await ctx.newPage();
  const top = h => ({ x: 0, y: 0, width: 390, height: h });
  // 1) prueba gratis → Ajustes → pegar la clave
  await p.goto(URL); await p.waitForSelector('#tabs button');
  await p.click('#tabs button[data-k="ajustes"]'); await p.click('summary:has-text("clave de activación")');
  await p.fill('form[data-form="activar"] input', lic());
  const box = await p.locator('form[data-form="activar"]').boundingBox();
  await p.locator('form[data-form="activar"] input').evaluate(e => e.closest('.card').classList.add('guia-hl'));
  await p.addStyleTag({ content: '.guia-hl{outline:4px solid #f29900;outline-offset:2px}' });
  await shot(p, 'app-clave', { x: 0, y: Math.max(0, box.y - 330), width: 390, height: 470 });
  // 2) recién activada: «Conectar con Google»
  await p.goto(URL + '?activar=' + lic()); await p.waitForSelector('#tabs button'); await p.waitForTimeout(900);
  await p.addStyleTag({ content: '[data-act="gconnect"]{outline:4px solid #f29900;outline-offset:3px}' });
  await shot(p, 'app-conectar', top(520));
  // 3) conectada y sincronizada
  await p.evaluate(t => window.__gis.callback({ access_token: t, expires_in: 3599 }), G.token);
  await p.waitForFunction(() => window.APP.SYNC.status === 'ok' && window.APP.SYNC.queue.length === 0, null, { timeout: 20000 });
  await p.click('#tabs button[data-k="ajustes"]'); await p.addStyleTag({ content: '#syncPill{outline:4px solid #f29900;outline-offset:2px}' });
  await shot(p, 'app-lista', top(560));
  await browser.close(); srv.close();
  console.log('Fotos de la guía en', OUT, '→', fs.readdirSync(OUT).join(', '));
})().catch(e => { console.error(e); process.exit(1); });

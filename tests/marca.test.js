// Prueba de la copia comercial con otra marca (tools/build-marca.js): nada de la marca original, todo lo comercial funcionando.
const assert = require('assert'), path = require('path'), fs = require('fs'), http = require('http'), os = require('os'), crypto = require('crypto'), { execFileSync } = require('child_process');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const { makeGoogle } = require('./google-fake');
const PORT = 8797, URL = 'http://localhost:' + PORT + '/Finanzas/';
let pass = 0; const ok = n => { pass++; console.log('  ✓', n); };
const KP = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), PUB = KP.publicKey.export({ format: 'jwk' });
const lic = email => { const d = Buffer.from('v1|' + email + '|2026-11-28'); return d.toString('base64url') + '.' + crypto.sign('sha256', d, { key: KP.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url'); };

(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'marca-')), cfg = path.join(out, '..', path.basename(out) + '.json');
  fs.writeFileSync(cfg, JSON.stringify({ marca: 'Mis finanzas', marcaHtml: 'Mis <b>finanzas</b>', url: URL, whatsapp: '5491168572180', telefono: '11 6857-2180', email: 'x@gmail.com', clientId: 'otro-proyecto.apps.googleusercontent.com', licenseKey: { x: PUB.x, y: PUB.y }, precio: 20000 }));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'build-marca.js'), cfg, out]);
  assert(!fs.existsSync(path.join(out, 'media')));
  ok('el armado no deja ninguna mención a la marca original (lo controla el propio script)');

  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/Finanzas\//, '/'); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(out, p); if (!f.startsWith(out) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(PORT);
  const G = makeGoogle({ email: 'cliente@gmail.com' });
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-AR' });
  await G.attach(ctx);
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'text/javascript', body: "window.google = { accounts: { oauth2: { initTokenClient: function (c) { window.__gis = c; return { requestAccessToken: function (o) { window.__tokReq = o; } }; }, hasGrantedAllScopes: function () { return true; } } } };" }));
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  const clean = async (p, n) => { const t = await p.content(); assert(!/nirai|7237/i.test(t), n + ': ' + (t.match(/.{30}(nirai|7237).{30}/i) || [''])[0]); };

  await page.goto(URL); await page.waitForSelector('#tabs button');
  assert.strictEqual(await page.title(), 'Mis finanzas');
  assert(await page.isVisible('#syncPill:has-text("Prueba gratis")'));
  assert(/wa\.me\/5491168572180/.test(await page.getAttribute('footer a[href*="wa.me"]', 'href')));
  await clean(page, 'app');
  ok('la app abre como «Mis finanzas» con la prueba gratis y el WhatsApp 11 6857-2180 en el pie');

  for (const f of ['planes.html', 'terminos.html', 'privacidad.html', 'arrepentimiento.html', 'instalar.html', 'licencias.html']) {
    await page.goto(URL + f); await page.waitForLoadState('load'); await clean(page, f);
  }
  await page.goto(URL + 'planes.html');
  assert(await page.isVisible('text=$ 20.000')); assert(!(await page.isVisible('video')));
  assert(/wa\.me\/5491168572180\?text=Hola%2C%20quiero%20contratar%20Mis%20finanzas/.test(await page.getAttribute('a[data-plan]', 'href')));
  await page.goto(URL + 'terminos.html'); assert(await page.isVisible('text=Mauro Antonio Maejo Puga'));
  ok('planes, términos, privacidad, arrepentimiento, guía y generador de códigos: sin la marca original');

  await page.goto(URL + '?activar=' + lic('cliente@gmail.com')); await page.waitForSelector('#tabs button');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('mf_lic') || '{}').email === 'cliente@gmail.com');
  await page.click('#tabs button[data-k="ajustes"]'); await page.click('#gbtn button[data-act="gconnect"]');
  assert.strictEqual(await page.evaluate(() => window.__gis.client_id), 'otro-proyecto.apps.googleusercontent.com');
  await page.evaluate(t => window.__gis.callback({ access_token: t, expires_in: 3599 }), G.token);
  await page.waitForFunction(() => window.APP.SYNC.status === 'ok' && window.APP.SYNC.queue.length === 0, null, { timeout: 20000 });
  assert.strictEqual(G.byName('Mis finanzas').length, 1); assert(!Object.values(G.files).some(f => /nirai/i.test(f.name)));
  await page.evaluate(() => { window.APP.DB.cfg.ultimoContacto = new Date(Date.now() - 31 * 86400000).toISOString(); window.APP.render(); });
  await page.click('#tabs button[data-k="inicio"]');
  assert(/wa\.me\/5491168572180\?text=Hola%2C%20soy/.test(await page.getAttribute('.checkin a', 'href')));
  await clean(page, 'app conectada');
  ok('código de activación con la clave propia, conexión con el otro proyecto de Google y aviso mensual a tu WhatsApp');

  assert.deepStrictEqual(errors, []);
  await browser.close(); srv.close(); fs.rmSync(out, { recursive: true, force: true }); fs.rmSync(cfg);
  console.log(pass + ' pruebas de la copia con otra marca OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

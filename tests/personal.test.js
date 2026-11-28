// Prueba de la versión personal (tools/build-personal.js): sin marca, sin ventas, conexión directa sin código.
const assert = require('assert'), path = require('path'), fs = require('fs'), http = require('http'), os = require('os'), { execFileSync } = require('child_process');
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright-core'); }
const { makeGoogle } = require('./google-fake');
const PORT = 8799, URL = 'http://localhost:' + PORT + '/Finanzas/';
let pass = 0; const ok = n => { pass++; console.log('  ✓', n); };

(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'personal-'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'build-personal.js'), out, URL, 'Mis finanzas']);
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/Finanzas\//, '/'); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(out, p); if (!f.startsWith(out) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(PORT);
  // nada comercial ni de la marca en los archivos visibles
  for (const f of ['index.html', 'manifest.webmanifest', 'js/config.js']) assert(!/nirai(?!_config)/i.test(fs.readFileSync(path.join(out, f), 'utf8')), f);
  for (const f of ['planes.html', 'terminos.html', 'licencias.html', 'instalar.html', 'media']) assert(!fs.existsSync(path.join(out, f)), 'no copia ' + f);
  ok('el armado no incluye páginas de venta, licencias ni la marca');

  const G = makeGoogle({ email: 'mauro@gmail.com' });
  const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-AR' });
  await G.attach(ctx);
  await ctx.route('https://accounts.google.com/gsi/client', r => r.fulfill({ contentType: 'text/javascript', body: "window.google = { accounts: { oauth2: { initTokenClient: function (c) { window.__gis = c; return { requestAccessToken: function (o) { window.__tokReq = o; } }; }, hasGrantedAllScopes: function () { return true; } } } };" }));
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(URL); await page.waitForSelector('#tabs button');
  assert.strictEqual(await page.title(), 'Mis finanzas');
  const txt = await page.innerText('body');
  assert(!/nirai|prueba gratis|planes|contratar|whatsapp/i.test(txt), 'sin marca ni ventas: ' + txt.match(/nirai|prueba gratis|planes|contratar|whatsapp/i));
  assert(await page.isVisible('#syncPill:has-text("Solo en este navegador")'));
  assert(await page.isVisible('.banner:has-text("Conectá tu Google Drive")'));
  ok('se abre como «Mis finanzas», sin marca, sin prueba gratis ni precios');

  await page.click('#tabs button[data-k="ajustes"]');
  assert(await page.isVisible('[data-act="personalDirect"]') && await page.isVisible('form[data-form="personalLink"]'));
  await page.click('[data-act="personalDirect"]');
  await page.waitForFunction(() => window.__tokReq);
  await page.evaluate(t => window.__gis.callback({ access_token: t, expires_in: 3599 }), G.token);
  await page.waitForFunction(() => window.APP.SYNC.status === 'ok' && window.APP.SYNC.queue.length === 0, null, { timeout: 20000 }).catch(async e => { console.log(await page.evaluate(() => [window.APP.SYNC.status, window.APP.SYNC.error, localStorage.getItem('nirai_conn'), localStorage.getItem('nirai_tok')])); console.log(G.calls.slice(-5)); throw e; });
  assert.strictEqual(G.byName('Mis finanzas').length, 1, 'carpeta «Mis finanzas» en Drive');
  assert.strictEqual(G.byName('Mis finanzas — Base de datos').length, 1);
  assert(!Object.values(G.files).some(f => /nirai/i.test(f.name)));
  assert(!/nirai|contratar|activada para/i.test(await page.innerText('body')));
  assert.strictEqual(await page.inputValue('input[readonly]'), URL + '?conectar=google', 'link personal propio');
  ok('«Conectar con Google» sin código de activación: crea «Mis finanzas» en Drive y sincroniza');

  // opción 2: pegar el link personal de Apps Script
  const p2 = await ctx.newPage(); await p2.goto(URL + '?x=1'); await p2.evaluate(() => localStorage.clear()); await p2.goto(URL); await p2.waitForSelector('#tabs button');
  await p2.click('#tabs button[data-k="ajustes"]');
  await p2.fill('form[data-form="personalLink"] input', 'https://niraitechia.github.io/Finanzas-Nirai-Tech-IA/v2/?conectar=AKfycbTEST1234567890abcdef');
  await Promise.all([p2.waitForNavigation(), p2.click('form[data-form="personalLink"] button')]);
  await p2.waitForSelector('#tabs button');
  assert.strictEqual(await p2.evaluate(() => JSON.parse(localStorage.getItem('nirai_conn')).url), 'https://script.google.com/macros/s/AKfycbTEST1234567890abcdef/exec');
  ok('«Ya tengo mi link personal»: toma el link de Apps Script y conecta a esa instalación');

  assert.deepStrictEqual(errors, []);
  await browser.close(); srv.close(); fs.rmSync(out, { recursive: true, force: true });
  console.log(pass + ' pruebas de la versión personal OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });

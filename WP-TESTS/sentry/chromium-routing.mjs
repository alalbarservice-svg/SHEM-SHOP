// Headless Chromium proof of Sentry routing per store. No WordPress, no Docker, no network.
// Pages are the REAL theme shells built by the theme's own storefront_render_shell() (via render-head.php full_shell),
// with the plugin's head injection for each scenario. Every page request is intercepted: static files are served from
// the generated themes and the plugin; /api/* gets a canned 503; requests to *.ingest*.sentry.io are recorded and
// answered locally with 200; anything else is recorded and aborted.
//
// Nothing may leave the machine, also not what escapes page interception (unload/pagehide beacons, browser
// background traffic). Three layers make sure of that:
//   1. Chromium runs with --proxy-server pointing at a LOCAL LEAK TRAP (127.0.0.1, random port) and
//      --proxy-bypass-list=<-loopback>, and without any *_proxy environment variable, so every request that is not
//      answered by the interception goes to the trap, which records it and refuses it (HTTP 403 / CONNECT 403).
//   2. --host-resolver-rules maps every host except localhost/127.0.0.1 to NOTFOUND, so even a request that skipped
//      the proxy could not resolve a real host.
//   3. Pages are never closed with traffic in flight: before close the page navigates to about:blank (interception
//      still active, so unload beacons are intercepted), then waits until no request is in flight.
// The trap is proven first (self-test: deliberate unintercepted requests to a .invalid address must reach the trap);
// if it does not catch them, the script stops BEFORE any page with a Sentry DSN is opened. Any trap hit during the
// Sentry scenarios is a FAIL.
// Run: PWSHOT=/tmp/pwshot OUT=<evidence dir> node WP-TESTS/sentry/chromium-routing.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const req = createRequire(path.join(process.env.PWSHOT || '/tmp/pwshot', 'package.json'));
const chromium = req('@sparticuz/chromium').default ?? req('@sparticuz/chromium');
const puppeteer = req('puppeteer-core');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, '../../WP-PLUGIN/shem-shimi-commerce');
const THEMES = path.resolve(HERE, '../../WP-THEMES');
const OUT = process.env.OUT || '/tmp/sentry-chromium';
mkdirSync(OUT, { recursive: true });
const PID = { shem: '4512627606290432', shimi: '4512627606421504' };
const KEY = { shem: 'e1597491f2059e200651f29d49d01925', shimi: '57e33e995394afe4c7a6b0ece8aaf63a' };
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };

function renderShell(sc) {
  return execFileSync('php', [path.join(HERE, 'render-head.php'), JSON.stringify(sc)], { encoding: 'utf8' });
}

const SCENARIOS = [
  { id: 'shem-staging', expect: 'shem', home: 'http://localhost:8081', theme: 'shem-storefront', sc: { enable: true, store: 'shem', role: 'shem', env_type: 'staging' } },
  { id: 'shimi-staging', expect: 'shimi', home: 'http://localhost:8082', theme: 'shimi-storefront', sc: { enable: true, store: 'shimi', role: 'shimi', env_type: 'staging' } },
  { id: 'shem-live-default', expect: null, home: 'https://shem-menswear.genial-comet-8090.chatgpt.site', theme: 'shem-storefront', sc: { env_type: 'production' } },
  { id: 'shimi-live-default', expect: null, home: 'https://shimi-basics.genial-comet-8090.chatgpt.site', theme: 'shimi-storefront', sc: { env_type: 'production' } },
  { id: 'shimi-misconfigured-role-missing', expect: null, home: 'http://localhost:8082', theme: 'shimi-storefront', sc: { enable: true, store: 'shimi', role: null, env_type: 'staging' } },
  { id: 'shem-baseline-no-sentry', expect: null, baseline: true, home: 'http://localhost:8081', theme: 'shem-storefront', sc: { env_type: 'staging' } },
  { id: 'shimi-baseline-no-sentry', expect: null, baseline: true, home: 'http://localhost:8082', theme: 'shimi-storefront', sc: { env_type: 'staging' } },
];

function decodeEnvelope(body) {
  const lines = (body || '').split('\n').filter(Boolean);
  const items = [];
  for (let i = 1; i < lines.length; i += 2) {
    let h = {}, p = null;
    try { h = JSON.parse(lines[i]); } catch {}
    try { p = JSON.parse(lines[i + 1]); } catch { p = lines[i + 1]; }
    items.push({ type: h.type, payload: p });
  }
  let head = {};
  try { head = JSON.parse(lines[0]); } catch {}
  return { head, items };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const log = [];
let failures = 0;
const check = (cond, name) => { log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (!cond) failures++; };
const info = (msg) => log.push(`INFO ${msg}`);

// ---- Layer 1: local leak trap (a proxy that never forwards anything) ----
const trap = { hits: [], sockets: 0, phase: 'selftest' };
const trapServer = http.createServer((rq, rs) => {
  trap.hits.push({ phase: trap.phase, kind: 'http', method: rq.method, target: rq.url, host: rq.headers.host || '' });
  rs.writeHead(403, { 'content-type': 'text/plain', connection: 'close' });
  rs.end('blocked by local leak trap');
});
trapServer.on('connect', (rq, sock) => {
  trap.hits.push({ phase: trap.phase, kind: 'connect', method: 'CONNECT', target: rq.url, host: rq.url });
  sock.on('error', () => {});
  sock.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
});
trapServer.on('connection', (sock) => { trap.sockets++; sock.on('error', () => {}); });
await new Promise((r) => trapServer.listen(0, '127.0.0.1', r));
const TRAP_PORT = trapServer.address().port;

// Chromium env: no proxy variables (the environment's proxy would otherwise be used for escaped requests).
const childEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k)));
const exe = await chromium.executablePath();
const ARGS = [
  ...chromium.args.filter((a) => !/^--(proxy-server|proxy-bypass-list|host-resolver-rules|proxy-pac-url)=/.test(a)),
  `--proxy-server=http://127.0.0.1:${TRAP_PORT}`,
  '--proxy-bypass-list=<-loopback>',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1',
  '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps',
  '--disable-client-side-phishing-detection', '--metrics-recording-only', '--no-pings',
];
const browser = await puppeteer.launch({ executablePath: exe, args: ARGS, headless: true, env: childEnv });
info(`leak trap 127.0.0.1:${TRAP_PORT}; chromium args: ${ARGS.filter((a) => /proxy|resolver/.test(a)).join(' ')}; *_proxy env vars removed: ${Object.keys(process.env).filter((k) => /proxy/i.test(k)).length}`);

// Tracks every request of a page. A request is settled once the interception handler has decided it (answered
// locally, aborted or continued for data:/blob:): after that it cannot reach the network. settle() waits until every
// request seen so far is decided and no new request arrived for `quietMs` (max `maxMs`). Chromium does not always emit
// requestfinished for a keepalive beacon answered after the document left, so 'finished' is reported, not required.
function tracker(page) {
  const t = { total: 0, undecided: new Map(), unfinished: new Map(), lastSeen: Date.now() };
  page.on('request', (r) => { t.total++; t.lastSeen = Date.now(); const d = r.method() + ' ' + r.url().slice(0, 110); t.undecided.set(r, d); t.unfinished.set(r, d); });
  page.on('requestfinished', (r) => t.unfinished.delete(r));
  page.on('requestfailed', (r) => t.unfinished.delete(r));
  t.decided = (r) => t.undecided.delete(r);
  t.settle = async (quietMs = 700, maxMs = 15000) => {
    const end = Date.now() + maxMs;
    while (Date.now() < end) {
      await sleep(50);
      if (t.undecided.size === 0 && Date.now() - t.lastSeen >= quietMs) return true;
    }
    return false;
  };
  return t;
}

// ---- Trap self-test 1: deliberate unintercepted requests (no Sentry anywhere) must reach the trap ----
{
  const page = await browser.newPage();
  await page.goto('about:blank');
  const before = trap.hits.length;
  await page.evaluate(async () => {
    const go = (u, o) => fetch(u, { mode: 'no-cors', ...(o || {}) }).catch(() => {});
    await go('http://trap-selftest.invalid/http-probe?x=1');
    await go('https://trap-selftest.invalid/https-probe');
    navigator.sendBeacon('http://trap-selftest.invalid/beacon-probe', 'b');
    await go('http://localhost:65000/loopback-probe');
  });
  await sleep(1500);
  await page.close();
  const got = trap.hits.slice(before);
  const has = (re) => got.some((h) => re.test(`${h.method} ${h.target}`));
  check(has(/^GET http:\/\/trap-selftest\.invalid\/http-probe/), 'trap self-test: unintercepted http fetch caught by the local trap');
  check(has(/^CONNECT trap-selftest\.invalid:443/), 'trap self-test: unintercepted https fetch (CONNECT) caught by the local trap');
  check(has(/^POST http:\/\/trap-selftest\.invalid\/beacon-probe/), 'trap self-test: unintercepted sendBeacon caught by the local trap');
  check(has(/localhost:65000\/loopback-probe/), 'trap self-test: loopback is not bypassed (<-loopback>), also caught');
  info(`trap self-test hits: ${JSON.stringify(got)}`);
}

// ---- Trap self-test 2 (old failure mode): beacon sent at page close with interception on, page closed at once ----
{
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith('http://close-selftest.invalid/page') ? r.respond({ status: 200, contentType: 'text/html', body: '<p>x</p>' }) : r.abort()));
  await page.goto('http://close-selftest.invalid/page');
  await page.evaluate(() => addEventListener('pagehide', () => navigator.sendBeacon('http://close-selftest.invalid/unload-beacon', 'b')));
  const before = trap.hits.length;
  await page.close();
  await sleep(1500);
  const got = trap.hits.slice(before);
  info(`close self-test (old pattern: close with a pagehide beacon, no settle): ${got.length} request(s) escaped interception and were caught by the trap ${JSON.stringify(got)}`);
}

if (failures) {
  console.log(log.join('\n'));
  console.log('ABORT: the leak trap did not prove itself; no page with a Sentry DSN was opened.');
  await browser.close(); trapServer.close();
  process.exit(2);
}
trap.phase = 'scenarios';
const trapBase = trap.hits.length;

for (const S of SCENARIOS) {
  for (const shell of ['index', 'admin', 'order-complete']) {
    const sc = { ...S.sc, home: S.home, shell, plugin_url: `${S.home}/wp-content/plugins/shem-shimi-commerce`, theme_dir: path.join(THEMES, S.theme), full_shell: true };
    const html = renderShell(sc);
    const pageUrl = shell === 'index' ? `${S.home}/` : shell === 'admin' ? `${S.home}/admin.html` : `${S.home}/order-complete.html#order=SHEM-TEST-1&token=SECRET-VIEW-TOKEN-123`;
    const origin = new URL(S.home).origin;
    const page = await browser.newPage();
    const tr = tracker(page);
    await page.setViewport({ width: 1440, height: 900 });
    // The SHEM home rotates hero content on a timer (body DOM changes every few seconds with or without Sentry, measured);
    // reduced motion stops that so the with/without comparison below is deterministic.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const ingest = [], other = [], served = [];
    await page.setRequestInterception(true);
    page.on('request', async (r) => { try { await handle(r); } finally { tr.decided(r); } });
    const handle = async (r) => {
      const u = r.url();
      const U = new URL(u);
      if (/\.ingest(\.[a-z]+)?\.sentry\.io$/.test(U.hostname) || /sentry/.test(U.hostname)) {
        ingest.push({ url: u, method: r.method(), body: r.postData() || '' });
        return r.respond({ status: 200, contentType: 'application/json', body: '{}', headers: { 'access-control-allow-origin': '*' } });
      }
      if (U.origin === origin) {
        if (U.pathname === '/' || U.pathname === '/admin.html' || U.pathname === '/order-complete.html') { served.push(U.pathname); return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: html }); }
        if (U.pathname.startsWith('/api/')) { served.push(U.pathname); return r.respond({ status: 503, contentType: 'application/json', body: '{"error":"offline test"}' }); }
        const pp = '/wp-content/plugins/shem-shimi-commerce/';
        let f = null;
        if (U.pathname.startsWith(pp)) f = path.join(PLUGIN, U.pathname.slice(pp.length));
        else f = path.join(THEMES, S.theme, 'public', U.pathname);
        if (f && existsSync(f) && !f.includes('..')) { served.push(U.pathname); return r.respond({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: readFileSync(f) }); }
        served.push('404 ' + U.pathname);
        return r.respond({ status: 404, body: '' });
      }
      if (u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
      other.push(u);
      return r.abort();
    };
    const consoleErr = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErr.push(m.text().slice(0, 200)); });
    await page.goto(pageUrl, { waitUntil: 'networkidle0', timeout: 60000 }).catch((e) => consoleErr.push('goto: ' + e.message));
    const marker = `scc-sentry-routing-test-${S.id}-${shell}`;
    const state = await page.evaluate(async (marker) => {
      const has = typeof window.Sentry === 'object' && !!window.Sentry;
      setTimeout(() => { throw new Error(marker); }, 0);
      await new Promise((r) => setTimeout(r, 300));
      if (has) { window.Sentry.logger.info('scc-sentry-log-test', { marker }); await window.Sentry.flush(5000); }
      return { hasSentry: has, sdk: has ? window.Sentry.SDK_VERSION : null, cfg: window.SCC_SENTRY_CFG || null, hash: location.hash.length > 0 };
    }, marker);
    await new Promise((r) => setTimeout(r, 1500));
    const bodyHtml = await page.evaluate(() => document.body.innerHTML);
    const shot = path.join(OUT, `${S.id}-${shell}.png`);
    await page.screenshot({ path: shot });
    // Close only once everything settled: leave the page while interception is still active (unload / pagehide
    // beacons are then intercepted like any other request), then wait until nothing is in flight.
    const settled1 = await tr.settle();
    await page.goto('about:blank').catch((e) => consoleErr.push('about:blank: ' + e.message));
    const settled2 = await tr.settle();
    check(settled1 && settled2, `${S.id}/${shell}: every request decided by the interception before close (undecided ${tr.undecided.size}, total ${tr.total})`);
    if (tr.unfinished.size) info(`${S.id}/${shell}: ${tr.unfinished.size} request(s) answered locally but without a requestfinished event (keepalive at pagehide): ${[...tr.unfinished.values()].join(' | ')}`);
    await page.close();

    const env = ingest.map((x) => ({ ...x, env: decodeEnvelope(x.body) }));
    const tag = `${S.id}/${shell}`;
    if (S.expect) {
      const own = PID[S.expect], otherStore = S.expect === 'shem' ? 'shimi' : 'shem';
      check(state.hasSentry && state.sdk === '10.78.2', `${tag}: SDK loaded from plugin (version ${state.sdk})`);
      check(ingest.length > 0, `${tag}: envelope requests made (${ingest.length})`);
      check(ingest.every((x) => new URL(x.url).pathname === `/api/${own}/envelope/`), `${tag}: every request goes to /api/${own}/envelope/ (own project)`);
      check(ingest.every((x) => !x.url.includes(PID[otherStore]) && !x.url.includes(KEY[otherStore]) && !x.body.includes(PID[otherStore])), `${tag}: nothing to the ${otherStore} project ${PID[otherStore]}`);
      check(ingest.every((x) => new URL(x.url).searchParams.get('sentry_key') === KEY[S.expect]), `${tag}: sentry_key is the ${S.expect} public key`);
      const items = env.flatMap((x) => x.env.items);
      const errEv = items.find((i) => i.type === 'event' && JSON.stringify(i.payload).includes(marker));
      check(!!errEv, `${tag}: thrown test error captured`);
      check(items.some((i) => i.type === 'log'), `${tag}: log item sent (enableLogs)`);
      check(!items.some((i) => /replay/.test(i.type || '')), `${tag}: no replay items`);
      check(items.filter((i) => i.type === 'event' || i.type === 'transaction').every((i) => i.payload.environment === 'staging'), `${tag}: environment staging`);
      check(items.filter((i) => i.type === 'event').every((i) => (i.payload.tags || {}).store === S.expect), `${tag}: store tag ${S.expect}`);
      const all = ingest.map((x) => x.body + x.url).join('\n');
      check(!/SECRET-VIEW-TOKEN|token=|order=SHEM-TEST/.test(all), `${tag}: order token / fragment not sent`);
      check(!/ip_address/.test(all), `${tag}: no ip_address in payloads`);
      check(other.length === 0, `${tag}: no request to any other external host (${other.length})`);
    } else {
      check(!state.hasSentry && !state.cfg, `${tag}: SDK not loaded, no config`);
      check(ingest.length === 0, `${tag}: zero Sentry requests`);
      check(!served.some((p) => p.includes('/assets/sentry/')), `${tag}: no Sentry file requested`);
      check(other.length === 0, `${tag}: no request to any other external host`);
    }
    results.push({ scenario: S.id, shell, pageUrl, hasSentry: state.hasSentry, sdk: state.sdk, cfg: state.cfg, ingestUrls: ingest.map((x) => x.url), itemTypes: env.map((x) => x.env.items.map((i) => i.type).join(',')), otherHosts: other, served404: served.filter((p) => p.startsWith('404')), bodyHtmlLength: bodyHtml.length, bodyHtmlSha256: createHash('sha256').update(bodyHtml).digest('hex'), consoleErrors: consoleErr.slice(0, 10), screenshot: path.basename(shot) });
    writeFileSync(path.join(OUT, `${S.id}-${shell}.envelopes.json`), JSON.stringify(env.map((x) => ({ url: x.url, head: x.env.head, items: x.env.items })), null, 1));
  }
}
await sleep(1500);
const hitsBeforeClose = trap.hits.length - trapBase;
await browser.close();
await sleep(1000);
trapServer.close();
const escaped = trap.hits.slice(trapBase);
check(escaped.length === 0, `leak trap: 0 requests escaped interception during the Sentry scenarios (open: ${hitsBeforeClose}, incl. browser close: ${escaped.length})`);
check(!escaped.some((h) => /sentry/i.test(h.target + h.host)), 'leak trap: no request to any sentry host reached the trap');
writeFileSync(path.join(OUT, 'leak-trap.json'), JSON.stringify({ port: TRAP_PORT, socketsAccepted: trap.sockets, hits: trap.hits }, null, 1));

// Zero design change: identical rendered body DOM with and without Sentry (same shell, same offline API).
for (const [a, b] of [['shem-staging', 'shem-baseline-no-sentry'], ['shimi-staging', 'shimi-baseline-no-sentry']]) {
  for (const shell of ['index', 'admin', 'order-complete']) {
    const x = results.find((r) => r.scenario === a && r.shell === shell), y = results.find((r) => r.scenario === b && r.shell === shell);
    check(x && y && x.bodyHtmlSha256 === y.bodyHtmlSha256, `${a} vs ${b} /${shell}: body DOM identical (sha256 ${x?.bodyHtmlSha256.slice(0, 12)} vs ${y?.bodyHtmlSha256.slice(0, 12)}, ${x?.bodyHtmlLength} chars)`);
  }
}
writeFileSync(path.join(OUT, 'chromium-results.json'), JSON.stringify(results, null, 1));
writeFileSync(path.join(OUT, 'chromium-checks.log'), log.join('\n') + `\nTOTAL PASS ${log.length - failures} FAIL ${failures}\n`);
console.log(log.join('\n'));
console.log(`TOTAL PASS ${log.length - failures} FAIL ${failures}`);
process.exit(failures ? 1 : 0);

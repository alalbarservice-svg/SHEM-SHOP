// Unit test of assets/sentry/sentry-init.js with a fake Sentry global (no browser, no network).
// Run: node --test WP-TESTS/sentry/init.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const SRC = readFileSync(path.join(dir, '../../WP-PLUGIN/shem-shimi-commerce/assets/sentry/sentry-init.js'), 'utf8');
const SHEM_DSN = 'https://e1597491f2059e200651f29d49d01925@o4512157070327808.ingest.us.sentry.io/4512627606290432';

function load(cfg, withSentry = true) {
  const calls = [];
  const win = { SCC_SENTRY_CFG: cfg };
  if (withSentry) {
    win.Sentry = {
      init: (o) => calls.push(o),
      browserTracingIntegration: () => ({ name: 'BrowserTracing' }),
      replayIntegration: () => { throw new Error('replay must not be used'); },
    };
  }
  vm.runInNewContext(SRC, { window: win });
  return { calls, win };
}
const base = { dsn: SHEM_DSN, environment: 'staging', tracesSampleRate: 0.2, store: 'shem', shell: 'index', release: 'shem-storefront@abc' };

test('no config or no SDK: init is not called', () => {
  assert.equal(load(undefined).calls.length, 0);
  assert.equal(load({}).calls.length, 0);
  assert.equal(load(base, false).calls.length, 0);
});

test('init options: own DSN, staging, no PII, tracing, logs, no replay, no trace headers', () => {
  const { calls } = load(base);
  assert.equal(calls.length, 1);
  const o = calls[0];
  assert.equal(o.dsn, SHEM_DSN);
  assert.equal(o.environment, 'staging');
  assert.equal(o.release, 'shem-storefront@abc');
  assert.equal(o.sendDefaultPii, false);
  assert.equal(o.enableLogs, true);
  assert.equal(o.tracesSampleRate, 0.2);
  assert.equal(JSON.stringify(o.tracePropagationTargets), '[]'); // vm realm: compare by JSON
  assert.equal(o.dataCollection, undefined);
  assert.equal(JSON.stringify(o.integrations.map((i) => i.name)), '["BrowserTracing"]');
  assert.equal(o.replaysSessionSampleRate, undefined);
  assert.equal(o.replaysOnErrorSampleRate, undefined);
  assert.equal(JSON.stringify(o.initialScope.tags), JSON.stringify({ store: 'shem', shell: 'index' }));
});

test('init runs once per page', () => {
  const { calls, win } = load(base);
  vm.runInNewContext(SRC, { window: win });
  assert.equal(calls.length, 1);
});

test('beforeSend removes query, fragment (order view token), cookies, query_string', () => {
  const o = load(base).calls[0];
  const e = o.beforeSend({
    request: {
      url: 'http://localhost:8081/order-complete.html#order=SHEM-1&token=SECRET',
      query_string: 'a=1', cookies: { x: '1' }, data: 'body',
      headers: { Referer: 'http://localhost:8081/x?email=a@b.c', 'User-Agent': 'UA', Cookie: 'c=1' },
    },
    transaction: '/checkout?coupon=1',
    breadcrumbs: [
      { category: 'navigation', data: { from: '/a?x=1', to: '/order-complete.html#order=1&token=T' } },
      { category: 'fetch', data: { url: '/api/orders/1?token=T', method: 'GET' } },
      { category: 'console', level: 'log', message: 'customer: a@b.c' },
      { category: 'console', level: 'error', message: 'boom' },
    ],
  });
  assert.equal(e.request.url, 'http://localhost:8081/order-complete.html');
  assert.equal(e.request.query_string, undefined);
  assert.equal(e.request.cookies, undefined);
  assert.equal(e.request.data, undefined);
  assert.equal(e.request.headers.Referer, 'http://localhost:8081/x');
  assert.equal(e.request.headers.Cookie, undefined);
  assert.equal(e.request.headers['User-Agent'], 'UA');
  assert.equal(e.transaction, '/checkout');
  assert.equal(e.breadcrumbs.length, 3);
  assert.equal(e.breadcrumbs[0].data.to, '/order-complete.html');
  assert.equal(e.breadcrumbs[1].data.url, '/api/orders/1');
  assert.equal(e.breadcrumbs[2].message, 'boom');
  assert.doesNotMatch(JSON.stringify(e), /SECRET|token=|a@b\.c|email=/);
});

test('beforeSendTransaction / beforeSendSpan scrub span URLs and query attributes', () => {
  const o = load(base).calls[0];
  const t = o.beforeSendTransaction({
    transaction: '/', request: { url: 'http://localhost:8081/?q=1' },
    contexts: { trace: { data: { 'url.full': 'http://localhost:8081/?q=1', 'http.query': '?q=1' } } },
    spans: [{ description: 'GET /api/catalogue?token=T', data: { 'http.url': '/api/catalogue?token=T', 'http.query': '?token=T', 'http.fragment': '#x' } }],
  });
  assert.equal(t.request.url, 'http://localhost:8081/');
  assert.equal(t.spans[0].description, 'GET /api/catalogue');
  assert.equal(t.spans[0].data['http.url'], '/api/catalogue');
  assert.equal(t.spans[0].data['http.query'], undefined);
  assert.equal(t.contexts.trace.data['http.query'], undefined);
  assert.doesNotMatch(JSON.stringify(t), /token=|q=1/);
  const s = o.beforeSendSpan({ description: 'GET /x?y=1', data: { 'url.full': 'http://h/x?y=1' } });
  assert.equal(s.description, 'GET /x');
  assert.equal(s.data['url.full'], 'http://h/x');
});

test('beforeBreadcrumb drops low-level console, keeps errors, scrubs URLs', () => {
  const o = load(base).calls[0];
  assert.equal(o.beforeBreadcrumb({ category: 'console', level: 'info', message: 'x' }), null);
  assert.equal(o.beforeBreadcrumb({ category: 'console', level: 'warning', message: 'w' }).message, 'w');
  assert.equal(o.beforeBreadcrumb({ category: 'xhr', data: { url: '/api/x?a=1' } }).data.url, '/api/x');
});

const SECRET = /SECRET|QTOKEN|token=|email=|a@b\.c|utm_|order=|ver=|#frag/;

test('beforeSend scrubs exception messages and values (absolute URL, /path, bare #k=v pairs)', () => {
  const o = load(base).calls[0];
  const e = o.beforeSend({
    message: 'navigated to http://localhost:8081/order-complete.html#order=SHEM-1&token=SECRET',
    logentry: { message: 'fetch /api/checkout-status/SHEM-1?token=QTOKEN#frag failed', params: ['http://h/x?email=a@b.c'] },
    exception: { values: [
      { type: 'Error', value: 'Failed to load http://localhost:8081/order-complete.html#order=1&token=SECRET (status 0)' },
      { type: 'TypeError', value: "fetch '/api/x?email=a@b.c&utm_source=x' failed" },
      { type: 'Error', value: 'bad state #order=1&token=SECRET' },
      { type: 'Error', value: 'Error #5: keep me' },
    ] },
  });
  assert.equal(e.message, 'navigated to http://localhost:8081/order-complete.html');
  assert.equal(e.logentry.message, 'fetch /api/checkout-status/SHEM-1 failed');
  assert.equal(e.logentry.params[0], 'http://h/x');
  assert.equal(e.exception.values[0].value, 'Failed to load http://localhost:8081/order-complete.html (status 0)');
  assert.equal(e.exception.values[1].value, "fetch '/api/x' failed");
  assert.equal(e.exception.values[2].value, 'bad state ');
  assert.equal(e.exception.values[3].value, 'Error #5: keep me');
  assert.doesNotMatch(JSON.stringify(e), SECRET);
});

test('beforeSend scrubs stack frame filename / abs_path and mechanism data', () => {
  const o = load(base).calls[0];
  const e = o.beforeSend({
    exception: { values: [{ type: 'Error', value: 'x', mechanism: { type: 'onerror', data: { url: 'http://localhost:8081/?token=SECRET' } }, stacktrace: { frames: [
      { filename: 'http://localhost:8081/wp-content/plugins/shem-shimi-commerce/assets/sentry/sentry-init.js?ver=abc123', abs_path: 'http://localhost:8081/assets/app.js?ver=1#frag', lineno: 1 },
      { filename: 'http://localhost:8081/order-complete.html#order=1&token=SECRET', function: 'f' },
      { filename: '<anonymous>' },
    ] } }] },
  });
  const fr = e.exception.values[0].stacktrace.frames;
  assert.equal(fr[0].filename, 'http://localhost:8081/wp-content/plugins/shem-shimi-commerce/assets/sentry/sentry-init.js');
  assert.equal(fr[0].abs_path, 'http://localhost:8081/assets/app.js');
  assert.equal(fr[1].filename, 'http://localhost:8081/order-complete.html');
  assert.equal(fr[1].function, 'f');
  assert.equal(fr[2].filename, '<anonymous>');
  assert.equal(e.exception.values[0].mechanism.data.url, 'http://localhost:8081/');
  assert.doesNotMatch(JSON.stringify(e), SECRET);
});

test('breadcrumb data URLs (any key) and non-URL messages are scrubbed', () => {
  const o = load(base).calls[0];
  const b = o.beforeBreadcrumb({ category: 'ui.click', message: 'a[href="/p?token=SECRET"]', data: { 'url.full': 'http://h/a?x=1', href: '/b#token=SECRET', 'http.target': '/c?email=a@b.c', note: 'see http://h/d?utm_source=x' } });
  assert.equal(b.message, 'a[href="/p"]');
  assert.equal(b.data['url.full'], 'http://h/a');
  assert.equal(b.data.href, '/b');
  assert.equal(b.data['http.target'], '/c');
  assert.equal(b.data.note, 'see http://h/d');
  const w = o.beforeBreadcrumb({ category: 'console', level: 'error', message: 'boom at http://localhost:8081/#order=1&token=SECRET' });
  assert.equal(w.message, 'boom at http://localhost:8081/');
  const ev = o.beforeSend({ breadcrumbs: [{ category: 'fetch', data: { url: '/api/q?token=QTOKEN', method: 'GET' } }] });
  assert.equal(ev.breadcrumbs[0].data.url, '/api/q');
  assert.doesNotMatch(JSON.stringify([b, w, ev]), SECRET);
});

test('span descriptions and data (url.full, http.url, http.target, LoAF script attributes) are scrubbed', () => {
  const o = load(base).calls[0];
  const t = o.beforeSendTransaction({
    transaction: 'GET http://localhost:8081/?utm_source=x',
    contexts: { trace: { data: { 'url.full': 'http://localhost:8081/?q=1', 'http.target': '/?q=1' } } },
    spans: [
      { description: 'http://localhost:8081/wp-content/plugins/shem-shimi-commerce/assets/sentry/sentry-browser-10.78.2.min.js?ver=abc', data: { 'http.url': 'http://localhost:8081/x.js?ver=abc' } },
      { description: 'main thread', data: { 'browser.script.invoker': 'http://localhost:8081/app.js?ver=1#frag', 'browser.script.source_url': 'http://localhost:8081/app.js?ver=1', 'code.filepath': 'http://localhost:8081/app.js?ver=1', 'sentry.op': 'ui.long-animation-frame' } },
    ],
  });
  assert.equal(t.transaction, 'GET http://localhost:8081/');
  assert.equal(t.contexts.trace.data['url.full'], 'http://localhost:8081/');
  assert.equal(t.contexts.trace.data['http.target'], '/');
  assert.equal(t.spans[0].description, 'http://localhost:8081/wp-content/plugins/shem-shimi-commerce/assets/sentry/sentry-browser-10.78.2.min.js');
  assert.equal(t.spans[0].data['http.url'], 'http://localhost:8081/x.js');
  assert.equal(t.spans[1].data['browser.script.invoker'], 'http://localhost:8081/app.js');
  assert.equal(t.spans[1].data['browser.script.source_url'], 'http://localhost:8081/app.js');
  assert.equal(t.spans[1].data['code.filepath'], 'http://localhost:8081/app.js');
  assert.equal(t.spans[1].data['sentry.op'], 'ui.long-animation-frame');
  const s = o.beforeSendSpan({ description: 'GET /api/x?token=QTOKEN', data: { 'http.url': '/api/x?token=QTOKEN', 'url.query': '?token=QTOKEN' } });
  assert.equal(s.description, 'GET /api/x');
  assert.equal(s.data['http.url'], '/api/x');
  assert.equal(s.data['url.query'], undefined);
  assert.doesNotMatch(JSON.stringify([t, s]), SECRET);
});

test('beforeSendLog scrubs message and attributes', () => {
  const o = load(base).calls[0];
  const l = o.beforeSendLog({ level: 'info', message: 'at http://localhost:8081/order-complete.html#order=1&token=SECRET', attributes: { url: 'http://localhost:8081/?email=a@b.c', note: 'p=/api/q?token=QTOKEN', nested: { href: '/x#frag' } } });
  assert.equal(l.message, 'at http://localhost:8081/order-complete.html');
  assert.equal(l.attributes.url, 'http://localhost:8081/');
  assert.equal(l.attributes.note, 'p=/api/q');
  assert.equal(l.attributes.nested.href, '/x');
  assert.doesNotMatch(JSON.stringify(l), SECRET);
});

test('scrubbing leaves URL-free text and non-string values unchanged', () => {
  const o = load(base).calls[0];
  const e = o.beforeSend({ message: 'Cannot read properties of undefined (reading "price")', extra: { n: 5, ok: true, sel: '#root > div' }, exception: { values: [{ type: 'Error', value: 'a == b; x = 5' }] } });
  assert.equal(e.message, 'Cannot read properties of undefined (reading "price")');
  assert.equal(e.extra.n, 5);
  assert.equal(e.extra.ok, true);
  assert.equal(e.extra.sel, '#root > div');
  assert.equal(e.exception.values[0].value, 'a == b; x = 5');
});

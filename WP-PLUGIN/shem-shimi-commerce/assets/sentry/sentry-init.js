/*
 * SHEM-SHIMI staging error monitoring: initialises the vendored Sentry browser SDK.
 * Printed only by includes/modules/core-sentry.php when its staging gate passes; config comes from
 * window.SCC_SENTRY_CFG (dsn, environment, tracesSampleRate, store, shell, release).
 * Privacy: sendDefaultPii false, no Session Replay, no trace headers on the shop's own API calls,
 * query strings and #fragments removed from every URL and from URLs inside free text (exception messages/values,
 * stack frame filenames, breadcrumbs, span names/attributes, log messages/attributes; the order-complete page carries
 * its view token in the fragment), cookies / query_string dropped, console breadcrumbs below warning dropped.
 * Touches no DOM and no styles.
 */
(function (w) {
  'use strict';
  var cfg = w.SCC_SENTRY_CFG;
  var S = w.Sentry;
  if (!cfg || !cfg.dsn || !S || typeof S.init !== 'function' || w.__SCC_SENTRY_STARTED) return;
  w.__SCC_SENTRY_STARTED = true;

  // A URL value (request.url, frame filename, span url attribute): drop everything from the first ? or #.
  function scrubUrl(u) {
    if (typeof u !== 'string') return u;
    var i = u.search(/[?#]/);
    return i === -1 ? u : u.slice(0, i);
  }
  // Free text (exception message/value, log message, span description, breadcrumb message): remove the query and
  // fragment of every absolute URL and every /path in it, and any remaining ?k=v / #k=v / &k=v pairs
  // (e.g. "#order=1&token=..." quoted without its URL). Text such as "Error #5" (no '=') is kept.
  var ABS_URL = /\b([a-z][a-z0-9+.\-]*:\/\/[^\s"'<>`?#]*)[?#][^\s"'<>`]*/gi;
  var PATH_URL = /(^|[\s"'(\[=,])(\/[^\s"'<>`?#]*)[?#][^\s"'<>`]*/g;
  var KV_PAIR = /[?#&][A-Za-z0-9_.\-\[\]%]+=[^\s"'<>`&#]*/g;
  function scrubText(t) {
    if (typeof t !== 'string') return t;
    return t.replace(ABS_URL, '$1').replace(PATH_URL, '$1$2').replace(KV_PAIR, '');
  }
  // Keys whose value is a URL (cut at ? / #). Any other string value is scrubbed as free text.
  var URL_KEY = /(^|[._])(url|uri|href|from|to|referr?er|filename|abs_path|filepath|file\.path|source_url|invoker|target)$/i;
  var DROP_KEYS = ['http.query', 'http.fragment', 'url.query', 'url.fragment', 'query_string'];
  function scrubData(d, depth) {
    if (!d || typeof d !== 'object') return d;
    depth = depth || 0;
    for (var j = 0; j < DROP_KEYS.length; j++) delete d[DROP_KEYS[j]];
    for (var k in d) {
      if (!Object.prototype.hasOwnProperty.call(d, k)) continue;
      var v = d[k];
      if (typeof v === 'string') d[k] = URL_KEY.test(k) ? scrubUrl(v) : scrubText(v);
      else if (v && typeof v === 'object' && depth < 4) scrubData(v, depth + 1);
    }
    return d;
  }
  function scrubRequest(r) {
    if (!r || typeof r !== 'object') return;
    if (r.url) r.url = scrubUrl(r.url);
    delete r.query_string;
    delete r.cookies;
    delete r.data;
    if (r.headers) {
      for (var h in r.headers) {
        if (/^referr?er$/i.test(h)) r.headers[h] = scrubUrl(r.headers[h]);
        else if (/^(cookie|authorization|x-wp-nonce)$/i.test(h)) delete r.headers[h];
      }
    }
  }
  function scrubFrames(st) {
    if (!st || !st.frames) return;
    for (var f = 0; f < st.frames.length; f++) {
      var fr = st.frames[f];
      if (!fr) continue;
      if (typeof fr.filename === 'string') fr.filename = scrubUrl(fr.filename);
      if (typeof fr.abs_path === 'string') fr.abs_path = scrubUrl(fr.abs_path);
      if (typeof fr.module === 'string') fr.module = scrubText(fr.module);
    }
  }
  function scrubBreadcrumb(b) {
    if (!b) return b;
    if (b.category === 'console' && b.level !== 'warning' && b.level !== 'error') return null;
    if (b.data) scrubData(b.data);
    if (b.category === 'navigation' || b.category === 'fetch' || b.category === 'xhr') b.message = scrubUrl(b.message);
    else b.message = scrubText(b.message);
    return b;
  }
  function scrubSpan(sp) {
    if (!sp) return sp;
    if (typeof sp.description === 'string') sp.description = scrubText(sp.description);
    if (typeof sp.name === 'string') sp.name = scrubText(sp.name);
    scrubData(sp.data);
    scrubData(sp.attributes);
    return sp;
  }
  function scrubEvent(e) {
    if (!e) return e;
    scrubRequest(e.request);
    if (typeof e.transaction === 'string') e.transaction = scrubText(e.transaction);
    if (typeof e.message === 'string') e.message = scrubText(e.message);
    else if (e.message && typeof e.message === 'object') scrubData(e.message);
    if (e.logentry) scrubData(e.logentry);
    if (e.exception && e.exception.values) {
      for (var x = 0; x < e.exception.values.length; x++) {
        var ex = e.exception.values[x];
        if (!ex) continue;
        if (typeof ex.value === 'string') ex.value = scrubText(ex.value);
        scrubFrames(ex.stacktrace);
        if (ex.mechanism && ex.mechanism.data) scrubData(ex.mechanism.data);
      }
    }
    if (e.threads && e.threads.values) for (var t = 0; t < e.threads.values.length; t++) if (e.threads.values[t]) scrubFrames(e.threads.values[t].stacktrace);
    if (e.breadcrumbs) {
      var out = [];
      for (var i = 0; i < e.breadcrumbs.length; i++) { var b = scrubBreadcrumb(e.breadcrumbs[i]); if (b) out.push(b); }
      e.breadcrumbs = out;
    }
    if (e.contexts) scrubData(e.contexts);
    if (e.extra) scrubData(e.extra);
    if (e.spans) for (var s = 0; s < e.spans.length; s++) scrubSpan(e.spans[s]);
    return e;
  }

  S.init({
    dsn: cfg.dsn,
    environment: cfg.environment || 'staging',
    release: cfg.release || undefined,
    sendDefaultPii: false,
    integrations: [S.browserTracingIntegration()],
    tracesSampleRate: typeof cfg.tracesSampleRate === 'number' ? cfg.tracesSampleRate : 0,
    tracePropagationTargets: [],
    enableLogs: true,
    initialScope: { tags: { store: cfg.store, shell: cfg.shell } },
    beforeBreadcrumb: scrubBreadcrumb,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeSendSpan: scrubSpan,
    beforeSendLog: function (log) {
      if (!log) return log;
      if (typeof log.message === 'string') log.message = scrubText(log.message);
      if (typeof log.body === 'string') log.body = scrubText(log.body);
      if (log.attributes) scrubData(log.attributes);
      return log;
    },
  });
})(window);

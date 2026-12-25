<?php
// CLI only: never runnable through a web server, even if this folder is ever copied to one.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
/**
 * Gate test for includes/modules/core-sentry.php (staging-only Sentry). Standalone: no WordPress, no network.
 * Run: php WP-TESTS/sentry/gate-test.php
 * Every scenario runs in its own PHP process (render-head.php), because wp-config constants cannot be redefined.
 */
$R = __DIR__ . '/render-head.php';
$PLUGIN = dirname(__DIR__, 2) . '/WP-PLUGIN/shem-shimi-commerce';
$DSN = [
    'shem'  => 'https://e1597491f2059e200651f29d49d01925@o4512157070327808.ingest.us.sentry.io/4512627606290432',
    'shimi' => 'https://57e33e995394afe4c7a6b0ece8aaf63a@o4512157070327808.ingest.us.sentry.io/4512627606421504',
];
$PID = ['shem' => '4512627606290432', 'shimi' => '4512627606421504'];
$pass = 0; $fail = 0; $fails = [];
function ok($c, $n, $d = '') { global $pass, $fail, $fails; if ($c) { $pass++; return; } $fail++; $fails[] = $n . ($d !== '' ? ' :: ' . $d : ''); }
function run(array $sc): string {
    global $R;
    $cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($R) . ' ' . escapeshellarg(json_encode($sc)) . ' 2>&1';
    return (string) shell_exec($cmd);
}
$shem  = ['enable' => true, 'store' => 'shem',  'role' => 'shem',  'env_type' => 'staging', 'home' => 'http://localhost:8081', 'shell' => 'index'];
$shimi = ['enable' => true, 'store' => 'shimi', 'role' => 'shimi', 'env_type' => 'staging', 'home' => 'http://localhost:8082', 'shell' => 'index'];

// (a) live / default config: nothing printed.
$off = [
    'a1 default: no constants, production env'            => ['env_type' => 'production', 'home' => 'https://shem.example', 'shell' => 'index'],
    'a2 default: no constants, staging env, staging host' => ['env_type' => 'staging', 'home' => 'http://localhost:8081', 'shell' => 'index'],
    'a3 live: all constants but env production'           => array_merge($shem, ['env_type' => 'production']),
    'a4 live: all constants but env local'                => array_merge($shem, ['env_type' => 'local']),
    'a5 live host (chatgpt.site) SHEM'                    => array_merge($shem, ['home' => 'https://shem-menswear.genial-comet-8090.chatgpt.site']),
    'a6 live host (chatgpt.site) SHIMI'                   => array_merge($shimi, ['home' => 'https://shimi-basics.genial-comet-8090.chatgpt.site']),
    'a7 enable missing'                                   => array_merge($shem, ['enable' => null]),
    'a8 enable false'                                     => array_merge($shem, ['enable' => false]),
    'a9 enable "1" (string, not true)'                    => array_merge($shem, ['enable' => '1']),
    'a10 enable 1 (int, not true)'                        => array_merge($shem, ['enable' => 1]),
    'a11 store missing'                                   => array_merge($shem, ['store' => null]),
    'a12 store unknown'                                   => array_merge($shem, ['store' => 'other', 'role' => 'other']),
    'a13 SHIMI site, SCC_ROLE missing (defaults to shem)' => array_merge($shimi, ['role' => null]),
    'a14 SHIMI site claiming store shem (role missing)'   => array_merge($shimi, ['store' => 'shem', 'role' => null]),
    'a15 SHEM constants on SHIMI host'                    => array_merge($shem, ['home' => 'http://localhost:8082']),
    'a16 SHIMI constants on SHEM host'                    => array_merge($shimi, ['home' => 'http://localhost:8081']),
    'a17 role/store mismatch shem/shimi'                  => array_merge($shem, ['role' => 'shimi']),
    'a18 https scheme not allowlisted'                    => array_merge($shem, ['home' => 'https://localhost:8081']),
    'a19 unknown shell'                                   => array_merge($shem, ['shell' => 'other']),
    'a20 home without port'                               => array_merge($shem, ['home' => 'http://localhost']),
];
foreach ($off as $name => $sc) {
    $out = run($sc);
    ok($out === '', "$name -> prints nothing", 'got ' . substr($out, 0, 160));
    ok(stripos($out, 'sentry') === false, "$name -> no sentry reference");
}

// (b) staging SHEM, (c) staging SHIMI: only the own DSN, every shell.
foreach (['shem' => $shem, 'shimi' => $shimi] as $store => $base) {
    $other = $store === 'shem' ? 'shimi' : 'shem';
    foreach (['index', 'admin', 'order-complete'] as $shell) {
        $out = run(array_merge($base, ['shell' => $shell, 'plugin_url' => $base['home'] . '/wp-content/plugins/shem-shimi-commerce']));
        $tag = "$store/$shell";
        ok(substr_count($out, '<script') === 3, "$tag 3 script tags", substr($out, 0, 200));
        ok(strpos($out, $DSN[$store]) !== false, "$tag own DSN present");
        ok(strpos($out, $DSN[$other]) === false, "$tag other store DSN absent");
        ok(strpos($out, $PID[$other]) === false, "$tag other project id absent");
        ok(substr_count($out, 'ingest.us.sentry.io') === 1, "$tag exactly one DSN");
        ok(strpos($out, $base['home'] . '/wp-content/plugins/shem-shimi-commerce/assets/sentry/sentry-browser-10.78.2.min.js?ver=') !== false, "$tag SDK served from the plugin (same origin, no CDN)");
        ok(preg_match('#src="https?://(?!localhost:808[12]/)#', $out) === 0, "$tag no third-party script src");
        ok(stripos($out, 'sentry-cdn') === false && stripos($out, 'browser.sentry') === false, "$tag no CDN url");
        ok(preg_match('#window\.SCC_SENTRY_CFG=(\{.*?\});#', $out, $m) === 1, "$tag config printed");
        $cfg = json_decode($m[1] ?? 'null', true);
        ok(is_array($cfg) && $cfg['dsn'] === $DSN[$store] && $cfg['environment'] === 'staging' && $cfg['store'] === $store && $cfg['shell'] === $shell, "$tag config values", json_encode($cfg));
        ok(is_array($cfg) && $cfg['tracesSampleRate'] > 0 && $cfg['tracesSampleRate'] <= 0.25, "$tag modest tracesSampleRate");
        ok(stripos($out, '<style') === false && stripos($out, '<link') === false && stripos($out, '<div') === false, "$tag no markup or CSS added");
    }
}

// (d) the browser init: sendDefaultPii false, no replay, enableLogs, browserTracing, no trace headers.
$init = (string) file_get_contents($PLUGIN . '/assets/sentry/sentry-init.js');
ok(preg_match('/sendDefaultPii:\s*false/', $init) === 1, 'init sendDefaultPii: false');
ok(preg_match('/sendDefaultPii:\s*true/', $init) === 0, 'init never sendDefaultPii: true');
ok(preg_match('/replay\w*Integration|getReplay|Sentry\.Replay/i', $init) === 0, 'init has no replay integration');
ok(preg_match('/replaysSessionSampleRate|replaysOnErrorSampleRate/', $init) === 0, 'init has no replay sample rates');
ok(preg_match('/enableLogs:\s*true/', $init) === 1, 'init enableLogs: true');
ok(strpos($init, 'browserTracingIntegration()') !== false, 'init browserTracingIntegration');
ok(preg_match('/tracePropagationTargets:\s*\[\]/', $init) === 1, 'init no trace headers to own API');
ok(stripos($init, 'dataCollection') === false, 'init does not set dataCollection (it would make sendDefaultPii ignored)');
$sdk = (string) file_get_contents($PLUGIN . '/assets/sentry/sentry-browser-10.78.2.min.js');
ok($sdk !== '' && strpos($sdk, '10.78.2') !== false, 'vendored SDK present, version 10.78.2');
ok(strpos($sdk, 'rrweb') === false && strpos($sdk, 'sentryReplaySession') === false, 'vendored SDK contains no replay (rrweb) code');
$sums = (string) file_get_contents($PLUGIN . '/assets/sentry/SHA256SUMS');
ok(strpos($sums, hash('sha256', $sdk) . '  sentry-browser-10.78.2.min.js') !== false, 'vendored SDK matches SHA256SUMS');
// Every file the module serves (SDK + init) and the license must be listed, and every listed hash must match.
$listed = [];
foreach (preg_split('/\R/', trim($sums)) as $line) {
    if (preg_match('/^([0-9a-f]{64})  (\S+)$/', $line, $mm)) $listed[$mm[2]] = $mm[1];
}
foreach (['sentry-browser-10.78.2.min.js', 'sentry-init.js', 'LICENSE-sentry-browser.txt'] as $fn) {
    ok(isset($listed[$fn]), "SHA256SUMS lists $fn");
}
foreach ($listed as $fn => $h) {
    $p = $PLUGIN . '/assets/sentry/' . $fn;
    ok(is_readable($p) && hash_file('sha256', $p) === $h, "SHA256SUMS hash matches $fn", is_readable($p) ? hash_file('sha256', $p) : 'missing');
}
ok(count($listed) === count(glob($PLUGIN . '/assets/sentry/*')) - 1, 'SHA256SUMS covers every file in assets/sentry (except itself)');

// (e) pure decide(): DSN validation, including a trailing newline (F1: '$' without D accepted "...\n").
if (!defined('ABSPATH')) define('ABSPATH', '/tmp/');
if (!function_exists('add_action')) { function add_action(...$a) {} }
if (!defined('SCC_DIR')) define('SCC_DIR', $PLUGIN . '/');
require_once $PLUGIN . '/includes/modules/core-sentry.php';
$cfgOf = function (string $dsn): array {
    return ['environment' => 'staging', 'traces_sample_rate' => 0.2, 'stores' => ['shem' => ['dsn' => $dsn, 'allowed_origins' => ['http://localhost:8081'], 'shells' => ['index']]]];
};
$envOk = ['enable' => true, 'store' => 'shem', 'role' => 'shem', 'env_type' => 'staging', 'home' => 'http://localhost:8081', 'shell' => 'index'];
$dsnCases = [
    'e1 valid DSN'                         => [$DSN['shem'], true],
    'e2 trailing newline'                  => [$DSN['shem'] . "\n", false],
    'e3 trailing CRLF'                     => [$DSN['shem'] . "\r\n", false],
    'e4 trailing space'                    => [$DSN['shem'] . ' ', false],
    'e5 leading newline'                   => ["\n" . $DSN['shem'], false],
    'e6 embedded newline before project'   => [str_replace('.io/', ".io/\n", $DSN['shem']), false],
    'e7 http scheme'                       => [str_replace('https://', 'http://', $DSN['shem']), false],
    'e8 non-sentry host'                   => ['https://e1597491f2059e200651f29d49d01925@o1.ingest.us.sentry.io.evil.com/4512627606290432', false],
    'e9 path suffix'                       => [$DSN['shem'] . '/x', false],
    'e10 query suffix'                     => [$DSN['shem'] . '?x=1', false],
];
foreach ($dsnCases as $name => [$dsn, $on]) {
    $r = Scc_Sentry::decide($envOk, $cfgOf($dsn));
    ok($on ? (is_array($r) && $r['dsn'] === $dsn) : $r === null, "$name -> " . ($on ? 'on' : 'off'), json_encode($r));
}

echo "sentry gate-test: PASS $pass FAIL $fail\n";
foreach ($fails as $f) echo "  FAIL $f\n";
exit($fail === 0 ? 0 : 1);

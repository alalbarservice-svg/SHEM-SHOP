<?php
// Instagram funnel: plugin-side checks (CLI only, no WordPress, no network). php WP-TESTS/instagram-funnel/run.php
if (PHP_SAPI !== 'cli') exit;
$h = __DIR__ . '/plugin-events-test.php'; $tmp = sys_get_temp_dir() . '/igf-' . getmypid(); @mkdir($tmp);
$fails = 0; $n = 0;
function run_case(array $sc): array { global $h, $tmp; $f = "$tmp/s.json"; $o = "$tmp/o.json"; @unlink($o);
    file_put_contents($f, json_encode($sc + ['home' => 'https://shop.test', 'origin' => 'https://shop.test'], JSON_UNESCAPED_UNICODE));
    exec('php ' . escapeshellarg($h) . ' ' . escapeshellarg($f) . ' ' . escapeshellarg($o) . ' 2>&1', $out, $rc);
    $r = json_decode((string) @file_get_contents($o), true); if (!is_array($r)) { fwrite(STDERR, implode("\n", $out) . "\n"); return []; } return $r; }
function check(bool $c, string $name) { global $fails, $n; $n++; echo ($c ? 'PASS ' : 'FAIL ') . $name . "\n"; if (!$c) $fails++; }
function stored(array $r): array { foreach ($r['db_after']['wp_scc_cx_events'] ?? [] as $row) return json_decode($row['data'], true); return []; }
$post = fn(string $role, array $body) => run_case(['role' => $role, 'mode' => 'router', 'method' => 'POST', 'path' => '/api/experience/events', 'body' => json_encode($body, JSON_UNESCAPED_UNICODE)]);
$sid = 'instagram-session-12345';
$r = $post('shem', ['sessionId' => $sid, 'event' => 'campaign_landing', 'consent' => true, 'source' => 'Instagram', 'medium' => 'bio', 'campaign' => 'winter-26', 'customerEmail' => 'PRIVATE-DO-NOT-STORE']);
$d = stored($r);
check(($r['status'] ?? null) === 201, 'SHEM campaign_landing accepted (201)');
check(($d['detail']['source'] ?? '') === 'instagram' && ($d['detail']['medium'] ?? '') === 'bio' && ($d['detail']['campaign'] ?? '') === 'winter-26', 'SHEM stores lower-cased source/medium/campaign');
check(!str_contains(json_encode($d), 'PRIVATE'), 'SHEM never stores extra fields (email)');
$r = $post('shem', ['sessionId' => $sid, 'event' => 'instagram_click', 'consent' => true, 'route' => 'home', 'source' => '<script>', 'campaign' => str_repeat('x', 41)]);
$d = stored($r);
check(($r['status'] ?? null) === 201 && ($d['detail']['route'] ?? '') === 'home', 'SHEM instagram_click accepted with route');
check(!isset($d['detail']['source']) && !str_contains(json_encode($d), 'script'), 'SHEM invalid utm values dropped, not stored');
$r = $post('shem', ['sessionId' => $sid, 'event' => 'campaign_landing', 'consent' => true, 'source' => 'ig', 'campaign' => '0501234567']);
check(($r['status'] ?? null) === 201 && (stored($r)['detail']['campaign'] ?? 'x') === '' && !str_contains(json_encode(stored($r)), '0501234567'), 'SHEM bare-digit utm value (phone) never stored');
$r = $post('shem', ['sessionId' => $sid, 'event' => 'instagram_click', 'consent' => false]);
check(($r['status'] ?? null) === 400 && empty($r['db_after']['wp_scc_cx_events']), 'SHEM no consent -> 400, nothing stored');
$r = $post('shem', ['sessionId' => $sid, 'event' => 'instagram_dm', 'consent' => true]);
check(($r['status'] ?? null) === 400, 'SHEM unknown event -> 400');
$r = $post('shem', ['sessionId' => $sid, 'event' => 'cart_add', 'consent' => true, 'route' => 'product', 'productId' => 'p1']);
check(($r['status'] ?? null) === 201 && !isset(stored($r)['detail']['source']), 'SHEM existing event without utm unchanged (no source key)');
// SHIMI: the experience module is SHEM-only; the endpoint must not exist there.
$r = $post('shimi', ['sessionId' => $sid, 'event' => 'instagram_click', 'consent' => true]);
check(($r['status'] ?? 200) >= 400 && empty($r['db_after']['wp_scc_cx_events']), 'SHIMI has no experience/Instagram endpoint (status ' . ($r['status'] ?? 'null') . ')');
// Admin report: campaigns aggregated from the funnel query.
$r = run_case(['role' => 'shem', 'mode' => 'router', 'method' => 'GET', 'path' => '/api/admin/experience', 'auth' => 'admin', 'nonce' => true,
    'results' => [[['event' => 'campaign_landing', 'events' => '2', 'sessions' => '2']], [['source' => 'instagram', 'campaign' => 'winter-26', 'event' => 'campaign_landing', 'events' => '2', 'sessions' => '2']], []]]);
$b = json_decode($r['body_raw'] ?? '{}', true);
check(($r['status'] ?? null) === 200 && ($b['campaigns'][0] ?? null) === ['source' => 'instagram', 'campaign' => 'winter-26', 'event' => 'campaign_landing', 'events' => 2, 'sessions' => 2], 'SHEM admin report returns campaigns');
$q = $r['sql'][1]['sql'] ?? '';
check(str_contains($q, "'\$.detail.source'") && str_contains($q, 'GROUP BY source, campaign, event') && count($r['sql'][1]['args'] ?? []) === 7, 'SHEM campaigns query: detail.source, grouped, 1 date + 6 funnel events bound');
$r = run_case(['role' => 'shem', 'mode' => 'router', 'method' => 'GET', 'path' => '/api/admin/experience', 'auth' => 'none']);
check(($r['status'] ?? 200) >= 400, 'SHEM admin report refused without admin (status ' . ($r['status'] ?? 'null') . ')');
echo "\n$n checks, $fails failed\n"; exit($fails ? 1 : 0);

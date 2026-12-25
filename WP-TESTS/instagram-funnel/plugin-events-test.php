<?php
// Instagram funnel plugin test (CLI only). Runs the REAL plugin bootstrap and REAL Scc_Router::dispatch() with an in-memory
// \$wpdb. Usage: php WP-TESTS/instagram-funnel/plugin-events-test.php <scenario.json> <out.json>  (driven by run.php).
if (PHP_SAPI !== 'cli') exit;
// Browser-run variant of harness-integ.php: adds mode=shell (full theme shell via the theme's own storefront_render_shell(), with the
// REAL plugin bootstrap loaded) and prints router responses to stdout as JSON. Usage: php harness-browser.php <plugin_dir> <scenario.json> <out.json>
// Loads the REAL plugin bootstrap (shem-shimi-commerce.php), fires plugins_loaded (real glob of ALL includes/modules/*.php,
// i.e. contact-strip code and core-sentry.php together), then either runs the REAL Scc_Router::dispatch() for one request
// (mode=router) or fires the theme hook storefront_shell_head for one shell (mode=head). In-memory $wpdb, WP stubs only.
[$_, $scenFile, $outFile] = $argv; $dir = dirname(__DIR__, 2) . '/WP-PLUGIN/shem-shimi-commerce';
$S = json_decode(file_get_contents($scenFile), true);
$GLOBALS['S'] = $S;
define('ABSPATH', '/tmp/fake-wp/');
if (array_key_exists('role', $S) && $S['role'] !== null) define('SCC_ROLE', $S['role']);
if (array_key_exists('enable', $S) && $S['enable'] !== null) define('SCC_SENTRY_ENABLE', $S['enable']);
if (array_key_exists('store', $S) && $S['store'] !== null) define('SCC_SENTRY_STORE', $S['store']);
const ARRAY_A = 'ARRAY_A'; const OBJECT = 'OBJECT';
$GLOBALS['__status'] = null; $GLOBALS['__hooks'] = [];
function add_action($h, $cb, $prio = 10, $n = 1) { $GLOBALS['__hooks'][$h][$prio][] = $cb; return true; }
function add_filter($h, $cb, $prio = 10, $n = 1) { return true; }
function has_action($h, $cb = false) { return !empty($GLOBALS['__hooks'][$h]); }
function remove_action(...$a) { return true; }
function do_action($h, ...$a) { $done = []; while (true) { $hs = $GLOBALS['__hooks'][$h] ?? []; ksort($hs); $next = null; foreach (array_keys($hs) as $p) if (!in_array($p, $done, true)) { $next = $p; break; } if ($next === null) break; $done[] = $next; foreach ($hs[$next] as $cb) call_user_func_array($cb, $a); } }
function apply_filters($tag, $v = null, ...$rest) { return $v; }
function register_activation_hook(...$a) {} function register_deactivation_hook(...$a) {}
function add_shortcode(...$a) {} function wp_next_scheduled(...$a) { return true; } function wp_schedule_event(...$a) {}
function wp_json_encode($d, $f = 0) { return json_encode($d, $f); }
function wp_generate_uuid4() { return '00000000-0000-4000-8000-000000000000'; }
function get_option($k, $d = false) { if ($k === 'scc_db_version') return SCC_VERSION; if ($k === 'scc_admin_db_version') return 'admin-2'; if ($k === 'scc_channel_db_version') return '1.0.0'; if ($k === 'blog_public') return (($GLOBALS['S']['env_type'] ?? 'production') === 'production') ? '1' : '0'; return $d; }
function update_option(...$a) { return true; } function add_option(...$a) { return true; } function delete_option(...$a) { return true; }
function wp_upload_dir() { return ['error' => 'stub', 'basedir' => '/nonexistent', 'baseurl' => 'https://shop.test/u']; }
function is_user_logged_in() { return in_array($GLOBALS['S']['auth'] ?? 'none', ['admin', 'user'], true); }
function current_user_can($c) { return ($GLOBALS['S']['auth'] ?? 'none') === 'admin'; }
function wp_verify_nonce($n, $a) { return $n === 'GOODNONCE' ? 1 : false; }
function wp_create_nonce($a) { return 'GOODNONCE'; }
function wp_get_current_user() { return (object) ['ID' => is_user_logged_in() ? 7 : 0, 'user_login' => 'tester', 'user_email' => 't@example.test']; }
function get_current_user_id() { return is_user_logged_in() ? 7 : 0; }
function home_url($p = '') { return ($GLOBALS['S']['home'] ?? 'https://shop.test') . $p; } function site_url($p = '') { return home_url($p); }
function admin_url($p = '') { return home_url('/wp-admin/' . ltrim($p, '/')); }
function wp_get_environment_type() { return $GLOBALS['S']['env_type'] ?? 'production'; }
function plugins_url($path = '', $file = '') { return rtrim(home_url(), '/') . '/wp-content/plugins/shem-shimi-commerce' . ($path !== '' ? '/' . ltrim($path, '/') : ''); }
function wp_parse_url($u, $c = -1) { return parse_url($u, $c); }
function untrailingslashit($s) { return rtrim($s, '/\\'); } function trailingslashit($s) { return rtrim($s, '/\\') . '/'; }
function wp_unslash($v) { return $v; } function sanitize_text_field($s) { return trim(strip_tags((string) $s)); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return (string) $s; } function esc_js($s) { return addslashes((string) $s); } function __($s, $d = null) { return $s; }
function is_ssl() { return true; } function is_admin() { return false; }
function status_header($s) { $GLOBALS['__status'] = $s; } function nocache_headers() {}
final class FakeWpdb {
    public string $prefix = 'wp_'; public array $tables = []; public $posts = 'wp_posts'; public $postmeta = 'wp_postmeta'; public $users = 'wp_users'; public $usermeta = 'wp_usermeta'; public $options = 'wp_options'; public $term_relationships = 'wp_term_relationships'; public $term_taxonomy = 'wp_term_taxonomy'; public $terms = 'wp_terms'; public $last_error = ''; public $insert_id = 0;
    public function prepare($sql, ...$args) { if (count($args) === 1 && is_array($args[0])) $args = $args[0]; return json_encode(['sql' => $sql, 'args' => $args]); }
    private function dec($q) { $d = json_decode($q, true); return is_array($d) && isset($d['sql']) ? $d : ['sql' => $q, 'args' => []]; }
    public function get_var($q) { $d = $this->dec($q);
        if (preg_match('/SELECT data FROM (\S+) WHERE id=%s/', $d['sql'], $m)) return $this->tables[$m[1]][$d['args'][0]]['data'] ?? null;
        if (str_starts_with($d['sql'], 'SELECT COUNT(*) FROM wp_scc_cx_events')) return '0';
        throw new RuntimeException('unsupported get_var: ' . $d['sql']); }
    public function query($q) { $d = $this->dec($q);
        if (preg_match('/REPLACE INTO (\S+) \(id,data,updated_at\)/', $d['sql'], $m)) { $this->tables[$m[1]][$d['args'][0]] = ['data' => $d['args'][1], 'updated_at' => 'TS']; return 1; }
        if (preg_match('/^(START TRANSACTION|COMMIT|ROLLBACK)/', $d['sql'])) return 1;
        if (str_starts_with($d['sql'], 'DELETE FROM wp_scc_cx_events')) return 1;
        throw new RuntimeException('unsupported query: ' . $d['sql']); }
    public function get_results($q, $o = null) { $d = $this->dec($q); $GLOBALS['__sql'][] = $d; return $GLOBALS['S']['results'][count($GLOBALS['__sql']) - 1] ?? []; }
    public function esc_like($s) { return addcslashes($s, '_%\\'); } public function get_row(...$a) { return null; } public function get_col(...$a) { return []; }
    public function get_charset_collate() { return ''; }
    public function insert(...$a) { return 1; } public function update(...$a) { return 1; } public function delete(...$a) { return 1; } public function suppress_errors($b = true) { return false; }
}
$GLOBALS['wpdb'] = new FakeWpdb();
final class InputWrap {
    public $context; private $d = ''; private $p = 0; private $h = null;
    public function stream_open($path, $mode, $o, &$op) {
        if (strtolower($path) === 'php://input') { $this->d = (string) ($GLOBALS['S']['body'] ?? ''); return true; }
        stream_wrapper_restore('php'); $this->h = fopen($path, $mode); stream_wrapper_unregister('php'); stream_wrapper_register('php', 'InputWrap'); return (bool) $this->h;
    }
    public function stream_read($n) { if ($this->h) return fread($this->h, $n); $r = substr($this->d, $this->p, $n); $this->p += strlen($r); return $r; }
    public function stream_write($x) { return $this->h ? fwrite($this->h, $x) : 0; }
    public function stream_eof() { return $this->h ? feof($this->h) : $this->p >= strlen($this->d); }
    public function stream_stat() { return []; } public function stream_close() { if ($this->h) fclose($this->h); }
}
// ---- REAL bootstrap
require rtrim($dir, '/') . '/shem-shimi-commerce.php';
do_action('plugins_loaded');
$GLOBALS['__loaded'] = array_map('basename', array_values(array_filter(get_included_files(), fn($f) => str_contains($f, '/includes/modules/'))));
$GLOBALS['__role'] = SCC_ROLE;
if (($S['mode'] ?? 'router') === 'shell') {
    define('STOREFRONT_DIR', rtrim($S['theme_dir'], '/') . '/'); define('STOREFRONT_CONFIG', require STOREFRONT_DIR . 'inc/config.php');
    require STOREFRONT_DIR . 'inc/shell.php';
    file_put_contents($outFile, storefront_render_shell($S['shell'] ?? 'index')); exit;
}
if (($S['mode'] ?? 'router') === 'head') {
    ob_start(); do_action('storefront_shell_head', $S['shell'] ?? 'index'); $html = ob_get_clean();
    file_put_contents($outFile, json_encode(['head' => $html, 'role' => SCC_ROLE, 'modules' => count($GLOBALS['__loaded']), 'sentry_loaded' => in_array('core-sentry.php', $GLOBALS['__loaded'], true)], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    exit;
}
foreach (($S['seed'] ?? []) as $k => $v) Scc_Docs::set_setting($k, $v);
foreach (($S['raw_rows'] ?? []) as $k => $raw) $GLOBALS['wpdb']->tables['wp_scc_settings'][$k] = ['data' => $raw, 'updated_at' => 'TS'];
$GLOBALS['__db_before'] = $GLOBALS['wpdb']->tables;
$_SERVER['REQUEST_METHOD'] = $S['method']; $_SERVER['REQUEST_URI'] = $S['path']; $_SERVER['HTTP_HOST'] = 'shop.test'; if (isset($S['body'])) $_SERVER['CONTENT_LENGTH'] = strlen($S['body']);
if (($S['method'] ?? 'GET') !== 'GET') { $_SERVER['HTTP_ORIGIN'] = $S['origin'] ?? 'https://shop.test'; $_SERVER['CONTENT_TYPE'] = 'application/json'; }
if (!empty($S['nonce'])) $_SERVER['HTTP_X_WP_NONCE'] = 'GOODNONCE';
register_shutdown_function(function () use ($outFile) {
    $body = ob_get_clean();
    file_put_contents($outFile, json_encode(['status' => $GLOBALS['__status'], 'body_raw' => $body, 'role' => $GLOBALS['__role'], 'modules' => count($GLOBALS['__loaded']), 'sentry_loaded' => in_array('core-sentry.php', $GLOBALS['__loaded'], true), 'db_before' => $GLOBALS['__db_before'], 'db_after' => $GLOBALS['wpdb']->tables, 'sql' => $GLOBALS['__sql'] ?? []], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
});
stream_wrapper_unregister('php'); stream_wrapper_register('php', 'InputWrap');
ob_start();
do_action('init'); // the plugin hooks Scc_Router::dispatch on init:20 (real wiring)

<?php
// CLI only: never runnable through a web server, even if this folder is ever copied to one.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
/**
 * Standalone harness (no WordPress, no network): loads includes/modules/core-sentry.php with minimal WordPress stubs,
 * sets the wp-config constants of ONE scenario, mimics the plugin bootstrap default (SCC_ROLE := 'shem' when not set),
 * fires the theme hook `storefront_shell_head` and prints exactly what the shell head would receive.
 * Usage: php render-head.php '<json scenario>'
 *   scenario keys: enable (true|false|null=undefined), store (string|null), role (string|null=undefined),
 *                  env_type (string), home (url), shell (index|admin|order-complete), plugin_url (url),
 *                  theme_dir (path of a generated theme, e.g. WP-THEMES/shem-storefront; sets STOREFRONT_DIR),
 *                  full_shell (true: print the whole page exactly as the theme's storefront_render_shell() builds it,
 *                              using the theme's own inc/shell.php and shell/*.html)
 */
$sc = json_decode($argv[1] ?? '{}', true);
if (!is_array($sc)) { fwrite(STDERR, "bad scenario json\n"); exit(2); }
define('ABSPATH', '/tmp/');
$GLOBALS['__hooks'] = [];
function add_action($h, $cb, $prio = 10, $args = 1) { $GLOBALS['__hooks'][$h][$prio][] = $cb; }
function has_action($h) { return !empty($GLOBALS['__hooks'][$h]); }
function do_action($h, ...$a) { $hs = $GLOBALS['__hooks'][$h] ?? []; ksort($hs); foreach ($hs as $cbs) foreach ($cbs as $cb) call_user_func_array($cb, $a); }
function home_url($p = '') { return $GLOBALS['__sc']['home'] ?? 'https://example.invalid'; }
function wp_get_environment_type() { return $GLOBALS['__sc']['env_type'] ?? 'production'; }
function get_option($k, $d = false) { return $k === 'blog_public' ? (($GLOBALS['__sc']['env_type'] ?? '') === 'staging' ? '0' : '1') : $d; }
function untrailingslashit($s) { return rtrim($s, '/\\'); }
function wp_unslash($v) { return $v; }
function plugins_url($path = '', $file = '') { return rtrim($GLOBALS['__sc']['plugin_url'] ?? 'http://localhost/wp-content/plugins/shem-shimi-commerce', '/') . ($path !== '' ? '/' . ltrim($path, '/') : ''); }
$GLOBALS['__sc'] = $sc;
if (array_key_exists('enable', $sc) && $sc['enable'] !== null) define('SCC_SENTRY_ENABLE', $sc['enable']);
if (array_key_exists('store', $sc) && $sc['store'] !== null) define('SCC_SENTRY_STORE', $sc['store']);
if (array_key_exists('role', $sc) && $sc['role'] !== null) define('SCC_ROLE', $sc['role']);
// Same line as shem-shimi-commerce.php:11
if (!defined('SCC_ROLE')) define('SCC_ROLE', 'shem');
// This file lives in WP-TESTS/sentry/ (outside the deployable plugin folder); the plugin is at WP-PLUGIN/shem-shimi-commerce/.
define('SCC_DIR', dirname(__DIR__, 2) . '/WP-PLUGIN/shem-shimi-commerce/');
if (!empty($sc['theme_dir'])) define('STOREFRONT_DIR', rtrim($sc['theme_dir'], '/') . '/');
require SCC_DIR . 'includes/modules/core-sentry.php';
if (!empty($sc['full_shell'])) {
    define('STOREFRONT_CONFIG', require STOREFRONT_DIR . 'inc/config.php');
    require STOREFRONT_DIR . 'inc/shell.php';
    echo storefront_render_shell($sc['shell'] ?? 'index');
    exit;
}
do_action('storefront_shell_head', $sc['shell'] ?? 'index');

<?php
if (!defined('ABSPATH')) exit;
/**
 * Browser error monitoring (Sentry) for the storefront shells - STAGING ONLY, default OFF.
 *
 * Injects the vendored Sentry browser SDK (assets/sentry/, no CDN at runtime) plus a small init file through the
 * theme's existing `storefront_shell_head` hook (same mechanism as the admin nonce shim and the support-bot widget).
 * No theme file, no React bundle, no CSS and no markup visible to customers is changed: only <script> tags in <head>.
 *
 * Gate - ALL must hold, otherwise nothing is printed (decide() returns null):
 *   1. SCC_SENTRY_ENABLE === true                  explicit opt-in constant in wp-config (staging only).
 *   2. SCC_SENTRY_STORE is 'shem' or 'shimi' and === SCC_ROLE.
 *        The plugin defaults SCC_ROLE to 'shem' when wp-config does not set it. A SHIMI site with a missing SCC_ROLE
 *        therefore looks like 'shem'; with SCC_SENTRY_STORE='shimi' the two disagree and monitoring stays off, so a
 *        misconfigured SHIMI site can never report into the SHEM project.
 *   3. wp_get_environment_type() === 'staging'      (WP_ENVIRONMENT_TYPE; production default is 'production').
 *   4. home_url() origin is listed in config/sentry-staging.php allowed_origins of THAT store
 *        (SHEM http://localhost:8081, SHIMI http://localhost:8082). Any other host = off, even if 1-3 were copied by mistake.
 *   5. The store has a DSN in the config and the shell is in its shell list.
 * There is deliberately no filter or option that can switch it on: only wp-config constants + the committed config.
 */
final class Scc_Sentry {
    public const SDK_FILE = 'sentry-browser-10.78.2.min.js';
    public const INIT_FILE = 'sentry-init.js';

    public static function config(): array {
        static $c = null;
        if ($c === null) {
            $f = SCC_DIR . 'config/sentry-staging.php';
            $c = is_readable($f) ? (array) require $f : [];
        }
        return $c;
    }

    /** Runtime inputs of the gate, read from wp-config constants and WordPress. */
    public static function env(string $shell): array {
        return [
            'enable'   => defined('SCC_SENTRY_ENABLE') ? constant('SCC_SENTRY_ENABLE') : null,
            'store'    => defined('SCC_SENTRY_STORE') ? constant('SCC_SENTRY_STORE') : null,
            'role'     => defined('SCC_ROLE') ? SCC_ROLE : null,
            'env_type' => function_exists('wp_get_environment_type') ? wp_get_environment_type() : 'production',
            'home'     => home_url(),
            'shell'    => $shell,
        ];
    }

    /** scheme://host[:port] of a URL, lower-case scheme and host; '' when not parseable. */
    public static function origin(string $url): string {
        $p = parse_url($url);
        if (!is_array($p) || empty($p['scheme']) || empty($p['host'])) return '';
        return strtolower($p['scheme']) . '://' . strtolower($p['host']) . (isset($p['port']) ? ':' . (int) $p['port'] : '');
    }

    /**
     * Pure gate. Returns the browser config for this store, or null (= print nothing).
     * $env: enable, store, role, env_type, home, shell (see env()). $cfg: config/sentry-staging.php.
     */
    public static function decide(array $env, array $cfg): ?array {
        if (($env['enable'] ?? null) !== true) return null;
        $store = $env['store'] ?? null;
        if (!is_string($store) || !in_array($store, ['shem', 'shimi'], true)) return null;
        if (($env['role'] ?? null) !== $store) return null;
        if (($env['env_type'] ?? '') !== 'staging') return null;
        $s = $cfg['stores'][$store] ?? null;
        if (!is_array($s)) return null;
        $origin = self::origin((string) ($env['home'] ?? ''));
        if ($origin === '' || !in_array($origin, (array) ($s['allowed_origins'] ?? []), true)) return null;
        $dsn = (string) ($s['dsn'] ?? '');
        // \z (not $): '$' would also accept a DSN that ends in a newline.
        if (!preg_match('#^https://[0-9a-f]+@[a-z0-9.-]+\.ingest(\.[a-z]+)?\.sentry\.io/\d+\z#', $dsn)) return null;
        if (!in_array((string) ($env['shell'] ?? ''), (array) ($s['shells'] ?? []), true)) return null;
        $rate = (float) ($cfg['traces_sample_rate'] ?? 0);
        return [
            'dsn'              => $dsn,
            'environment'      => (string) ($cfg['environment'] ?? 'staging'),
            'tracesSampleRate' => max(0.0, min(1.0, $rate)),
            'store'            => $store,
            'shell'            => (string) $env['shell'],
        ];
    }

    /** Release string: store + short hash of the theme's index shell (identifies the deployed front-end build). */
    public static function release(string $store): string {
        $f = defined('STOREFRONT_DIR') ? STOREFRONT_DIR . 'shell/index.html' : '';
        $h = ($f !== '' && is_readable($f)) ? substr((string) sha1_file($f), 0, 12) : 'unknown';
        return $store . '-storefront@' . $h;
    }

    /** The <script> tags for the shell head ('' when the gate is closed). */
    public static function head_html(?array $b, string $base_url, string $release): string {
        if ($b === null) return '';
        $b['release'] = $release;
        $dir = rtrim($base_url, '/') . '/assets/sentry/';
        $sdk = SCC_DIR . 'assets/sentry/' . self::SDK_FILE;
        $ini = SCC_DIR . 'assets/sentry/' . self::INIT_FILE;
        $v1 = is_readable($sdk) ? substr((string) hash_file('sha256', $sdk), 0, 12) : '0';
        $v2 = is_readable($ini) ? substr((string) hash_file('sha256', $ini), 0, 12) : '0';
        $json = json_encode($b, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
        return '<script src="' . htmlspecialchars($dir . self::SDK_FILE . '?ver=' . $v1, ENT_QUOTES) . '"></script>' . "\n"
            . '<script>window.SCC_SENTRY_CFG=' . $json . ';</script>' . "\n"
            . '<script src="' . htmlspecialchars($dir . self::INIT_FILE . '?ver=' . $v2, ENT_QUOTES) . '"></script>' . "\n";
    }

    public static function head($name = ''): void {
        $b = self::decide(self::env((string) $name), self::config());
        if ($b === null) return;
        echo self::head_html($b, plugins_url('', SCC_DIR . 'shem-shimi-commerce.php'), self::release($b['store']));
    }
}

// Priority 0: before the admin nonce shim (1) and the support-bot widget (20), so errors in their scripts are caught too.
add_action('storefront_shell_head', ['Scc_Sentry', 'head'], 0, 1);

<?php
/**
 * Browser error monitoring (Sentry) - STAGING ONLY. Non-secret, committed on purpose.
 *
 * A Sentry DSN is a public client key: it is printed into every page that loads the SDK and only lets a browser
 * SEND events to one project. It is not a secret and does not belong in .env / wp-config secrets.
 *
 * One entry per store. Each store reports ONLY to its own project. Read by includes/modules/core-sentry.php,
 * which loads the SDK only when every gate passes (see that file). Default = off.
 *
 *   dsn             Public client DSN of the store's own staging project.
 *   project         Sentry project slug (documentation + test assertions only).
 *   allowed_origins home_url() origins (scheme://host:port) where this store's staging runs. Anything else = off.
 *                   Local Docker staging (ops/staging/docker-compose.yml): SHEM :8081, SHIMI :8082.
 *   shells          Storefront shells (WP-THEMES/_shared/inc/shell.php) that get the SDK.
 */
if (!defined('ABSPATH')) exit;

return [
    'environment'        => 'staging',
    'traces_sample_rate' => 0.2,
    'stores' => [
        'shem' => [
            'dsn'             => 'https://e1597491f2059e200651f29d49d01925@o4512157070327808.ingest.us.sentry.io/4512627606290432',
            'project'         => 'shem-staging',
            'allowed_origins' => ['http://localhost:8081'],
            'shells'          => ['index', 'admin', 'order-complete'],
        ],
        'shimi' => [
            'dsn'             => 'https://57e33e995394afe4c7a6b0ece8aaf63a@o4512157070327808.ingest.us.sentry.io/4512627606421504',
            'project'         => 'shimi-staging',
            'allowed_origins' => ['http://localhost:8082'],
            'shells'          => ['index', 'admin', 'order-complete'],
        ],
    ],
];

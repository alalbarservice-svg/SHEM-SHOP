# Staging helpers (local Docker, no secrets)

Source: copied 2026-10-28 from /home/claude (the outgoing agent environment). Scripts reference /home/claude paths; adjust when moving.

## Secrets
None in this folder. docker-compose.yml reads 5 variables from a `.env` next to it: DB_ROOT, DB_PASS, WP_ADMIN_PASS, CHANNEL_SECRET, HOME_PAY_SECRET (see env.example). Generate each as a fresh random staging-only value (for example `openssl rand -hex 24`). CHANNEL_SECRET and HOME_PAY_SECRET must be identical on both sites; compose injects them into wp-config as SCC_CHANNEL_SECRET and SCC_HOME_PAYMENT_SECRET. Never reuse production values. The e2e tests also read two chmod 600 files, /home/claude/.stg-pw-localadmin and /home/claude/.stg-admin-pass, holding a staging admin login (created with wp-cli user create or password reset on the staging container).

## Start
1. Put docker-compose.yml, initdb.sql, .env in /home/claude/staging, plus the two downloaded artifacts below (wp.phar and woocommerce.zip are not in the repo).
2. `bash dstart.sh` (prints UP). Sites: :8081 SHEM, :8082 SHIMI.
3. `deploy-scc.sh` installs the plugin and themes from the repo into both sites. `backup-staging.sh <label>` dumps and verifies both DBs. `wps.sh shem|shimi <wp-cli args>` runs wp-cli (optional env `WPS_DB=<db>` points wp-cli at another database, used by the seed selftest).

## Downloaded artifacts (measured 2026-10-28 in /home/claude/staging)
| File | Version | sha256 | Size | Source |
|---|---|---|---|---|
| wp.phar | WP-CLI 2.12.0 (`wp cli version`) | ce34ddd838f7351d6759068d09793f26755463b4a4610a5a5c0a97b68220d85c | 7142777 bytes | NOT DOCUMENTED, not verified |
| woocommerce.zip | WooCommerce 11.2.1 (plugin header `Version`; installed plugin reports 11.2.1; the zip's readme.txt says Stable tag 11.2.0; requires WordPress 7.0) | 5317434cb381b5fdc7c1dd6ee258324f08c390976aaf8d1199f2a0e9a3ab8586 | 18060641 bytes (6409 entries) | NOT DOCUMENTED, not verified |

Where each was downloaded from is not recorded anywhere in this repo or in the session, so it is not known. The official publishers are WP-CLI (github.com/wp-cli/wp-cli/releases, file wp-cli-2.12.0.phar) and WordPress.org (downloads.wordpress.org/plugin/woocommerce.11.2.1.zip). Those URLs are the expected origins and are NOT confirmed: the hashes above were not compared with the publisher's checksums (outbound requests to those hosts were blocked in the measuring session). To rebuild, download from the official pages, then compare the sha256 above; a mismatch means a different build. The container PHP is 8.3.36.

## QA product qa-shem-knit-20261009 (e2e fixture)
What it is (from the fixture WP-PLUGIN/shem-shimi-commerce/tests/fixtures/shem-menswear-catalogue.json): variable product, SKU QA-OCT09-KNIT, regular 219, sale 179, sizes M and L (variants qa-shem-knit-20261009-M and -L), stock 10 each, category clothing, brand SHEM, color שחור. The e2e tests in WP-TESTS/customer use it.

How to create it from zero on a new staging: `bash seed-qa-product.sh` (run from this folder, SHEM site must have WooCommerce and the shem-shimi-commerce plugin active; refuses any non-local siteurl).
- default: creates it when missing; when it exists, only verifies it against the fixture (no write; exit 3 on mismatch).
- `--dry-run`: prints would_create / would_update / unchanged, writes nothing.
- `--reset`: force-rewrites it to the fixture baseline (stock 10/10), then verifies. This writes to the live staging DB, back up first (`backup-staging.sh <label>`).
- `--selftest`: proves the create-from-zero path on a scratch clone database (clone of wp_shem, product removed in the clone, created, verified, clone dropped; the live wp_shem tables are checksum-compared before and after). Refuses to run on wp_shem or wp_shimi.
It uses the plugin's own `Scc_Core::upsert_product_from_legacy` (same code as `wp scc import`), quietly, so it does not emit a cross-store event.

IDs are not stable: on the outgoing staging the product is post 58 and the variations are 59 (M) and 60 (L); a new staging gets other ids (the selftest clone got 423, 424, 425). Tests must find the variation by the meta `_scc_legacy_variant_id`, never by a fixed post id. The script prints the ids it finds.

How the product was ORIGINALLY created on the outgoing staging: NOT KNOWN, not verified. The evidence is only that post 58 carries the plugin's import-style meta (`_scc_doc`, `_scc_doc_hash`, `_scc_legacy_id`, `_scc_sizes`, `_scc_stock_sync`), which means it was written through the plugin code path, but no record shows which command or script did it. `seed-qa-product.sh --dry-run` on that product reports `would_update` (its stored hash differs from a fresh import of the fixture), so even the content is not byte-identical to a fresh import. The script here is a reconstruction from the fixture, not the original procedure.

Test status of the script (run 2026-10-28): default verify-only and `--dry-run` ran on the live staging (no write); `--selftest` ran on a scratch clone (created, verified, live checksum unchanged). `--reset` on the live staging was NOT run.

## Not documented / not verified
Full from-zero rebuild (WooCommerce install, import of 57 SHEM items, creation of the 48 linked SHIMI items via WP-TESTS/shimi-linked) was not re-run in this session. The seed script covers only the QA product. The `SCC_INVOICE_DELIVERY_MODE=download` constant is not injected by compose and must be added to wp-config.

## Update 05.11.2026 (rebuild in a new environment)
- wp.phar and woocommerce.zip downloaded from the official origins (github.com/wp-cli/wp-cli/releases v2.12.0, downloads.wordpress.org woocommerce.11.2.1.zip): sha256 identical to the table above. Origin now verified.
- The wordpress:php8.3-apache image now ships WordPress 7.1.4. Staging is pinned to 7.1.3: wordpress-7.1.3.zip (sha1 13eb1d042b1ca39224e44906cd84fe203112210c, matches wordpress.org .sha1) copied over core; 3338 core files match the official 7.1.3 checksums. The containers do not trust the agent proxy CA, so download on the host and docker cp.
- Rebuild order used: compose up, import post-wa-dispatch-*-1104-1058.sql.gz into wp_shem / wp_shimi, unzip WooCommerce, copy SHEM-DOK/plugin (shem-dok), SHEM-PAY/shem-pay-gateway (SHEM), SHIMI-PAY/shimi-pay (SHIMI), deploy-scc.sh, deploy-ssb.sh, extract uploads, set the constants below, reset scc_test_admin and localadmin passwords into the .stg-* files.
- dstart.sh now starts containerd first (fix from the outgoing environment). deploy-ssb.sh added (SHEM only).
- Constants NOT injected by compose (set with wp config set): both: SCC_INVOICE_DELIVERY_MODE=download. SHEM: SCC_MAIL_SINK=true, SCC_MAIL_FROM=club@example.invalid, SSB_WA_KEY (secret, from /home/claude/staging/.ssb-wa-key, chmod 600). SHIMI: SHIMI_SHEM_CALLBACK_URL=http://shem/wp-json/shem-dok/v1/pay/notify, SHIMI_SHEM_ORIGIN=http://localhost:8081, SHIMI_SHEM_CALLBACK_HOST=localhost:8081 (values derived from code, not compared with the old environment). SHIMI_PAYPAL_CLIENT_ID/SECRET/ENV are owner-supplied and NOT set in the new environment.

## Sentry browser error monitoring (staging only, added 19.12.2026)
- Module: WP-PLUGIN/shem-shimi-commerce/includes/modules/core-sentry.php. Config (public DSNs, not secrets): WP-PLUGIN/shem-shimi-commerce/config/sentry-staging.php. SDK: WP-PLUGIN/shem-shimi-commerce/assets/sentry/ (vendored @sentry/browser 10.78.2, served from the plugin, no CDN; rebuild with ops/sentry-bundle/build.sh, hashes in assets/sentry/SHA256SUMS).
- Injected only into the storefront shells (index, admin.html, order-complete.html) through the theme hook storefront_shell_head. No theme, React bundle or CSS change.
- On only when ALL hold: SCC_SENTRY_ENABLE === true; SCC_SENTRY_STORE equals SCC_ROLE ('shem' or 'shimi'); WP_ENVIRONMENT_TYPE is staging; home_url origin is the store's allowlisted origin (SHEM http://localhost:8081, SHIMI http://localhost:8082). Anything else prints nothing. Production must never define SCC_SENTRY_ENABLE.
- SHEM -> project shem-staging (id 4512627606290432), SHIMI -> project shimi-staging (id 4512627606421504).
- compose sets the two constants on a fresh build. On an already running staging set them with wp-cli (staging only):
  `wps.sh shem config set SCC_SENTRY_ENABLE true --raw && wps.sh shem config set SCC_SENTRY_STORE shem`
  `wps.sh shimi config set SCC_SENTRY_ENABLE true --raw && wps.sh shimi config set SCC_SENTRY_STORE shimi`
  then deploy-scc.sh. Turn off: `wps.sh <site> config delete SCC_SENTRY_ENABLE`.
- Tests (no WordPress needed), kept in WP-TESTS/sentry/ (outside the deployable plugin folder; the PHP runners also refuse to run outside the CLI): php WP-TESTS/sentry/gate-test.php ; node --test WP-TESTS/sentry/init.test.mjs ; Chromium proof: PWSHOT=/tmp/pwshot OUT=<dir> node WP-TESTS/sentry/chromium-routing.mjs
- The Chromium proof never sends anything off the machine: Chromium runs through a local leak-trap proxy (records and refuses every request that escapes page interception), with no *_proxy env vars and DNS mapped to NOTFOUND except localhost; pages are left via about:blank and closed only after every request was answered locally. The trap proves itself first (deliberate unintercepted requests to a .invalid host must be caught) and the run stops before any Sentry page if it does not; any trap hit during the scenarios is a FAIL (log: <OUT>/leak-trap.json).

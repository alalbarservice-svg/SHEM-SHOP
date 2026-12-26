# PINNED - hosting servers and pre-purchase tests (2026-10-27)
- Waiting for owner approval to open hourly-billed test servers (Hetzner CPX22 for SHEM, Linode Shared 4GB for SHIMI, one per store). Nothing bought or deployed. Next important step on the hosting track, delayed 1 to 2 days by the owner.
- Full context, decisions, test plan T1-T8, costs and the open access problem: docs/hosting/HANDOFF-server-selection-and-prepurchase-tests.md. Do not let this drop between other tasks.

# מצב פרויקט - 18.10.2026

- שלב: 1, סטייג'ינג מקומי ב-Docker (שתי התקנות WordPress + WooCommerce 11.2.1, PHP 8.3, MariaDB 11). אין חיבור לדומיינים.
- בוצע: בסיס ויזואלי (86 צילומים), גיבוי ושחזור של מסדי הסטייג'ינג (48 טבלאות, 346 אופציות, תואם), אימות שלמות הגיבוי המוצפן מ-13.10 (sha256 תואם ל-MANIFEST).
- נמצא: README.md אינו תואם ל-CHECKSUMS.sha256 (נערך אחרי חישוב הסכומים; לא אומת הגורם). 249 מתוך 250 הקבצים תואמים.
- חסום: שחזור בפועל של הגיבוי המוצפן דורש את מפתח ההצפנה (אצל הבעלים). פרויקט הגיבוי ב-Supabase לא נגיש מהחיבור הנוכחי.
- ממתין לבעלים: מפתח הגיבוי, אפליקציית PayPal (Sandbox) ומסירת מפתחות לכספת, אישור הוספת תמונות מובייל לשקפי ה-hero 2 ו-3.
- הבא: ייצוא נתונים טרי לקריאה בלבד, importer במצב dry-run.
- הערה: המאגר ציבורי. לא להעלות סודות, נתוני לקוחות או מסמכים עסקיים רגישים.
- 18.10.2026: נקראו ממשקי הניהול (קריאה בלבד). אושרה הלוגיקה: סנכרון חד-כיווני SHEM->SHIMI, חיוב דרך SHIMI, חשבונית עסקה מ-SHEM. ממתין: מערכת החשבוניות החדשה מהבעלים.

## Update 18.10.2026
SHEM DOK 1.1 verified on local staging (unit, 193 e2e, 12 ui). Branch feature/shem-dok-1.1-staging-verified awaits review. Not done: sandbox charges, HPOS-off run, PDF visual approval.

## Update 18.10.2026 (payment flow)
Built on staging: SHIMI-PAY/shimi-pay (session, PayPal create/capture, signed callback, retry/reconcile) and SHEM-PAY/shem-pay-gateway (gateway, "הזמנתך התקבלה" page, iframe). Tests: SHIMI-PAY/tests/e2e_pay.py 42/42 (capture response mocked in section E; order creation against real PayPal Sandbox). DOK verify: 316 documents OK. Not verified: real wallet approval and capture (needs buyer login), card/ACDC, live-theme look (themes not built yet), real PayPal webhook delivery (reconcile polling built and tested with mocked PayPal responses). Tests now 49/49. Waiting for owner: payment provider decision.

## Update 19.10.2026
- Round 2 final fixes executed on staging: customer E2E 42/0 x3, import 121/0 and 73/0, live sync 49/49, SHEM admin 333 pass, SHIMI admin 322 pass (1 blocked payment link, 1 not-run), DOK s1 43/0, s2 54/0, s3 52 pass + 2 blocked (theme routing), s4 42/0, ui 12/0, ui3 16/0, wp shem-dok verify 472 documents.
- Open: SHIMI admin payment link needs a provider adapter; non-manager 403 vs 401; theme order-received page; mPDF packaging for SHIMI; staging HMAC secret rotation; payment suite not rerun (blocked).
- Next: owner decisions listed in the final report, then go-live preparation only after approval.

## Update 19.10.2026 (evening)
- Done on staging: approved thank-you wording (SHEM), order-received redirect, HMAC rotation (both sites), 30 SHIMI basics demo products in collection basics (staging only). Regression: cx 129/0, core, unit suites, admin 0 fail, live 49/49, DOK s1 43, s2 54, s3 52 (+2 blocked), s4 42, customer e2e 42/42.
- Open: 25 product photos (placeholders), ui3.js DOK UI test needs fixture login files (not run this round), mPDF bundling decision for SHIMI production (owner has not answered), issuer details, hero slides 2-3 mobile images, hosting/payment provider/charging entity, cutover window and DNS.

## Update 25.10.2026 (SHIMI linked items)
- Staging was rebuilt from the repo (Docker project shem-staging, WooCommerce 11.2.1). SHEM has 57 imported items; the 48 priced 1.00 are the real ones, the other 9 are demo and are not linked.
- Created on staging 48 real (non-demo) SHIMI items, each linked one-to-one to a real SHEM item (WP-TESTS/shimi-linked). SKU, price and previous price come from SHEM. Verified: 48 pairs, SKU equal, price equal, all connected, 48 distinct sources.
- Verified: a price change on a real SHEM item reaches the linked SHIMI item in about 1 second and reverts correctly; the discount (previous price) syncs; stock 0 on SHEM keeps the item listed on SHIMI.
- Regression on the rebuilt staging: unit 61/0, links 123/0, flow 98/0, payment 39/0 (1 not-run: real provider), woo 36/0, live two-site 49/0.
- Open: SHEM active=false hides the linked SHIMI item (owner rule says SHIMI is not bound to published+in-stock - needs owner answer); payment equality was tested with fixtures only, not an end-to-end order on the real 48 items; 43 of 48 SHIMI images are placeholders (image generator limit); the 30 old SHIMI-B-* items no longer exist; SHIMI descriptions are empty.

## Update 25.10.2026 (privacy fixes on staging)
- Merged to staging/shimi-linked-48 and pushed: (1) admin channel code removed from the public bundles and served to administrators only; (2) neutral callback route `/shem-dok/v1/pay/notify`. Staging payment secret rotated on both sites (new random value, identical, not stored in the repo).
- Evidence: see docs/hosting/privacy-and-hosting-requirements.md. Not merged: experiment/pay-same-origin-proxy.
- Open: hosting provider and plan (owner), same-origin proxy decision, 2 default "SHEM" strings in the SHIMI bundle, 43 placeholder images, real charged order, verified live backups, historical gateway-id mapping. No deploy approved.

## Update 27.10.2026 (order-pay, invoice, wording)
- Branch fix/order-complete-approved-wording: owner-approved thank-you wording restored in SHEM source and theme rebuilt; e2e_customer 42/0 on staging. Report: docs/reports/2026-10-27-order-pay-and-invoice-diagnosis.md.
- Open: merge approval, delete order 176, keep/revert shem_dok_settings.auto on staging, PDF engine packaging for production, SHIMI wording check.

## Update 28.10.2026 (SHEM-DOK 360)
- Branch test/shem-dok-360. SHEM-DOK installed and works (auto from signed callback, manual from WP-admin). React admin does NOT embed it (finding F1). Report: docs/reports/2026-10-28-shem-dok-360.md
- Open: approve F1 fix, real 3DS and HawkScan need owner-provided sandbox keys / StackHawk key, live WC taxes on.

## Update 28.10.2026 (F1 admin-DOK bridge)
- Done on staging: admin "issue document" now returns the SHEM-DOK invoice (no second legacy document). Merged locally (ff) into staging/shimi-linked-48, not pushed. Customer 42/0, legacy-template 21/21, manual payment 12/12 and 11/11, s4 42/42.
- Open: F2 (manual-external gets no DOK invoice, owner decision), HawkScan needs StackHawk key, real 3DS needs sandbox keys, master has unrelated history (do not push to it).
- Report: docs/reports/2026-10-28-f1-verification-and-plan.md

## Update 28.10.2026 (single invoice path, staging)
- Branch fix/single-invoice-dok merged locally into staging/shimi-linked-48 (no push). SHEM invoices only via SHEM DOK; SHIMI legacy path unchanged.
- Verified on staging: DOK unit 152/0; manual-payment e2e 30/0; auto card/PayPal e2e 30/0 (1 info); customer e2e 42/0; admin suite SHEM 323 pass, SHIMI 318 pass (1 known fail each: test admin email .invalid vs .test); Playwright admin PASS on both.
- Open: owner approval to delete legacy staging data and to push; HawkScan needs HAWK_API_KEY; real 3DS needs sandbox keys; SCC_INVOICE_DELIVERY_MODE disappears from staging wp-config (set again on SHIMI, put it in the deployment files); PDF engine packaging for production.

## Update 28.10.2026 (admin redesign, legacy tests, handoff)
- SHEM admin luxury redesign (b3fa448) and two stale-test fixes (de97361) merged locally into staging/shimi-linked-48; branch at 863f434 pushed and equal to origin. Full 360 green on local staging (SHEM unit 32/32, SHIMI unit 21/21, customer e2e 42/42, admin_suite SHEM 324/0, SHIMI 319/0 with 4 blocked by design, sync 48/48, UI sweep 38 views 0 issues). Not verified: HawkScan, real 3DS, every modal state.
- Handoff package: handoff/SHEM-SHOP/2026-10-28_1248_admin-redesign-360-and-servers/ (servers decision in SERVERS_DECISION.md). Open questions file: HANDOFF_OPEN_QUESTIONS.md.
- Open: owner approval of hourly test servers plus access method, HawkScan key, 3DS sandbox keys, live tax 18 percent, PDF engine packaging, SCC_INVOICE_DELIVERY_MODE in deployment files, legacy invoice rows deletion approval. Local branches not pushed: feat/admin-tabs-redesign, fix/legacy-tests.

## פתוח: בוט תמיכה (29.10.2026)
- תזכורת: מספר הוואטסאפ של נציג השירות ריק בכוונה (הגדרות הבוט, wa_number). ההודעות ממתינות בתור (wp_ssb_notice, ערוץ whatsapp) עד שיחובר ערוץ. לחזור לזה, וגם למספר הוואטסאפ הקבוע באתר (052-9586766).

## Update 30.10.2026 (360 sweep, unperformed checks)
- Staging only, no commit, no push. Backups: pre-order-fix-1031-*, pre-admin-rerun-1030-*.
- Done: SHEM catalogue order now identical to live (57/57, meta _scc_updated_at, rollback in evidence/order-fix). Test products hidden (draft) on both stagings.
- Verified: SHEM desktop blocks live vs staging identical; mobile search, menu, cart, wishlist, forms identical except brand list (build version) and support chat bubble. SHIMI shop, club, cart, product on desktop and mobile: no overflow, no broken images, 0 console errors; add to cart (size select then button) works, VAT 18 percent and shipping 49 shown. Admin suites: SHEM 324 pass, SHIMI 319 pass (4 blocked by design), browser admin PASS on both.
- Differences by design: live SHIMI has 5 demo items (staging 48 real); live /admin.html redirects unauthenticated users to the storefront, staging shows an admin login gate (401).
- Not verified: live admin interior (needs owner login), SHEM mobile language toggle and account entry (times out on live and staging alike), real 3DS, HawkScan.
- Owner decision pending: keep repo behaviour (hide brands with no in-stock items) or show all brands like live. Recommendation: keep.

## Update 31.10.2026 - club check with a dummy customer (staging)
- WP-TESTS/admin/club_dummy.py shem|shimi: signup, card, loyalty adjust, birthday, earn on paid order, redeem, release, suspend/archive/restore, unsubscribe + re-consent, permissions, audit, admin UI. Result: SHEM 112/112, SHIMI 112/112. Test data (t_club_) removed, settings restored, audit rows remain (append-only).
- Not verified: member login (no such flow in code), mail to members (no provider), enabling the club on live (needs approved privacy link + mail).

## Update 31.10.2026 - member login and account check (staging)
- WP-TESTS/admin/member_login.py shem|shimi: login (wrong/correct password), session, /api/customer/me with club member block, order ownership (own, other's = 404, viewToken), preferences/watches/CSRF, card suspended/archived/restored, logout, browser flow with screenshots. SHEM 77/77, SHIMI 2/2 (customer API not exposed on SHIMI by design).
- Finding: club.enabled (signup) and loyalty.enabled (member block, benefits) are two separate switches. Both must be on for the club to work end to end.
- Finding: a card created by signup only has no name; admin cannot edit it until a name is added.
- Finding: staging login is stock wp-login (English, unstyled, no self-registration); button label says ChatGPT; live uses OAuth. Owner decision pending on the customer login method.
- Correction: earlier club test left 84 WooCommerce test orders (suite cleanup did not remove WC orders). Backed up, deleted, cleanup fixed; order count back to 179.
- Mail: plugin has no sender registered (scc_admin_mail_process filter / Resend constants). Free options researched, owner choice pending. Nothing sent.
- Live club activation: prepared as checklist only, nothing executed on live.
- Uncommitted, waiting for "דחוף".

## Update 31.10.2026 (separation of stores)
- Scan (read-only, 40 routes per store, staging and live): SHEM shows no mention of SHIMI. SHIMI shows only the contact email your.shem88@gmail.com on contact, accessibility, cancel, payments and privacy pages (owner decision pending: separate email for SHIMI).
- SHIMI club hidden on staging (source SHIMI/src/ShimiApp.jsx plus compiled bundle in WP-THEMES/shimi-storefront). Backup: backups-staging/shimi-theme-before-club-hide-1031. Live untouched. SHIMI privacy page still mentions the club (text, decision pending). Production needs a proper vite rebuild (bundle hash changes).
- Club activation checklist is now SHEM only.

## Update 31.10.2026 (SHIMI real build, privacy text, 404 fix)
- SHIMI privacy page: the two club sentences removed (owner approval 31.10). Source SHIMI/src/components/PolicyPages.jsx and theme bundle.
- Real vite build of the patched SHIMI source (scratch copy, not the repo dist): new bundle index-CAk6XJtZ.js, admin chunk ChannelManagement-Vf8OusoL.js. CSS, fonts, images and favicon are byte-identical to the previous theme (no design change). Theme shell html (3 files) and public.sha256 updated consistently; manifest check 0 failures. Deployed to SHIMI staging only. Old files and the previous theme are in backups-staging/shimi-theme-before-real-build-1031.
- Browser check on staging (desktop 1440 and mobile 390): no club link, /#/club shows home, no console errors, no HTTP 4xx, 49 product images load. Tests: SHIMI npm test 5/5, test:sites 4/4, admin_suite shimi green except 1 NOT-RUN and 4 BLOCKED (unchanged from before).
- The 2 SHIMI staging image 404s: WooCommerce test products created by admin_suite (t_admin_, sku T_ADMIN_IMG) in the 30.10 runs. Not on live (live has 5 products). Root cause: since the migration products live in WooCommerce and admin_suite cleanup only deleted legacy rows. Fixed in admin_suite.py (tracks the POST id and deletes WC products and variations by _scc_legacy_id). Own t_ test products removed (SHIMI 27 + 4, SHEM 54, backup pre-delete-t-admin-img-1031-*). Full suite rerun: products 48 and orders 30 before and after.
- Still open: separate SHIMI customer email (owner decision made, address NOT given yet; blocks SUPPORT_EMAIL, OrderComplete mailto, worker fallbacks, plugin and support-bot defaults, per-store SCC_ADMIN_CONTACT_EMAIL), mail sender for SHEM club (owner choice pending, recommended Resend free), live build and deploy (needs approval), SHIMI admin still shows club panels (admin-only).
- Uncommitted, waiting for "דחוף".

## Update 31.10.2026 (club mailing, router 403, PDF engine, staging only)
- New SHEM-only module WP-PLUGIN/shem-shimi-commerce/includes/modules/admin-60-club-mail.php: club broadcast ("הודעת תפוצה") through Resend, plus public opt-out page. API: GET/POST /api/admin/manage/club/broadcast (dry run by default, real send only with confirm:true), GET/POST /api/club/unsubscribe. SHIMI answers 404 on all of it.
- Safeguards: only active members with consent and a valid unique address; subject starts with "פרסומת:"; footer with advertiser name, address, phone, email (send is blocked 409 until all four are filled in invoice settings); one-click List-Unsubscribe headers; per-member HMAC opt-out link (GET shows a button, POST unsubscribes); daily cap 100 (Resend free), 429 beyond it; campaign resume never double-sends; batches of 50.
- Staging runs in SINK mode (SCC_MAIL_SINK in staging wp-config, sender club@example.invalid): messages are recorded, nothing is sent. WP-TESTS/admin/club_mail.py: 63/63 PASS (gates, dry run, test message, broadcast, opt-out, cap and resume, stubbed Resend request shape, SHIMI 404, audit). Test data (t_cm_) removed, settings restored.
- Router: logged-in user without manage_options now gets 403 with the original message (was 401). The 3 PDF tests that were BLOCKED were caused by mPDF missing on SHIMI staging (vendor copied from SHEM); admin_suite labels fixed. admin_suite: SHEM 325 PASS + 1 NOT-RUN (SHIMI-only guard, by design), SHIMI 323 PASS + 1 BLOCKED (payment link, owner decision).
- NOT verified: real Resend API call (needs key and verified domain), Resend rate limit (sources conflict), delivery to a real mailbox, legal wording (not legal advice).
- Needs owner: Resend API key via vault only, DNS verification of shem-shop.com, advertiser details in invoice settings, final sender address, explicit confirmation before the first real send, approval of the public opt-out page wording and of any admin UI for the broadcast (new design). mPDF vendor must be part of the production deployment.
- Uncommitted, waiting for "דחוף".

## Update 31.10.2026 (mPDF committed to repo, owner request)
- PDF engine mPDF v8.3.1 is now in the repo as a trimmed vendor folder: WP-PLUGIN/shem-shimi-commerce/vendor (used by SHEM and SHIMI admin documents) and SHEM-DOK/plugin/vendor (SHEM-DOK plugin). 27 MB each (original 240 MB: nested .git, tests, utils and unused fonts removed; DejaVu and GNUFree fonts kept). Test document rendered with full and trimmed vendor: identical size, text and fonts; repo copy also renders (69953 bytes). Note file inside each vendor folder.
- Deploy: copy the plugin folders as they are, no composer step needed.

## Update 01.11.2026 (SHIMI customer contact email, staging)
- Owner decision 01.11: SHIMI shows no SHEM address to customers and sends no mail to customers. barlieon341@gmail.com is added to SHIMI only as the contact address for contact requests. Admin login (your.shem88) unchanged and not visible to customers.
- Changed: SHIMI/src/components/PolicyPages.jsx (SUPPORT_EMAIL) and OrderComplete.jsx (mailto). Real vite build in a scratch copy; compared with the previous bundle: only 3 email strings and the admin chunk name differ. Theme updated (bundle index-D8TN8B-B.js, admin chunk ChannelManagement-BhNOVKlv.js, 3 shell files, public.sha256), deployed to SHIMI staging only. Backup: backups-staging/shimi-theme-before-contact-email-1101.
- Browser check desktop 1440 and mobile 390, 8 customer routes: new address shown (contact page 3 times, other pages 2), old address 0, no console errors, no HTTP 4xx.
- Not touched (admin-only or out of scope): Admin.jsx and worker defaults (admin identity), support-bot and plugin defaults (SHEM), WhatsApp link in the SHIMI bundle (WhatsApp number is out of scope).
- Open: mail sending from SHIMI stays off (no provider on SHIMI); whether Israeli law requires a visible email for an online store was not verified.
- Uncommitted, waiting for "דחוף".

## Update 01.11.2026 (WhatsApp removal, SHIMI mail guard)
- Owner decision 01.11: remove the WhatsApp link from SHIMI; SHEM-only mail defaults (your.shem88) stay for SHEM; SHIMI sends no mail to customers.
- SHIMI (staging only): WhatsApp link, button and phone removed from policy/contact pages (bundle index-BSXSmqoA.js). The admin operations setting "whatsapp" (admin-only, validated field) is unchanged.
- Plugin: new module core-mail-guard.php. On SCC_ROLE=shimi every wp_mail to a non-administrator is suppressed (counter option scc_mail_blocked). cfg_email default is barlieon341@gmail.com on SHIMI and your.shem88@gmail.com on SHEM. SHEM unaffected (tested).
- Tests: admin_suite shem 325 PASS + 1 NOT-RUN, shimi 323 PASS + 1 BLOCKED (by design, no provider); club_mail 63/63 earlier run, re-run subset PASS.
- Live SHIMI admin: no signed-in session in the browser, so only the public page was read (live still shows the old email and WhatsApp, nothing changed on live).
- Staging infra: the db container had a broken layer after restart; recreated with volumes kept. Volume backups: backups-staging/volumes-1101.
- Still open: real e-mail send test (needs readiness approval and a send path), then commit and push (owner pre-approved after all checks).

## בדיקת ממשק ניהול חי SHIMI (01.11.2026, קריאה בלבד, נכנס כ-your.shem88@gmail.com)
- נסרקו כל 18 מדורי הניהול: נטענו ללא שגיאה, בלי שינוי נתונים.
- הגדרות: שדה וואטסאפ בניהול = 972529586766 (הגדרת אדמין בלבד; בחנות החיה הקישור עדיין מוצג עד go-live).
- פרטי העסק: רק מספר עסק מלא. שם משפטי, כתובת, טלפון, אימייל, שעות ואיש קשר לנגישות ריקים - לטפל לפני go-live.
- בקרה והשקה: חסרים פרטי תבנית חשבונית, שירות מייל, סודות חיבור לאתר הבית ואישור חיבור. 6 מוצרים ללא מיפוי, 4 אזלו, 0 מיילים שנכשלו.
- "הפעלת רכישה" מסומן on בעוד חיבור הסליקה חסר: לבדוק לפני go-live (לא שונה).
- מייל בדיקה אחד נשלח ונקלט ב-alalbar.service@gmail.com.
- ביקורת אבטחה סטטית של הפלאגין: ראו דוח. HawkScan דינמי לא הורץ (אין מפתח).

## מספר וואטסאפ תמיכה (03.11.2026)
- הוחלף ל-0507974021 בקוד SHEM (עמודי מדיניות, צור קשר, פרטי הזמנה, ברירת מחדל בניהול), בתוסף ובהגדרת הבוט. נבנה ונפרס ל-staging בלבד, אומת בדפדפן. לא בוצע commit. SHIMI (ברירת מחדל אדמין ישנה 972529586766, לא מוצגת ללקוח) לא שונה.

## 04.11.2026 - PayPal Sandbox (wallet) on SHIMI staging
- Sandbox keys (from the owner's local file, verified against the Sandbox token endpoint) set as wp-config constants on SHIMI staging only. Not in repo. Card (ACDC) is not available for Israel per PayPal eligibility page; wallet only.
- Staging-only PayPal forwarder + proxy constants set (SHIMI_HTTP_PROXY, SHIMI_CA_BUNDLE); SHIMI_SHEM_ORIGIN / CALLBACK_URL / CALLBACK_HOST restored. Remove forwarder and proxy constants before go-live.
- e2e_pay.py (04.11.2026, re-run after fixes): 58/58 PASS. Root cause of the earlier invoice failures: staging had woocommerce_calc_taxes=no and the test orders had no billing country, so WooCommerce VAT was 0 and SHEM DOK refused by design. Fix is in the test only (VAT on during the run and restored to the original value at exit; test orders billed to IL with prices including VAT). Other test fixes: reconcile helper handled an empty PHP result (JSON list); E4/F4 mock amount 777 cents because product 13 costs exactly 1.00 ILS. PayPal buyer approval and capture response are mocked (no password entry); order creation against the PayPal Sandbox is real.
- Not tested: real buyer approval in Sandbox, 3DS, card, webhook (none exists; polling), Live.

## 04.11.2026 - אבטחה: CSP nonce, הגבלת קצב, בדיקות חדירה (staging בלבד, לא נעשה commit)
- shimi-pay.php: הוסר unsafe-inline מ-script-src (nonce חדש לכל בקשה, SDK של PayPal נטען דינמית עם nonce). הגבלת קצב ל-create ו-capture: 20 קריאות ל-10 דקות לכל סשן, ו-40 אימותים כושלים ל-10 דקות לכל IP, תשובה 429 עם Retry-After.
- core-hardening.php: נוספו X-Frame-Options SAMEORIGIN, Referrer-Policy, Permissions-Policy. דף התשלום מסיר X-Frame-Options בעצמו ומגדיר frame-ancestors ב-CSP (אומת: ה-iframe נטען, 0 הפרות CSP).
- נבדק חי על SHEM ו-SHIMI: כל נתיבי הניהול של התוסף המסחרי ושל SHEM-DOK נחסמים לאנונימי, ללקוח ולמנהל-חנות. מנהל בלי nonce נחסם (CSRF). נתיבי HMAC דוחים בקשה לא חתומה, חתימה שגויה וחותמת זמן ישנה. קלט פגום או ענק לא יוצר 5xx. אין חשיפת wp-config או קבצי קוד.
- תוצאות: e2e תשלום 66/66, בדיקת דפדפן PayPal ללא הפרות CSP, סוויטת אזור לקוח 129/129, probe הרשאות SHEM-DOK 20/20.
- תיקון בדיקה: שתי ציפיות ישנות ב-cx-test.php עודכנו מ-401 ל-403 (השינוי נעשה בכוונה בקומיט e35a22c: משתמש מחובר בלי הרשאת ניהול מקבל 403).
- ברמת שרת (go-live, ראו docs/hosting): HSTS, הסתרת Server header, חסימת readme.html/license.txt. wp-config.php וקבצי התוסף מחזירים 200 עם גוף ריק (הגנת ABSPATH) - מומלץ לחסום בשרת.
- לפני go-live: להסיר את ה-forwarder ואת הקבועים SHIMI_HTTP_PROXY ו-SHIMI_CA_BUNDLE.
- ממתין: commit ו-push רק בפקודה שלך. קבצים ששונו: SHIMI-PAY/shimi-pay/shimi-pay.php, SHIMI-PAY/tests/e2e_pay.py, WP-PLUGIN/shem-shimi-commerce/includes/modules/core-hardening.php, WP-PLUGIN/shem-shimi-commerce/tests/cx-test.php, docs/project-state.md.

## בוט תמיכה - שליחת וואטסאפ (04.11.2026)
- נבנה: Ssb_Wa (class-ssb-wa.php), DB גרסה 4 (attempts, last_error), פנייה חדשה שולחת וואטסאפ מלא לנציג (972507974021), ניסיון חוזר עד 5 עם השהיה.
- מופעל רק עם SSB_WA_LIVE=true + SSB_WA_URL + SSB_WA_KEY ב-wp-config. בסטייג'ינג לא שולח (רק לוג).
- n8n: workflow PTdkGrXbViw0NsTw בתיקייה SHEM-SUPPORT-BOT (isolated) בפרויקט האישי. לא מפורסם, בלי credentials.
- נבדק מקומית מול מקלט מדומה: הצלחה, כשל ומקסימום ניסיונות, בטיחות סטייג'ינג. לא נבדק: שליחה אמיתית.
- חסר: חשבון ספק וואטסאפ (Green API) + מספר ייעודי, Header Auth credential ב-n8n, URL שליחה בצומת השליחה.
- הוסר: קבועי פרוקסי PayPal מ-SHIMI סטייג'ינג (להחזיר לפני בדיקת Sandbox).

## 05.11.2026 - staging rebuilt in a new environment, webhook key check (staging only, no commit)
- Rebuilt from feat/support-bot (f915d3e) + the outgoing agent's package (214 files, all sha256 OK, no secrets found). DB restored from post-wa-dispatch-*-1104-1058, uploads 166 / 63 files (same counts as the old environment), WordPress 7.1.3, WooCommerce 11.2.1, fresh staging secrets. Procedure: ops/staging/README.md (05.11 section). Backup after restore: restored-1105-* (BACKUP_OK).
- Regression on the rebuilt staging: channel unit 61/0, links 123/0, flow 98/0, payment 39/0 (1 not-run: real provider), woo 36/0 on both sites; linked pairs 48/48; customer e2e 42/0; admin_suite SHEM 325 PASS + 1 NOT-RUN, SHIMI 323 PASS + 1 BLOCKED (both by design, identical to 31.10).
- n8n PTdkGrXbViw0NsTw: X-SSB-Key is now checked (SHA-256 compare, timing-safe; only the hash is stored in n8n; 401 on missing/wrong key). Verified: n8n test runs 7189 (no key) and 7190 (wrong key) -> 401 path, send node not reached; plugin -> mock running the same node code with the real key -> 200, sent=1; stale ts -> 400. No credentials attached. Still unpublished, Green API URL still placeholder. SSB_WA_KEY set on SHEM staging only; SSB_WA_LIVE and SSB_WA_URL unset.
- Not run: e2e_pay (PayPal Sandbox keys not set in the new environment), club_mail, member_login, SHEM-DOK suites, browser UI checks.
- Next: owner scans the Green API QR.

## 07.11.2026 - WhatsApp dispatch: first real test (owner approved option 1)
- Green API: owner connected 972507974021 (dedicated number per owner 07.11). getStateInstance = authorized (read only). Note: sender and recipient are the same number, so the message lands in the self chat.
- n8n PTdkGrXbViw0NsTw: send node URL set (Green API key lives in the n8n node, per earlier owner decision), no credentials attached, published (activeVersionId 4038d884). Live webhook: no key 401, wrong key 401.
- SHEM staging: SSB_WA_URL set (production webhook). SSB_WA_LIVE stays unset; the single test defined it only inside one eval run.
- One real message sent through the plugin (notice 93, sent=1, attempts=1), n8n execution 7199 success, Green API idMessage 3EB0EE6A46A24D6B07D086, status "sent".
- STAGING ONLY, remove before go-live: mu-plugin wp-content/mu-plugins/ssb-staging-ca.php + /var/www/ssb-staging-ca.crt on SHEM (trusts the agent proxy CA for alealabar.app.n8n.cloud only).
- Owner confirmed 07.11: the test message arrived on 972507974021 but WITHOUT a notification (self chat). Open: sender and recipient must be two different numbers before SSB_WA_LIVE is turned on.
- 07.11.2026: bot recipient changed to 972529586766 (plugin default in class-ssb-db.php + SHEM staging setting wa_number), backup pre-wa-recipient-1107. Verified without sending: a new ticket queues WhatsApp to 972529586766, nothing sent while SSB_WA_LIVE is unset, test rows removed. Real send to the new recipient: not done, waits for owner approval.
- 07.11.2026 15:03: second approved real test (owner "מאשר") to 972529586766: notice 97 sent=1, n8n execution 7200 success, Green API idMessage 3EB07222933C54DC256CD4. SSB_WA_LIVE still unset.
- 07.11.2026: owner confirmed the second test arrived on 972529586766 WITH a notification. WhatsApp dispatch proven end to end (plugin -> n8n (key check) -> Green API -> recipient). SSB_WA_LIVE still unset on staging (owner decision pending: keep off until go-live, recommended).
- Pre go-live (WhatsApp): remove SHEM staging mu-plugin ssb-staging-ca.php and /var/www/ssb-staging-ca.crt; set SSB_WA_URL, SSB_WA_KEY (new production value, hash updated in n8n) and SSB_WA_LIVE=true on production only; consider Green API token rotation (the token is stored in the n8n node).
- 07.11.2026 15:55: SSB_WA_LIVE=true on SHEM staging (owner decision). Backup pre-wa-live-on-1107. Three old unsent test rows (34, 37, 90) marked attempts=5 "בוטל" so they can never send; 0 sendable rows left in the queue. SHIMI has no SSB_WA_* constants. Test suites that create tickets now send real WhatsApp: run them only with LIVE removed for the run.

## Cloud test day 08.11.2026 (owner phrase approved, cap $5)
- Servers: Hetzner CPX22 nbg1 (SHEM) + Vultr vc2-2c-4gb tlv (SHIMI), Cloudflare quick tunnels, provider firewall SSH-only from owner IP. Up 05:32-06:01 UTC (0.48h). Destroyed 06:01: servers, firewalls, SSH keys; API check shows 0 servers/firewalls/keys/IPs/volumes/snapshots on both. Est. cost under $0.10.
- T1 PASS: both tunnels outbound-only, 200 via Cloudflare.
- T2 PASS: provider firewalls allow only tcp/22 from the owner IP only; web bound to 127.0.0.1:80 only (ss); raw-IP HTTP times out from owner device. The earlier "80/443 OPEN" from the cloud container was the agent egress proxy, not the server. No server IP in /, feed, sitemap, wp-json, oEmbed, robots.
- T3/T4: different providers, countries and IP ranges (DE vs IL). Nameserver-pair check not-run (no real domains/zones).
- T5 PASS (server-to-server): order 763 on SHEM opened a signed session at SHIMI (embed accepted), pay frame /pay-gw/p/... served same-origin through SHEM (200, 1.2s, amount 199.90), browser contacted only the SHEM host, 0 leaks of SHIMI host/IP; signed callback SHIMI->SHEM callback_ok in 0.8s, order processing/paid, REST status paid. Not tested: the PayPal button (no sandbox keys, "אפשרות התשלום אינה זמינה כרגע"), WC order-pay page (swallowed by SPA shell, known since 27.10), SPA /api/checkout-home path in the browser.
- T6: users endpoint, ?author, debug.log, .git, .env, config backup, oEmbed 404; xmlrpc and uploads index 403; Server header cloudflare; no generator meta. FINDING: /readme.html and /license.txt return 200 on both (version disclosure) - block on production server.
- T7: 2 vCPU/4GB each, load avg <0.2, wp ~210MB + db 120-190MB RAM. Home 0.37-0.74s, wp-json 0.6-1.6s; 20 parallel home requests all 200, avg 1.4-1.7s, max 3.2-3.8s (includes tunnel and agent proxy).
- T8 not-run: no PayPal sandbox keys on the servers.
- Side notes from order 763: WC mail "Could not instantiate mail function" (no mailer on test servers, nothing sent); SHEM DOK invoice stopped (PDF engine not shipped, known go-live item).
- GAP (owner called it very serious, 08.11): SHEM-SHIMI product sync (link, price/stock, reserve/release/commit, replay, peer-down) was NOT tested across the two servers; test plan T1-T8 did not include it. Owner decision 08.11: no second test day; the final tests, sync first, run on the permanent servers before go-live. Baseline on local staging 08.11: live.py pass=49 fail=0. ORDER_SHEM_DEV_004 makes live.py runnable against two servers.
- Roles from 08.11 (owner): controller writes orders and reviews; the SHEM developer agent is the only code writer. Exchange via C:\Tools\MAILBOX\SHEM (PROTOCOL_SHEM_CTRL_DEV_2026-11-08).
- Domains 08.11-10.11: shem-shop.com and shimishop.co added to two separate Cloudflare accounts (Free, pending, NS pairs differ). Parking-record removal (ORDER 005) stopped on a Cloudflare re-login; NS at GoDaddy not changed yet.

## 11-12.11.2026 - ORDER 005 (Cloudflare), ORDER 007 (merge), ORDER 006 (design v3)
- 11.11 ORDER 005 done in both Cloudflare zones: 4 parked records deleted per zone (A 15.197.148.33, A 3.33.130.190, CNAME _domainconnect, CNAME www). TXT _dmarc kept, identical to the backup. Zones still pending, Always Use HTTPS on, Min TLS 1.2, dns.google still returns the GoDaddy NS (shem-shop.com ns23/ns24, shimishop.co ns09/ns10). The domains are NOT connected to the stores. This supersedes the "removal stopped" line in the section above. Cloudflare now lists "visitors cannot reach" recommendations (read for shimishop.co only), expected until records are added. Report: REPORT_SHEM_DEV_005_2026-11-08.md.
- 12.11 ORDER 007: origin/master (ae5971f) merged into the support-bot line (f118c01). Branch integrate/master-into-support-bot-20261112, commit a2301d7, pushed. SHEM 38/38, SHIMI 21/21, build-theme passes in a scratch dir, admin identical in pixels. Open hunks and the club decision are in REPORT_SHEM_DEV_007_2026-11-12.md.
- 12.11 ORDER 006: design v3 on qa/design-20261112-shem-v3 (commit 01e953c, pushed), built on top of the 007 merge because the design patch does not apply to f118c01. SHEM 38/38. Focus ring minimum 3.76:1 (was 2.0), 62 route/width runs with 0 horizontal overflow and 0 console errors, admin and order-complete identical in pixels (8 of 8). Report: REPORT_SHEM_DEV_006_2026-11-12.md.
- 12.11 (owner approval): WP-THEMES/shem-storefront regenerated from the design branch with WP-THEMES/build-theme.sh SHEM (112 static files byte-identical to the vite output; backup of the previous theme kept outside the repo). Branch only. NOT merged to master.
- Before any merge request to master (owner conditions, 12.11): owner visual approval of hero image 3 (tablet crop) and of the 23 logos, and testing on Safari and on a real device.
- Not verified: Lighthouse and INP, real catalogue, render of the regenerated theme in WordPress staging, invoice PDF.

## 14-18.11.2026 - SHEM storefront QA fixes and WebP product images (local only, nothing deployed)
- Branch qa/design-20261114-buttons-brands (commits bedaeb3, 18bc933, pushed): /shop CLS 0.651 -> 0.0 (placeholder rows while the catalogue loads), accessible names that include the visible text, 5 low-contrast text colours darkened in the same hue; axe 0 violations on 13 pages x 4 widths x 2 browsers (Chromium, Playwright WebKit). Reports VISUAL_CHECK13-14 in C:\Tools\MAILBOX\SHEM.
- Branch feat/product-images-webp (commit eb4438f, pushed, built on the branch above): WebP variants 480/800/1086 created in the admin browser (wasm encoder @jsquash/webp), worker endpoint /api/admin/media/variant, imageSet = list of widths (product level and per gallery image), srcset/sizes on cards, gallery, cart, search; variants served with immutable cache; one-time conversion script scripts/convert-product-images.mjs (dry-run default, --apply only on a LOCAL state dir with SHEM_ALLOW_APPLY=yes, rollback file). Also fixes hero and gallery upload (client read result.url, worker returns imageUrl: the hero image was silently lost). Reports VISUAL_CHECK15-16.
- Measured locally (worker, R2, D1 on Miniflare): page weight home 76.5MB -> 9.4MB, /shop 44.6MB -> 2.5MB; live catalogue dry-run: 48 products, 129 originals (303.4MB), 387 files, 27.8MB. 41/41 tests, 64/64 srcset checks.
- NOT done: the conversion was never run on the live R2 or catalogue; nothing merged to master; no deploy. Not verified: real Safari, live R2, compression on the live host, visual approval of WebP quality by the owner (screenshots in VISUAL_CHECK15).
- Note: VISUAL_CHECK14 said 128 images; the correct count is 129. VISUAL_CHECK15 reported the catalogue growth as 39.8KB compressed; that was uncompressed. Correct figure after the widths-only format: +78 bytes gzip.

## 17.12.2026 - perf/image-system-20261217 (local only, nothing deployed, nothing committed yet)
- Owner approved BUILDING (way A: an admin button the owner presses after he deploys). Live deploy and the live conversion stay separate approvals. Catalogue backup taken 17.12 (57 products, sha256 ee5b33eff2acf473b035bbb0bbb8d9b525ea52494f88c9a710a97b2ea290e874).
- Built: admin panel "מהירות האתר" in section "control" (src/components/ImageOptimizer.jsx) with convert-all, stop, undo; endpoint POST /api/admin/image-sets/<id> (sets only the width lists, does NOT touch updated_at so catalogue order is unchanged); stale admin forms keep the imageSet on save; hero slides get per-slide sets (settings content.heroImageSets) and srcset; hero and gallery uploads use the shared uploadImage; static cache policy in worker/index.js (hashed js/css/wasm/fonts: 1 year immutable; fixed-name images: 1 day + stale-while-revalidate; html unchanged).
- Tested locally (Miniflare + Chromium): 42/42 tests (the new test fails when the cache policy is broken). Browser run of the button on 129 seeded images: 28 s, peak JS heap 26 MB, catalogue order unchanged, rollback file downloaded, undo returned 0 sets left. 26 of 129 failed to decode because the demo file public/assets/loafers.png is a truncated PNG (proved with PIL); the panel reported them and continued, as designed.
- Home page (item 4): measured, NO code change. Live home hero is already hero-v2 WebP (~155 KB mobile). Heavy remaining files: logo-monogram.png 1.4 MB (favicon and apple-touch-icon) and the 559 KB JS bundle (now cached immutable). Resizing the logo file is a visible asset change and needs owner approval.
- Not verified: real Safari/WebKit for the button; cache headers on the live host; the live conversion; Cloudflare edge behaviour.

## Update 24.12.2026 (design upgrade, branch design/upgrade-20261224)
- Done in the storefront source only (SHEM/src, SHIMI/src): SHEM rows 1-12, SHIMI rows 13-17.
- Verified locally: both builds; SHEM test:all 50/50; SHIMI 19/19 over six suites; Chromium and WebKit browser checks with no failures.
- Not verified: real phone, screen reader, real payment, live site. Server replies for the total, help and failures were simulated.
- Open: WP-THEMES was not rebuilt; not merged; not deployed; loafers.png is a truncated file; heading order h1 to h3 on the SHIMI listing and bag (existed before).
- Next: owner review of the before and after screens, then separate approvals for merge, theme rebuild and deploy.

## Update 25.12.2026 (merge to master)
- design/upgrade-20261224 merged into master after owner approval. Previous master: ae5971f. Rollback: revert the merge commit with `git revert -m 1`.
- WP-THEMES holds the build of 21.12 and does not include the design upgrade yet. Nothing was deployed.
- Next: separate owner approvals for theme rebuild and for deploy.

## Update 25.12.2026 (theme rebuild)
- Owner approved the theme rebuild. Both themes regenerated with WP-THEMES/build-theme.sh from the merged source: SHEM 117 and SHIMI 15 public files byte-identical to the build output. Previous themes backed up outside the repo.
- Fresh local staging (WordPress 7.1.3, WooCommerce 11.2.1), mail sink on, support bot not installed, Sentry off, fixture catalogue plus two purchasable test items per store. Browser checks on WordPress: 262 passed, 0 failed (Chromium and WebKit, 360/390/430/1440), totals calculated by the WordPress server.
- Found and fixed: SHIMI previous price on the phone product page was below the contrast threshold (SHIMI/src/shimi.css).
- Not run: WordPress plugin suites, order to payment, support bot, linked 48 items, admin beyond opening the overview and channel screens. Nothing was deployed.

## Update 26.12.2026 (theme merge, order and sync check)
- build/themes-20261225 merged into master (bc935bd) after owner approval. Nothing was deployed.
- Fresh local staging, no provider connected, mail sink on, support bot not installed. In-WordPress suites: 1154 passed, 0 failed. Order flows with a signed paid callback in place of a provider: customer 42/42, admin invoice 30/30, manual payment 30/30. Live two-store sync over signed HTTP: 18/18 (price, sale price, stock, last unit, unlink).
- SHEM-DOK automatic issuing is OFF by default on a new install and must be switched on, otherwise a paid order gets no invoice.
- Closed 26.12.2026: the invoice terms now show express 199 "(תלוי אזור)".
- Not run: real or sandbox payment, 3DS, support bot, the 48 linked items, a real server.
- 26.12.2026, owner request: one round button shape everywhere. The thank-you invoice button (both stores) and the SHEM measurement consent buttons were square and are now round; thank-you links no longer run together. Themes rebuilt. Browser checks on staging 262/262. Not pushed, not deployed.

## Update 26.12.2026 (design finish, branch design/finish-20261226)
- The round-button work above was merged to master (3cf08d0). PayPal sandbox buttons were rendered in the real checkout; buyer approval was not run, paused by the owner until everything is connected.
- PayPal and card buttons are round and centered. Customer errors in the checkout no longer name SHIMI: "הפריט אינו זמין כרגע לרכישה."
- Both admins: round buttons, softer fields and panels, readable text contrast, Hebrew statuses and dates, spaced action buttons, tables shown as cards on phones.
- SHEM storefront: product rows run right to left with matching arrows, collection arrows fixed, footer line punctuation fixed, neutral sign-in label. SHIMI: readable placeholder for an item without a photo.
- Checked with the live SHEM catalogue (57 items, 129 images), read-only, served to the local WordPress storefront in the browser only. No page overflow, broken image, console error or automatic accessibility finding on 16 pages, phone and desktop.
- Tests: browser suite 262/262; core 254/254; channel 61/61 per store, 98/98 and 39/39; customer order 41/42 (the one miss is a fixed stock number changed by earlier test orders); source tests SHEM 50/50, SHIMI 21/21; 74 admin screens and the edit forms with no automatic finding.
- Open: 48 live SHEM items still have price 1 and demo text; the login page after "כניסה לחשבון" is the standard WordPress screen (login method is an owner decision); the privacy page still mentions a ChatGPT account.
- Merged to master on owner approval, 26.12.2026. Previous master: 3cf08d0. Rollback: revert the merge commit with `git revert -m 1`. Not deployed.

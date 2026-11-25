# Phase 3 administrator features

The administrator dashboard extends the existing Express, React, JWT, and MySQL application. No dependency or lockfile changes are required. All six Trello administrator tasks are implemented.

## Install or upgrade

Use Node.js 24 LTS and MySQL 8.0.17 or newer. Local verification used Node 24.22.3 for the frontend tools and MySQL 9.2.0. The supplied schema uses MySQL JSON array indexes; SQLite is not a replacement.

For an EXISTING team database, back it up, then run only the additive migration:

```sh
cd SmartStay
mysql -h 127.0.0.1 -P 3306 -u YOUR_DB_USER -p smartstay < Database/admin.sql
```

For a NEW disposable local database only, import the existing schemas first:

```sh
mysql -h 127.0.0.1 -P 3306 -u YOUR_DB_USER -p < Database/Schema.sql
mysql -h 127.0.0.1 -P 3306 -u YOUR_DB_USER -p smartstay < Database/messaging.sql
mysql -h 127.0.0.1 -P 3306 -u YOUR_DB_USER -p smartstay < Database/admin.sql
```

**The existing Schema.sql begins with DROP DATABASE. Never run it over an existing team database.** The new admin.sql creates only issue_reports and admin_audit_log and may be applied again without dropping data. For a hosted database, select the existing database and import admin.sql; it has no hardcoded database name or server-level commands. Keep the team's existing connection configuration.

Configure the backend using its .env.example (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, FRONTEND_URL). Configure the frontend with VITE_DATA_MODE=api and VITE_API_BASE_URL=http://localhost:5000/api. Do not commit .env files.

```sh
cd src/backend
npm ci
npm start
```

In another terminal, from SmartStay:

```sh
cd src/frontend
npm ci
npm run dev
```

Create a normal tenant/owner account in the app. A database maintainer must deliberately designate the intended administrator by its exact email, then sign in again:

```sql
SELECT user_id, email, role FROM users WHERE email = 'REPLACE_WITH_ADMIN_EMAIL';
UPDATE users SET role = 'admin'
WHERE email = 'REPLACE_WITH_ADMIN_EMAIL' AND account_status = 'active';
```

There is no public admin registration or role-editing API, and no administrator password is shipped. Confirm the selected account before changing its role. Normal accounts can be suspended/reactivated from the UI; other admin accounts cannot be suspended there. Deleted accounts remain deleted.

## User manual

- Sign in as admin and select **Admin**. The dashboard route also opens automatically after a fresh admin login.
- **Overview** shows account, listing, report and messaging counts, database connectivity/query time, API uptime and the last moderation time. Select Refresh for current values.
- **Users** supports search by name/email and status, 20 records per page, and Details with registration/login times and activity counts. Suspend or Reactivate requires a written reason and confirmation. Suspension invalidates already issued tokens on the next request. Details links to that user's activity.
- **Listings** supports title/city search and all statuses, including removed/deleted. Review shows description, address, owner, pricing, availability and uploaded media. Remove requires a reason. It soft-removes the listing from search, direct public details, availability and favorites, blocks new property conversations and prevents owner editing or republishing it. Admins can still review it. Restore to draft requires a reason; the owner must publish it again for public search.
- **Reported issues** contains reporter and target details and investigation notes. Investigate, Resolve, Dismiss or Reopen each requires a note. Review listing/user opens the related record. Refresh before retrying a stale update.
- **Activity** shows registrations, latest successful login per user, created listings, message metadata, submitted reports, and moderation transitions/reasons. Filter by user ID. Private message text and password hashes are excluded.
- Any signed-in account can select **Support** to report a platform, listing or account issue and follow only its own reports. Listing details has **Report this listing** with the listing ID filled in. Up to 10 reports per account per hour are allowed. Administrator investigation notes are visible to that reporter, so write user-appropriate notes.
- Tables scroll horizontally on narrow screens. Forms have labels, native confirmation dialogs, loading/error/empty states, and disabled submission while saving.

## Automated checks

Run from SmartStay after installing backend dependencies:

```sh
node --test Test/admin/admin-validation.test.cjs Test/roommate/profile-model.test.mjs Test/roommate/roommate-routes.test.cjs
```

This runs 23 individual checks without MySQL. The optional real-database test file is gated off unless explicitly enabled. It creates uniquely named fixtures and removes only those fixtures, uses a real HTTP server on an available local port, and refuses a DB_NAME that does not end in _test. Use a disposable database with the same schemas already imported, including messaging.sql and admin.sql. It also creates/drops a test-only trigger to verify transactional rollback, requiring TRIGGER permission.

Example using a disposable `smartstay_admin_test` database (change port/credentials to your own isolated server):

```sh
SMARTSTAY_ADMIN_DB_TESTS=1 DB_HOST=127.0.0.1 DB_PORT=33327 DB_USER=root DB_NAME=smartstay_admin_test JWT_SECRET=replace_with_test_secret node --test Test/admin/admin-validation.test.cjs Test/admin/admin-system.test.cjs Test/roommate/profile-model.test.mjs Test/roommate/roommate-routes.test.cjs
```

Do not import Schema.sql directly to create a differently named test database: it explicitly selects smartstay. On an isolated server, make a temporary copy replacing that database name with smartstay_admin_test, and import messaging.sql with the same replacement, then admin.sql. No production database or shared team fixtures should be used for these tests.

Frontend validation:

```sh
cd src/frontend
npm run build
npx eslint src/pages/AdminPage.jsx src/pages/ReportsPage.jsx src/services/adminApi.js src/App.jsx src/components/Layout.jsx src/pages/PropertyDetails.jsx src/pages/OwnerDashboard.jsx
```

The full inherited lint command has five pre-existing errors in MediaUploader.jsx, ChatWindow.jsx and SearchPage.jsx. These unrelated source files are unchanged.

## Design and operational limits

The API checks current account status and role from MySQL on every authenticated request. Frontend route hiding is only a convenience. Status updates lock the row, compare the status last viewed by the admin, and commit the change and audit record together. Moderation never hard-deletes a user or listing. No password hashes are selected by admin user queries.

Activity is an observed feed assembled from persisted business records, not a complete historical login/page-view log. Only the latest login is retained by the existing users table. Service status covers this API process and its database, not hosting-wide CPU, memory, alerts, backups or external uptime monitoring. Counts are refreshed on request. Long-term audit exports, report attachments, notification emails, and load testing remain potential improvements.

Suspension blocks that user's authenticated requests; listing removal is a separate deliberate moderation action. Existing conversation history remains available to its authorized participants. The rest of the team's existing behavior remains outside this change, including owner-only media delivery on ordinary property pages. An administrator can review stored media through the new admin route; media files must exist on the server's uploads volume.

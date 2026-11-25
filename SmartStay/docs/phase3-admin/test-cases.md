# Phase 3 test cases

All scenarios below passed locally on November 24, 2026. The real-database run used a separate temporary MySQL 9.2.0 instance and imported the latest ZIP schema, messaging schema, and new additive migration. The original schema files were not edited. Applying admin.sql twice succeeded.

## Unit tests

| Case | Input | Expected output |
| --- | --- | --- |
| U01 IDs | Zero, negatives, fractional/unsafe integers, SQL text | 400 validation error; valid 42 accepted |
| U02 Text | Missing, wrong type, under/over length; padded valid reason | Reject invalid; trim valid reason |
| U03 Status | Allowed status vs admin/unknown string | Accept allowlisted status only |
| U04 Paging | Page 3 vs zero/fraction/10001 | Offset 40; invalid pages rejected |
| U05 Filters | Array search, unknown status, 101 chars | Reject malformed filters |
| U06 Listing report | Valid listing ID vs absent ID/short evidence | Normalize valid; reject invalid |
| U07 Platform report | Extra reporter/target fields | Ignore untrusted identity/targets |
| U08 Account report | Valid user ID vs missing ID | Require an account identifier |

## System tests using real HTTP and MySQL

| Case | Function and inputs | Expected result |
| --- | --- | --- |
| S01 Authorization | All admin reads/writes without token, as tenant/owner, forged role, expired token | 401/403; no unauthorized changes |
| S02 Authentication regression | Admin public registration; normal registration/login/current-user | Admin registration 400; normal flow 201/200 |
| S03 Housing/favorites regression | Owner creates housing; public detail/search; tenant favorite | Persisted listing, visible public result, saved favorite |
| S04 Roommate regression | Save profile; read directory and ranked matches | Real profile round trip and 200 responses |
| S05 Messaging/privacy | Tenant sends a property message; admin reads activity | Message stored; activity excludes private text |
| S06 Users | Name/email search, SQL injection text, invalid paging/status, detail/missing ID | Safe fields/counts; empty injection results; 400/404 as appropriate |
| S07 Suspension | Suspend tenant with an existing JWT; stale update; reactivate | 200, old token 401, stale 409, reactivated token usable |
| S08 Protected accounts | Suspend self/admin; reactivate deleted; short reason; role change | 403/409/400; no unsupported changes |
| S09 Reporting/privacy | Submit listing report with forged reporter field; view own/other history | Actual authenticated reporter stored; other user's report not exposed |
| S10 Investigation | Open to investigating to resolved to reopened; stale transition | Audit records; reporter sees resolution; stale 409 |
| S11 Listing review/media | Admin detail/image; same media as tenant | Complete review/image 200; tenant 403 |
| S12 Removal enforcement | Remove zero-room listing; public details/search/availability/favorites; owner update/media; new message conversation | Hidden in all public paths; owner cannot republish; no new conversation |
| S13 Restoration | Restore removed listing to draft; owner republishes | Not in public search until owner publication |
| S14 Atomicity | Inject audit-write failure with a test-only DB trigger | API 500, account status unchanged after rollback |
| S15 Operations/paging/roles | More than 20 users; next page; counts; revoke admin's DB role | Disjoint pages; live counts; immediate role enforcement |
| S16 Report cap | Short invalid report, then hourly submission limit | Invalid 400; ten total accepted; eleventh 429 |

The test harness cleans its own uniquely named fixtures, media file and test trigger. It does not delete shared application data. It requires a disposable database ending in _test and explicit opt-in.

## Manual browser and persistence checks

Tenant report submission produced a report number and private history entry. Admin suspension/reactivation, detailed listing review/removal, investigation/resolution, and the audit feed showed their saved outcomes. Overview was checked at a desktop width and a 390-pixel phone width. At 390 pixels the page did not overflow; the report table scrolled inside its container. Stopping the backend produced an explicit unreachable-server error; restarting restored live results. Restarting the isolated MySQL server preserved the removed listing, resolved report and moderation log.

## Build and existing checks

The frontend production build passed. Changed frontend files passed ESLint. The fifteen pre-existing roommate checks passed unchanged. Full-project lint has five existing failures in MediaUploader.jsx (three unused variables), ChatWindow.jsx (one unused catch binding), and SearchPage.jsx (state update in an effect); these files are byte-for-byte identical to the supplied ZIP. Those inherited errors were left for the team to resolve outside the administrator scope.

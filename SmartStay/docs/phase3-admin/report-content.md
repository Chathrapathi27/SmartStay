# Administrator contribution to Deliverable 5

## Requirements for Phase 3

| Requirement | Result |
| --- | --- |
| ADM-01 Manage registered users | Search/filter/paginate accounts, inspect safe account information and activity counts, suspend/reactivate with a reason. Protect admin and deleted accounts. |
| ADM-02 Monitor user activity | Paginated business-event feed with user filter; latest logins, registrations, listings, message metadata, reports and audit transitions. |
| ADM-03 Review housing listings | All-status listing directory and detailed review, including owner/location/price/availability and authorized media. |
| ADM-04 Remove inappropriate listings | Audited soft removal, public visibility filtering, owner edit/availability protection, restore to draft after review. |
| ADM-05 Investigate reported issues | Authenticated reporting, private report history, rate cap, investigation/resolution/dismissal/reopen with visible notes. |
| ADM-06 Monitor platform operations | Live account/listing/message/report metrics, API response and uptime, database status and query latency. |

These six requirements follow the supplied administrator Trello checklist. Requirements for teammates' Phase 3 work must be combined with this section before the team submits the final report.

## UML design

The class diagram models the administration boundary and persistent domain entities. The sequence diagram shows a normal listing removal, an unauthorized error, and rollback if audit insertion fails. The use case diagram separates signed-in reporting from administrator-only operations. Editable PlantUML source and matching rendered PNG diagrams are in diagrams/.

![Administrator class diagram](diagrams/admin-class.png)

![Listing moderation sequence](diagrams/admin-sequence.png)

![Administrator use cases](diagrams/admin-use-cases.png)

Normal use case: a tenant submits a listing report; an administrator reviews the listing, starts an investigation, removes it with a reason, and resolves the report with a note. The listing leaves public results; the reporter sees the response; the audit record retains the decision.

Error use case: a tenant directly requests an admin endpoint and receives 403 before any moderation work. If an authorized administrator sees stale status, the API returns 409. If audit persistence fails during a valid action, the transaction rolls back and the API returns 500 without applying the moderation change.

## Implementation

New modules are adminController.js, adminRoutes.js, reportRoutes.js, adminValidation.js, AdminPage.jsx, ReportsPage.jsx, Admin.css and adminApi.js. The additive migration admin.sql introduces issue_reports and admin_audit_log. Existing app routing/navigation and the owner/public property paths receive only integration and moderation enforcement changes. Existing schemas, authentication implementation, dependency manifests and lockfiles remain unchanged.

## Testing

See test-cases.md for inputs and expected outputs. Local execution passed 39 individual checks: eight new validation tests, sixteen new real HTTP/MySQL scenarios, and fifteen existing roommate regression checks. Node reports 40 passes because it also counts the parent system-test container. No test was skipped in the full local run. Tests include existing authentication, property, profile/matching, favorites and messaging API smoke scenarios; they are not an exhaustive test of every earlier-phase screen or deployment.

The production frontend build and lint for every changed frontend JavaScript/JSX file passed. Full-project lint still reports five inherited issues in three unchanged files. Manual browser checks covered report submission, user suspension/reactivation, listing review/removal, investigation/resolution, audit activity, desktop and phone layout, server-offline errors and recovery. A restart of the isolated MySQL instance retained the removed listing and resolved report.

## Limitations and future improvements

The activity feed has only the latest login per user; it is not a full login history or page-view tracker. Operational monitoring covers the current API process and database. Audit/report retention policies, cloud monitoring, backups, automatic email notifications, attachments and larger-scale load testing would be suitable future work. The current team database, production hosting and physical media uploads must be configured by the team before demonstration. No live deployment was changed during this work.

## Reflection and contribution entry

The existing roles and status columns made it possible to extend the application without replacing teammates' schemas or dependencies. Testing identified paths that could otherwise expose or republish removed listings, so those paths now enforce the moderation status. Transactional tests confirmed that failed audit writes do not leave half-completed moderation actions. Earlier agreement on the report lifecycle and audit retention would make future coordination easier.

Suggested member contribution description: implemented the administrator dashboard, user and listing moderation APIs, issue reporting and investigation, activity and operations views, additive database migration, regression/system tests, UML designs and administrator setup/user documentation. The team must confirm author names, contribution percentages, meeting participation and report ownership.

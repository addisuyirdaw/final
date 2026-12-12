# TemariNet release readiness

## Disposition

**Not ready for production deployment.** The current branch contains meaningful security and workflow hardening, but it does not yet have verified institution-wide authorization, approved financial routing, fully evaluable certificate eligibility, or end-to-end production release evidence. No production database or hosting environment was used.

## Feature status

| Area | Status | Evidence and remaining work |
|---|---|---|
| Authentication and role controls | IMPLEMENTED BUT NOT FULLY VERIFIED | Sensitive role assignment and configuration writes are restricted; route-level tests cover key boundaries. Review remaining legacy role checks and direct API permissions across all modules. |
| Club management | IMPLEMENTED BUT NOT FULLY VERIFIED | English and Amharic club names are stored independently with a non-translating migration. Category configuration, the full renewal/closure lifecycle, and institution scoping still need completion and broader workflow testing. |
| Certificates | BLOCKED BY OFFICIAL CONFIGURATION | Bilingual snapshots, signatory resolution, HMAC integrity, QR verification, and privacy protections have regression coverage. Issuance now fails closed if required graduation-year or portal-activity rules are enabled without an approved evaluator. Official names, titles, signature assets, and eligibility rules must be configured; actual PDF rendering was not verified. |
| Grants and budgets | BLOCKED BY OFFICIAL CONFIGURATION | Assigned-club submissions and scoped review are tested. Approval and disbursement remain deliberately disabled until authorized routing and financial limits are configured; a complete correction, approval, and payout workflow is not implemented. |
| Multi-institution support | IMPLEMENTED BUT NOT FULLY VERIFIED | Institution and organization-unit foundations and tenant-isolation tests exist. Legacy DBU assumptions remain, and ownership backfill requires an independently reviewed manifest and controlled migration plan. |
| Frontend quality | IMPLEMENTED BUT NOT FULLY VERIFIED | Lint and production build pass. Broad role-based browser testing, accessibility checks, and responsive end-to-end workflows remain outstanding. |
| Deployment and release | BLOCKED BY OFFICIAL CONFIGURATION | No deployment was performed. Production database, secrets management, migrations, authorized identity/policy configuration, and release review must be completed in a controlled environment first. |

## Migrations and data safety

- `backend/migrations/004_institution_identity_foundation.js` introduces institution identity foundations.
- `backend/migrations/005_club_bilingual_names.js` adds independent bilingual club-name support without inventing translations.
- `backend/scripts/migrateTenantOwnership.js` is a separate guarded backfill tool. It requires a reviewed manifest and is not authorized for production execution as part of this work.
- Back up and validate a staging database before applying migrations. Set `RUN_MIGRATIONS_ON_STARTUP=true` only when the migration plan is approved; startup now fails if an enabled migration fails.
- Do not overwrite or rewrite existing certificate records. Preserve numbering, QR values, status history, and HMAC verification during any future migration.

## Configuration required before release

Provide values through the deployment platform's secret/configuration facility; never commit them:

- Database and application: `MONGODB_URI` (or `MONGO_URI`), `JWT_SECRET`, `PORT`, `NODE_ENV`, `CLIENT_URL`.
- Certificate integrity: `CERTIFICATE_HMAC_SECRET`.
- Startup controls: `ALLOW_IN_MEMORY_DB`, `RUN_MIGRATIONS_ON_STARTUP`, `ENABLE_SCHEDULED_BACKUP_CRON`.
- Optional email and AI integrations: `EMAIL_USER`, `EMAIL_PASSWORD` or `EMAIL_PASS`, `EMAIL_TO`, `SMTP_HOST`/`EMAIL_HOST`, `SMTP_PORT`/`EMAIL_PORT`, `SMTP_SECURE`, and `GEMINI_API_KEY` if that feature is enabled.
- Frontend API routing: `VITE_API_URL`.
- Tenant backfill, only for its separately reviewed non-production procedure: `TENANT_BACKFILL_MONGODB_URI`, `TENANT_BACKFILL_CONFIRM`, and `TENANT_OWNERSHIP_BACKFILL_COMPLETE`.

The local in-memory database fallback must not be enabled in production. Scheduled backup email is opt-in and should remain disabled unless delivery recipients and operations ownership are formally configured.

## Official decisions and administrator setup still needed

1. Approved certificate eligibility rules, including how graduation-year and portal activity are measured—or confirmation that those gates are not policy requirements.
2. Official English/Amharic signatory names and titles, authorized signature assets, and signatory appointment/validity process.
3. Grant application periods, required documents, review authorities, institution-scoped routing, financial limits, and payout controls.
4. Institution-specific student-ID validation, campus/branch ownership, club categories, and data-retention requirements.
5. Production migration, backup/restore, monitoring, and incident-response ownership.

## Verification completed

- Backend: `npm test -- --runInBand` — **10 suites passed, 95 tests passed**.
- Frontend: `npm run lint` — passed.
- Frontend: `npm run build` — passed.
- `git diff --check` — passed.
- No production database, deployment, or real student records were used. A browser-based complete workflow and actual PDF/print output were not verified.

## Release blockers

- Review the repository for credentials before any push. The source contains a credential-like literal that requires provenance review, and a tracked environment file was not inspected; therefore a clean secret review cannot be claimed.
- The working tree contains many changes from prior work. Do not commit or push the whole tree until each change is attributed, reviewed, and the secret scan is complete.
- Run controlled staging verification for migration behavior, institutional data isolation, bilingual PDF output, certificate lifecycle, and approved grant workflows before authorizing production deployment.

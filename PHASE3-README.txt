EXPERIENCELOOP PHASE 3 PACKAGE

Included Phase 3 work:
- Reminder Planner UI: create, edit, mark done/reopen, delete reminders.
- Business locations UI: add, activate/deactivate branches.
- Advanced report summary and CSV export from currently loaded business feedback/cases.
- Team & Access readiness page and staff membership schema foundation.
- SQL migration: supabase/phase3-complete.sql
- Existing Phase 1/2 app files and Edge Functions preserved in this package.

DEPLOYMENT
1. Back up the current GitHub repository and Supabase database first.
2. Run supabase/phase3-complete.sql in the ExperienceLoop Supabase SQL Editor.
3. Upload the updated index.html, app.js and styles.css to the existing GitHub repository.
4. DO NOT replace or delete your existing config.js. It is intentionally not included in this ZIP.
5. Keep existing Supabase Edge Functions. This package does not require replacing public-feedback or send-experience-email/sms.

IMPORTANT LIMITATIONS — DO NOT TREAT THESE AS COMPLETE/PRODUCTION READY
- Team invitations and enforceable staff roles are NOT activated. The schema and owner-only team overview are foundations only. A verified server-side invitation/acceptance flow and RLS role policies are required before staff access is enabled. Do not add staff manually or share the owner login.
- Multi-location records can be created and activated/deactivated, but feedback/cases are not yet assigned to branches and analytics are not yet split by location.
- Reports currently calculate business-wide summary metrics from loaded feedback/cases and export a CSV summary. They do not yet include staff attribution or branch comparisons.
- Reminder Planner records are stored and can be managed. Scheduled email delivery is NOT implemented by this UI alone. A scheduled Edge Function/cron worker with secure dispatch, idempotency and recipient consent checks must be deployed before claiming reminders are automatically emailed.
- Advanced AI insight generation is not implemented. Existing insights remain rule-based, not generative AI.
- This ZIP has not been live-tested against your Supabase project. Run the migration and perform full end-to-end/security testing before production use.

CONFIGURATION
Keep your existing config.js alongside index.html. Never paste service-role keys, Resend secrets, Twilio secrets or access tokens into frontend files or screenshots.

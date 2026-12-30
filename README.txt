ExperienceLoop — Phase 2 Experience Management Update

This update builds on the working Phase 1 public feedback flow. It adds real-data dashboard tools:
- Feedback search by customer name/comment.
- Filters for rating and stored sentiment.
- Full recent feedback list (up to 500 latest records).
- Recovery case filtering by active/all/status.
- Case status updates (open, in progress, waiting for customer, resolved).
- Internal resolution notes.
- Dashboard rating distribution, low-rating count, current-month feedback count and resolution rate.
- Keyword-based written-feedback themes and suggested next actions.

IMPORTANT: Insights are rule-based summaries of actual stored feedback, not AI-generated root-cause analysis. A keyword match is a clue, not a verified cause. The app does not publish feedback to Google Reviews or any public review platform. Feedback is private to the authenticated business owner under the existing Supabase RLS policies.

DEPLOY SAFELY
1. Back up the GitHub repository before replacing files.
2. Replace index.html, app.js and styles.css with the files in this ZIP. Keep config.js unchanged.
3. In Supabase SQL Editor, run supabase/phase2-experience-management.sql. This assumes Phase 1 SQL and the current tables already exist.
4. Confirm existing RLS policies on businesses, customer_profiles, experience_feedback and experience_cases restrict access to the owning business. The GRANT statements in the migration do not bypass RLS.
5. Commit/push the updated files to GitHub Pages and wait for deployment.
6. Hard-refresh the site (Ctrl+Shift+R), sign in and test: feedback filters, case status changes, resolution notes and insights.
7. Submit one new public feedback test and confirm it appears in the owner dashboard.

SECURITY
- Never place SUPABASE_SERVICE_ROLE_KEY in config.js, app.js, GitHub Pages, or any browser-visible file.
- Public feedback must continue to use the deployed public-feedback Edge Function.
- The Edge Function should use service_role server-side only.
- Do not grant anon direct insert/select access to customer_profiles, experience_feedback or experience_cases.

KNOWN SCOPE LIMITS IN THIS PHASE
- Case assignment to staff, customer messaging, customer resolution confirmation, automated reminders, AI review replies, Google Business Profile integration and payments are not included yet.
- Sentiment filtering depends on the sentiment field populated by the existing Edge Function; manually entered feedback may show “Sentiment not classified”.
- Resolution notes are internal notes only; no customer notification is sent.

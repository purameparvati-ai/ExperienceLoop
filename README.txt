ExperienceLoop — Core Release package
====================================

This release organizes the workspace into separate working pages and retains the existing Supabase authentication and public-feedback Edge Function workflow.

Included working areas
- Overview: key metrics, rating breakdown, recent open recovery cases, shareable feedback link.
- Feedback: search and filter by rating/sentiment; create a recovery case from any feedback, including neutral feedback.
- Recovery cases: filter by status and priority; update status and priority; add internal resolution notes.
- Customers: customer directory, feedback/case counts and average rating; open a customer's feedback list.
- Insights: rating, low-rating count, monthly feedback, resolution rate, keyword-based recurring themes and practical suggestions.
- Settings: edit business name and timezone; copy feedback link; sign out.
- Public feedback form: retains Edge Function submission and allows retry after an error.

Before replacing the deployed files
1. Download and extract this ZIP.
2. Keep your existing config.js file. It contains your Supabase URL and public anon/publishable key. Do not share it publicly if it contains anything beyond the public key. Never put a service-role key in config.js.
3. In Supabase SQL Editor, run supabase/phase3-core-release.sql after your already-applied Phase 1 and Phase 2 SQL migrations.
4. Upload/commit index.html, styles.css, app.js and the supabase folder to your existing GitHub repository. Do not delete or replace config.js.
5. Let GitHub Pages publish, then test sign-in, public feedback, dashboard loading, feedback filters, case updates and settings.

Important scope notes
- This package does not require an extra email/SMS provider, Google Business Profile API, payment gateway, or paid AI API.
- Staff multi-user assignment, automated follow-up delivery, customer confirmation links, social proof embed, payment subscriptions and Google reviews sync are intentionally not included because they require additional infrastructure, approvals, or external credentials.
- Insights are transparent rule-based keyword summaries, not AI-generated conclusions.
- Staff assignment fields are reserved in the database migration but no team-invite/permission system is included.
- Existing Supabase RLS policies must remain enabled and correctly scoped to the signed-in business owner. This package does not weaken RLS.

The frontend expects your existing Supabase project and the deployed public-feedback Edge Function named `public-feedback`.

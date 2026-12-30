ExperienceLoop Phase 1 — Customer feedback link + automatic sentiment triage

This update adds:
- A unique public feedback link for each business.
- A customer-facing feedback form (name, optional email, 1–5 rating, written feedback).
- Server-side sentiment classification (simple keyword/rating rules; not AI).
- Automatic recovery case creation for negative feedback.
- Sentiment label on dashboard feedback rows.
- Fix for the existing feedback form reset bug.

IMPORTANT SECURITY:
- Do not put SUPABASE_SERVICE_ROLE_KEY in config.js, GitHub Pages, or browser code.
- Public submissions go through the Supabase Edge Function.
- Do not grant anon direct insert access to customer_profiles, experience_feedback, or experience_cases.
- The simple classifier is an initial triage rule, not a guarantee of sentiment accuracy. Human review remains important.

Deployment:
1. Back up your current GitHub repository.
2. Replace index.html, app.js, styles.css with these updated files.
3. Keep your existing config.js unchanged (it must contain only the Project URL and Publishable key).
4. Run supabase/phase1-public-feedback.sql once in Supabase SQL Editor.
5. Deploy supabase/functions/public-feedback/index.ts as an Edge Function named public-feedback.
6. Ensure Edge Function secrets SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are configured server-side by Supabase. Never paste the service role key into GitHub.
7. GitHub Pages rebuilds after commit. Sign in, then use “Copy link” in the new “Invite customers to share feedback” panel.
8. Open that link in a private/incognito browser and submit a test response. Check the dashboard.

The Edge Function can be deployed with Supabase CLI:
  supabase functions deploy public-feedback
If using CLI, link your local folder to the Supabase project first and set secrets through:
  supabase secrets set SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
Do not share the service role key in chat or commit it to GitHub.

Before production: add stronger anti-abuse protection (e.g. Turnstile), customer consent/retention controls, and test the rate-limit behavior.

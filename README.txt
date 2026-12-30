ExperienceLoop connected starter update

1. Back up your existing project folder first.
2. Replace index.html, app.js and styles.css with these files.
3. Open config.js and paste your existing Project URL and Publishable key into the two quoted values.
4. Never use a Supabase Secret or service_role key in the browser.
5. Run the site using VS Code Live Server (not by double-clicking index.html).
6. Supabase Authentication > URL Configuration: add your local app URL (for example http://127.0.0.1:5500) to Redirect URLs if email confirmation is enabled.
7. Create an account with a business name. If email confirmation is enabled, confirm your email, then sign in.
8. The app saves feedback, customers and cases to the Supabase tables created earlier.

Important: This is a functional first integration for email/password auth, one business per account, manual feedback, and recovery cases. Email/SMS sending, public customer survey links, payments, Google reviews, AI features, and production deployment are not included yet. Test with non-sensitive sample data first.

// Paste the Project URL and Publishable key you copied from Supabase.
// Never put a Supabase secret/service_role key in this file.
const SUPABASE_URL = "PASTE_PROJECT_URL_HERE";
const SUPABASE_PUBLISHABLE_KEY = "PASTE_PUBLISHABLE_KEY_HERE";
window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

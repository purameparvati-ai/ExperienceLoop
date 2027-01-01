// Paste the Project URL and Publishable key you copied from Supabase.
// Never put a Supabase secret/service_role key in this file.
const SUPABASE_URL = "https://cgfqngilakrxurdofkxg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_jbJNTI1Sa4ftkWze8v5cww_llhNLSHg";
window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { detectSessionInUrl: false, flowType: 'pkce', persistSession: true, autoRefreshToken: true } });

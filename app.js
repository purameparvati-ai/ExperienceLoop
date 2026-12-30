const $ = (s) => document.querySelector(s);
const client = window.supabaseClient;
if (!client) {
  alert("Supabase config is missing. Check config.js and refresh.");
  throw new Error("Supabase client not configured");
}
let mode = "signin";
let business = null;

function message(el, text, error = false) {
  el.textContent = text;
  el.classList.toggle("error", error);
}
function setMode(next) {
  mode = next;
  $("#authTitle").textContent = mode === "signup" ? "Create your account" : "Welcome back";
  $("#authHint").textContent = mode === "signup" ? "Start listening to your customers." : "Sign in to manage your customer experience.";
  $("#authSubmit").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("#businessNameWrap").hidden = mode !== "signup";
  $("#switchText").textContent = mode === "signup" ? "Already have an account?" : "New to ExperienceLoop?";
  $("#switchMode").textContent = mode === "signup" ? "Sign in" : "Create account";
  $("#authForm").elements.password.autocomplete = mode === "signup" ? "new-password" : "current-password";
  message($("#authMessage"), "");
}
$("#switchMode").addEventListener("click", () => setMode(mode === "signup" ? "signin" : "signup"));

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const email = String(form.get("email")).trim();
  const password = String(form.get("password"));
  const businessName = String(form.get("businessName") || "").trim();
  const submit = $("#authSubmit");
  submit.disabled = true;
  message($("#authMessage"), mode === "signup" ? "Creating account…" : "Signing in…");
  try {
    if (mode === "signup") {
      if (!businessName) throw new Error("Please enter your business name.");
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        message($("#authMessage"), "Account created. Check your email to confirm it, then return here and sign in.");
        return;
      }
      await ensureBusiness(data.user, businessName);
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
    await showApp();
  } catch (error) {
    message($("#authMessage"), error.message || "Something went wrong.", true);
  } finally {
    submit.disabled = false;
  }
});

async function ensureBusiness(user, requestedName) {
  const { data, error } = await client.from("businesses").select("*").eq("owner_id", user.id).limit(1).maybeSingle();
  if (error) throw error;
  if (data) { business = data; return; }
  const name = requestedName || user.user_metadata?.business_name || user.email?.split("@")[0] || "My business";
  const { data: created, error: createError } = await client.from("businesses")
    .insert({ owner_id: user.id, name, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" })
    .select().single();
  if (createError) throw createError;
  business = created;
}
async function showApp() {
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return showAuth();
  await ensureBusiness(user);
  $("#authScreen").hidden = true;
  $("#appShell").hidden = false;
  $("#businessLabel").textContent = business.name.toUpperCase();
  const publicUrl = `${location.origin}${location.pathname}?feedback=${encodeURIComponent(business.feedback_slug)}`;
  $("#publicFeedbackUrl").value = publicUrl;
  await loadDashboard();
}
function showAuth() {
  $("#appShell").hidden = true;
  $("#authScreen").hidden = false;
}
async function loadDashboard() {
  const [feedbackResult, casesResult] = await Promise.all([
    client.from("experience_feedback").select("id,rating,message,sentiment,created_at,customer_id,customer_profiles(display_name)").eq("business_id", business.id).order("created_at", { ascending: false }).limit(100),
    client.from("experience_cases").select("id,title,description,status,created_at").eq("business_id", business.id).in("status", ["open", "in_progress", "waiting_customer"]).order("created_at", { ascending: false }).limit(100)
  ]);
  if (feedbackResult.error) throw feedbackResult.error;
  if (casesResult.error) throw casesResult.error;
  const feedback = feedbackResult.data || [];
  const cases = casesResult.data || [];
  $("#fc").textContent = feedback.length;
  $("#oc").textContent = cases.length;
  const { count, error } = await client.from("experience_cases").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "resolved");
  if (error) throw error;
  $("#rc").textContent = count || 0;
  const rated = feedback.filter(x => Number.isInteger(x.rating));
  if (rated.length) {
    const avg = rated.reduce((sum, x) => sum + x.rating, 0) / rated.length;
    $("#score").innerHTML = `${avg.toFixed(1)} <span>★★★★★</span>`;
    $("#ratingHint").textContent = `${rated.length} rated responses`;
    $("#positive").textContent = `${Math.round(rated.filter(x => x.rating >= 4).length / rated.length * 100)}%`;
  } else {
    $("#score").textContent = "—";
    $("#ratingHint").textContent = "Add rated feedback to see your average.";
    $("#positive").textContent = "—";
  }
  renderCases(cases);
  renderFeedback(feedback);
}
function renderCases(rows) {
  const list = $("#caseList"); list.replaceChildren();
  if (!rows.length) { list.innerHTML = '<p class="empty">No open cases yet.</p>'; return; }
  rows.forEach(item => {
    const row = document.createElement("div"); row.className = "case";
    const info = document.createElement("div"), title = document.createElement("b"), desc = document.createElement("p"), status = document.createElement("small");
    title.textContent = item.title; desc.textContent = item.description || ""; status.textContent = item.status.replaceAll("_", " ");
    info.append(title, desc, status); row.append(info);
    const btn = document.createElement("button"); btn.className = "resolve"; btn.textContent = "Mark resolved";
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const { error } = await client.from("experience_cases").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("id", item.id).eq("business_id", business.id);
      if (error) { alert(error.message); btn.disabled = false; return; }
      await loadDashboard();
    });
    row.append(btn); list.append(row);
  });
}
function renderFeedback(rows) {
  const list = $("#feedbackList"); list.replaceChildren();
  if (!rows.length) { list.innerHTML = '<p class="empty">No feedback saved yet.</p>'; return; }
  rows.forEach(item => {
    const box = document.createElement("div"); box.className = "voice";
    const quote = document.createElement("div"); quote.textContent = `“ ${item.message || ""}`;
    const meta = document.createElement("small");
    const name = item.customer_profiles?.display_name || "Customer";
    const sentiment = item.sentiment ? ` · ${item.sentiment}` : "";
    meta.textContent = `${name} · ${item.rating ? `${item.rating}/5` : "No rating"}${sentiment} · ${new Date(item.created_at).toLocaleString()}`;
    box.append(quote, meta); list.append(box);
  });
}

$("#add").addEventListener("click", () => { $("#modal").hidden = false; });
$("#close").addEventListener("click", () => { $("#modal").hidden = true; });
$("#modal").addEventListener("click", e => { if (e.target === $("#modal")) $("#modal").hidden = true; });
$("#feedbackForm").addEventListener("submit", async event => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  const name = String(form.get("name")).trim();
  const messageText = String(form.get("message")).trim();
  const rating = form.get("rating") ? Number(form.get("rating")) : null;
  const status = String(form.get("status"));
  const submit = event.currentTarget.querySelector('button[type="submit"]');
  submit.disabled = true; message($("#feedbackMessage"), "Saving feedback…");
  try {
    const { data: customer, error: customerError } = await client.from("customer_profiles")
      .insert({ business_id: business.id, display_name: name }).select("id").single();
    if (customerError) throw customerError;
    const { data: feedback, error: feedbackError } = await client.from("experience_feedback")
      .insert({ business_id: business.id, customer_id: customer.id, channel: "manual", rating, message: messageText }).select("id").single();
    if (feedbackError) throw feedbackError;
    if (status !== "resolved") {
      const { error: caseError } = await client.from("experience_cases").insert({
        business_id: business.id, customer_id: customer.id, feedback_id: feedback.id,
        title: `Follow-up: ${name}`, description: messageText,
        status: status === "waiting_customer" ? "waiting_customer" : "open"
      });
      if (caseError) throw caseError;
    } else {
      const { error: caseError } = await client.from("experience_cases").insert({
        business_id: business.id, customer_id: customer.id, feedback_id: feedback.id,
        title: `Feedback from ${name}`, description: messageText, status: "resolved", resolved_at: new Date().toISOString()
      });
      if (caseError) throw caseError;
    }
    formElement.reset(); $("#modal").hidden = true; message($("#feedbackMessage"), "");
    await loadDashboard();
  } catch (error) {
    message($("#feedbackMessage"), error.message || "Could not save feedback.", true);
  } finally { submit.disabled = false; }
});

async function showPublicFeedback() {
  $("#publicFeedbackScreen").hidden = false;
  $("#authScreen").hidden = true;
  $("#appShell").hidden = true;
  const slug = new URLSearchParams(location.search).get("feedback");
  if (!slug) {
    message($("#publicMessage"), "This feedback link is incomplete.", true);
    $("#publicSubmit").disabled = true;
    return;
  }
  $("#publicFeedbackForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      slug,
      name: String(form.get("name") || "").trim(),
      email: String(form.get("email") || "").trim() || null,
      rating: Number(form.get("rating")),
      message: String(form.get("message") || "").trim()
    };
    const button = $("#publicSubmit");
    button.disabled = true;
    message($("#publicMessage"), "Sending your feedback…");
    try {
      const { data, error } = await client.functions.invoke("public-feedback", { body: payload });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || "Feedback could not be submitted.");
      $("#publicFeedbackForm").reset();
      message($("#publicMessage"), "Thank you. Your feedback has been shared with the business.");
      $("#publicFeedbackForm").querySelectorAll("input,textarea,select,button").forEach(el => el.disabled = true);
    } catch (error) {
      message($("#publicMessage"), error.message || "Could not send feedback. Please try again.", true);
      button.disabled = false;
    }
  }, { once: true });
}
$("#copyFeedbackUrl").addEventListener("click", async () => {
  const field = $("#publicFeedbackUrl");
  try {
    await navigator.clipboard.writeText(field.value);
    $("#copyFeedbackUrl").textContent = "Copied!";
    setTimeout(() => $("#copyFeedbackUrl").textContent = "Copy link", 1800);
  } catch {
    field.select();
    document.execCommand("copy");
    $("#copyFeedbackUrl").textContent = "Copied!";
  }
});

$("#signOut").addEventListener("click", async () => { await client.auth.signOut(); business = null; showAuth(); });
client.auth.onAuthStateChange((_event, session) => { if (!session) showAuth(); });
(async () => {
  if (new URLSearchParams(location.search).has("feedback")) {
    await showPublicFeedback();
    return;
  }
  const { data: { session } } = await client.auth.getSession();
  if (session) {
    try { await showApp(); } catch (error) { alert(`Could not load your business: ${error.message}`); }
  } else showAuth();
})();

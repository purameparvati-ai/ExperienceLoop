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
let feedbackCache = [];
let casesCache = [];
async function loadDashboard() {
  const [feedbackResult, casesResult, resolvedResult] = await Promise.all([
    client.from("experience_feedback").select("id,rating,message,sentiment,created_at,customer_id,customer_profiles(display_name)").eq("business_id", business.id).order("created_at", { ascending: false }).limit(500),
    client.from("experience_cases").select("id,title,description,status,priority,category,resolution_notes,created_at,resolved_at,customer_id,feedback_id,customer_profiles(display_name)").eq("business_id", business.id).order("created_at", { ascending: false }).limit(500),
    client.from("experience_cases").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "resolved")
  ]);
  if (feedbackResult.error) throw feedbackResult.error;
  if (casesResult.error) throw casesResult.error;
  if (resolvedResult.error) throw resolvedResult.error;
  feedbackCache = feedbackResult.data || [];
  casesCache = casesResult.data || [];
  const active = casesCache.filter(c => c.status !== "resolved");
  const rated = feedbackCache.filter(x => Number.isFinite(Number(x.rating)) && x.rating !== null);
  const avg = rated.length ? rated.reduce((sum, x) => sum + Number(x.rating), 0) / rated.length : null;
  const positive = rated.length ? Math.round(rated.filter(x => Number(x.rating) >= 4).length / rated.length * 100) : null;
  $("#fc").textContent = feedbackCache.length;
  $("#oc").textContent = active.length;
  $("#rc").textContent = resolvedResult.count || 0;
  $("#positive").textContent = positive === null ? "—" : `${positive}%`;
  $("#score").innerHTML = avg === null ? "—" : `${avg.toFixed(1)} <span>★★★★★</span>`;
  $("#ratingHint").textContent = rated.length ? `${rated.length} rated responses` : "Add rated feedback to see your average.";
  renderRatingBreakdown(rated);
  renderCases();
  renderFeedback();
  renderInsights(rated, resolvedResult.count || 0);
}
function safeText(value) { return String(value ?? ""); }
function renderCases() {
  const list = $("#caseList"); list.replaceChildren();
  const filter = $("#caseStatusFilter")?.value || "active";
  const rows = casesCache.filter(c => filter === "all" || (filter === "active" ? c.status !== "resolved" : c.status === filter));
  if (!rows.length) { list.innerHTML = '<p class="empty">No cases match this filter.</p>'; return; }
  rows.forEach(item => {
    const row = document.createElement("div"); row.className = "case";
    const info = document.createElement("div"), title = document.createElement("b"), desc = document.createElement("p"), meta = document.createElement("small");
    title.textContent = item.title || "Customer concern";
    desc.textContent = item.description || "No description provided.";
    meta.textContent = `${item.customer_profiles?.display_name || "Customer"} · ${new Date(item.created_at).toLocaleString()} · ${item.status.replaceAll("_", " ")}`;
    const priority = document.createElement("span"); priority.className = `priority ${item.priority === "high" || item.priority === "urgent" ? "high" : ""}`; priority.textContent = `${item.priority || "normal"} priority`;
    info.append(title, desc, meta, priority);
    if (item.resolution_notes) { const note = document.createElement("p"); note.className = "detail-note"; note.textContent = `Resolution note: ${item.resolution_notes}`; info.append(note); }
    const actions = document.createElement("div"); actions.className = "case-actions";
    const status = document.createElement("select");
    [["open","Open"],["in_progress","In progress"],["waiting_customer","Waiting for customer"],["resolved","Resolved"]].forEach(([v,l])=>{const o=document.createElement("option");o.value=v;o.textContent=l;status.append(o);}); status.value=item.status;
    status.setAttribute("aria-label", `Status for ${item.title}`);
    status.addEventListener("change", () => updateCase(item, {status:status.value, ...(status.value === "resolved" ? {resolved_at:new Date().toISOString()} : {resolved_at:null})}, status));
    const noteBtn = document.createElement("button"); noteBtn.type="button"; noteBtn.className="resolve"; noteBtn.textContent="Add resolution note";
    noteBtn.addEventListener("click", async()=>{const note=prompt("Add an internal resolution / follow-up note:",item.resolution_notes||"");if(note===null)return;await updateCase(item,{resolution_notes:note.trim()});});
    actions.append(status,noteBtn); row.append(info,actions); list.append(row);
  });
}
async function updateCase(item, patch, control) {
  if (control) control.disabled = true;
  try {
    const {error}=await client.from("experience_cases").update(patch).eq("id",item.id).eq("business_id",business.id);
    if(error)throw error;
    await loadDashboard();
  } catch(error) { alert(`Could not update case: ${error.message}`); if(control)control.disabled=false; }
}
function renderFeedback() {
  const list=$("#feedbackList"); list.replaceChildren();
  const q=( $("#feedbackSearch")?.value || "").trim().toLowerCase();
  const rating=$("#feedbackRatingFilter")?.value || "all";
  const sentiment=$("#feedbackSentimentFilter")?.value || "all";
  const rows=feedbackCache.filter(item=>{
    const name=item.customer_profiles?.display_name||"Customer";
    const matchesText=!q || `${name} ${item.message||""}`.toLowerCase().includes(q);
    const matchesRating=rating==="all" || (rating==="none" ? item.rating===null : Number(item.rating)===Number(rating));
    const matchesSentiment=sentiment==="all" || item.sentiment===sentiment;
    return matchesText&&matchesRating&&matchesSentiment;
  });
  if(!rows.length){list.innerHTML='<p class="empty">No feedback matches your search or filters.</p>';return;}
  rows.forEach(item=>{
    const box=document.createElement("article");box.className="feedback-item";
    const top=document.createElement("div");top.className="feedback-top";
    const name=document.createElement("b");name.textContent=item.customer_profiles?.display_name||"Customer";
    const rating=document.createElement("strong");rating.textContent=item.rating?`${item.rating}/5` : "No rating";
    top.append(name,rating);
    const quote=document.createElement("p");quote.textContent=item.message||"No written comment.";
    const meta=document.createElement("small");meta.textContent=`${item.sentiment||"Sentiment not classified"} · ${new Date(item.created_at).toLocaleString()}`;
    box.append(top,quote,meta);list.append(box);
  });
}
function renderRatingBreakdown(rated) {
  const host=$("#ratingBreakdown");host.replaceChildren();
  for(let n=5;n>=1;n--){const count=rated.filter(x=>Number(x.rating)===n).length;const line=document.createElement("div");line.className="bar";const label=document.createElement("span");label.textContent=`${n} ★`;const track=document.createElement("i");track.style.width=`${rated.length?count/rated.length*100:0}%`;track.style.flex="1";track.style.background=`linear-gradient(90deg,#d9a184 ${rated.length?count/rated.length*100:0}%,#f3eee8 0)`;const amount=document.createElement("b");amount.textContent=String(count);line.append(label,track,amount);host.append(line);}
}
function renderInsights(rated, resolvedCount) {
  const avg=rated.length?rated.reduce((s,x)=>s+Number(x.rating),0)/rated.length:null;
  const low=rated.filter(x=>Number(x.rating)<=2).length;
  const start=new Date();start.setDate(1);start.setHours(0,0,0,0);
  $("#insightAverage").textContent=avg===null?"—":avg.toFixed(1)+"/5";
  $("#lowRatings").textContent=low;
  $("#monthFeedback").textContent=feedbackCache.filter(x=>new Date(x.created_at)>=start).length;
  $("#resolutionRate").textContent=casesCache.length?`${Math.round(resolvedCount/casesCache.length*100)}%`:"—";
  const themes=[{label:"Service speed / waiting",terms:["slow","wait","waiting","delay","late"]},{label:"Staff behaviour",terms:["rude","staff","behaviour","behavior","polite","friendly"]},{label:"Quality / outcome",terms:["quality","poor","damaged","wrong","result","work"]},{label:"Communication",terms:["communication","response","reply","inform","update"]},{label:"Pricing / billing",terms:["price","cost","charge","bill","refund","payment"]}];
  const scored=themes.map(t=>({label:t.label,count:feedbackCache.filter(f=>t.terms.some(w=>(f.message||"").toLowerCase().includes(w))).length})).filter(t=>t.count).sort((a,b)=>b.count-a.count);
  const themeHost=$("#insightThemes");themeHost.replaceChildren();
  if(!scored.length){themeHost.innerHTML='<p class="empty">No repeated themes detected yet. As customers share more detail, patterns will appear here.</p>';}
  else scored.forEach(t=>{const line=document.createElement("div");line.className="theme-row";const l=document.createElement("span");l.textContent=t.label;const c=document.createElement("b");c.textContent=`${t.count} mention${t.count===1?"":"s"}`;line.append(l,c);themeHost.append(line);});
  const actions=[];
  if(low)actions.push(`Review the ${low} low-rated experience${low===1?"":"s"} and contact those customers with a clear recovery plan.`);
  if(scored[0])actions.push(`Start with “${scored[0].label}”: it appears most often in written feedback. Check whether a process or shift is causing it.`);
  const unresolved=casesCache.filter(c=>c.status!=="resolved").length;
  if(unresolved)actions.push(`You have ${unresolved} unresolved case${unresolved===1?"":"s"}. Assign an owner and update each customer on the next step.`);
  if(!actions.length)actions.push("Keep inviting honest feedback and record the action taken after each concern. More data will make these recommendations more specific.");
  const actionHost=$("#improvementActions");actionHost.replaceChildren();actions.forEach(a=>{const p=document.createElement("p");p.textContent="✦ "+a;actionHost.append(p);});
}
$("#caseStatusFilter").addEventListener("change",renderCases);
["#feedbackSearch","#feedbackRatingFilter","#feedbackSentimentFilter"].forEach(sel=>$(sel).addEventListener(sel==="#feedbackSearch"?"input":"change",renderFeedback));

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

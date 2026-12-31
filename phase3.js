/* ExperienceLoop Phase 3 frontend enhancements.
   Core reminder/location/team/report loaders and form handlers live in app.js.
   This file intentionally adds only branch mapping, report details and issue signals,
   avoiding duplicate submit handlers and repeated report rendering.
*/
const el3 = { q: (selector) => document.querySelector(selector) };

async function el3LoadLocationsForMapping() {
  const { data, error } = await client.from('experience_locations')
    .select('id,name,is_active').eq('business_id', business.id).order('name');
  if (error) throw error;
  return data || [];
}

async function el3FillMapping() {
  const feedbackSelect = el3.q('#mappingFeedback');
  const locationSelect = el3.q('#mappingLocation');
  if (!feedbackSelect || !locationSelect || !business) return;
  try {
    const locations = await el3LoadLocationsForMapping();
    feedbackSelect.replaceChildren();
    locationSelect.replaceChildren();
    for (const feedback of feedbackCache) {
      const option = document.createElement('option');
      option.value = feedback.id;
      const customerName = feedback.customer_profiles?.display_name || 'Customer';
      option.textContent = `${customerName} · ${String(feedback.message || '').slice(0, 70)}`;
      feedbackSelect.append(option);
    }
    for (const location of locations.filter(item => item.is_active)) {
      const option = document.createElement('option');
      option.value = location.id;
      option.textContent = location.name;
      locationSelect.append(option);
    }
    const form = el3.q('#mappingForm');
    const button = form?.querySelector('button[type="submit"]');
    const unavailable = !feedbackCache.length || !locations.some(item => item.is_active);
    if (button) button.disabled = unavailable;
    if (!feedbackCache.length) say(el3.q('#mappingMessage'), 'No feedback is available to assign yet.');
    else if (!locations.some(item => item.is_active)) say(el3.q('#mappingMessage'), 'Add and activate a location before assigning feedback.');
    else say(el3.q('#mappingMessage'), '');
  } catch (error) {
    say(el3.q('#mappingMessage'), `Could not load branch options: ${error.message}`, true);
  }
}

function el3InsightRootCauses() {
  const host = el3.q('#insightThemes');
  if (!host) return;
  host.querySelector('[data-experienceloop-root-causes]')?.remove();
  const terms = {
    Waiting: ['wait', 'waiting', 'delay', 'queue', 'late'],
    Staff: ['staff', 'employee', 'rude', 'behaviour', 'behavior', 'support'],
    Quality: ['quality', 'broken', 'poor', 'damaged', 'wrong'],
    Billing: ['bill', 'billing', 'price', 'charged', 'refund', 'payment'],
    Communication: ['reply', 'response', 'communication', 'contact', 'call']
  };
  const rows = feedbackCache.filter(item => Number(item.rating) <= 3 || item.sentiment === 'negative');
  const results = Object.entries(terms).map(([name, words]) => ({
    name,
    count: rows.filter(item => words.some(word => (item.message || '').toLowerCase().includes(word))).length
  })).filter(item => item.count).sort((a, b) => b.count - a.count);
  const section = document.createElement('section');
  section.dataset.experienceloopRootCauses = 'true';
  const heading = document.createElement('h4');
  heading.textContent = 'Recurring issue signals';
  section.append(heading);
  if (!results.length) {
    const p = document.createElement('p');
    p.textContent = 'No repeated keyword pattern detected in low/negative feedback yet.';
    section.append(p);
  } else {
    for (const result of results.slice(0, 5)) {
      const p = document.createElement('p');
      p.textContent = `${result.name}: mentioned in ${result.count} low/negative feedback item(s). Review examples and confirm the cause with your team.`;
      section.append(p);
    }
  }
  host.append(section);
}

function el3RenderAdvancedDetails() {
  const host = el3.q('#advancedReportDetails');
  if (!host || !business) return;
  host.replaceChildren();
  const heading = document.createElement('h4');
  heading.textContent = 'Branch performance';
  host.append(heading);
  const locations = window.__experienceLoopLocations || [];
  if (!locations.length) {
    const p = document.createElement('p');
    p.textContent = 'Add branches and assign feedback to see branch-level performance.';
    host.append(p);
  }
  for (const location of locations) {
    const feedback = feedbackCache.filter(item => item.location_id === location.id);
    const cases = casesCache.filter(item => item.location_id === location.id);
    const rated = feedback.filter(item => item.rating !== null && item.rating !== undefined);
    const average = rated.length ? (rated.reduce((sum, item) => sum + Number(item.rating), 0) / rated.length).toFixed(2) : '—';
    const p = document.createElement('p');
    p.textContent = `${location.name}: ${feedback.length} feedback · ${average}/5 average · ${cases.length} cases (${cases.filter(item => item.status !== 'resolved').length} open)`;
    host.append(p);
  }
  const trendHeading = document.createElement('h4');
  trendHeading.textContent = 'Monthly feedback trend';
  host.append(trendHeading);
  const months = {};
  for (const item of feedbackCache) {
    const date = new Date(item.created_at);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    months[key] = (months[key] || 0) + 1;
  }
  const entries = Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).slice(-12);
  if (!entries.length) {
    const p = document.createElement('p');
    p.textContent = 'Monthly trend will appear after feedback is received.';
    host.append(p);
  }
  for (const [month, count] of entries) {
    const p = document.createElement('p');
    p.textContent = `${month}: ${count} feedback`;
    host.append(p);
  }
}

// Add the keyword analysis after the existing insights render, without replacing it.
const el3BaseRenderInsights = window.renderInsights;
if (typeof el3BaseRenderInsights === 'function') {
  window.renderInsights = function (...args) {
    const result = el3BaseRenderInsights.apply(this, args);
    el3InsightRootCauses();
    return result;
  };
}

// Keep the existing report loader and append branch/month details once per visit.
const el3BaseRenderReports = window.renderPhase3Reports;
if (typeof el3BaseRenderReports === 'function') {
  window.renderPhase3Reports = async function (...args) {
    await el3BaseRenderReports.apply(this, args);
    try {
      window.__experienceLoopLocations = await el3LoadLocationsForMapping();
    } catch (error) {
      window.__experienceLoopLocations = [];
      const host = el3.q('#advancedReportDetails');
      if (host) host.textContent = `Branch report unavailable: ${error.message}`;
      return;
    }
    el3RenderAdvancedDetails();
  };
}

// The original page handler already loads reminders, locations, reports and team.
// Only the mapping dropdown needs an additional refresh when Locations is opened.
const el3BaseSetPage = window.setPage;
if (typeof el3BaseSetPage === 'function') {
  window.setPage = function (page, ...args) {
    const result = el3BaseSetPage.call(this, page, ...args);
    if (page === 'locations') el3FillMapping();
    return result;
  };
}

const mappingForm = el3.q('#mappingForm');
mappingForm?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!business) return;
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const values = new FormData(form);
  const feedbackId = String(values.get('feedback_id') || '');
  const locationId = String(values.get('location_id') || '');
  if (!feedbackId || !locationId) {
    say(el3.q('#mappingMessage'), 'Choose both feedback and an active location.', true);
    return;
  }
  button.disabled = true;
  say(el3.q('#mappingMessage'), 'Saving branch assignment…');
  try {
    const { error: feedbackError } = await client.from('experience_feedback')
      .update({ location_id: locationId }).eq('id', feedbackId).eq('business_id', business.id);
    if (feedbackError) throw feedbackError;
    const { error: caseError } = await client.from('experience_cases')
      .update({ location_id: locationId }).eq('feedback_id', feedbackId).eq('business_id', business.id);
    if (caseError) throw caseError;
    say(el3.q('#mappingMessage'), 'Branch assignment saved.');
    await loadDashboard();
    await el3FillMapping();
  } catch (error) {
    say(el3.q('#mappingMessage'), `Could not save branch assignment: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
});

// Shared state, saving, edit lock, sharing and small helpers for every page.

export const STATUSES = ['Not started', 'In progress', 'Submitted', 'Waiting', 'Done', 'Paused'];
export const PRIORITIES = ['High', 'Medium', 'Low'];
export const YEAR = 2027;
export const QUARTERS = [
  { id: 'Q1', label: 'January to March', months: [1, 2, 3] },
  { id: 'Q2', label: 'April to June', months: [4, 5, 6] },
  { id: 'Q3', label: 'July to September', months: [7, 8, 9] },
  { id: 'Q4', label: 'October to December', months: [10, 11, 12] },
];
export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
export const monthKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
export const monthName = (key, style = 'long') => new Date(key + '-15T12:00:00').toLocaleDateString('en-GB', { month: style, year: 'numeric' });
export const quarterOfDate = (iso) => (iso && iso.startsWith(String(YEAR)) ? `Q${Math.ceil(Number(iso.slice(5, 7)) / 3)}` : null);
/** The quarter to show first: the current one during 2027, Q1 before it, Q4 after it. */
export function currentQuarter() {
  const t = today();
  if (t < `${YEAR}-01-01`) return 'Q1';
  if (t > `${YEAR}-12-31`) return 'Q4';
  return quarterOfDate(t);
}

const store = {
  get(k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } },
  set(k, v, remember) { try { (remember ? localStorage : sessionStorage).setItem(k, v); } catch {} },
  clear(k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch {} },
};

export const state = { doc: null, key: store.get('goals2027-key') };
let renderPage = () => {};

/* ---------- helpers ---------- */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const editing = () => Boolean(state.key);
export const areaById = (id) => state.doc.areas.find((a) => a.id === id);
export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => isoDate(new Date());

export function fmtDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  return d.toLocaleDateString('en-GB', opts);
}
export function daysUntil(iso) {
  const ms = new Date(iso + 'T12:00:00') - new Date(today() + 'T12:00:00');
  return Math.round(ms / 86400000);
}
export function goalProgress(g) {
  if (g.status === 'Done') return 1;
  if (!g.steps.length) return 0;
  return g.steps.filter((s) => s.done).length / g.steps.length;
}
export function latestRating(a) {
  const dated = a.checkins.filter((c) => c.rating).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  return dated[0]?.rating ?? null;
}

export const icon = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
};

/* ---------- toast ---------- */
let toastTimer;
export function toast(msg, type = '') {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  el.textContent = msg;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), type === 'error' ? 6000 : 2600);
}

/* ---------- data ---------- */
async function api(method, body, query = '') {
  const res = await fetch('/api/data' + query, {
    method,
    headers: { 'Content-Type': 'application/json', ...(state.key ? { 'x-edit-key': state.key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ---------- autosave ----------
   change() applies an edit to the page straight away, then saves the whole JSON document
   in the background. Quick successive edits are bundled into one save. */
let dirty = false, inFlight = false, timer = null, conflict = false;

function setSaveState(kind, text) {
  const el = $('#save-state');
  if (!el) return;
  el.dataset.state = kind;
  el.textContent = text;
}

async function flush() {
  clearTimeout(timer);
  if (inFlight || !dirty || conflict) return;
  dirty = false;
  inFlight = true;
  setSaveState('saving', 'Saving…');
  try {
    const saved = await api('PUT', state.doc);
    state.doc.meta.revision = saved.meta.revision;
    state.doc.meta.updatedAt = saved.meta.updatedAt;
    paintChrome();
    setSaveState('ok', 'All changes saved');
  } catch (err) {
    if (err.status === 401) { dirty = true; lock(false); openUnlock(); }
    else if (err.status === 409) {
      conflict = true;
      setSaveState('error', 'Changed on another device.');
      showConflict();
    } else {
      dirty = true;
      setSaveState('error', 'Not saved. Check your connection.');
      toast(err.message, 'error');
    }
  } finally {
    inFlight = false;
    if (dirty && !conflict) timer = setTimeout(flush, 800);
  }
}

function showConflict() {
  if ($('#conflict-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'conflict-bar';
  bar.className = 'conflict-bar';
  bar.setAttribute('role', 'alert');
  bar.innerHTML = '<div class="wrap"><span>This was updated on another device, so your latest edit was not saved.</span><button class="btn" type="button">Load the latest version</button></div>';
  bar.querySelector('button').addEventListener('click', () => location.reload());
  $('.site-head').after(bar);
}

/**
 * Edit the data. mutate(doc) changes state.doc in place.
 * opts.render: redraw the page afterwards (default true). Use false while typing in a field.
 * opts.message: optional toast, for adds and deletes.
 */
export function change(mutate, opts = {}) {
  if (!editing()) { openUnlock(); return false; }
  if (conflict) { showConflict(); return false; }
  mutate(state.doc);
  dirty = true;
  if (opts.render !== false) renderPage(state.doc);
  if (opts.message) toast(opts.message);
  setSaveState('pending', 'Saving…');
  clearTimeout(timer);
  timer = setTimeout(flush, opts.now ? 0 : 600);
  return true;
}

/** Save right away and wait for it, e.g. before leaving the page. Returns true if saved. */
export async function saveNow() {
  clearTimeout(timer);
  while (inFlight) await new Promise((r) => setTimeout(r, 100));
  await flush();
  return !dirty && !conflict;
}

/** Older call style used by dialogs: resolves true once the change is queued. */
export async function save(mutate, message) {
  return change(mutate, { message, now: true });
}

window.addEventListener('beforeunload', (e) => {
  if (dirty || inFlight) { e.preventDefault(); e.returnValue = ''; }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

/* ---------- edit lock ---------- */
function lock(announce = true) {
  state.key = null;
  store.clear('goals2027-key');
  paintChrome();
  renderPage(state.doc);
  if (announce) toast('Signed out. Visitors see a read-only view.');
}

function ensureUnlockDialog() {
  if ($('#unlock-dlg')) return $('#unlock-dlg');
  const d = document.createElement('dialog');
  d.id = 'unlock-dlg';
  d.setAttribute('aria-labelledby', 'unlock-title');
  d.innerHTML = `
    <form method="dialog" novalidate>
      <h2 id="unlock-title">Sign in to edit</h2>
      <p class="intro">Anyone with the link can read these pages. Only you can change them, and every change saves by itself.</p>
      <div class="field">
        <label for="unlock-pw">Password</label>
        <input id="unlock-pw" name="pw" type="password" autocomplete="current-password" required>
        <p class="field-error" id="unlock-err" hidden></p>
      </div>
      <label class="steps" style="display:flex;gap:12px;align-items:center;margin-top:16px;min-height:44px;cursor:pointer">
        <input type="checkbox" name="remember" checked style="width:22px;height:22px;accent-color:var(--accent)"> Keep me signed in on this device
      </label>
      <div class="dlg-actions">
        <button class="btn" value="cancel" formnovalidate type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit">Sign in</button>
      </div>
    </form>`;
  document.body.append(d);
  d.querySelector('[data-close]').addEventListener('click', () => d.close());
  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const pw = form.pw.value;
    const err = $('#unlock-err');
    const btn = form.querySelector('[type="submit"]');
    if (!pw) { err.textContent = 'Enter your password.'; err.hidden = false; form.pw.setAttribute('aria-invalid', 'true'); return; }
    btn.disabled = true; btn.textContent = 'Checking…';
    state.key = pw;
    try {
      await api('POST', null, '?check=1');
      store.set('goals2027-key', pw, form.remember.checked);
      state.doc = await api('GET'); // reload so private parts (the journal) arrive
      d.close();
      form.reset();
      err.hidden = true;
      form.pw.removeAttribute('aria-invalid');
      paintChrome();
      renderPage(state.doc);
      toast('You can edit now. Tap anything to change it.');
    } catch (ex) {
      state.key = null;
      err.textContent = ex.message;
      err.hidden = false;
      form.pw.setAttribute('aria-invalid', 'true');
      form.pw.select();
    } finally {
      btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
  return d;
}
export function openUnlock() { const d = ensureUnlockDialog(); d.showModal(); $('#unlock-pw').focus(); }

/* ---------- header, edit bar, footer ---------- */
function paintChrome() {
  document.body.classList.toggle('editing', editing());
  const editBtn = $('#edit-toggle');
  if (editBtn) {
    editBtn.innerHTML = editing()
      ? `${icon.lock}<span>Done editing</span>`
      : `${icon.pen}<span>Edit</span>`;
    editBtn.setAttribute('aria-label', editing() ? 'Stop editing and sign out' : 'Sign in to edit');
  }
  const brand = $('#brand-name');
  if (brand && state.doc?.meta.owner) brand.textContent = state.doc.meta.owner;
  const stamp = $('#updated-at');
  if (stamp && state.doc) stamp.textContent = `Last updated ${fmtDate(state.doc.meta.updatedAt, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

async function share() {
  const data = { title: document.title, text: `${state.doc?.meta.owner || 'My'}: 2027 goals: ${state.doc?.meta.theme || ''}`, url: location.href };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(location.href);
    toast('Link copied. Anyone with it gets a read-only view.');
  } catch (e) {
    if (e?.name !== 'AbortError') prompt('Copy this link:', location.href);
  }
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.doc, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `goals-2027-${today()}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const incoming = JSON.parse(reader.result);
      if (!Array.isArray(incoming.areas) || !Array.isArray(incoming.goals)) throw new Error('This file is not a goals backup.');
      if (!confirm(`Replace everything on the site with "${file.name}"? Your current data will be overwritten.`)) return;
      await save((d) => { d.areas = incoming.areas; d.goals = incoming.goals; if (incoming.meta?.theme) d.meta.theme = incoming.meta.theme; }, 'Backup restored');
    } catch (e) { toast(e.message, 'error'); }
  };
  reader.readAsText(file);
}

function wireChrome() {
  $('#edit-toggle')?.addEventListener('click', async () => { if (editing()) { await flush(); lock(); } else openUnlock(); });
  $('#share-btn')?.addEventListener('click', share);
  $('#export-btn')?.addEventListener('click', exportJson);
  const imp = $('#import-file');
  imp?.addEventListener('change', () => { if (imp.files[0]) importJson(imp.files[0]); imp.value = ''; });
  $('#import-btn')?.addEventListener('click', () => imp?.click());
}

/** Generic modal form helper. `fields` is HTML; onSubmit(formData, form) returns a promise<boolean>. */
export function modal({ title, intro = '', fields, submitLabel = 'Save', onSubmit, extraLeft = '' }) {
  const d = document.createElement('dialog');
  d.setAttribute('aria-labelledby', 'm-title');
  d.innerHTML = `
    <form novalidate>
      <h2 id="m-title">${esc(title)}</h2>
      ${intro ? `<p class="intro">${intro}</p>` : ''}
      ${fields}
      <div class="dlg-actions">
        ${extraLeft ? `<span class="spacer">${extraLeft}</span>` : ''}
        <button class="btn" type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit">${esc(submitLabel)}</button>
      </div>
    </form>`;
  document.body.append(d);
  const form = d.querySelector('form');
  const close = () => { d.close(); };
  d.addEventListener('close', () => d.remove());
  d.querySelector('[data-close]').addEventListener('click', close);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let firstBad = null;
    form.querySelectorAll('[required]').forEach((el) => {
      const bad = !el.value.trim();
      el.toggleAttribute('aria-invalid', bad);
      if (bad) el.setAttribute('aria-invalid', 'true');
      const msg = form.querySelector(`[data-error-for="${el.name}"]`);
      if (msg) msg.hidden = !bad;
      if (bad && !firstBad) firstBad = el;
    });
    if (firstBad) { firstBad.focus(); return; }
    const btn = form.querySelector('[type="submit"]');
    const label = btn.textContent;
    btn.style.minWidth = btn.offsetWidth + 'px';
    btn.disabled = true; btn.textContent = 'Saving…';
    const ok = await onSubmit(new FormData(form), form);
    btn.disabled = false; btn.textContent = label;
    if (ok) close();
  });
  d.showModal();
  form.querySelector('input, textarea, select')?.focus();
  return d;
}

export const ratingOptions = (val) =>
  `<option value="">Not rated</option>` + Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${Number(val) === n ? 'selected' : ''}>${n} / 10</option>`).join('');

/* ---------- boot ---------- */
export async function boot(render) {
  renderPage = render;
  wireChrome();
  paintChrome();
  try {
    state.doc = await api('GET');
    render(state.doc);
    paintChrome();
  } catch (err) {
    const main = $('main .wrap');
    if (main) main.innerHTML = `<div class="empty-state"><h2>The goals could not load</h2><p>${esc(err.message)}</p><button class="btn primary" onclick="location.reload()">Try again</button></div>`;
  }
}

/* ---------- inline editing helpers ---------- */

/** Ten tap targets for a 1–10 rating. Tapping the current value clears it. */
export function ratingPicker(name, value, label) {
  return `<div class="rate" role="group" aria-label="${esc(label)}" data-rate="${esc(name)}">
    ${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<button type="button" data-v="${n}" aria-pressed="${Number(value) === n}" aria-label="${n} out of 10">${n}</button>`).join('')}
  </div>`;
}

/** Wire every rating picker inside root. setter(doc, name, valueOrNull). */
export function bindRatings(root, setter) {
  root.querySelectorAll('[data-rate]').forEach((group) => {
    group.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      const v = b.getAttribute('aria-pressed') === 'true' ? null : Number(b.dataset.v);
      group.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.v) === v)));
      change((d) => setter(d, group.dataset.rate, v), { render: false });
      group.dispatchEvent(new CustomEvent('rated', { detail: v, bubbles: true }));
    });
  });
}

/** Save a text box, select or date as the person types or picks. */
export function bindField(el, setter) {
  const evt = el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input';
  el.addEventListener(evt, () => change((d) => setter(d, el.value), { render: false }));
  if (el.tagName === 'TEXTAREA') {
    const fit = () => { el.style.height = 'auto'; el.style.height = Math.max(el.scrollHeight + 2, 96) + 'px'; };
    el.addEventListener('input', fit);
    requestAnimationFrame(fit);
  }
}

/** Segmented choice (priority, status). setter(doc, value). */
export function bindChoice(root, setter, { allowNone = false } = {}) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-choice]');
    if (!b) return;
    const clearing = allowNone && b.getAttribute('aria-pressed') === 'true';
    root.querySelectorAll('button[data-choice]').forEach((x) => x.setAttribute('aria-pressed', String(!clearing && x === b)));
    change((d) => setter(d, clearing ? '' : b.dataset.choice), { render: false });
  });
}

// Shared state, saving, edit lock, sharing and small helpers for every page.

export const STATUSES = ['Not started', 'In progress', 'Submitted', 'Waiting', 'Done', 'Paused'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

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
export const today = () => new Date().toISOString().slice(0, 10);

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

/** Apply a change and save the whole JSON document. Returns true on success. */
export async function save(mutate, okMessage = 'Saved') {
  if (!editing()) { openUnlock(); return false; }
  const draft = structuredClone(state.doc);
  mutate(draft);
  try {
    state.doc = await api('PUT', draft);
    renderPage(state.doc);
    paintChrome();
    toast(okMessage);
    return true;
  } catch (err) {
    if (err.status === 401) { lock(false); openUnlock(); }
    toast(err.message, 'error');
    return false;
  }
}

/* ---------- edit lock ---------- */
function lock(announce = true) {
  state.key = null;
  store.clear('goals2027-key');
  paintChrome();
  renderPage(state.doc);
  if (announce) toast('Editing locked. Visitors see a read-only view.');
}

function ensureUnlockDialog() {
  if ($('#unlock-dlg')) return $('#unlock-dlg');
  const d = document.createElement('dialog');
  d.id = 'unlock-dlg';
  d.setAttribute('aria-labelledby', 'unlock-title');
  d.innerHTML = `
    <form method="dialog" novalidate>
      <h2 id="unlock-title">Unlock editing</h2>
      <p class="intro">Anyone with the link can read this page. Only you can change it.</p>
      <div class="field">
        <label for="unlock-pw">Password</label>
        <input id="unlock-pw" name="pw" type="password" autocomplete="current-password" required>
        <p class="field-error" id="unlock-err" hidden></p>
      </div>
      <label class="steps" style="display:flex;gap:12px;align-items:center;margin-top:16px;min-height:44px;cursor:pointer">
        <input type="checkbox" name="remember" style="width:22px;height:22px;accent-color:var(--accent)"> Keep me signed in on this device
      </label>
      <div class="dlg-actions">
        <button class="btn" value="cancel" formnovalidate type="button" data-close>Cancel</button>
        <button class="btn primary" type="submit">Unlock</button>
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
      d.close();
      form.reset();
      err.hidden = true;
      form.pw.removeAttribute('aria-invalid');
      paintChrome();
      renderPage(state.doc);
      toast('Editing unlocked');
    } catch (ex) {
      state.key = null;
      err.textContent = ex.message;
      err.hidden = false;
      form.pw.setAttribute('aria-invalid', 'true');
      form.pw.select();
    } finally {
      btn.disabled = false; btn.textContent = 'Unlock';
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
      ? `${icon.lock}<span>Lock</span>`
      : `${icon.pen}<span>Edit</span>`;
    editBtn.setAttribute('aria-label', editing() ? 'Lock editing' : 'Unlock editing');
  }
  const stamp = $('#updated-at');
  if (stamp && state.doc) stamp.textContent = `Last updated ${fmtDate(state.doc.meta.updatedAt, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
}

async function share() {
  const data = { title: document.title, text: `${state.doc?.meta.owner || 'My'} 2027 goals: ${state.doc?.meta.theme || ''}`, url: location.href };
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
  $('#edit-toggle')?.addEventListener('click', () => (editing() ? lock() : openUnlock()));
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

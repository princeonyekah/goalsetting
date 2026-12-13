import { $, $$, esc, uid, modal, save, editing, fmtDate, daysUntil, goalProgress, areaById, icon, STATUSES, state } from './core.js';

const view = { status: 'all', area: '', open: new Set(), firstRender: true };
const GROUPS = {
  all: { label: 'All', match: () => true },
  active: { label: 'Active', match: (g) => ['In progress', 'Submitted', 'Waiting'].includes(g.status) },
  todo: { label: 'Not started', match: (g) => g.status === 'Not started' },
  done: { label: 'Done', match: (g) => g.status === 'Done' },
  paused: { label: 'Paused', match: (g) => g.status === 'Paused' },
};

function goalForm(g = {}) {
  const areas = state.doc.areas;
  return `
    <div class="field"><label for="g-title">Exploit</label><input id="g-title" name="title" type="text" required value="${esc(g.title || '')}" placeholder="For example: Book the IELTS test"><p class="field-error" data-error-for="title" hidden>Say what the exploit is.</p></div>
    <div class="field-row" style="margin-top:16px">
      <div class="field"><label for="g-status">Status</label><select id="g-status" name="status">${STATUSES.map((s) => `<option ${(g.status || 'Not started') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div class="field"><label for="g-due">Target date</label><input id="g-due" name="due" type="date" value="${esc(g.due || '')}"></div>
    </div>
    <div class="field"><label for="g-area">Life area</label><select id="g-area" name="areaId"><option value="">None</option>${areas.map((a) => `<option value="${esc(a.id)}" ${g.areaId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
    <div class="field"><label for="g-link">Official link</label><input id="g-link" name="link" type="url" inputmode="url" placeholder="https://" value="${esc(g.link || '')}"><p class="hint">The regulator or portal page, so you can jump straight there.</p></div>
    <div class="field"><label for="g-notes">Notes</label><textarea id="g-notes" name="notes" placeholder="Fees, documents, reference numbers, who to contact">${esc(g.notes || '')}</textarea></div>
    ${g.id ? '' : `<div class="field"><label for="g-steps">Steps</label><textarea id="g-steps" name="steps" placeholder="One step per line"></textarea><p class="hint">Optional. You can add or tick off steps later.</p></div>`}`;
}

function editGoal(id) {
  const g = state.doc.goals.find((x) => x.id === id);
  const dlg = modal({
    title: g ? 'Edit exploit' : 'Add an exploit',
    fields: goalForm(g || (view.area ? { areaId: view.area } : {})),
    submitLabel: g ? 'Save changes' : 'Add exploit',
    extraLeft: g ? '<button class="btn danger" type="button" data-delete>Delete</button>' : '',
    onSubmit: (fd) => {
      const link = fd.get('link').trim();
      const linkEl = $('#g-link');
      if (link && !/^https?:\/\//i.test(link)) {
        linkEl.setAttribute('aria-invalid', 'true');
        linkEl.nextElementSibling.textContent = 'Links need to start with https://';
        linkEl.focus();
        return Promise.resolve(false);
      }
      const data = { title: fd.get('title').trim(), status: fd.get('status'), due: fd.get('due'), areaId: fd.get('areaId'), link, notes: fd.get('notes').trim() };
      return save((d) => {
        if (g) Object.assign(d.goals.find((x) => x.id === id), data);
        else {
          const nid = uid('g');
          const steps = (fd.get('steps') || '').split('\n').map((t) => t.trim()).filter(Boolean).map((text) => ({ id: uid('s'), text, done: false }));
          d.goals.push({ id: nid, ...data, steps });
          view.open.add(nid);
        }
      }, g ? 'Saved' : 'Exploit added');
    },
  });
  dlg.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (!confirm(`Delete “${g.title}”? This can't be undone, though older versions stay in the automatic backups.`)) return;
    if (await save((d) => { d.goals = d.goals.filter((x) => x.id !== id); }, 'Exploit deleted')) dlg.close();
  });
}

function dueText(g) {
  if (!g.due) return '';
  const n = daysUntil(g.due);
  if (g.status !== 'Done' && n < 0) return `<span style="color:var(--danger);font-weight:700">overdue since ${fmtDate(g.due)}</span>`;
  return `due ${fmtDate(g.due)}`;
}

function goalItem(g) {
  const area = areaById(g.areaId);
  const doneSteps = g.steps.filter((s) => s.done).length;
  const sub = [area ? esc(area.name) : '', dueText(g)].filter(Boolean).join(', ');
  const canEdit = editing();
  return `<li id="${esc(g.id)}">
    <details class="goal" ${view.open.has(g.id) ? 'open' : ''} data-goal="${esc(g.id)}">
      <summary>
        <div><h3>${esc(g.title)}</h3>${sub ? `<div class="sub">${sub.charAt(0).toUpperCase() + sub.slice(1)}</div>` : ''}</div>
        <span class="prog num">${g.steps.length ? `${doneSteps}/${g.steps.length} steps` : ''}</span>
        <span class="status-inline"><span class="status" data-s="${esc(g.status)}">${esc(g.status)}</span>${icon.chev}</span>
      </summary>
      <div class="goal-body">
        <div>
          <h4>Steps</h4>
          ${g.steps.length ? `<ul class="steps">${g.steps.map((s) => `
            <li>
              <label><input type="checkbox" data-step="${esc(s.id)}" ${s.done ? 'checked' : ''} ${canEdit ? '' : 'disabled'}><span class="${s.done ? 'done-text' : ''}">${esc(s.text)}</span></label>
              <button class="btn quiet edit-only" type="button" data-del-step="${esc(s.id)}" aria-label="Remove step: ${esc(s.text)}">Remove</button>
            </li>`).join('')}</ul>` : `<p class="muted">${canEdit ? 'No steps yet. Break this into small, checkable actions.' : 'No steps added yet.'}</p>`}
          <form class="add-step edit-only" data-add-step>
            <label class="visually-hidden" for="ns-${esc(g.id)}">New step</label>
            <input id="ns-${esc(g.id)}" name="text" type="text" placeholder="Add a step" autocomplete="off">
            <button class="btn" type="submit">Add</button>
          </form>
        </div>
        <div>
          <h4>Notes</h4>
          ${g.notes ? `<p class="goal-notes">${esc(g.notes)}</p>` : '<p class="muted">No notes.</p>'}
          ${g.link ? `<p style="margin-top:16px"><a href="${esc(g.link)}" target="_blank" rel="noopener">Official site<span class="visually-hidden"> (opens in a new tab)</span> ↗</a></p>` : ''}
          <div class="goal-actions edit-only">
            <label class="visually-hidden" for="qs-${esc(g.id)}">Status</label>
            <select id="qs-${esc(g.id)}" data-quick-status style="width:auto">${STATUSES.map((s) => `<option ${g.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
            <button class="btn" type="button" data-edit-goal>${icon.pen}Edit</button>
          </div>
        </div>
      </div>
    </details>
  </li>`;
}

export function render(doc) {
  const goals = doc.goals.filter((g) => (!view.area || g.areaId === view.area));
  const shown = goals.filter(GROUPS[view.status].match);
  if (view.firstRender && location.hash) view.open.add(decodeURIComponent(location.hash.slice(1)));

  $('main .wrap').innerHTML = `
    <div class="page-title">
      <div>
        <h1>Exploits</h1>
        <p>Every registration, exam and move for 2027. Open one to see its steps and notes.</p>
      </div>
      <button class="btn primary edit-only" id="add-goal" type="button">${icon.plus}Add an exploit</button>
    </div>
    <div class="filters">
      <div class="seg" role="group" aria-label="Filter by status">
        ${Object.entries(GROUPS).map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="${view.status === k}">${v.label}<span class="count">${goals.filter(v.match).length}</span></button>`).join('')}
      </div>
      <div class="field" style="min-width:220px">
        <label for="area-filter">Life area</label>
        <select id="area-filter"><option value="">All areas</option>${doc.areas.map((a) => `<option value="${esc(a.id)}" ${view.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
      </div>
    </div>
    ${shown.length ? `<ul class="goal-list">${shown.map(goalItem).join('')}</ul>`
      : `<div class="empty-state"><h2>Nothing here</h2><p>${doc.goals.length ? 'No exploits match these filters.' : 'Add the first exploit for 2027.'}</p>${doc.goals.length ? '<button class="btn" type="button" id="clear-filters">Show all exploits</button>' : ''}</div>`}`;

  if (view.firstRender && location.hash) {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    el?.scrollIntoView({ block: 'start' });
  }
  view.firstRender = false;

  $('#add-goal')?.addEventListener('click', () => editGoal(null));
  $('#clear-filters')?.addEventListener('click', () => { view.status = 'all'; view.area = ''; render(state.doc); });
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => { view.status = b.dataset.filter; render(state.doc); }));
  $('#area-filter').addEventListener('change', (e) => { view.area = e.target.value; render(state.doc); });

  $$('details[data-goal]').forEach((det) => {
    const id = det.dataset.goal;
    det.addEventListener('toggle', () => (det.open ? view.open.add(id) : view.open.delete(id)));
    det.querySelector('[data-edit-goal]')?.addEventListener('click', () => editGoal(id));
    det.querySelector('[data-quick-status]')?.addEventListener('change', (e) => save((d) => { d.goals.find((x) => x.id === id).status = e.target.value; }, `Marked ${e.target.value.toLowerCase()}`));
    det.querySelectorAll('[data-step]').forEach((cb) => cb.addEventListener('change', () => {
      const sid = cb.dataset.step;
      cb.disabled = true;
      save((d) => {
        const g = d.goals.find((x) => x.id === id);
        const s = g.steps.find((x) => x.id === sid);
        s.done = cb.checked;
        if (g.status === 'Not started' && cb.checked) g.status = 'In progress';
      }, cb.checked ? 'Step done' : 'Step reopened').then((ok) => { if (!ok) { cb.checked = !cb.checked; cb.disabled = false; } });
    }));
    det.querySelectorAll('[data-del-step]').forEach((b) => b.addEventListener('click', () => {
      save((d) => { const g = d.goals.find((x) => x.id === id); g.steps = g.steps.filter((s) => s.id !== b.dataset.delStep); }, 'Step removed');
    }));
    det.querySelector('[data-add-step]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = e.currentTarget.text;
      const text = input.value.trim();
      if (!text) { input.focus(); return; }
      const btn = e.currentTarget.querySelector('button');
      btn.disabled = true; btn.textContent = 'Adding…';
      save((d) => { d.goals.find((x) => x.id === id).steps.push({ id: uid('s'), text, done: false }); }, 'Step added').then((ok) => {
        if (ok) document.getElementById(`ns-${id}`)?.focus();
        else { btn.disabled = false; btn.textContent = 'Add'; }
      });
    });
  });
}

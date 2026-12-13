import { $, $$, esc, uid, change, editing, fmtDate, daysUntil, areaById, icon, STATUSES, state, bindField, bindChoice } from './core.js';
import { pagePhoto } from './areas.js';

const view = { status: 'all', area: '', open: new Set(), firstRender: true, focus: null };
const GROUPS = {
  all: { label: 'All', match: () => true },
  active: { label: 'Active', match: (g) => ['In progress', 'Submitted', 'Waiting'].includes(g.status) },
  todo: { label: 'Not started', match: (g) => g.status === 'Not started' },
  done: { label: 'Done', match: (g) => g.status === 'Done' },
  paused: { label: 'Paused', match: (g) => g.status === 'Paused' },
};
const goal = (d, id) => d.goals.find((x) => x.id === id);

function dueText(g) {
  if (!g.due) return '';
  const n = daysUntil(g.due);
  if (g.status !== 'Done' && n < 0) return `<span class="overdue">overdue since ${fmtDate(g.due)}</span>`;
  return `due ${fmtDate(g.due)}`;
}
function subLine(g) {
  const area = areaById(g.areaId);
  const sub = [area ? esc(area.name) : '', dueText(g)].filter(Boolean).join(', ');
  return sub ? sub.charAt(0).toUpperCase() + sub.slice(1) : '';
}

function stepsHtml(g, ed) {
  return `
    <h4>Steps</h4>
    ${g.steps.length ? `<ul class="steps">${g.steps.map((s) => `
      <li>
        <label><input type="checkbox" data-step="${esc(s.id)}" ${s.done ? 'checked' : ''} ${ed ? '' : 'disabled'}><span class="${s.done ? 'done-text' : ''}">${esc(s.text)}</span></label>
        ${ed ? `<button class="btn quiet" type="button" data-del-step="${esc(s.id)}" aria-label="Remove step: ${esc(s.text)}">Remove</button>` : ''}
      </li>`).join('')}</ul>` : `<p class="muted">${ed ? 'No steps yet. Break this into small actions you can tick off.' : 'No steps added yet.'}</p>`}
    ${ed ? `<form class="add-step" data-add-step novalidate>
      <label class="visually-hidden" for="ns-${esc(g.id)}">New step</label>
      <input id="ns-${esc(g.id)}" name="text" type="text" placeholder="Add a step, then press Enter" autocomplete="off">
      <button class="btn" type="submit">Add</button>
    </form>` : ''}`;
}

function viewDetails(g) {
  return `
    <h4>Notes</h4>
    ${g.notes ? `<p class="goal-notes">${esc(g.notes)}</p>` : '<p class="muted">No notes.</p>'}
    ${g.link ? `<p style="margin-top:16px"><a href="${esc(g.link)}" target="_blank" rel="noopener">Official site<span class="visually-hidden"> (opens in a new tab)</span> ↗</a></p>` : ''}`;
}

function editDetails(g) {
  const k = esc(g.id);
  return `
    <div class="field"><label for="t-${k}">Exploit</label><input id="t-${k}" data-f="title" type="text" value="${esc(g.title)}"></div>
    <div class="field"><span class="lbl" id="s-${k}">Status</span>
      <div class="seg wrap-seg" role="group" aria-labelledby="s-${k}" data-status>${STATUSES.map((s) => `<button type="button" data-choice="${s}" aria-pressed="${g.status === s}">${s}</button>`).join('')}</div>
    </div>
    <div class="field-row">
      <div class="field"><label for="d-${k}">Target date</label><input id="d-${k}" data-f="due" type="date" value="${esc(g.due)}"></div>
      <div class="field"><label for="a-${k}">Life area</label><select id="a-${k}" data-f="areaId"><option value="">None</option>${state.doc.areas.map((a) => `<option value="${esc(a.id)}" ${g.areaId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label for="l-${k}">Official link</label><input id="l-${k}" data-f="link" type="url" inputmode="url" placeholder="https://" value="${esc(g.link)}"><p class="field-error" hidden>Links need to start with https://</p></div>
    <div class="field"><label for="n-${k}">Notes</label><textarea id="n-${k}" data-f="notes" placeholder="Fees, documents, reference numbers, who to contact">${esc(g.notes)}</textarea></div>
    <div class="goal-actions">
      ${g.link ? `<a class="btn quiet" href="${esc(g.link)}" target="_blank" rel="noopener">Open official site ↗</a>` : ''}
      <button class="btn danger" type="button" data-del-goal>Delete this exploit</button>
    </div>`;
}

function goalItem(g, ed) {
  const doneSteps = g.steps.filter((s) => s.done).length;
  const sub = subLine(g);
  return `<li id="${esc(g.id)}">
    <details class="goal" ${view.open.has(g.id) ? 'open' : ''} data-goal="${esc(g.id)}">
      <summary>
        <div><h3 data-title>${esc(g.title)}</h3><div class="sub" data-sub ${sub ? '' : 'hidden'}>${sub}</div></div>
        <span class="prog num">${g.steps.length ? `${doneSteps}/${g.steps.length} steps` : ''}</span>
        <span class="status-inline"><span class="status" data-s="${esc(g.status)}" data-stamp>${esc(g.status)}</span>${icon.chev}</span>
      </summary>
      <div class="goal-body">
        <div>${stepsHtml(g, ed)}</div>
        <div>${ed ? editDetails(g) : viewDetails(g)}</div>
      </div>
    </details>
  </li>`;
}

export function render(doc) {
  const ed = editing();
  const goals = doc.goals.filter((g) => (!view.area || g.areaId === view.area));
  const shown = goals.filter(GROUPS[view.status].match);
  if (view.firstRender && location.hash) view.open.add(decodeURIComponent(location.hash.slice(1)));

  $('main .wrap').innerHTML = `
    <div class="page-title with-photo">
      <div>
        <h1>Exploits</h1>
        <p>Every registration, exam and move for 2027. Open one to see its steps and notes.</p>
        ${ed ? '<p class="tip">Open an exploit to change it. Everything saves as you type.</p>' : ''}
      </div>
      ${pagePhoto('/img/portrait-passport.webp', `Passport photo of ${doc.meta.owner}`)}
    </div>
    ${ed ? `
    <form class="quick-add" id="add-goal" novalidate>
      <label for="new-goal">Add an exploit</label>
      <div class="quick-add-row">
        <input id="new-goal" name="title" type="text" placeholder="For example: Get my credentials evaluated" autocomplete="off">
        <button class="btn primary" type="submit">${icon.plus}Add</button>
      </div>
      <p class="field-error" hidden>Type what the exploit is first.</p>
    </form>` : ''}
    <div class="filters">
      <div class="seg" role="group" aria-label="Filter by status">
        ${Object.entries(GROUPS).map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="${view.status === k}">${v.label}<span class="count">${goals.filter(v.match).length}</span></button>`).join('')}
      </div>
      <div class="field" style="min-width:220px">
        <label for="area-filter">Life area</label>
        <select id="area-filter"><option value="">All areas</option>${doc.areas.map((a) => `<option value="${esc(a.id)}" ${view.area === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
      </div>
    </div>
    ${shown.length ? `<ul class="goal-list">${shown.map((g) => goalItem(g, ed)).join('')}</ul>`
      : `<div class="empty-state"><h2>Nothing here</h2><p>${doc.goals.length ? 'No exploits match these filters.' : 'Add the first exploit for 2027.'}</p>${doc.goals.length ? '<button class="btn" type="button" id="clear-filters">Show all exploits</button>' : ''}</div>`}`;

  if (view.firstRender && location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: 'start' });
  view.firstRender = false;
  if (view.focus) { document.getElementById(view.focus)?.focus(); view.focus = null; }

  $('#clear-filters')?.addEventListener('click', () => { view.status = 'all'; view.area = ''; render(state.doc); });
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => { view.status = b.dataset.filter; render(state.doc); }));
  $('#area-filter').addEventListener('change', (e) => { view.area = e.target.value; render(state.doc); });

  $('#add-goal')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.currentTarget.title;
    const title = input.value.trim();
    e.currentTarget.querySelector('.field-error').hidden = !!title;
    if (!title) { input.focus(); return; }
    const id = uid('g');
    view.open.add(id);
    view.status = 'all';
    view.focus = `ns-${id}`;
    change((d) => d.goals.unshift({ id, title, areaId: view.area || 'career', status: 'Not started', due: '', link: '', notes: '', steps: [] }), { message: 'Exploit added. Now add its steps.' });
  });

  $$('details[data-goal]').forEach((det) => {
    const id = det.dataset.goal;
    det.addEventListener('toggle', () => (det.open ? view.open.add(id) : view.open.delete(id)));
    det.querySelectorAll('[data-step]').forEach((cb) => cb.addEventListener('change', () => {
      change((d) => {
        const g = goal(d, id);
        g.steps.find((x) => x.id === cb.dataset.step).done = cb.checked;
        if (g.status === 'Not started' && cb.checked) g.status = 'In progress';
      });
    }));
    det.querySelectorAll('[data-del-step]').forEach((b) => b.addEventListener('click', () => {
      change((d) => { const g = goal(d, id); g.steps = g.steps.filter((s) => s.id !== b.dataset.delStep); });
    }));
    det.querySelector('[data-add-step]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = e.currentTarget.text.value.trim();
      if (!text) { e.currentTarget.text.focus(); return; }
      view.focus = `ns-${id}`;
      change((d) => goal(d, id).steps.push({ id: uid('s'), text, done: false }));
    });

    if (!ed) return;
    const summary = det.querySelector('summary');
    det.querySelectorAll('[data-f]').forEach((el) => {
      const f = el.dataset.f;
      if (f === 'link') {
        const err = el.nextElementSibling;
        el.addEventListener('input', () => {
          const v = el.value.trim();
          const ok = !v || /^https?:\/\//i.test(v);
          err.hidden = ok;
          el.setAttribute('aria-invalid', String(!ok));
          if (ok) change((d) => { goal(d, id).link = v; }, { render: false });
        });
        return;
      }
      bindField(el, (d, v) => { goal(d, id)[f] = f === 'title' ? (v.trim() || 'Untitled exploit') : v; });
      if (f === 'title') el.addEventListener('input', () => { summary.querySelector('[data-title]').textContent = el.value || 'Untitled exploit'; });
      if (f === 'due' || f === 'areaId') el.addEventListener('change', () => {
        const s = summary.querySelector('[data-sub]');
        s.innerHTML = subLine(goal(state.doc, id));
        s.hidden = !s.innerHTML;
      });
    });
    bindChoice(det.querySelector('[data-status]'), (d, v) => {
      goal(d, id).status = v;
      const stamp = summary.querySelector('[data-stamp]');
      stamp.textContent = v;
      stamp.dataset.s = v;
    });
    det.querySelector('[data-del-goal]').addEventListener('click', () => {
      const g = goal(state.doc, id);
      if (!confirm(`Delete “${g.title}”? Older versions stay in the automatic backups.`)) return;
      change((d) => { d.goals = d.goals.filter((x) => x.id !== id); }, { message: 'Exploit deleted' });
    });
  });
}

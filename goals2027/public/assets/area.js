import { $, $$, esc, uid, change, saveNow, editing, fmtDate, today, goalProgress, icon, ratingPicker, bindRatings, bindField, bindChoice, PRIORITIES } from './core.js';

const area = (d, id) => d.areas.find((x) => x.id === id);
let draftRating = null;

function viewBody(a, log) {
  return `
    <div class="ratings-pair">
      <div><div class="fig num">${a.ratingStart ?? '–'}<small>/10</small></div><div class="lbl">Rating at the start</div></div>
      <div><div class="fig num">${log.find((c) => c.rating)?.rating ?? '–'}<small>/10</small></div><div class="lbl">Latest check-in</div></div>
      <div><div class="fig num">${a.ratingEnd ?? '–'}<small>/10</small></div><div class="lbl">Rating in December</div></div>
    </div>
    <div class="area-grid">
      <section class="panel"><h2>Current reality</h2>${a.currentReality ? `<p class="body">${esc(a.currentReality)}</p>` : '<p class="muted">Not written yet.</p>'}</section>
      <section class="panel vision"><h2>Vision in one year</h2>${a.vision ? `<p class="body">${esc(a.vision)}</p>` : '<p class="muted">Not written yet.</p>'}</section>
    </div>`;
}

function editBody(a) {
  return `
    <div class="edit-grid">
      <div class="field">
        <label for="a-name">Name</label>
        <input id="a-name" type="text" value="${esc(a.name)}">
      </div>
      <div class="field">
        <span class="lbl" id="pr-l">Priority</span>
        <div class="seg" role="group" aria-labelledby="pr-l" id="a-prio">${PRIORITIES.map((p) => `<button type="button" data-choice="${p}" aria-pressed="${a.priority === p}">${p}</button>`).join('')}</div>
      </div>
      <div class="field">
        <span class="lbl">Rating now</span>
        ${ratingPicker('ratingStart', a.ratingStart, 'Rating now')}
      </div>
      <div class="field">
        <span class="lbl">Rating in December</span>
        ${ratingPicker('ratingEnd', a.ratingEnd, 'Rating in December')}
      </div>
    </div>
    <div class="area-grid" style="margin-top:24px">
      <section class="panel">
        <label class="panel-label" for="a-reality">Current reality</label>
        <textarea id="a-reality" placeholder="Where this part of life stands today. Be honest; only you can change it.">${esc(a.currentReality)}</textarea>
      </section>
      <section class="panel vision">
        <label class="panel-label" for="a-vision">Vision in one year</label>
        <textarea id="a-vision" placeholder="What it looks like by December 2027">${esc(a.vision)}</textarea>
      </section>
    </div>`;
}

export function render(doc) {
  const id = new URLSearchParams(location.search).get('id');
  const a = doc.areas.find((x) => x.id === id);
  const main = $('main .wrap');
  if (!a) {
    document.title = 'Area not found · 2027 goals';
    main.innerHTML = `<div class="empty-state"><h2>That life area isn't here</h2><p>It may have been renamed or deleted.</p><a class="btn primary" href="/areas">See all life areas</a></div>`;
    return;
  }
  document.title = `${a.name} · 2027 goals`;
  const ed = editing();
  const goals = doc.goals.filter((g) => g.areaId === a.id);
  const log = [...a.checkins].sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const idx = doc.areas.indexOf(a);
  const prev = doc.areas[idx - 1];
  const next = doc.areas[idx + 1];

  main.innerHTML = `
    <a class="crumb" href="/areas">${icon.back}All life areas</a>
    <div class="page-title">
      <div><h1 id="a-title">${esc(a.name)}</h1>${!ed && a.priority ? `<p><span class="prio" data-p="${a.priority}">${a.priority} priority</span> for 2027</p>` : ''}
      ${ed ? '<p class="tip">Everything here saves as you type or tap.</p>' : ''}</div>
    </div>

    ${ed ? editBody(a) : viewBody(a, log)}

    <section class="section" aria-labelledby="ci-h">
      <div class="section-head"><h2 id="ci-h">Check-ins</h2></div>
      <div class="panel">
        ${ed ? `
          <form class="checkin-add" id="ci-form" novalidate>
            <div class="field"><span class="lbl">How is this area now?</span>${ratingPicker('draft', draftRating, 'Check-in rating')}</div>
            <div class="checkin-row">
              <div class="field"><label for="ci-date">Date</label><input id="ci-date" type="date" value="${today()}"></div>
              <div class="field grow"><label for="ci-note">What changed</label><input id="ci-note" type="text" placeholder="A line on how it's going" autocomplete="off"></div>
              <button class="btn primary" type="submit">${icon.plus}Add check-in</button>
            </div>
            <p class="field-error" id="ci-err" hidden>Pick a rating or write a note first.</p>
          </form>` : ''}
        ${log.length ? `<ul class="log">${log.map((c) => `
          <li>
            <span class="when">${fmtDate(c.date)}</span>
            <span class="r num">${c.rating ?? '–'}</span>
            <span>${c.note ? esc(c.note) : '<span class="muted">No note</span>'}</span>
            ${ed ? `<button class="btn danger" type="button" data-del-ci="${esc(c.id)}" aria-label="Delete check-in from ${fmtDate(c.date)}">Delete</button>` : ''}
          </li>`).join('')}</ul>`
          : `<p class="muted">${ed ? 'No check-ins yet. Add one each month and watch this area move.' : 'No check-ins yet.'}</p>`}
      </div>
    </section>

    <section class="section" aria-labelledby="g-h">
      <div class="section-head"><h2 id="g-h">Exploits in this area</h2><a href="/goals">All exploits</a></div>
      ${goals.length ? `<ul class="goal-list">${goals.map((g) => `
        <li class="goal"><a class="goal-link" href="/goals#${esc(g.id)}">
          <span><strong>${esc(g.title)}</strong><span class="sub">${g.steps.length ? `${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps done` : `${Math.round(goalProgress(g) * 100)}% done`}${g.due ? `, due ${fmtDate(g.due)}` : ''}</span></span>
          <span class="status" data-s="${esc(g.status)}">${esc(g.status)}</span>
        </a></li>`).join('')}</ul>`
        : '<div class="panel"><p class="muted">No exploits are linked to this area yet. Pick this area when you add one on the Exploits page.</p></div>'}
    </section>

    <nav class="section pager" aria-label="Other life areas">
      ${prev ? `<a class="btn" href="/area?id=${encodeURIComponent(prev.id)}">${icon.back}${esc(prev.name)}</a>` : '<span></span>'}
      ${next ? `<a class="btn" href="/area?id=${encodeURIComponent(next.id)}">${esc(next.name)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : ''}
    </nav>
    ${ed ? `<div class="danger-zone"><button class="btn danger" type="button" id="del-area">Delete this life area</button></div>` : ''}`;

  if (!ed) return;

  const nameEl = $('#a-name');
  bindField(nameEl, (d, v) => { area(d, id).name = v.trim() || 'Untitled area'; });
  nameEl.addEventListener('input', () => { $('#a-title').textContent = nameEl.value || 'Untitled area'; });
  bindField($('#a-reality'), (d, v) => { area(d, id).currentReality = v; });
  bindField($('#a-vision'), (d, v) => { area(d, id).vision = v; });
  bindChoice($('#a-prio'), (d, v) => { area(d, id).priority = v; }, { allowNone: true });
  $$('.edit-grid [data-rate]').forEach((g) => bindRatings(g.parentElement, (d, field, v) => { area(d, id)[field] = v; }));

  const form = $('#ci-form');
  form.querySelector('[data-rate]').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    draftRating = b.getAttribute('aria-pressed') === 'true' ? null : Number(b.dataset.v);
    form.querySelectorAll('[data-rate] button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.v) === draftRating)));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const note = $('#ci-note').value.trim();
    if (!draftRating && !note) { $('#ci-err').hidden = false; return; }
    const entry = { id: uid('ci'), date: $('#ci-date').value || today(), rating: draftRating, note };
    draftRating = null;
    change((d) => area(d, id).checkins.push(entry), { message: 'Check-in added' });
  });
  $$('[data-del-ci]').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Delete this check-in?')) return;
    change((d) => { const x = area(d, id); x.checkins = x.checkins.filter((c) => c.id !== b.dataset.delCi); }, { message: 'Check-in deleted' });
  }));
  $('#del-area').addEventListener('click', async () => {
    if (!confirm(`Delete “${a.name}” and its check-ins? Exploits linked to it stay, without an area.`)) return;
    change((d) => { d.areas = d.areas.filter((x) => x.id !== id); d.goals.forEach((g) => { if (g.areaId === id) g.areaId = ''; }); }, { render: false });
    if (await saveNow()) location.href = '/areas';
  });
}

import { $, $$, esc, uid, modal, save, ratingOptions, fmtDate, today, goalProgress, icon, state } from './core.js';
import { editArea } from './areas.js';

function checkinForm(c = {}) {
  return `
    <div class="field-row">
      <div class="field"><label for="c-date">Date</label><input id="c-date" name="date" type="date" required value="${esc(c.date || today())}"><p class="field-error" data-error-for="date" hidden>Pick a date.</p></div>
      <div class="field"><label for="c-r">Rating</label><select id="c-r" name="rating">${ratingOptions(c.rating)}</select></div>
    </div>
    <div class="field"><label for="c-note">What changed</label><textarea id="c-note" name="note" placeholder="A line or two on how this area is going">${esc(c.note || '')}</textarea></div>`;
}

function editCheckin(areaId, checkinId) {
  const area = state.doc.areas.find((a) => a.id === areaId);
  const c = area.checkins.find((x) => x.id === checkinId);
  const dlg = modal({
    title: c ? 'Edit check-in' : `Check in on ${area.name}`,
    intro: c ? '' : 'A quick rating and a note. Monthly or quarterly works well.',
    fields: checkinForm(c),
    submitLabel: c ? 'Save changes' : 'Add check-in',
    extraLeft: c ? '<button class="btn danger" type="button" data-delete>Delete</button>' : '',
    onSubmit: (fd) => save((d) => {
      const a = d.areas.find((x) => x.id === areaId);
      const data = { date: fd.get('date'), rating: fd.get('rating') ? Number(fd.get('rating')) : null, note: fd.get('note').trim() };
      if (c) Object.assign(a.checkins.find((x) => x.id === checkinId), data);
      else a.checkins.push({ id: uid('ci'), ...data });
    }, c ? 'Saved' : 'Check-in added'),
  });
  dlg.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (!confirm('Delete this check-in?')) return;
    if (await save((d) => { const a = d.areas.find((x) => x.id === areaId); a.checkins = a.checkins.filter((x) => x.id !== checkinId); }, 'Check-in deleted')) dlg.close();
  });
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
  const goals = doc.goals.filter((g) => g.areaId === a.id);
  const log = [...a.checkins].sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const idx = doc.areas.indexOf(a);
  const prev = doc.areas[idx - 1];
  const next = doc.areas[idx + 1];

  main.innerHTML = `
    <a class="crumb" href="/areas">${icon.back}All life areas</a>
    <div class="page-title">
      <div><h1>${esc(a.name)}</h1>${a.priority ? `<p><span class="prio" data-p="${a.priority}">${a.priority} priority</span> for 2027</p>` : ''}</div>
      <button class="btn edit-only" id="edit-area" type="button">${icon.pen}Edit this area</button>
    </div>

    <div class="ratings-pair">
      <div><div class="fig num">${a.ratingStart ?? '–'}<small>/10</small></div><div class="lbl">Rating at the start</div></div>
      <div><div class="fig num">${log.find((c) => c.rating)?.rating ?? '–'}<small>/10</small></div><div class="lbl">Latest check-in</div></div>
      <div><div class="fig num">${a.ratingEnd ?? '–'}<small>/10</small></div><div class="lbl">Rating in December</div></div>
    </div>

    <div class="area-grid">
      <section class="panel"><h2>Current reality</h2>${a.currentReality ? `<p class="body">${esc(a.currentReality)}</p>` : '<p class="muted">Not written yet.</p>'}</section>
      <section class="panel vision"><h2>Vision in one year</h2>${a.vision ? `<p class="body">${esc(a.vision)}</p>` : '<p class="muted">Not written yet.</p>'}</section>
    </div>

    <section class="section" aria-labelledby="ci-h">
      <div class="section-head"><h2 id="ci-h">Check-ins</h2><button class="btn primary edit-only" id="add-ci" type="button">${icon.plus}Add a check-in</button></div>
      <div class="panel">
        ${log.length ? `<ul class="log">${log.map((c) => `
          <li>
            <span class="when">${fmtDate(c.date)}</span>
            <span class="r num">${c.rating ?? '–'}</span>
            <span>${c.note ? esc(c.note) : '<span class="muted">No note</span>'}</span>
            <button class="btn quiet edit-only" type="button" data-ci="${esc(c.id)}">Edit</button>
          </li>`).join('')}</ul>`
          : '<p class="muted">No check-ins yet. Add one each month to see how this area moves through the year.</p>'}
      </div>
    </section>

    <section class="section" aria-labelledby="g-h">
      <div class="section-head"><h2 id="g-h">Exploits in this area</h2><a href="/goals">All exploits</a></div>
      ${goals.length ? `<ul class="goal-list">${goals.map((g) => `
        <li class="goal"><a href="/goals#${esc(g.id)}" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center;padding:16px 24px;min-height:64px;color:inherit;text-decoration:none">
          <span><strong>${esc(g.title)}</strong><span class="sub" style="display:block">${g.steps.length ? `${g.steps.filter((s) => s.done).length} of ${g.steps.length} steps done` : `${Math.round(goalProgress(g) * 100)}% done`}${g.due ? `, due ${fmtDate(g.due)}` : ''}</span></span>
          <span class="status" data-s="${esc(g.status)}">${esc(g.status)}</span>
        </a></li>`).join('')}</ul>`
        : '<div class="panel"><p class="muted">No exploits are linked to this area yet. Pick this area when you add or edit one on the Exploits page.</p></div>'}
    </section>

    <nav class="section" aria-label="Other life areas" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">
      ${prev ? `<a class="btn" href="/area?id=${encodeURIComponent(prev.id)}">${icon.back}${esc(prev.name)}</a>` : '<span></span>'}
      ${next ? `<a class="btn" href="/area?id=${encodeURIComponent(next.id)}">${esc(next.name)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a>` : ''}
    </nav>`;

  $('#edit-area')?.addEventListener('click', () => editArea(a.id));
  $('#add-ci')?.addEventListener('click', () => editCheckin(a.id, null));
  $$('[data-ci]').forEach((b) => b.addEventListener('click', () => editCheckin(a.id, b.dataset.ci)));
}

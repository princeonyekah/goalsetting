import { $, $$, esc, uid, modal, save, ratingOptions, PRIORITIES, latestRating, icon, state } from './core.js';

const text = (s) => (s ? `<div class="text">${esc(s)}</div>` : '<span class="empty">Not written yet</span>');
const rating = (n) => (n ? `<span class="rating num">${n}<small>/10</small></span>` : '<span class="empty">–</span>');

export function areaForm(a = {}) {
  return `
    <div class="field"><label for="f-name">Life area</label><input id="f-name" name="name" type="text" required value="${esc(a.name || '')}"><p class="field-error" data-error-for="name" hidden>Name the area.</p></div>
    <div class="field-row" style="margin-top:16px">
      <div class="field"><label for="f-rs">Rating now</label><select id="f-rs" name="ratingStart">${ratingOptions(a.ratingStart)}</select></div>
      <div class="field"><label for="f-pr">Priority</label><select id="f-pr" name="priority"><option value="">Not set</option>${PRIORITIES.map((p) => `<option ${a.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div class="field"><label for="f-re">Rating in December</label><select id="f-re" name="ratingEnd">${ratingOptions(a.ratingEnd)}</select></div>
    </div>
    <div class="field"><label for="f-cr">Current reality</label><textarea id="f-cr" name="currentReality" placeholder="Where this part of life stands today">${esc(a.currentReality || '')}</textarea></div>
    <div class="field"><label for="f-vi">Vision in one year</label><textarea id="f-vi" name="vision" placeholder="What it looks like by December 2027">${esc(a.vision || '')}</textarea></div>`;
}

export function applyAreaForm(target, fd) {
  target.name = fd.get('name').trim();
  target.ratingStart = fd.get('ratingStart') ? Number(fd.get('ratingStart')) : null;
  target.ratingEnd = fd.get('ratingEnd') ? Number(fd.get('ratingEnd')) : null;
  target.priority = fd.get('priority');
  target.currentReality = fd.get('currentReality').trim();
  target.vision = fd.get('vision').trim();
}

export function editArea(id) {
  const a = state.doc.areas.find((x) => x.id === id);
  const dlg = modal({
    title: a ? `Edit ${a.name}` : 'Add a life area',
    fields: areaForm(a),
    submitLabel: a ? 'Save changes' : 'Add area',
    extraLeft: a ? '<button class="btn danger" type="button" data-delete>Delete area</button>' : '',
    onSubmit: (fd) => save((d) => {
      if (a) applyAreaForm(d.areas.find((x) => x.id === id), fd);
      else { const n = { id: uid('area'), checkins: [] }; applyAreaForm(n, fd); d.areas.push(n); }
    }, a ? 'Saved' : 'Area added'),
  });
  dlg.querySelector('[data-delete]')?.addEventListener('click', async () => {
    if (!confirm(`Delete “${a.name}” and its check-ins? Exploits linked to it stay, without an area.`)) return;
    if (await save((d) => {
      d.areas = d.areas.filter((x) => x.id !== id);
      d.goals.forEach((g) => { if (g.areaId === id) g.areaId = ''; });
    }, 'Area deleted')) dlg.close();
  });
}

export function render(doc) {
  const priorityOrder = { High: 0, Medium: 1, Low: 2, '': 3 };
  const sort = new URLSearchParams(location.search).get('sort');
  const areas = sort === 'priority' ? [...doc.areas].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]) : doc.areas;

  $('main .wrap').innerHTML = `
    <div class="page-title">
      <div>
        <h1>Life areas</h1>
        <p>Rate each area from 1 to 10 now, write down the honest reality and the vision for December, then rate it again at the end of the year.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn" href="${sort === 'priority' ? '/areas' : '/areas?sort=priority'}">${sort === 'priority' ? 'Original order' : 'Sort by priority'}</a>
        <button class="btn primary edit-only" id="add-area" type="button">${icon.plus}Add an area</button>
      </div>
    </div>
    <div class="table-card">
      <table class="areas">
        <caption class="visually-hidden">Life areas with ratings, current reality, vision and priority</caption>
        <thead><tr>
          <th scope="col">Life area</th><th scope="col">Rating now</th><th scope="col">Current reality</th>
          <th scope="col">Vision in one year</th><th scope="col">Priority</th><th scope="col">Rating in December</th>
          <th scope="col" class="col-act edit-only"><span class="visually-hidden">Actions</span></th>
        </tr></thead>
        <tbody>
          ${areas.map((a) => {
            const latest = latestRating(a);
            return `<tr>
              <td class="area-name"><a href="/area?id=${encodeURIComponent(a.id)}">${esc(a.name)}</a>${latest ? `<div class="muted" style="font-size:.875rem;margin-top:4px">Latest check-in ${latest}/10</div>` : ''}</td>
              <td class="ratings-inline" data-label="Rating now">${rating(a.ratingStart)}</td>
              <td data-label="Current reality">${text(a.currentReality)}</td>
              <td data-label="Vision in one year">${text(a.vision)}</td>
              <td data-label="Priority">${a.priority ? `<span class="prio" data-p="${a.priority}">${a.priority}</span>` : '<span class="empty">–</span>'}</td>
              <td data-label="Rating in December">${rating(a.ratingEnd)}</td>
              <td class="col-act edit-only"><button class="btn" type="button" data-edit="${esc(a.id)}" aria-label="Edit ${esc(a.name)}">Edit</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  $('#add-area')?.addEventListener('click', () => editArea(null));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => editArea(b.dataset.edit)));
}

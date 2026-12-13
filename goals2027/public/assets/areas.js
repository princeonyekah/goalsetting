import { $, $$, esc, uid, change, saveNow, editing, latestRating, icon, ratingPicker, bindRatings, bindChoice, PRIORITIES } from './core.js';

const text = (s) => (s ? `<div class="text">${esc(s)}</div>` : '<span class="empty">Not written yet</span>');
const rating = (n) => (n ? `<span class="rating num">${n}<small>/10</small></span>` : '<span class="empty">–</span>');

export function pagePhoto(src, alt) {
  return `<figure class="page-photo"><img src="${src}" width="800" height="1000" alt="${esc(alt)}"></figure>`;
}

export function render(doc) {
  const priorityOrder = { High: 0, Medium: 1, Low: 2, '': 3 };
  const sort = new URLSearchParams(location.search).get('sort');
  const areas = sort === 'priority' ? [...doc.areas].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]) : doc.areas;
  const ed = editing();

  $('main .wrap').innerHTML = `
    <div class="page-title with-photo">
      <div>
        <h1>Life areas</h1>
        <p>Rate each area from 1 to 10 now, write down the honest reality and the vision for December, then rate it again at the end of the year.</p>
        <p class="edit-only tip">Tap a number to rate an area. Tap the name to write its reality and vision.</p>
        <div class="title-actions">
          <a class="btn" href="${sort === 'priority' ? '/areas' : '/areas?sort=priority'}">${sort === 'priority' ? 'Original order' : 'Sort by priority'}</a>
        </div>
      </div>
      ${pagePhoto('/img/portrait-arms.webp', `Portrait of ${doc.meta.owner}, arms folded`)}
    </div>
    ${ed ? `<ul class="area-cards">${areas.map((a) => {
      const href = `/area?id=${encodeURIComponent(a.id)}`;
      return `<li class="area-card" data-area="${esc(a.id)}">
        <div class="area-card-head">
          <h2><a href="${href}">${esc(a.name)}</a></h2>
          <a class="edit-link" href="${href}">${icon.pen}Write reality, vision and check-ins</a>
        </div>
        <div class="area-card-fields">
          <div class="field"><span class="lbl">Rating now</span>${ratingPicker('ratingStart', a.ratingStart, `${a.name}, rating now`)}</div>
          <div class="field"><span class="lbl">Priority</span><div class="seg" role="group" aria-label="${esc(a.name)} priority">${PRIORITIES.map((p) => `<button type="button" data-choice="${p}" aria-pressed="${a.priority === p}">${p}</button>`).join('')}</div></div>
          <div class="field"><span class="lbl">Rating in December</span>${ratingPicker('ratingEnd', a.ratingEnd, `${a.name}, rating in December`)}</div>
        </div>
      </li>`;
    }).join('')}</ul>` : `
    <div class="table-card">
      <table class="areas">
        <caption class="visually-hidden">Life areas with ratings, current reality, vision and priority</caption>
        <thead><tr>
          <th scope="col">Life area</th><th scope="col">Rating now</th><th scope="col">Current reality</th>
          <th scope="col">Vision in one year</th><th scope="col">Priority</th><th scope="col">Rating in December</th>
        </tr></thead>
        <tbody>
          ${areas.map((a) => {
            const latest = latestRating(a);
            return `<tr>
              <td class="area-name"><a href="/area?id=${encodeURIComponent(a.id)}">${esc(a.name)}</a>${latest ? `<div class="muted small">Latest check-in ${latest}/10</div>` : ''}</td>
              <td data-label="Rating now">${rating(a.ratingStart)}</td>
              <td data-label="Current reality">${text(a.currentReality)}</td>
              <td data-label="Vision in one year">${text(a.vision)}</td>
              <td data-label="Priority">${a.priority ? `<span class="prio" data-p="${a.priority}">${a.priority}</span>` : '<span class="empty">–</span>'}</td>
              <td data-label="Rating in December">${rating(a.ratingEnd)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`}
    <form class="quick-add edit-only" id="add-area" novalidate>
      <label for="new-area">Add another life area</label>
      <div class="quick-add-row">
        <input id="new-area" name="name" type="text" placeholder="For example: Learning Spanish" autocomplete="off">
        <button class="btn primary" type="submit">${icon.plus}Add area</button>
      </div>
      <p class="field-error" hidden>Type a name first.</p>
    </form>`;

  $$('.area-card').forEach((tr) => {
    const id = tr.dataset.area;
    bindRatings(tr, (d, field, v) => { d.areas.find((x) => x.id === id)[field] = v; });
    const seg = tr.querySelector('.seg');
    if (seg) bindChoice(seg, (d, v) => { d.areas.find((x) => x.id === id).priority = v; }, { allowNone: true });
  });

  $('#add-area')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = e.currentTarget.name;
    const err = e.currentTarget.querySelector('.field-error');
    const name = input.value.trim();
    err.hidden = !!name;
    input.setAttribute('aria-invalid', String(!name));
    if (!name) { input.focus(); return; }
    const id = uid('area');
    change((d) => d.areas.push({ id, name, ratingStart: null, ratingEnd: null, currentReality: '', vision: '', priority: '', checkins: [] }), { message: `${name} added` });
    if (await saveNow()) location.href = `/area?id=${encodeURIComponent(id)}`;
  });
}

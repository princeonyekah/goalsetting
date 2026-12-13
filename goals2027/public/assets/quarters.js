import { $, $$, esc, uid, change, editing, fmtDate, icon, state, bindField, ratingPicker, bindRatings, QUARTERS, YEAR, currentQuarter, quarterOfDate, monthKey, monthName } from './core.js';

const view = { q: new URLSearchParams(location.search).get('q') || currentQuarter(), focus: null };
const quarter = (d, qid) => d.quarters.find((x) => x.id === qid);

function progress(q) {
  const total = q.objectives.length;
  const done = q.objectives.filter((o) => o.done).length;
  return { total, done, pct: total ? done / total : 0 };
}

function timeline(doc) {
  const now = currentQuarter();
  return `<div class="q-timeline" role="tablist" aria-label="Quarters of ${YEAR}">
    ${QUARTERS.map((meta) => {
      const q = quarter(doc, meta.id);
      const p = progress(q);
      const sel = meta.id === view.q;
      return `<button type="button" role="tab" class="q-tab" aria-selected="${sel}" aria-controls="q-panel" data-q="${meta.id}">
        <span class="q-name">${meta.id}${meta.id === now ? '<span class="q-now">now</span>' : ''}</span>
        <span class="q-range">${meta.label}</span>
        <span class="q-meter" aria-hidden="true"><span style="width:${p.pct * 100}%"></span></span>
        <span class="q-stat num">${p.total ? `${p.done} of ${p.total} objectives` : 'No objectives yet'}${q.rating ? `, rated ${q.rating}/10` : ''}</span>
      </button>`;
    }).join('')}
  </div>`;
}

function objectivesHtml(q, ed) {
  if (!q.objectives.length && !ed) return '<p class="muted">No objectives set for this quarter yet.</p>';
  return `
    ${q.objectives.length ? `<ul class="steps objectives">${q.objectives.map((o) => `
      <li>
        <input type="checkbox" id="o-${esc(o.id)}" data-obj="${esc(o.id)}" ${o.done ? 'checked' : ''} ${ed ? '' : 'disabled'} aria-label="${esc(o.text || 'Objective')} done">
        ${ed ? `<input type="text" class="inline-input${o.done ? ' done-text' : ''}" data-obj-text="${esc(o.id)}" value="${esc(o.text)}" aria-label="Objective">
               <button class="btn quiet" type="button" data-del-obj="${esc(o.id)}" aria-label="Remove objective: ${esc(o.text)}">Remove</button>`
             : `<label for="o-${esc(o.id)}" class="${o.done ? 'done-text' : ''}">${esc(o.text)}</label>`}
      </li>`).join('')}</ul>` : '<p class="muted">Three to five objectives is plenty for 90 days.</p>'}
    ${ed ? `<form class="add-step" id="add-obj" novalidate>
      <label class="visually-hidden" for="new-obj">New objective</label>
      <input id="new-obj" type="text" placeholder="Add an objective, then press Enter" autocomplete="off">
      <button class="btn" type="submit">Add</button>
    </form>` : ''}`;
}

export function render(doc) {
  if (!QUARTERS.some((m) => m.id === view.q)) view.q = currentQuarter();
  const ed = editing();
  const meta = QUARTERS.find((m) => m.id === view.q);
  const q = quarter(doc, view.q);
  const due = doc.goals.filter((g) => quarterOfDate(g.due) === view.q).sort((a, b) => a.due.localeCompare(b.due));
  const months = meta.months.map((m) => monthKey(YEAR, m));
  const journal = doc.journal;

  $('main .wrap').innerHTML = `
    <div class="page-title">
      <div>
        <h1>Quarters</h1>
        <p>Break 2027 into four 90-day pushes. Give each one a focus and a few objectives, then look back at the end of it.</p>
        ${ed ? '<p class="tip">Pick a quarter, then type straight into it. Everything saves as you go.</p>' : ''}
      </div>
    </div>
    ${timeline(doc)}

    <section id="q-panel" role="tabpanel" aria-label="${meta.id}, ${meta.label}" class="q-panel">
      <div class="q-head">
        <h2>${meta.id} <span class="muted">${meta.label} ${YEAR}</span></h2>
      </div>

      <div class="q-grid">
        <div class="q-main">
          <section class="panel focus-panel">
            ${ed ? `<label class="panel-label" for="q-focus">Focus for the quarter</label>
              <textarea id="q-focus" placeholder="The one thing that would make these 90 days a success">${esc(q.focus)}</textarea>`
              : `<h3 class="panel-label">Focus for the quarter</h3>${q.focus ? `<p class="focus-text">${esc(q.focus)}</p>` : '<p class="muted">No focus set yet.</p>'}`}
          </section>
          <section class="panel">
            <h3 class="panel-label">Key objectives</h3>
            ${objectivesHtml(q, ed)}
          </section>
          <section class="panel review-panel">
            <h3 class="panel-label">End-of-quarter review</h3>
            <div class="field"><span class="lbl">How did the quarter go?</span>${ed ? ratingPicker('rating', q.rating, `${meta.id} rating`) : `<p class="big-rating num">${q.rating ?? '–'}<small>/10</small></p>`}</div>
            <div class="review-cols">
              <div class="field">${ed ? `<label for="q-wins">What went well</label><textarea id="q-wins" placeholder="Wins, big and small">${esc(q.wins)}</textarea>` : `<span class="lbl">What went well</span>${q.wins ? `<p class="body">${esc(q.wins)}</p>` : '<p class="muted">Not written yet.</p>'}`}</div>
              <div class="field">${ed ? `<label for="q-lessons">What I'll change next quarter</label><textarea id="q-lessons" placeholder="Lessons and adjustments">${esc(q.lessons)}</textarea>` : `<span class="lbl">What I'll change next quarter</span>${q.lessons ? `<p class="body">${esc(q.lessons)}</p>` : '<p class="muted">Not written yet.</p>'}`}</div>
            </div>
          </section>
        </div>

        <aside class="q-side">
          <section class="panel">
            <h3 class="panel-label">Exploits due this quarter</h3>
            ${due.length ? `<ul class="mini-list">${due.map((g) => `
              <li><a href="/goals#${esc(g.id)}"><span>${esc(g.title)}</span><span class="when">${fmtDate(g.due, { day: 'numeric', month: 'short' })}</span></a><span class="status" data-s="${esc(g.status)}">${esc(g.status)}</span></li>`).join('')}</ul>`
              : `<p class="muted">Nothing is due in ${meta.id}. Give exploits a target date on the <a href="/goals">Exploits</a> page and they appear here.</p>`}
          </section>
          ${journal ? `<section class="panel">
            <h3 class="panel-label">Months in this quarter</h3>
            <ul class="mini-list">${months.map((k) => {
              const mo = journal.months[k];
              const days = Object.keys(journal.days).filter((d) => d.startsWith(k)).length;
              return `<li><a href="/journal?view=month&m=${k}"><span>${monthName(k, 'long').replace(` ${YEAR}`, '')}</span><span class="when">${mo?.rating ? `${mo.rating}/10` : ''}${days ? ` ${days} ${days === 1 ? 'day' : 'days'} written` : ''}</span></a></li>`;
            }).join('')}</ul>
          </section>` : ''}
        </aside>
      </div>
    </section>`;

  if (view.focus) { document.getElementById(view.focus)?.focus(); view.focus = null; }

  $$('.q-tab').forEach((b) => b.addEventListener('click', () => {
    view.q = b.dataset.q;
    history.replaceState(null, '', `/quarters?q=${view.q}`);
    render(state.doc);
    $(`.q-tab[data-q="${view.q}"]`).focus();
  }));
  $('.q-timeline').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = QUARTERS.findIndex((m) => m.id === view.q);
    const n = QUARTERS[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4];
    $(`.q-tab[data-q="${n.id}"]`).click();
  });

  $$('[data-obj]').forEach((cb) => cb.addEventListener('change', () => {
    change((d) => { quarter(d, view.q).objectives.find((o) => o.id === cb.dataset.obj).done = cb.checked; });
  }));
  if (!ed) return;

  const qid = view.q;
  bindField($('#q-focus'), (d, v) => { quarter(d, qid).focus = v; });
  bindField($('#q-wins'), (d, v) => { quarter(d, qid).wins = v; });
  bindField($('#q-lessons'), (d, v) => { quarter(d, qid).lessons = v; });
  bindRatings($('.review-panel'), (d, _f, v) => { quarter(d, qid).rating = v; });
  $$('[data-obj-text]').forEach((el) => bindField(el, (d, v) => { quarter(d, qid).objectives.find((o) => o.id === el.dataset.objText).text = v; }));
  $$('[data-del-obj]').forEach((b) => b.addEventListener('click', () => {
    change((d) => { const x = quarter(d, qid); x.objectives = x.objectives.filter((o) => o.id !== b.dataset.delObj); });
  }));
  $('#add-obj').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#new-obj');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    view.focus = 'new-obj';
    change((d) => quarter(d, qid).objectives.push({ id: uid('o'), text, done: false }));
  });
}

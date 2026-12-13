import { $, $$, esc, uid, change, editing, openUnlock, state, bindField, bindChoice, ratingPicker, bindRatings, MOODS, YEAR, today, isoDate, monthKey, monthName, quarterOfDate, icon } from './core.js';

const params = new URLSearchParams(location.search);
const view = {
  tab: params.get('view') === 'month' ? 'month' : 'day',
  day: /^\d{4}-\d{2}-\d{2}$/.test(params.get('d') || '') ? params.get('d') : today(),
  month: /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : today().slice(0, 7),
};

const blankDay = () => ({ mood: null, energy: null, priorities: [], gratitude: '', notes: '' });
const blankMonth = () => ({ intention: '', wins: '', challenges: '', lessons: '', nextFocus: '', rating: null });
const isEmptyDay = (e) => !e.mood && !e.energy && !e.gratitude.trim() && !e.notes.trim() && !e.priorities.some((p) => p.text.trim());
const isEmptyMonth = (m) => !m.rating && !['intention', 'wins', 'challenges', 'lessons', 'nextFocus'].some((k) => m[k].trim());

/** Apply fn to a day's entry, creating it on first edit and removing it if it ends up empty. */
function dayEdit(d, date, fn) {
  const e = d.journal.days[date] || blankDay();
  fn(e);
  if (isEmptyDay(e)) delete d.journal.days[date];
  else d.journal.days[date] = e;
}
function monthEdit(d, key, fn) {
  const m = d.journal.months[key] || blankMonth();
  fn(m);
  if (isEmptyMonth(m)) delete d.journal.months[key];
  else d.journal.months[key] = m;
}

const shiftDay = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
const shiftMonth = (key, n) => { const d = new Date(key + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return isoDate(d).slice(0, 7); };
const longDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const daysIn = (key) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0).getDate();

function setUrl() {
  const q = view.tab === 'month' ? `view=month&m=${view.month}` : `d=${view.day}`;
  history.replaceState(null, '', `/journal?${q}`);
}

/* ---------- calendar ---------- */
function monthGrid(key, days, { compact = false } = {}) {
  const first = new Date(key + '-01T12:00:00');
  const lead = (first.getDay() + 6) % 7; // Monday first
  const n = daysIn(key);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="cal-pad"></span>');
  for (let d = 1; d <= n; d++) {
    const iso = `${key}-${String(d).padStart(2, '0')}`;
    const e = days[iso];
    const label = `${longDate(iso)}${e ? `: ${e.mood ? MOODS[e.mood - 1].toLowerCase() : 'written'}` : ''}`;
    cells.push(`<button type="button" class="cal-day${iso === view.day && view.tab === 'day' ? ' is-sel' : ''}${iso === today() ? ' is-today' : ''}" data-day="${iso}" data-mood="${e ? e.mood || 0 : ''}" aria-label="${esc(label)}">${compact ? '' : d}</button>`);
  }
  return `<div class="cal-grid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w) => `<span class="cal-wd" aria-hidden="true">${w}</span>`).join('')}${cells.join('')}</div>`;
}

const legend = `<div class="cal-legend" aria-hidden="true"><span>Mood</span>${MOODS.map((m, i) => `<span><i data-mood="${i + 1}"></i>${m}</span>`).join('')}<span><i data-mood="0"></i>Written, no mood</span></div>`;

function yearCalendar(days) {
  const y = view.day.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, i) => monthKey(y, i + 1));
  const written = Object.keys(days).filter((k) => k.startsWith(y)).length;
  return `<section class="panel year-cal" aria-labelledby="yc-h">
    <div class="section-head" style="margin-bottom:12px"><h2 id="yc-h" class="panel-label" style="margin:0">${y} at a glance</h2><span class="muted num">${written} ${written === 1 ? 'day' : 'days'} written</span></div>
    ${legend}
    <div class="year-grid">${months.map((k) => `<div class="mini-month"><button type="button" class="mini-month-name" data-month="${k}">${monthName(k, 'short').replace(` ${y}`, '')}</button>${monthGrid(k, days, { compact: true })}</div>`).join('')}</div>
  </section>`;
}

/* ---------- daily ---------- */
function streak(days) {
  let n = 0;
  let d = today();
  if (!days[d]) d = shiftDay(d, -1);
  while (days[d]) { n++; d = shiftDay(d, -1); }
  return n;
}

function dayView(doc, ed) {
  const days = doc.journal.days;
  const e = days[view.day] || blankDay();
  const pr = [0, 1, 2].map((i) => e.priorities[i] || { id: '', text: '', done: false });
  const s = streak(days);
  const isToday = view.day === today();

  const editor = `
    <div class="field">
      <span class="lbl" id="mood-l">How are you today?</span>
      <div class="seg mood-seg" role="group" aria-labelledby="mood-l" id="mood">${MOODS.map((m, i) => `<button type="button" data-choice="${i + 1}" aria-pressed="${e.mood === i + 1}"><i data-mood="${i + 1}" aria-hidden="true"></i>${m}</button>`).join('')}</div>
    </div>
    <div class="field"><span class="lbl">Energy</span>${ratingPicker('energy', e.energy, 'Energy out of 10')}</div>
    <div class="field">
      <span class="lbl">Top three for today</span>
      <ul class="steps priorities">${pr.map((p, i) => `
        <li><input type="checkbox" data-pr-done="${i}" ${p.done ? 'checked' : ''} aria-label="Priority ${i + 1} done">
        <input type="text" class="inline-input${p.done ? ' done-text' : ''}" data-pr="${i}" value="${esc(p.text)}" placeholder="${['The one thing that matters most', 'Second', 'Third'][i]}" aria-label="Priority ${i + 1}"></li>`).join('')}</ul>
    </div>
    <div class="field"><label for="j-grat">Grateful for</label><textarea id="j-grat" class="short" placeholder="One to three things">${esc(e.gratitude)}</textarea></div>
    <div class="field"><label for="j-notes">Notes</label><textarea id="j-notes" placeholder="What happened, what you're thinking, what you learned">${esc(e.notes)}</textarea></div>`;

  const reader = days[view.day] ? `
    ${e.mood ? `<p class="read-mood"><i data-mood="${e.mood}" aria-hidden="true"></i>Feeling ${MOODS[e.mood - 1].toLowerCase()}${e.energy ? `, energy ${e.energy}/10` : ''}</p>` : e.energy ? `<p class="read-mood">Energy ${e.energy}/10</p>` : ''}
    ${e.priorities.some((p) => p.text) ? `<h3 class="lbl-h">Top three</h3><ul class="steps">${e.priorities.filter((p) => p.text).map((p) => `<li><label><input type="checkbox" disabled ${p.done ? 'checked' : ''}><span class="${p.done ? 'done-text' : ''}">${esc(p.text)}</span></label></li>`).join('')}</ul>` : ''}
    ${e.gratitude ? `<h3 class="lbl-h">Grateful for</h3><p class="body">${esc(e.gratitude)}</p>` : ''}
    ${e.notes ? `<h3 class="lbl-h">Notes</h3><p class="body">${esc(e.notes)}</p>` : ''}`
    : '<p class="muted">Nothing written on this day.</p>';

  return `
    <div class="day-nav">
      <button class="btn icon-btn" type="button" data-shift="-1" aria-label="Previous day">${icon.back}</button>
      <div class="day-title">
        <h2>${longDate(view.day)}</h2>
        <p class="muted">${isToday ? 'Today' : ''}${quarterOfDate(view.day) ? `${isToday ? ', ' : ''}<a href="/quarters?q=${quarterOfDate(view.day)}">${quarterOfDate(view.day)}</a>` : ''}${s ? `${isToday || quarterOfDate(view.day) ? '. ' : ''}${s}-day streak` : ''}</p>
      </div>
      <button class="btn icon-btn" type="button" data-shift="1" aria-label="Next day"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
      <div class="day-jump">
        ${isToday ? '' : '<button class="btn" type="button" id="go-today">Today</button>'}
        <label class="visually-hidden" for="jump">Go to date</label>
        <input id="jump" type="date" value="${view.day}">
      </div>
    </div>
    <div class="journal-grid">
      <section class="panel entry">${ed ? editor : reader}</section>
      ${yearCalendar(days)}
    </div>`;
}

/* ---------- monthly ---------- */
function monthView(doc, ed) {
  const key = view.month;
  const y = key.slice(0, 4);
  const m = doc.journal.months[key] || blankMonth();
  const dayKeys = Object.keys(doc.journal.days).filter((k) => k.startsWith(key));
  const entries = dayKeys.map((k) => doc.journal.days[k]);
  const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);
  const mood = avg(entries.filter((e) => e.mood).map((e) => e.mood));
  const energy = avg(entries.filter((e) => e.energy).map((e) => e.energy));
  const prs = entries.flatMap((e) => e.priorities.filter((p) => p.text));
  const q = quarterOfDate(key + '-01');

  const field = (id, k, label, ph, cls = '') => ed
    ? `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" data-mk="${k}" class="${cls}" placeholder="${ph}">${esc(m[k])}</textarea></div>`
    : `<div class="field"><span class="lbl">${label}</span>${m[k] ? `<p class="body">${esc(m[k])}</p>` : '<p class="muted">Not written yet.</p>'}</div>`;

  return `
    <div class="month-rail">
      <button class="btn icon-btn" type="button" data-year="-1" aria-label="Previous year">${icon.back}</button>
      <div class="month-chips" role="group" aria-label="Months of ${y}">
        ${Array.from({ length: 12 }, (_, i) => monthKey(y, i + 1)).map((k) => {
          const has = doc.journal.months[k] || Object.keys(doc.journal.days).some((d) => d.startsWith(k));
          return `<button type="button" data-month="${k}" aria-pressed="${k === key}" class="${has ? 'has' : ''}">${monthName(k, 'short').replace(` ${y}`, '')}</button>`;
        }).join('')}
      </div>
      <span class="rail-year num">${y}</span>
      <button class="btn icon-btn" type="button" data-year="1" aria-label="Next year"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
    </div>

    <div class="month-head"><h2>${monthName(key)}</h2>${q ? `<a href="/quarters?q=${q}">Part of ${q}</a>` : ''}</div>

    <div class="journal-grid">
      <div class="month-main">
        <section class="panel">
          <h3 class="panel-label">At the start of the month</h3>
          ${field('m-int', 'intention', 'Intention', 'What do you want this month to be about?', 'short')}
        </section>
        <section class="panel month-review">
          <h3 class="panel-label">At the end of the month</h3>
          <div class="field"><span class="lbl">How was the month?</span>${ed ? ratingPicker('rating', m.rating, `${monthName(key)} rating`) : `<p class="big-rating num">${m.rating ?? '–'}<small>/10</small></p>`}</div>
          <div class="review-cols">
            ${field('m-wins', 'wins', 'Wins', 'What went well')}
            ${field('m-ch', 'challenges', 'Challenges', 'What was hard')}
            ${field('m-les', 'lessons', 'Lessons', 'What you learned')}
            ${field('m-next', 'nextFocus', 'Focus for next month', 'Carry forward or start fresh')}
          </div>
        </section>
      </div>
      <aside class="panel month-roll">
        <h3 class="panel-label">From your daily journal</h3>
        <dl class="roll-stats">
          <div><dt>Days written</dt><dd class="num">${dayKeys.length}<small>/${daysIn(key)}</small></dd></div>
          <div><dt>Average mood</dt><dd>${mood ? MOODS[Math.round(mood) - 1] : '–'}</dd></div>
          <div><dt>Average energy</dt><dd class="num">${energy ? energy.toFixed(1) : '–'}${energy ? '<small>/10</small>' : ''}</dd></div>
          <div><dt>Priorities done</dt><dd class="num">${prs.filter((p) => p.done).length}<small>/${prs.length}</small></dd></div>
        </dl>
        ${legend}
        ${monthGrid(key, doc.journal.days)}
        <p class="muted small">Tap a day to open it.</p>
      </aside>
    </div>`;
}

/* ---------- page ---------- */
export function render(doc) {
  const ed = editing();
  const main = $('main .wrap');
  const head = `
    <div class="page-title">
      <div>
        <h1>Journal</h1>
        <p>A few minutes a day, a short look back each month. The days roll up into the months, the months into the <a href="/quarters">quarters</a>.</p>
      </div>
    </div>`;

  if (!doc.journal) {
    main.innerHTML = `${head}<div class="empty-state"><h2>This journal is private</h2><p>Only its owner can read it. If that's you, sign in to open it.</p><button class="btn primary" type="button" id="sign-in">Sign in</button></div>`;
    $('#sign-in').addEventListener('click', openUnlock);
    return;
  }

  main.innerHTML = `${head}
    <div class="seg view-switch" role="tablist" aria-label="Journal view">
      <button type="button" role="tab" data-tab="day" aria-selected="${view.tab === 'day'}" aria-pressed="${view.tab === 'day'}">Daily</button>
      <button type="button" role="tab" data-tab="month" aria-selected="${view.tab === 'month'}" aria-pressed="${view.tab === 'month'}">Monthly</button>
    </div>
    ${view.tab === 'day' ? dayView(doc, ed) : monthView(doc, ed)}
    ${ed ? `X` : ''}`;

  $$('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    view.tab = b.dataset.tab;
    if (view.tab === 'month') view.month = view.day.slice(0, 7);
    setUrl(); render(state.doc);
  }));
  $$('[data-day]').forEach((b) => b.addEventListener('click', () => {
    view.tab = 'day'; view.day = b.dataset.day; setUrl(); render(state.doc);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('[data-month]').forEach((b) => b.addEventListener('click', () => { view.tab = 'month'; view.month = b.dataset.month; setUrl(); render(state.doc); }));
  $$('[data-shift]').forEach((b) => b.addEventListener('click', () => { view.day = shiftDay(view.day, Number(b.dataset.shift)); setUrl(); render(state.doc); }));
  $$('[data-year]').forEach((b) => b.addEventListener('click', () => { view.month = shiftMonth(view.month, 12 * Number(b.dataset.year)); setUrl(); render(state.doc); }));
  $('#go-today')?.addEventListener('click', () => { view.day = today(); setUrl(); render(state.doc); });
  $('#jump')?.addEventListener('change', (e) => { if (e.target.value) { view.day = e.target.value; setUrl(); render(state.doc); } });
  $('#j-public')?.addEventListener('change', (e) => change((d) => { d.meta.journalPublic = e.target.checked; }, { render: false, message: e.target.checked ? 'Your journal is now visible on the shared link' : 'Your journal is private again' }));

  if (!ed) return;

  if (view.tab === 'day') {
    const date = view.day;
    bindChoice($('#mood'), (d, v) => dayEdit(d, date, (e) => { e.mood = v ? Number(v) : null; }), { allowNone: true });
    bindRatings($('.entry'), (d, _f, v) => dayEdit(d, date, (e) => { e.energy = v; }));
    bindField($('#j-grat'), (d, v) => dayEdit(d, date, (e) => { e.gratitude = v; }));
    bindField($('#j-notes'), (d, v) => dayEdit(d, date, (e) => { e.notes = v; }));
    const ensure = (e, i) => { while (e.priorities.length <= i) e.priorities.push({ id: uid('p'), text: '', done: false }); return e.priorities[i]; };
    $$('[data-pr]').forEach((el) => bindField(el, (d, v) => dayEdit(d, date, (e) => { ensure(e, Number(el.dataset.pr)).text = v; })));
    $$('[data-pr-done]').forEach((cb) => cb.addEventListener('change', () => {
      $(`[data-pr="${cb.dataset.prDone}"]`).classList.toggle('done-text', cb.checked);
      change((d) => dayEdit(d, date, (e) => { ensure(e, Number(cb.dataset.prDone)).done = cb.checked; }), { render: false });
    }));
  } else {
    const key = view.month;
    $$('[data-mk]').forEach((el) => bindField(el, (d, v) => monthEdit(d, key, (m) => { m[el.dataset.mk] = v; })));
    bindRatings($('.month-review'), (d, _f, v) => monthEdit(d, key, (m) => { m.rating = v; }));
  }
}

import { $, esc, fmtDate, daysUntil, goalProgress, latestRating, modal, save, editing, today, QUARTERS, currentQuarter, MOODS } from './core.js';

function themeHtml(theme) {
  const m = theme.match(/^(Year of )(.+)$/i);
  return m ? `${esc(m[1])}<span class="stamp">${esc(m[2])}</span>` : esc(theme);
}

function dueLabel(iso) {
  const n = daysUntil(iso);
  if (n < 0) return `${Math.abs(n)} days overdue`;
  if (n === 0) return 'Due today';
  if (n === 1) return 'Due tomorrow';
  return fmtDate(iso);
}

function journalPrompt(doc) {
  if (!doc.journal || !editing()) return '';
  const e = doc.journal.days[today()];
  return `<a class="journal-prompt" href="/journal">
    <span><strong>${e ? 'Today\'s journal is started' : 'Write today\'s journal'}</strong>
    <span class="muted">${e ? `${e.mood ? `Feeling ${MOODS[e.mood - 1].toLowerCase()}. ` : ''}Add to it any time today.` : 'Mood, energy, your top three and a few lines. About three minutes.'}</span></span>
    <span class="btn primary" aria-hidden="true">${e ? 'Open' : 'Start'}</span>
  </a>`;
}

export function render(doc) {
  const { goals, areas, meta } = doc;
  const done = goals.filter((g) => g.status === 'Done').length;
  const avg = goals.length ? goals.reduce((s, g) => s + goalProgress(g), 0) / goals.length : 0;
  const count = (st) => goals.filter((g) => st.includes(g.status)).length;
  const upcoming = goals.filter((g) => g.due && g.status !== 'Done').sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  const rated = areas.filter((a) => a.ratingStart || a.ratingEnd || latestRating(a));

  const pct = (n) => `${((n - 1) / 9) * 100}%`;
  const rows = areas.map((a) => {
    const now = a.ratingStart;
    const later = a.ratingEnd ?? latestRating(a);
    const lo = Math.min(now ?? later ?? 0, later ?? now ?? 0);
    const hi = Math.max(now ?? 0, later ?? 0);
    const desc = `${a.name}: ${now ? `${now} at the start` : 'not rated at the start'}${later ? `, ${later} latest` : ''}`;
    return `<a class="bal-row" href="/area?id=${encodeURIComponent(a.id)}" aria-label="${esc(desc)}">
      <span class="name">${esc(a.name)}</span>
      <span class="track" aria-hidden="true">
        <span class="ticks">${'<span></span>'.repeat(9)}</span>
        ${now && later ? `<span class="span" style="left:${pct(lo)};width:calc(${pct(hi)} - ${pct(lo)})"></span>` : ''}
        ${now ? `<span class="dot start" style="left:${pct(now)}"></span>` : ''}
        ${later ? `<span class="dot end" style="left:${pct(later)}"></span>` : ''}
      </span>
      <span class="score num" aria-hidden="true">${now ?? '–'} → ${later ?? '–'}</span>
    </a>`;
  }).join('');

  $('main .wrap').innerHTML = `
    <section class="hero">
      <div>
        <div class="year" aria-hidden="true">${meta.year}</div>
        <h1>${themeHtml(meta.theme)}</h1>
        <p class="lede">Twelve areas of life rated now and again in December, and ${goals.length} ${goals.length === 1 ? 'exploit' : 'exploits'} that take my physiotherapy career across borders.</p>
        <button class="btn quiet edit-only" id="edit-theme" type="button" style="margin-top:16px">Change the theme or your name</button>
      </div>
      <figure class="contact-sheet">
        <img class="main" src="/img/portrait-suit.webp" width="800" height="1000" alt="${esc(meta.owner)} in a dark suit and tie">
        <img src="/img/portrait-passport.webp" width="800" height="1000" alt="${esc(meta.owner)}, passport photo">
        <img src="/img/portrait-arms.webp" width="800" height="1000" alt="${esc(meta.owner)} with arms folded">
        <figcaption><span>${esc(meta.owner.toUpperCase())}</span><span>${meta.year}</span></figcaption>
      </figure>
    </section>

    <section class="section" aria-labelledby="standing-h">
      <div class="section-head"><h2 id="standing-h">Where the year stands</h2><a href="/goals">All exploits</a></div>
      <div class="standing">
        <div class="tally">
          <div class="big num">${done}<small>/${goals.length}</small></div>
          <p class="big-label">exploits done</p>
          <p>The bar shows overall progress across every exploit, counting finished steps.</p>
          <div class="meter" role="progressbar" aria-label="Overall progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(avg * 100)}"><span style="width:${avg * 100}%"></span></div>
          <dl>
            <dt>In progress</dt><dd>${count(['In progress'])}</dd>
            <dt>Submitted or waiting to hear</dt><dd>${count(['Submitted', 'Waiting'])}</dd>
            <dt>Not started</dt><dd>${count(['Not started'])}</dd>
          </dl>
        </div>
        <div class="upcoming">
          <h3>Coming up</h3>
          ${upcoming.length ? `<ol>${upcoming.map((g) => `
            <li>
              <span class="when">${dueLabel(g.due)}</span>
              <a href="/goals#${esc(g.id)}">${esc(g.title)}</a>
              <span class="status" data-s="${esc(g.status)}">${esc(g.status)}</span>
            </li>`).join('')}</ol>`
            : `<p class="muted">Nothing has a due date yet. Give each exploit a target date on the <a href="/goals">Exploits</a> page and the next five show up here.</p>`}
        </div>
      </div>
    </section>

    ${journalPrompt(doc)}

    <section class="section" aria-labelledby="quarters-h">
      <div class="section-head"><h2 id="quarters-h">The year in quarters</h2><a href="/quarters">Plan the quarters</a></div>
      <ol class="q-strip">${QUARTERS.map((m) => {
        const q = doc.quarters.find((x) => x.id === m.id);
        const total = q.objectives.length;
        const done = q.objectives.filter((o) => o.done).length;
        return `<li${m.id === currentQuarter() ? ' class="is-now"' : ''}><a href="/quarters?q=${m.id}">
          <span class="q-name">${m.id}${m.id === currentQuarter() ? '<span class="q-now">now</span>' : ''}</span>
          <span class="q-range">${m.label}</span>
          <span class="q-focus">${q.focus ? esc(q.focus.length > 90 ? q.focus.slice(0, 88) + '…' : q.focus) : '<span class="muted">No focus yet</span>'}</span>
          <span class="q-meter" aria-hidden="true"><span style="width:${total ? (done / total) * 100 : 0}%"></span></span>
          <span class="q-stat num">${total ? `${done} of ${total} objectives` : 'No objectives yet'}</span>
        </a></li>`;
      }).join('')}</ol>
    </section>

    <section class="section" aria-labelledby="balance-h">
      <div class="section-head"><h2 id="balance-h">Balance across life areas</h2><a href="/areas">Open the full table</a></div>
      <div class="balance">
        ${rated.length ? `
          <div class="legend"><span><i class="k-start"></i>Rating at the start of 2027</span><span><i class="k-end"></i>Latest check-in or end-of-year rating</span></div>
          ${rows}
          <div class="scale" aria-hidden="true"><span></span><div><span>1</span><span>5</span><span>10</span></div><span></span></div>`
          : `<div class="empty-state" style="padding:24px 0"><h2>No ratings yet</h2><p>Rate each area from 1 to 10 and this chart shows where the year started and where it is heading.</p><a class="btn primary" href="/areas">Rate the life areas</a></div>`}
      </div>
    </section>`;

  $('#edit-theme')?.addEventListener('click', () => {
    modal({
      title: 'Theme for the year',
      fields: `<div class="field"><label for="f-theme">Theme</label><input id="f-theme" name="theme" type="text" required value="${esc(meta.theme)}"><p class="hint">Start it with “Year of” to get the stamp on the words that follow.</p><p class="field-error" data-error-for="theme" hidden>Give the year a theme.</p></div>
        <div class="field"><label for="f-owner">Your name</label><input id="f-owner" name="owner" type="text" autocomplete="name" value="${esc(meta.owner)}"></div>`,
      onSubmit: (fd) => save((d) => { d.meta.theme = fd.get('theme').trim(); d.meta.owner = fd.get('owner').trim(); }),
    });
  });
}

"""Generates the static HTML shells in public/. Run: python3 build_pages.py
(Only needed if you change the shared header/footer; the output is committed.)"""
from pathlib import Path

PAGES = [
    ("index", "Overview", "/", "2027 — Year of International Exploits", "home"),
    ("areas", "Life areas", "/areas", "Life areas · 2027 goals", "areas"),
    ("area", None, None, "Life area · 2027 goals", "area"),
    ("goals", "Exploits", "/goals", "Exploits · 2027 goals", "goals"),
    ("quarters", "Quarters", "/quarters", "Quarters · 2027 goals", "quarters"),
    ("journal", "Journal", "/journal", "Journal · 2027 goals", "journal"),
]
NAV = [(p[1], p[2], p[0]) for p in PAGES if p[1]]

def nav(current):
    cur = "areas" if current == "area" else current
    return "\n".join(
        f'        <a href="{href}"{" aria-current=\"page\"" if key == cur else ""}>{label}</a>'
        for label, href, key in NAV
    )

def page(key, title, script, body=None):
    main = body or '<p class="loading">Loading…</p>'
    js = f'<script type="module">import {{ boot }} from "/assets/core.js"; import {{ render }} from "/assets/{script}.js"; boot(render);</script>' if script else ""
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="Princewill Onyekah's 2027 goals: twelve life areas and the international registrations that make up the Year of International Exploits.">
  <meta name="theme-color" content="#13212E">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="Twelve life areas, one year, and the plan to practise physiotherapy abroad.">
  <meta property="og:image" content="/img/og.png">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
  <link rel="preload" href="/fonts/gloock.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/public-sans-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/site.css">
</head>
<body>
  <header class="site-head">
    <div class="wrap">
      <a class="brand" href="/"><span id="brand-name">Princewill Onyekah</span> <b>2027</b></a>
      <nav class="nav" aria-label="Main">
{nav(key)}
      </nav>
      <div class="head-actions">
        <button class="btn on-dark" id="share-btn" type="button" aria-label="Share a read-only link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v13"/><path d="m7 8 5-5 5 5"/></svg><span class="label-long">Share</span>
        </button>
        <button class="btn on-dark" id="edit-toggle" type="button" aria-label="Unlock editing">Edit</button>
      </div>
    </div>
  </header>
  <div class="edit-bar edit-only" role="region" aria-label="Editing">
    <div class="wrap"><span><strong>You are editing.</strong> Tap or type to change anything. Visitors see your changes on the shared link.</span><span class="save-state" id="save-state" data-state="ok" role="status" aria-live="polite">All changes saved</span></div>
  </div>
  <main id="main">
    <div class="wrap">
      {main}
    </div>
  </main>
  <footer class="site-foot">
    <div class="wrap">
      <span id="updated-at">2027 goals</span>
      <div class="tools">
        <button class="btn quiet" id="export-btn" type="button">Download backup (JSON)</button>
        <button class="btn quiet edit-only" id="import-btn" type="button">Restore from backup</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
      </div>
    </div>
  </footer>
  {js}
</body>
</html>
"""

out = Path("public")
for key, _label, _href, title, script in PAGES:
    (out / f"{key}.html").write_text(page(key, title, script))

lost = """<div class="lost">
        <div class="year">404</div>
        <h1>This page isn't on the itinerary</h1>
        <p>The link may be old, or the address has a typo. Everything for 2027 is one step away.</p>
        <a class="btn primary" href="/">Go to the overview</a>
        <a class="btn quiet" href="/goals">See the exploits</a>
      </div>"""
(out / "404.html").write_text(page("none", "Page not found · 2027 goals", "lost", lost))
print("ok")

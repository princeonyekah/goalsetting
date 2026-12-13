# 2027 Goals — Year of International Exploits

A small multipage site for tracking 2027: twelve life areas (rating, current reality, vision, priority, December rating, monthly check-ins) and the "exploits" (HCPC, CORU, PBNZ, AHPRA, IELTS, Spain, Health Match BC, plus anything you add) with steps, dates, notes and links.

- **Anyone with the link** sees a read-only view.
- **You** press **Edit**, enter your password once (it remembers this device), and change things where they are: tap a rating, type in a box, tick a step. Everything saves by itself; the green bar shows "All changes saved".
- **The database is one JSON file.** On Vercel it lives in Vercel Blob (Vercel's file storage). Each save writes a new copy and the last 10 are kept as automatic backups. The footer has **Download backup (JSON)**, and **Restore from backup** when editing.

## Deploy on Vercel (about 5 minutes)

1. Put this folder in a GitHub repository (or run `npx vercel` inside it).
2. In Vercel: **Add New → Project**, import the repo. Leave the framework as **Other**; no build command is needed.
3. Before or after the first deploy, open the project's **Settings → Environment Variables** and add  
   `ADMIN_PASSWORD` = a password only you know.
4. Open the project's **Storage** tab → **Create → Blob** → connect it to this project. This adds `BLOB_READ_WRITE_TOKEN` automatically.
5. **Redeploy** (Deployments → ⋯ → Redeploy) so both settings take effect.
6. Open your `.vercel.app` link, press **Edit**, enter the password. The first save copies the starting data from `data/goals.json` into Blob storage.

Why Blob and not just `data/goals.json`? Vercel's servers can't save changes to files in your project; anything written there disappears. Blob keeps the same JSON file permanently. `data/goals.json` is the starting data only.

## How to edit (once deployed)
| To… | Do this |
|---|---|
| Rate an area | **Life areas** → Edit → tap a number. Tap it again to clear. |
| Write current reality / vision | Tap the area's name, type in the boxes. |
| Add a monthly check-in | On the area's page: tap a number, add a note, **Add check-in**. |
| Add an exploit | **Exploits** → type it in **Add an exploit** → Enter, then type its steps (Enter after each). |
| Change status, date, link, notes | Open the exploit and change it. |
| Tick off a step | Tap its checkbox. |
| Change the theme or your name | **Overview** → Edit → **Change the theme or your name**. |
| Set a quarter's focus and objectives | **Quarters** → pick Q1–Q4 → type the focus, add objectives (Enter after each), tick them off. |
| Review a quarter | Same page, **End-of-quarter review**: rating, what went well, what to change. |
| Write today's journal | **Journal** → **Daily**: tap a mood, an energy number, fill your top three, a few lines. Arrows or the calendar move between days. |
| Write the monthly reflection | **Journal** → **Monthly**: intention at the start, review at the end. The right side totals your daily entries. |
| Share the journal | Off by default. Tick **Let people with the shared link read my journal** at the bottom of the Journal page. |
| Stop editing | **Done editing**. |

## Updating the code later
Your goals live in Vercel Blob storage, not in these files, so replacing files never touches your data.
1. In GitHub, open the `goals2027` folder → **Add file → Upload files**.
2. Drag in the contents of the new `goals2027` folder (all files and folders). Same-named files are replaced.
3. **Commit changes**. Vercel redeploys by itself in about a minute.

## Run it on your computer

```
npm install
npm run dev        # http://localhost:3000 — password is "local"
```
Locally, saves go straight into `data/goals.json`.

## Files

| Path | What it is |
|---|---|
| `public/index.html` | Overview: theme, progress, what's coming up, balance chart |
| `public/areas.html` | The life-areas table |
| `public/area.html?id=…` | One area: reality, vision, ratings, check-ins, linked exploits |
| `public/goals.html` | Exploits with filters, steps, notes, links |
| `public/quarters.html` | Q1 to Q4: focus, objectives, exploits due, review |
| `public/journal.html` | Daily entries, monthly reflections, year calendar |
| `api/data.js` | The API: read (public), save (password), validation |
| `lib/store.js` | JSON storage in Vercel Blob, or on disk locally |
| `lib/seed.js` | Starting data, used until the first save |
| `data/goals.json` | Local copy of the data when running on your computer |
| `build_pages.py` | Regenerates the shared header/footer in the HTML pages (only if you change them) |

## Design notes
- Quality line: reads like a well-kept passport and a clinician's chart — calm, exact, quick to update one-handed on a phone.
- Fonts: Gloock (headings: the high-contrast serif of official documents), Public Sans (body: a plain government-issue sans, very readable), IBM Plex Mono (dates, ratings, status stamps). All self-hosted.
- Contrast (WCAG AA, calculated): text #13212E on #F3F6F8 15.1:1 · muted #4B5966 6.6:1 · accent #0E5E59 7.0:1 · white on accent 7.6:1 · stamp ink #2B4A9B 7.6:1 · danger #A8261F 6.5:1 · form borders #7D8B98 on white 3.5:1.

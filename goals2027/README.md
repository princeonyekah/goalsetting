# 2027 Goals — Year of International Exploits

A small multipage site for tracking 2027: twelve life areas (rating, current reality, vision, priority, December rating, monthly check-ins) and the "exploits" (HCPC, CORU, PBNZ, AHPRA, IELTS, Spain, Health Match BC, plus anything you add) with steps, dates, notes and links.

- **Anyone with the link** sees a read-only view.
- **You** press **Edit**, enter your password, and can add, change or delete anything. Changes save straight away.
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
| `api/data.js` | The API: read (public), save (password), validation |
| `lib/store.js` | JSON storage in Vercel Blob, or on disk locally |
| `data/goals.json` | Starting data |
| `build_pages.py` | Regenerates the shared header/footer in the HTML pages (only if you change them) |

## Design notes
- Quality line: reads like a well-kept passport and a clinician's chart — calm, exact, quick to update one-handed on a phone.
- Fonts: Gloock (headings: the high-contrast serif of official documents), Public Sans (body: a plain government-issue sans, very readable), IBM Plex Mono (dates, ratings, status stamps). All self-hosted.
- Contrast (WCAG AA, calculated): text #13212E on #F3F6F8 15.1:1 · muted #4B5966 6.6:1 · accent #0E5E59 7.0:1 · white on accent 7.6:1 · stamp ink #2B4A9B 7.6:1 · danger #A8261F 6.5:1 · form borders #7D8B98 on white 3.5:1.

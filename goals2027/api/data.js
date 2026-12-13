import { timingSafeEqual } from 'node:crypto';
import { readDb, writeDb } from '../lib/store.js';

const STATUSES = ['Not started', 'In progress', 'Submitted', 'Waiting', 'Done', 'Paused'];
const PRIORITIES = ['', 'High', 'Medium', 'Low'];
const MAX_BYTES = 900_000;

const str = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const rating = (v) => {
  const n = Number(v);
  return v === null || v === '' || v === undefined || !Number.isFinite(n) ? null : Math.min(10, Math.max(1, Math.round(n)));
};
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
const id = (v) => str(v, 80).replace(/[^a-zA-Z0-9_-]/g, '') || `id-${Math.random().toString(36).slice(2, 10)}`;
const url = (v) => {
  const s = str(v, 500).trim();
  return /^https?:\/\//i.test(s) ? s : '';
};

function clean(doc) {
  const areas = (Array.isArray(doc.areas) ? doc.areas : []).slice(0, 40).map((a) => ({
    id: id(a.id),
    name: str(a.name, 120) || 'Untitled area',
    ratingStart: rating(a.ratingStart),
    ratingEnd: rating(a.ratingEnd),
    currentReality: str(a.currentReality),
    vision: str(a.vision),
    priority: PRIORITIES.includes(a.priority) ? a.priority : '',
    checkins: (Array.isArray(a.checkins) ? a.checkins : []).slice(0, 200).map((c) => ({
      id: id(c.id),
      date: date(c.date),
      rating: rating(c.rating),
      note: str(c.note, 2000),
    })),
  }));
  const areaIds = new Set(areas.map((a) => a.id));
  const goals = (Array.isArray(doc.goals) ? doc.goals : []).slice(0, 300).map((g) => ({
    id: id(g.id),
    title: str(g.title, 200) || 'Untitled goal',
    areaId: areaIds.has(g.areaId) ? g.areaId : '',
    status: STATUSES.includes(g.status) ? g.status : 'Not started',
    due: date(g.due),
    link: url(g.link),
    notes: str(g.notes, 6000),
    steps: (Array.isArray(g.steps) ? g.steps : []).slice(0, 100).map((s) => ({
      id: id(s.id),
      text: str(s.text, 300),
      done: Boolean(s.done),
    })),
  }));
  const m = doc.meta || {};
  return {
    meta: {
      year: 2027,
      theme: str(m.theme, 120) || 'Year of International Exploits',
      owner: str(m.owner, 80) || 'Princewill Onyekah',
      revision: Number(m.revision) || 0,
      updatedAt: new Date().toISOString(),
    },
    areas,
    goals,
  };
}

function keyMatches(given) {
  const expected = process.env.ADMIN_PASSWORD || (process.env.VERCEL ? '' : 'local');
  if (!expected || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      return res.status(200).json(await readDb());
    }

    if (req.method === 'POST' && req.query?.check === '1') {
      return keyMatches(req.headers['x-edit-key'])
        ? res.status(204).end()
        : res.status(401).json({ error: 'That password is not right.' });
    }

    if (req.method === 'PUT') {
      if (!keyMatches(req.headers['x-edit-key'])) {
        return res.status(401).json({ error: 'Editing is locked. Unlock it with your password.' });
      }
      const incoming = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!incoming || JSON.stringify(incoming).length > MAX_BYTES) {
        return res.status(400).json({ error: 'The data is missing or too large.' });
      }
      const current = await readDb();
      const currentRev = Number(current.meta?.revision) || 0;
      if (Number(incoming.meta?.revision) !== currentRev) {
        return res.status(409).json({
          error: 'This was changed on another device. Reload to get the latest version, then make your edit again.',
        });
      }
      const next = clean(incoming);
      next.meta.revision = currentRev + 1;
      await writeDb(next);
      return res.status(200).json(next);
    }

    res.setHeader('Allow', 'GET, PUT, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Something went wrong on the server.' });
  }
}

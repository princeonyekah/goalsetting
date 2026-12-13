// JSON document store.
// On Vercel: the whole database is one JSON file in Vercel Blob. Every save writes a
// new, uniquely named file (so nobody ever reads a stale cached copy) and the last
// few versions are kept as automatic backups.
// Locally (no BLOB_READ_WRITE_TOKEN): reads and writes data/goals.json on disk.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const PREFIX = 'goals-2027/db-';
const KEEP_VERSIONS = 10;
import SEED from './seed.js';

const LOCAL_PATH = path.join(process.cwd(), 'data', 'goals.json');

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

async function seed() {
  // Locally, data/goals.json holds your saved edits; on Vercel the bundled seed is used.
  if (!process.env.VERCEL) {
    try { return JSON.parse(await readFile(LOCAL_PATH, 'utf8')); } catch {}
  }
  return structuredClone(SEED);
}

async function blobVersions() {
  const { list } = await import('@vercel/blob');
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: PREFIX, cursor, limit: 100 });
    out.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}

export const emptyQuarters = () => ['Q1', 'Q2', 'Q3', 'Q4'].map((id) => ({ id, focus: '', objectives: [], wins: '', lessons: '', rating: null }));

function migrate(doc) {
  if (doc?.meta && (!doc.meta.owner || doc.meta.owner === 'Onyeka')) doc.meta.owner = 'Princewill Onyekah';
  if (!Array.isArray(doc.quarters) || doc.quarters.length !== 4) doc.quarters = emptyQuarters();
  if (!doc.journal || typeof doc.journal !== 'object') doc.journal = { days: {}, months: {} };
  doc.journal.days ||= {};
  doc.journal.months ||= {};
  if (typeof doc.meta.journalPublic !== 'boolean') doc.meta.journalPublic = false;
  return doc;
}

export async function readDb() {
  if (!useBlob()) return migrate(await seed());
  const versions = await blobVersions();
  if (!versions.length) return migrate(await seed());
  const res = await fetch(versions[0].url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Could not read data (${res.status})`);
  return migrate(await res.json());
}

export async function writeDb(doc) {
  const body = JSON.stringify(doc, null, 2);
  if (!useBlob()) {
    if (process.env.VERCEL) {
      throw new Error('Storage is not connected. Add a Vercel Blob store to this project, then redeploy.');
    }
    await writeFile(LOCAL_PATH, body + '\n');
    return;
  }
  const { put, del } = await import('@vercel/blob');
  await put(`${PREFIX}${Date.now()}.json`, body, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/json',
  });
  const versions = await blobVersions();
  const old = versions.slice(KEEP_VERSIONS).map((b) => b.url);
  if (old.length) await del(old);
}

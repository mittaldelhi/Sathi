import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const hosted = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
let ready;
async function connect() {
  let url = process.env.TURSO_DATABASE_URL;
  if (hosted && (!/^libsql:\/\/|^https:\/\//.test(url || '') || !process.env.TURSO_AUTH_TOKEN)) {
    throw Error('Hosted database is not configured');
  }
  if (!url) {
    mkdirSync('.local', { recursive: true });
    const filename = process.env.SAATH_DB || '.local/saath.sqlite';
    url = filename === ':memory:' ? 'file::memory:?cache=shared' : pathToFileURL(resolve(filename)).href;
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  await client.batch([
    'CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY,email TEXT UNIQUE,secret TEXT,data TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,member TEXT NOT NULL,expires INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS sessions_member ON sessions(member)',
    'CREATE TABLE IF NOT EXISTS email_challenges (email TEXT,purpose TEXT,digest TEXT NOT NULL,expires INTEGER NOT NULL, PRIMARY KEY(email,purpose))',
    'CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, uses INTEGER NOT NULL, expires INTEGER NOT NULL)'
  ], 'write');
  return client;
}
export function database() {
  return ready ??= connect().catch(err => { ready = undefined; throw err; });
}
export async function one(db, sql, ...args) {
  return (await db.execute({ sql, args })).rows[0];
}
export function run(db, sql, ...args) { return db.execute({ sql, args }); }
export async function transaction(client, fn, mode='write') {
  const tx = await client.transaction(mode);
  try { const value = await fn(tx); await tx.commit(); return value; }
  finally { tx.close(); }
}

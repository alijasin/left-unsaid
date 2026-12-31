import { Pool } from 'pg';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CommunityError } from './community-validation.js';
import {seedEditorial} from './editorial-seed.js';

let pool, ready;
export function communityConfigured() { return Boolean(process.env.DATABASE_URL); }
function getPool() {
  if (!communityConfigured()) throw new CommunityError('Community annotations are not connected yet. Please try again later.', 503);
  if (!pool) pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 20000, connectionTimeoutMillis: 10000, statement_timeout: 10000, idle_in_transaction_session_timeout: 15000 });
  return pool;
}
async function initialize() {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(717031102)");
    await client.query(await readFile(path.join(process.cwd(), 'db/002-community.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/003-community-trust.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/004-reader-library.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/005-play-library.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/006-reading-progress.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/007-site-activity.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/008-public-profiles.sql'), 'utf8'));
    const gifMigration = await client.query("SELECT 1 FROM pg_constraint WHERE conrelid='community_annotations'::regclass AND conname='community_annotations_content_check'");
    if (!gifMigration.rowCount) await client.query(await readFile(path.join(process.cwd(), 'db/009-comment-gifs.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/010-traffic-dimensions.sql'), 'utf8'));
    await client.query(await readFile(path.join(process.cwd(), 'db/011-editorial-voting.sql'), 'utf8'));
    await seedEditorial(client);
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
export async function withCommunityDatabase(work) {
  if (!ready) ready = initialize().catch(error => { ready = null; throw error; });
  await ready;
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

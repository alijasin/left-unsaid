import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { preprocessPhysician } from '../lib/bibliomania-source.mjs';
import { sourceText } from '../lib/world-parser.mjs';

const snapshot = JSON.parse(fs.readFileSync('sources/world/physician-bibliomania.snapshot.json', 'utf8'));
const words = html => sourceText(html).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

test('the Physician adapter preserves every retained source word across pagination', () => {
  const original = snapshot.acts.flatMap(act => act.pages.map(page => page.html)).join('\n');
  const prepared = preprocessPhysician(snapshot).replace(/<h2>ACT [IV]+<\/h2>/g, '');
  assert.equal(words(prepared), words(original));
  assert.equal((prepared.match(/<h3>/g) || []).length, 26);
  assert.match(snapshot.policy, /public domain and free to read, quote, print and use/);
  assert.ok(!/class=(?:nav|side|foot)/.test(prepared));
});

test('an incomplete or reordered source cannot silently become a complete Physician edition', () => {
  const missing = structuredClone(snapshot);
  missing.acts[1].pages.pop();
  assert.throws(() => preprocessPhysician(missing), /Incomplete/);
  const swapped = structuredClone(snapshot);
  [swapped.acts[0].pages[0], swapped.acts[0].pages[1]] = [swapped.acts[0].pages[1], swapped.acts[0].pages[0]];
  assert.throws(() => preprocessPhysician(swapped), /Invalid/);
});

import fs from 'node:fs';
import path from 'node:path';
import { catalogue } from '../catalogue.mjs';
export const DEFAULT_PLAY = 'the-merchant-of-venice';
const cache = new Map();
export function getPlayMeta(slug = DEFAULT_PLAY) { return catalogue.find(play => play.slug === slug); }
export function getPlay(slug = DEFAULT_PLAY) {
  if (!getPlayMeta(slug)) return null;
  if (!cache.has(slug)) cache.set(slug, JSON.parse(fs.readFileSync(path.join(process.cwd(),'public','plays',`${slug}.json`),'utf8')));
  return cache.get(slug);
}

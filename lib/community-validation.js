import { getPlay, DEFAULT_PLAY } from './play-catalogue.js';
import {readGifSelection} from './comment-gifs.js';

export class CommunityError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function requirePlay(slug = DEFAULT_PLAY) {
  const play = getPlay(slug);
  if (!play) throw new CommunityError('Choose a valid play.');
  return play;
}
export function requireScene(id, slug = DEFAULT_PLAY) {
  const scene = requirePlay(slug).scenes.find(scene => scene.id === id);
  if (!scene) throw new CommunityError('Choose a valid scene.');
  return scene;
}
export function plainText(value, min, max, label) {
  if (typeof value !== 'string') throw new CommunityError(`${label} is required.`);
  const text = value.trim();
  if (text.length < min || text.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text)) {
    throw new CommunityError(`${label} must be ${min}–${max} characters, without control characters.`);
  }
  return text;
}
export function validateAnchor(input) {
  const play = requirePlay(input.play);
  const scene = requireScene(input.scene, play.slug);
  const { block, start, end } = input;
  if (!Number.isInteger(block) || !Number.isInteger(start) || !Number.isInteger(end)) throw new CommunityError('Select a passage first.');
  const passage = scene.blocks[block];
  if (!passage || passage.type === 'stage' || start < 0 || end <= start || end > passage.text.length || end - start > 1200) {
    throw new CommunityError('Select 1–1,200 characters within one speech.');
  }
  const quote = passage.text.slice(start, end);
  if (!quote.trim()) throw new CommunityError('Select some words to annotate.');
  return { play: play.slug, scene: scene.id, block, start, end, quote };
}
export function validateAnnotation(input) {
  const gif = validateGifSelection(input.gifToken);
  return { ...validateAnchor(input), body: validateAnnotationBody(input.body,gif), gif };
}
export function validateGifSelection(token) {
  if (token === undefined || token === null) return token;
  const gif = readGifSelection(token);
  if (!gif) throw new CommunityError('Select the GIF again from KLIPY.');
  return gif;
}
export function validateAnnotationBody(body,gif) {
  return plainText(body ?? '',gif ? 0 : 5,3000,'Annotation');
}
export function validateVote(value) {
  if (![0, 1, -1].includes(value)) throw new CommunityError('Choose an upvote or downvote.');
  return value;
}
export const reportReasons = ['spam', 'abuse', 'incorrect', 'other'];
export function validateReport(input) {
  if (!reportReasons.includes(input.reason)) throw new CommunityError('Choose a report reason.');
  return { reason: input.reason, details: input.details ? plainText(input.details, 1, 500, 'Report details') : '' };
}
export function requireId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw new CommunityError('Annotation not found.', 404);
  return id;
}
export function isModerator(userId, env = process.env) {
  const allowlist = env.MARGIN_MODERATOR_USER_IDS ?? env.MODERATOR_USER_IDS ?? '';
  return Boolean(userId && allowlist.split(',').map(id => id.trim()).filter(Boolean).includes(userId));
}
export function hasModeratorRole(user) {
  return user?.privateMetadata?.marginNotesModerator === true;
}

import {klipyResult,readGifSelection} from '../lib/comment-gifs.js';
import {publicReader} from '../lib/public-reader.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { newDb } from 'pg-mem';
import { readLibrary, saveBookmark, listOwnAnnotations } from '../lib/reader-library.js';
import { validateAnnotation, validateAnnotationBody, validateAnchor, validateVote, validateReport, plainText, isModerator, hasModeratorRole } from '../lib/community-validation.js';
import { createAnnotation, listAnnotations, editAnnotation, deleteAnnotation, voteAnnotation, reportAnnotation, moderationQueue, pendingReportCount, moderateAnnotation, consumeLimit, annotationDTO, publicAnnotation, searchReaderNotes } from '../lib/community-store.js';

const publicProfileSchema = await readFile(new URL('../db/008-public-profiles.sql', import.meta.url), 'utf8');
const gifSchema = await readFile(new URL('../db/009-comment-gifs.sql', import.meta.url), 'utf8');
const schema = await readFile(new URL('../db/002-community.sql', import.meta.url), 'utf8');
const trustSchema = await readFile(new URL('../db/003-community-trust.sql', import.meta.url), 'utf8');
const playSchema = await readFile(new URL('../db/005-play-library.sql', import.meta.url), 'utf8');
const librarySchema = await readFile(new URL('../db/004-reader-library.sql', import.meta.url), 'utf8');
async function database(legacy = false) { const memory = newDb(); memory.public.registerFunction({ name: 'char_length', args: ['text'], returns: 'integer', implementation: text => [...text].length }); memory.public.none(schema); memory.public.none(gifSchema); memory.public.none(trustSchema); memory.public.none(librarySchema); memory.public.none(publicProfileSchema); if(!legacy)memory.public.none(playSchema); const { Client } = memory.adapters.createPg(); const db = new Client(); await db.connect(); await db.query('ALTER TABLE community_annotations ADD COLUMN source_note_id TEXT'); return db; }
const anchor = { scene: '1-1', block: 1, start: 0, end: 12, body: 'Antonio cannot explain the cause of his sadness.' };

test('interpretations accept five characters and reject shorter text',()=>{
 assert.equal(validateAnnotationBody('  Alas! ',null),'Alas!');
 assert.equal(validateAnnotationBody('  Alas!! ',null),'Alas!!');
 assert.throws(()=>validateAnnotationBody(' alas ',null),/5–3000/);
});

test('posting accepts the 25th annotation in ten minutes and the 150th in a day', async () => {
  const db = await database();
  try {
    await db.query(`INSERT INTO community_rate_limits(user_id,action,window_start,count) VALUES
      ('burst-reader','annotate',CURRENT_TIMESTAMP,24),
      ('daily-reader','annotate-day',CURRENT_TIMESTAMP,149)`);
    const input = validateAnnotation(anchor);
    for (const userId of ['burst-reader', 'daily-reader']) {
      await createAnnotation(db, userId, 'Reader', input);
      await assert.rejects(createAnnotation(db, userId, 'Reader', input), {status: 429});
    }
  } finally {
    await db.end();
  }
});

test('margin counts include every visible note at a shared anchor and update after moderation',async()=>{
 const db=await database();try{
  const input=validateAnnotation(anchor);
  await createAnnotation(db,'one','One',input);
  const other=await createAnnotation(db,'two','Two',input);
  const hidden=await createAnnotation(db,'three','Three',input);
  await moderateAnnotation(db,hidden.id,'mod','hide');
  assert.deepEqual((await listAnnotations(db,{scene:'1-1'})).anchors,[{block:1,start:0,end:12,count:2}]);
  await deleteAnnotation(db,other.id,'two');
  assert.equal((await listAnnotations(db,{scene:'1-1'})).anchors[0].count,1);
 }finally{await db.end();}
});

test('library migration preserves existing Merchant notes and bookmarks and can rerun',async()=>{
 const db=await database(true);try{
  const id='00000000-0000-4000-8000-000000000001',quote='In sooth I k';
  await db.query("INSERT INTO community_annotations(id,scene,block_index,start_offset,end_offset,quote,body,author_id,author_name) VALUES($1,'1-1',1,0,12,$2,'An existing annotation.','reader','Reader')",[id,quote]);
  await db.query("INSERT INTO reader_bookmarks(user_id,scene,block_index,start_offset,end_offset,quote) VALUES('reader','1-1',1,0,12,$1)",[quote]);
  await db.query(playSchema);await db.query(playSchema);
  const notes=await listAnnotations(db,{scene:'1-1',viewerId:'reader'});
  assert.equal(notes.annotations[0].id,id);assert.equal(notes.annotations[0].quote,quote);assert.equal(notes.annotations[0].play,'the-merchant-of-venice');
  const saved=await readLibrary(db,'reader');assert.equal(saved.bookmarks[0].quote,quote);assert.equal(saved.bookmarks[0].play,'the-merchant-of-venice');
 }finally{await db.end();}
});

test('identical scene and offset coordinates stay isolated between plays', async () => {
  const db=await database();
  try {
    const merchant=validateAnnotation(anchor);
    const hamlet=validateAnnotation({...anchor,play:'hamlet'});
    assert.notEqual(merchant.quote,hamlet.quote);
    const m=await createAnnotation(db,'author','Reader',merchant);
    const h=await createAnnotation(db,'author','Reader',hamlet);
    const first=await listAnnotations(db,{scene:'1-1',play:'the-merchant-of-venice',viewerId:'author'});
    const second=await listAnnotations(db,{scene:'1-1',play:'hamlet',viewerId:'author'});
    assert.deepEqual(first.annotations.map(n=>n.id),[m.id]);
    assert.deepEqual(second.annotations.map(n=>n.id),[h.id]);
    await saveBookmark(db,'author',merchant,true);await saveBookmark(db,'author',hamlet,true);
    let library=await readLibrary(db,'author');assert.equal(library.bookmarks.length,2);
    await saveBookmark(db,'author',hamlet,false);
    library=await readLibrary(db,'author');assert.equal(library.bookmarks.length,1);
    assert.equal(library.bookmarks[0].play,'the-merchant-of-venice');
    await db.query(playSchema); // cold starts can rerun the migration safely
    assert.equal((await readLibrary(db,'author')).bookmarks.length,1);
    assert.equal((await listOwnAnnotations(db,'author')).total,2);
    assert.throws(()=>validateAnchor({...anchor,play:'../../source'}),/valid play/);
  } finally {await db.end();}
});

test('my annotations are owner-scoped, include hidden notes and votes, and omit deleted notes', async () => {
  const db = await database();
  try {
    const first = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    const hidden = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    const deleted = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await createAnnotation(db, 'other', 'Other', validateAnnotation(anchor));
    await voteAnnotation(db, hidden.id, 'voter', 1);
    await moderateAnnotation(db, hidden.id, 'mod', 'hide');
    await deleteAnnotation(db, deleted.id, 'author');
    await db.query('UPDATE community_annotations SET created_at=$1 WHERE id=$2', [new Date('2026-11-01T12:00:00Z'), first.id]);
    await db.query('UPDATE community_annotations SET created_at=$1 WHERE id=$2', [new Date('2026-11-02T12:00:00Z'), hidden.id]);
    const result = await listOwnAnnotations(db, 'author');
    assert.equal(result.total, 2);
    assert.deepEqual(new Set(result.annotations.map(n => n.id)), new Set([first.id, hidden.id]));
    assert.equal(result.annotations[0].id, hidden.id);
    assert.ok(result.annotations.every(n => n.own && !('author_id' in n)));
    const note = result.annotations.find(n => n.id === hidden.id);
    assert.equal(note.status, 'hidden'); assert.equal(note.score, 1);
    assert.equal(note.sceneName, 'Act I · Scene 1');
    assert.equal((await listOwnAnnotations(db, 'other')).total, 1);
    assert.equal((await listOwnAnnotations(db, 'author', 1)).annotations[0].id, first.id);
    assert.equal((await listOwnAnnotations(db, 'author', 2)).annotations.length, 0);
  } finally { await db.end(); }
});

test('pending report count follows deduplication and review; unresolved reports come first', async () => {
  const db = await database();
  try {
    const open = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    const reviewed = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await reportAnnotation(db, open.id, 'one', { reason: 'spam', details: '' });
    await reportAnnotation(db, open.id, 'one', { reason: 'spam', details: '' });
    await reportAnnotation(db, open.id, 'two', { reason: 'incorrect', details: '' });
    await reportAnnotation(db, reviewed.id, 'one', { reason: 'spam', details: '' });
    await moderateAnnotation(db, reviewed.id, 'mod', 'dismiss');
    assert.equal(await pendingReportCount(db), 2);
    const queue = await moderationQueue(db);
    assert.deepEqual(queue.map(n => n.state), ['open', 'open', 'resolved']);
    await moderateAnnotation(db, open.id, 'mod', 'hide');
    assert.equal(await pendingReportCount(db), 0);
  } finally { await db.end(); }
});

test('bookmarks are private and idempotent; removal is scoped to the owner', async () => {
  const db = await database();
  try {
    const passage = validateAnchor(anchor);
    await saveBookmark(db, 'alice', passage, true);
    await saveBookmark(db, 'alice', passage, true);
    assert.equal((await readLibrary(db, 'alice')).bookmarks.length, 1);
    assert.equal((await readLibrary(db, 'bob')).bookmarks.length, 0);
    await saveBookmark(db, 'bob', passage, false);
    assert.equal((await readLibrary(db, 'alice')).bookmarks.length, 1);
    await saveBookmark(db, 'bob', passage, true);
    await saveBookmark(db, 'alice', passage, false);
    assert.equal((await readLibrary(db, 'alice')).bookmarks.length, 0);
    const library = await readLibrary(db, 'bob');
    assert.equal(library.bookmarks[0].quote, passage.quote);
    assert.equal(library.bookmarks[0].sceneName, 'Act I · Scene 1');
    assert.equal('userId' in library.bookmarks[0], false);
  } finally { await db.end(); }
});

test('helpful votes count current upvotes only on the author’s visible annotations', async () => {
  const db = await database();
  try {
    const note = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await voteAnnotation(db, note.id, 'voter', 1);
    await voteAnnotation(db, note.id, 'second', -1);
    assert.equal((await readLibrary(db, 'author')).helpfulVotes, 1);
    assert.equal((await readLibrary(db, 'voter')).helpfulVotes, 0);
    await voteAnnotation(db, note.id, 'voter', -1);
    assert.equal((await readLibrary(db, 'author')).helpfulVotes, 0);
    await voteAnnotation(db, note.id, 'voter', 1);
    await db.query("UPDATE community_annotations SET status='hidden' WHERE id=$1", [note.id]);
    assert.equal((await readLibrary(db, 'author')).helpfulVotes, 0);
    await db.query("UPDATE community_annotations SET status='visible' WHERE id=$1", [note.id]);
    assert.equal((await readLibrary(db, 'author')).helpfulVotes, 1);
    await deleteAnnotation(db, note.id, 'author');
    assert.equal((await readLibrary(db, 'author')).helpfulVotes, 0);
  } finally { await db.end(); }
});

test('anchors use the authoritative play text and reject invalid/cross-speech offsets', () => {
  const value = validateAnnotation({ ...anchor, quote: 'FORGED' });
  assert.equal(value.quote, 'In sooth I k');
  for (const input of [{ ...anchor, scene: '9-9' }, { ...anchor, block: 0 }, { ...anchor, start: -1 }, { ...anchor, end: 999999 }, { ...anchor, start: 1.2 }, { ...anchor, end: 0 }]) assert.throws(() => validateAnchor(input));
  assert.throws(() => validateAnnotation({ ...anchor, body: 'four' }));
  assert.throws(() => plainText('a'.repeat(3001), 10, 3000, 'Annotation'));
  assert.throws(() => plainText('has a null\0character', 10, 3000, 'Annotation'));
  assert.equal(validateAnnotation({ ...anchor, body: '<img src=x onerror=alert(1)>' }).body, '<img src=x onerror=alert(1)>'); // rendered as text, never HTML
});
test('votes/reports accept only supported values; moderator IDs match exactly', () => {
  for (const value of [-1, 0, 1]) assert.equal(validateVote(value), value);
  for (const value of [2, '1', true, null]) assert.throws(() => validateVote(value));
  assert.throws(() => validateReport({ reason: 'invented' }));
  assert.throws(() => validateReport({ reason: 'spam', details: 'x'.repeat(501) }));
  assert.equal(isModerator('user_1', { MODERATOR_USER_IDS: 'user_10,user_2' }), false);
  assert.equal(isModerator('user_1', { MODERATOR_USER_IDS: ' user_1 , user_2 ' }), true);
  assert.equal(isModerator(null, { MODERATOR_USER_IDS: '' }), false);
  assert.equal(isModerator('current', { MARGIN_MODERATOR_USER_IDS: 'current', MODERATOR_USER_IDS: 'outdated' }), true);
  assert.equal(isModerator('outdated', { MARGIN_MODERATOR_USER_IDS: 'current', MODERATOR_USER_IDS: 'outdated' }), false);
});
test('one vote per user can change direction or be removed; self-votes are rejected', async () => {
  const db = await database();
  try {
    const note = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await assert.rejects(voteAnnotation(db, note.id, 'author', 1), /own annotation/);
    await voteAnnotation(db, note.id, 'voter', 1); await voteAnnotation(db, note.id, 'voter', 1);
    assert.equal((await db.query('SELECT * FROM community_votes')).rows.length, 1);
    await voteAnnotation(db, note.id, 'voter', -1);
    assert.equal((await db.query('SELECT * FROM community_votes')).rows[0].value, -1);
    await voteAnnotation(db, note.id, 'voter', 0);
    assert.equal((await db.query('SELECT * FROM community_votes')).rows.length, 0);
  } finally { await db.end(); }
});
test('ownership is enforced, reports deduplicate, and hide/restore/dismiss preserve moderation state', async () => {
  const db = await database();
  try {
    const note = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await assert.rejects(editAnnotation(db, note.id, 'stranger', 'A completely different interpretation.'), /Only the author/);
    await assert.rejects(deleteAnnotation(db, note.id, 'stranger'), /Only the author/);
    await editAnnotation(db, note.id, 'author', 'An updated interpretation with textual evidence.');
    await reportAnnotation(db, note.id, 'reporter', { reason: 'incorrect', details: 'A different reading.' });
    await reportAnnotation(db, note.id, 'reporter', { reason: 'spam', details: '' });
    assert.equal((await db.query('SELECT * FROM community_reports')).rows.length, 1);
    await moderateAnnotation(db, note.id, 'moderator', 'hide');
    assert.equal((await db.query('SELECT status FROM community_annotations')).rows[0].status, 'hidden');
    assert.equal((await db.query('SELECT state FROM community_reports')).rows[0].state, 'resolved');
    await assert.rejects(voteAnnotation(db, note.id, 'voter', 1), /not found/);
    await moderateAnnotation(db, note.id, 'moderator', 'restore');
    assert.equal((await db.query('SELECT status FROM community_annotations')).rows[0].status, 'visible');
    await deleteAnnotation(db, note.id, 'author');
    assert.equal((await db.query('SELECT status FROM community_annotations')).rows[0].status, 'deleted');
    await assert.rejects(moderateAnnotation(db, note.id, 'moderator', 'restore'), /deleted by its author/);
    await moderateAnnotation(db, note.id, 'moderator', 'dismiss');
  } finally { await db.end(); }
});
test('database rate limits persist across requests and reset after the window', async () => {
  const db = await database();
  try {
    const now = new Date('2026-11-02T12:00:00Z');
    await consumeLimit(db, 'reader', 'vote', 2, 60, now);
    await consumeLimit(db, 'reader', 'vote', 2, 60, now);
    await assert.rejects(consumeLimit(db, 'reader', 'vote', 2, 60, now), error => error.status === 429);
    await consumeLimit(db, 'reader', 'vote', 2, 60, new Date(now.getTime() + 61000));
    assert.equal((await db.query('SELECT count FROM community_rate_limits')).rows[0].count, 1);
  } finally { await db.end(); }
});
test('public annotation payloads omit Clerk user IDs and reporter identities', () => {
  const publicNote = annotationDTO({ id: 'x', author_id: 'private_clerk_id', author_name: 'Reader', body: 'Public reading', score: '2', vote: '-1' }, 'other');
  assert.equal(publicNote.score, 2); assert.equal(publicNote.vote, -1); assert.equal(publicNote.own, false);
  assert.equal(JSON.stringify(publicNote).includes('private_clerk_id'), false);
});
test('an upvote permanently locks edits even after changing or removing the vote; deletion stays available', async () => {
  const db = await database();
  try {
    const note = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await voteAnnotation(db, note.id, 'voter', -1);
    await editAnnotation(db, note.id, 'author', 'Downvotes alone do not lock an annotation.');
    await voteAnnotation(db, note.id, 'voter', 1);
    for (const vote of [-1, 0]) {
      await voteAnnotation(db, note.id, 'voter', vote);
      await assert.rejects(editAnnotation(db, note.id, 'author', 'This must not replace an endorsed reading.'), error => error.status === 409);
    }
    const row = (await db.query('SELECT * FROM community_annotations')).rows[0];
    assert.equal(annotationDTO(row, 'author').editLocked, true);
    assert.equal(row.body, 'Downvotes alone do not lock an annotation.');
    await deleteAnnotation(db, note.id, 'author');
    assert.equal((await db.query('SELECT status FROM community_annotations')).rows[0].status, 'deleted');
  } finally { await db.end(); }
});
test('moderation shows reporter identity and resolved history without putting it in public notes', async () => {
  const db = await database();
  try {
    const note = await createAnnotation(db, 'author', 'Reader', validateAnnotation(anchor));
    await reportAnnotation(db, note.id, 'reporter-id', { reason: 'incorrect', details: 'Please check this claim.' }, 'Reporter Name');
    let queue = await moderationQueue(db);
    assert.deepEqual(queue[0].reporter, { id: 'reporter-id', name: 'Reporter Name' });
    assert.equal(queue[0].state, 'open');
    await moderateAnnotation(db, note.id, 'moderator-id', 'dismiss');
    queue = await moderationQueue(db);
    assert.equal(queue[0].state, 'resolved'); assert.equal(queue[0].reviewedBy, 'moderator-id');
    assert.ok(queue[0].reviewedAt);
    assert.equal(JSON.stringify(note).includes('reporter-id'), false);
  } finally { await db.end(); }
});
test('only trusted private metadata grants a Clerk moderator role', () => {
  assert.equal(hasModeratorRole({ privateMetadata: { marginNotesModerator: true } }), true);
  assert.equal(hasModeratorRole({ unsafeMetadata: { marginNotesModerator: true }, publicMetadata: { marginNotesModerator: true } }), false);
  assert.equal(hasModeratorRole({ privateMetadata: { marginNotesModerator: 'true' } }), false);
  assert.equal(hasModeratorRole(null), false);
});


test('shared annotations are public only while visible, preserve votes, and omit private identity',async()=>{
 const db=await database();try{const note=await createAnnotation(db,'writer','Writer',validateAnnotation(anchor));await voteAnnotation(db,note.id,'reader',1);const shared=await publicAnnotation(db,note.id,'reader');assert.equal(shared.score,1);assert.equal(shared.vote,1);assert.equal(shared.own,false);assert.equal(shared.author,'Writer');assert.ok(!JSON.stringify(shared).includes('author_id'));await moderateAnnotation(db,note.id,'moderator','hide');await assert.rejects(publicAnnotation(db,note.id,'writer'),{status:404});await moderateAnnotation(db,note.id,'moderator','restore');await deleteAnnotation(db,note.id,'writer');await assert.rejects(publicAnnotation(db,note.id),{status:404});}finally{await db.end();}
});


test('reader-note search excludes hidden notes and scopes source work without exposing identities',async()=>{const db=await database();try{const note=await createAnnotation(db,'writer','Writer',validateAnnotation(anchor));let hits=await searchReaderNotes(db,'cannot explain');assert.equal(hits.length,1);assert.ok(!('author_id' in hits[0]));assert.equal((await searchReaderNotes(db,'cannot explain','hamlet')).length,0);await moderateAnnotation(db,note.id,'moderator','hide');assert.equal((await searchReaderNotes(db,'cannot explain')).length,0);}finally{await db.end();}});


test('public reader cards expose visible contributions and received helpful votes, never private library or identity',async()=>{
 const db=await database();try{const first=await createAnnotation(db,'private-clerk-id','Public Reader',validateAnnotation(anchor));const second=await createAnnotation(db,'private-clerk-id','Public Reader',validateAnnotation({...anchor,start:1,end:13}));await voteAnnotation(db,first.id,'other-reader',1);await voteAnnotation(db,second.id,'other-reader',1);await moderateAnnotation(db,second.id,'moderator','hide');const profile=await publicReader(db,first.id);assert.equal(profile.name,'Public Reader');assert.equal(profile.total,1);assert.equal(profile.helpfulVotes,1);assert.equal(profile.annotations.length,1);assert.equal(profile.annotations[0].id,first.id);const payload=JSON.stringify(profile);assert.ok(!payload.includes('private-clerk-id'));for(const key of ['bookmarks','progress','email','author_id','reports','body'])assert.ok(!payload.includes('"'+key+'"'));await assert.rejects(publicReader(db,second.id),{status:404});await deleteAnnotation(db,first.id,'private-clerk-id');await assert.rejects(publicReader(db,first.id),{status:404});}finally{await db.end();}
});

test('a KLIPY selection supports a GIF-only note, preserves the GIF on a text edit, and clears it on deletion', async () => {
  const key = 'test-key';
  const item = {id:'12345',title:'Applause',media_formats:{tinygif:{url:'https://static.klipy.com/ii/test.gif'}}};
  const result = klipyResult(item,key);
  const gif = readGifSelection(result.token,key);
  assert.equal(gif.title,'Applause');
  assert.equal(readGifSelection(result.token,'different-key'),null);
  assert.equal(klipyResult({...item,media_formats:{tinygif:{url:'https://untrusted.example/test.gif'}}},key),null);
  assert.throws(() => validateAnnotation({...anchor,gifToken:'forged',body:''}),/Select the GIF again/);
  const db = await database();
  try {
    const note = await createAnnotation(db,'reader','Reader',{...validateAnnotation(anchor),body:'',gif});
    assert.deepEqual((await publicAnnotation(db,note.id)).gif,gif);
    await assert.rejects(editAnnotation(db,note.id,'reader','',null),/5–3000/);
    assert.deepEqual((await editAnnotation(db,note.id,'reader','Updated text')).gif,gif);
    assert.equal((await editAnnotation(db,note.id,'reader','Updated text',null)).gif,undefined);
    await editAnnotation(db,note.id,'reader','',gif);
    await deleteAnnotation(db,note.id,'reader');
    assert.equal((await db.query('SELECT gif FROM community_annotations WHERE id=$1',[note.id])).rows[0].gif,null);
  } finally { await db.end(); }
});

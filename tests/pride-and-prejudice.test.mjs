import test from 'node:test';
import assert from 'node:assert/strict';
import {getPlay} from '../lib/play-catalogue.js';
import {sourceLines} from '../public/annotation-anchors.js';

const novel = getPlay('pride-and-prejudice');

test('Pride and Prejudice has anchored notes throughout all 61 chapters', () => {
 assert.equal(novel.scenes.length, 61);
 const ids = new Set();
 for (const chapter of novel.scenes) {
  assert.ok(chapter.notes.length >= 2, chapter.id);
  for (const note of chapter.notes) {
   assert.ok(!ids.has(note.id), note.id);
   ids.add(note.id);
   assert.equal(chapter.blocks[note.block].text.slice(note.start, note.end), note.quote, note.id);
  }
 }
 assert.equal(novel.totalNotes, ids.size);
});

test('Pride and Prejudice preserves prose units and letter breaks without print markup', () => {
 for (const chapter of novel.scenes) {
  for (const block of chapter.blocks) {
   assert.doesNotMatch(block.text, /\[Illustration\b|\/\*|\*\//i, chapter.id);
   const lines = sourceLines(block.text, block.verse);
   assert.equal(lines.map(line => line.text).join(' ').replace(/\s+/g, ''), block.text.replace(/\s+/g, ''), chapter.id);
   assert.ok(lines.every(line => line.end - line.start <= 180), chapter.id);
  }
 }
 const chapterSeven = novel.scenes[6].blocks.map(block => block.text);
 const greeting = chapterSeven.indexOf('“My dear friend,');
 const signoff = chapterSeven.indexOf('Yours ever,');
 assert.ok(greeting >= 0 && chapterSeven[greeting + 1].startsWith('“If you are not so compassionate'));
 assert.ok(signoff > greeting && chapterSeven[signoff + 1] === '“CAROLINE BINGLEY.”');
 assert.ok(novel.scenes[47].blocks.some(block => block.text.includes('behaviour in your daughter has proceeded')));
});

test('Austen’s printed verse retains its lines and original source offsets', () => {
 const emma = getPlay('emma');
 const charade = emma.scenes[8].blocks.find(block => block.text.startsWith('My first displays the wealth'));
 const lines = sourceLines(charade.text, false);
 assert.deepEqual(lines.map(line => line.text), [
  'My first displays the wealth and pomp of kings,',
  'Lords of the earth! their luxury and ease.',
  'Another view of man, my second brings,',
  'Behold him there, the monarch of the seas!',
 ]);
 for (const line of lines) assert.equal(charade.text.slice(line.start, line.end), line.text);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import play from '../public/play.json' with { type: 'json' };
import { sourceLines, lineRangeActions, passageContext, partitionPassage } from '../public/annotation-anchors.js';
import { proseBreaks } from '../public/prose-breaks.js';

test('all twenty scenes preserve text, selectable offsets, adjacent ranges, and overlapping highlights', () => {
  assert.equal(play.scenes.length, 20);
  for (const scene of play.scenes) for (const [block, speech] of scene.blocks.entries()) {
    if (speech.type !== 'speech') continue;
    const label = `${scene.id} block ${block}`;
    const units = sourceLines(speech.text, speech.verse);
    assert.ok(units.length, label);
    if (speech.verse) assert.deepEqual(units.map(unit => unit.text), speech.text.split('\n').filter(line => line.trim() && !/^\s*\[[^\]]*\]\s*$/.test(line)), label);
    let end = 0;
    for (const unit of units) {
      assert.ok(unit.start >= end && unit.end <= speech.text.length, label);
      assert.equal(speech.text.slice(unit.start, unit.end), unit.text, label);
      assert.ok(unit.text.trim() && !/^\[[\s\S]*\]$/.test(unit.text), label);
      assert.ok(unit.end - unit.start <= 1200, label);
      if (!speech.verse) assert.ok(unit.end - unit.start <= 180, label);
      const gap = speech.text.slice(end, unit.start).replace(/\[[^\]]*\]/g, '');
      assert.equal(gap.trim(), '', label);
      end = unit.end;
      const context = passageContext(speech.text, unit, [], speech.verse);
      assert.equal(context.quote, unit.text, label);
      for (const action of lineRangeActions(speech.text, unit, speech.verse)) {
        assert.ok(Math.abs(action.line - unit.line) <= 2, label); // stage-only verse rows can be skipped
        if (action.next) assert.ok(action.next.start >= 0 && action.next.end <= speech.text.length && action.next.end - action.next.start <= 1200, label);
      }
    }
    assert.equal(speech.text.slice(end).replace(/\[[^\]]*\]/g, '').trim(), '', label);
    const community = units.slice(0, 2).map(({ start, end }) => ({ start, end }));
    if (units.length > 1) community.push({ start: units[0].start, end: units[1].end });
    const parts = partitionPassage(speech.text, scene.notes.filter(n => n.block === block), community, units[0], units.flatMap(u => [u.start, u.end]));
    assert.equal(parts.map(p => p.text).join(''), speech.text, label);
    assert.ok(parts.filter(p => p.editorial || p.community.length).every(p => p.text.trim()), label);
  }
});

test('all reviewed clause boundaries match the source without breaking lists or existing anchors', () => {
  assert.equal(proseBreaks.length, 23);
  const speeches = play.scenes.flatMap(scene => scene.blocks.filter(block => block.type === 'speech'));
  for (const rule of proseBreaks) {
    const matches = speeches.filter(speech => speech.text.includes(rule.opening));
    assert.equal(matches.length, 1, rule.opening);
    const speech = matches[0], start = speech.text.indexOf(rule.opening);
    const units = sourceLines(speech.text, false);
    for (const phrase of rule.before) {
      const offset = speech.text.indexOf(phrase, start);
      assert.ok(offset > start, phrase);
      assert.ok(units.some(unit => unit.start === offset), phrase);
    }
  }
  const scene = play.scenes.find(scene => scene.id === '1-2');
  assert.ok(sourceLines(scene.blocks[6].text, false).some(unit => unit.text.includes('gold, silver, and lead')));
  const text = play.scenes.find(scene => scene.id === '2-2').blocks[1].text;
  const legacy = { start: 577, end: 879 };
  assert.equal(passageContext(text, legacy, [], false).quote, text.slice(legacy.start, legacy.end));
  const parts = partitionPassage(text, [], [legacy], legacy, sourceLines(text, false).flatMap(unit => [unit.start, unit.end]));
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.equal(parts.filter(part => part.selected).map(part => part.text).join(''), text.slice(legacy.start, legacy.end));
});

test('quoted attributions stay together and stage directions do not become selectable passages', () => {
  const text = '[Aside.] “Fia!” says the fiend, “away!” says the fiend. Next sentence.';
  const units = sourceLines(text, false);
  assert.equal(units.length, 2);
  assert.equal(units[0].text, '“Fia!” says the fiend, “away!” says the fiend.');
  assert.equal(units[1].text, 'Next sentence.');
  assert.deepEqual(sourceLines('First line\n[Aside to Portia.]\nNext line', true).map(n => n.text), ['First line', 'Next line']);
});

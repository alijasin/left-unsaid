import test from 'node:test';
import assert from 'node:assert/strict';
import { partitionPassage, sourceLines, lineRangeActions, passageContext, annotationPassages } from '../public/annotation-anchors.js';

test('one margin count combines overlapping notes, counts repeated anchors, and leaves neighbours separate',()=>{
 const text='First line here.\nSecond line here.\nThird line here.';
 const notes=[{start:0,end:16},{start:17,end:34}];
 assert.deepEqual(annotationPassages(text,notes,[{start:0,end:16,count:3}]),[{start:0,end:16,count:4},{start:17,end:34,count:1}]);
 const overlap=annotationPassages(text,notes,[{start:0,end:34,count:2}]);
 assert.deepEqual(overlap,[{start:0,end:34,count:4}]);
 assert.deepEqual(annotationPassages(text,[],[{start:-1,end:20},{start:0,end:1e6}]),[]);
 assert.equal(text,'First line here.\nSecond line here.\nThird line here.');
});

test('prose selects sentences while verse retains original lines', () => {
  const text = 'You would be, sweet madam, if your miseries were in the same abundance as your good fortunes are. And yet, for aught I see, they are as sick that surfeit with too much as they that starve with nothing. It is no mean happiness, therefore, to be seated in the mean. Superfluity come sooner by white hairs, but competency lives longer.';
  const units = sourceLines(text, false);
  assert.equal(units.length, 4);
  for (const unit of units) assert.equal(text.slice(unit.start, unit.end), unit.text);
  assert.equal(passageContext(text, { start: 105, end: 110 }, [], false).quote, units[1].text);
  const actions = lineRangeActions(text, units[1], false);
  assert.deepEqual(actions.map(a => a.line), [1, 2, 3]);
  assert.equal(text.slice(actions.at(-1).next.start, actions.at(-1).next.end), text.slice(units[1].start, units[2].end));
  assert.equal(sourceLines('First sentence. Second sentence.\nNext verse line.', true).length, 2);
  const parts = partitionPassage(text, [], [], null, units.flatMap(u => [u.start, u.end]));
  assert.equal(parts.map(p => p.text).join(''), text);
});

test('prose keeps titles with names at sentence and length boundaries', () => {
  const text = '“Mr. Bennet, how can you abuse your own children in such a way? I saw Mrs. Bennet with Dr. Évrard.”';
  const units = sourceLines(text, false);
  assert.deepEqual(units.map(unit => unit.text), [
    '“Mr. Bennet, how can you abuse your own children in such a way?',
    'I saw Mrs. Bennet with Dr. Évrard.”',
  ]);
  const long = 'word '.repeat(35) + 'Mr. Bennet ' + 'continued '.repeat(8) + 'speaking.';
  const passages = sourceLines(long, false);
  assert.ok(passages.some(unit => unit.text.includes('Mr. Bennet')));
  for (const unit of [...units, ...passages]) assert.ok(unit.end - unit.start <= 180);
  for (const unit of passages) assert.equal(unit.text, long.slice(unit.start, unit.end));
});

test('prose preserves Unicode offsets and bounds very long sentences', () => {
  const text = '  First 🌊 sentence.\n  Another sentence! ' + 'lengthy '.repeat(230) + 'end.';
  const units = sourceLines(text, false);
  assert.ok(units.length >= 3);
  for (let i = 0; i < units.length; i++) {
    assert.equal(units[i].text, text.slice(units[i].start, units[i].end));
    assert.ok(units[i].end - units[i].start <= 1000);
    if (i) assert.ok(units[i - 1].end <= units[i].start);
  }
  assert.equal(units[0].text, 'First 🌊 sentence.');
});

test('overlapping annotation ranges partition text without duplicated or lost characters', () => {
  const text = 'A phrase with several possible readings.';
  const editorial = [{ id: 'editorial', start: 2, end: 21 }];
  const community = [{ id: 'a', start: 9, end: 29 }, { id: 'b', start: 14, end: 21 }];
  const parts = partitionPassage(text, editorial, community);
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.deepEqual(parts.map(part => [part.start, part.end]), [[0, 2], [2, 9], [9, 14], [14, 21], [21, 29], [29, text.length]]);
  assert.equal(parts[3].editorial.id, 'editorial');
  assert.deepEqual(parts[3].community.map(note => note.id), ['a', 'b']);
  assert.equal(parts[4].editorial, null);
});
test('first line, second line, and combined annotations never turn newlines into interactive fragments', () => {
  const text = 'In sooth I know not why I am so sad,\nIt wearies me, you say it wearies you;\nThird line.';
  const [first, second] = sourceLines(text);
  const editorial = [{ start: 0, end: 35 }];
  const annotations = [];
  for (const anchor of [first, second, { start: first.start, end: second.end }]) {
    annotations.push(anchor);
    const parts = partitionPassage(text, editorial, annotations);
    assert.equal(parts.map(part => part.text).join(''), text);
    assert.ok(parts.filter(part => part.editorial || part.community.length).every(part => part.text.trim() && !part.text.includes('\n')));
    assert.ok(parts.filter(part => part.text === '\n').every(part => !part.editorial && !part.community.length));
  }
  const parts = partitionPassage(text, editorial, annotations);
  assert.equal(parts.find(part => part.start === second.start).community.length, 2);
});
test('line controls extend only to neighbours and trim only the endpoints', () => {
  const text = 'First 🌊 line\nSecond line\nThird line\nFourth line';
  const lines = sourceLines(text);
  for (const line of lines) assert.equal(text.slice(line.start,line.end),line.text);
  let anchor = {start:lines[0].start,end:lines[0].end};
  let actions = lineRangeActions(text,anchor);
  assert.deepEqual(actions.map(a=>[a.line,a.action]),[[1,'remove'],[2,'add']]);
  assert.equal(actions.find(a=>a.line===1).next,null);
  assert.equal(actions.some(a=>a.line===4),false);
  anchor=actions.find(a=>a.line===2).next;
  assert.equal(text.slice(anchor.start,anchor.end),'First 🌊 line\nSecond line');
  actions=lineRangeActions(text,anchor);anchor=actions.find(a=>a.line===3).next;
  actions=lineRangeActions(text,anchor);
  assert.equal(actions.some(a=>a.line===2),false); // interior removal would create a hole
  assert.deepEqual(actions.find(a=>a.line===1).next,{start:lines[1].start,end:lines[2].end});
  assert.deepEqual(actions.find(a=>a.line===3).next,{start:lines[0].start,end:lines[1].end});
});
test('line selection respects blank separators and the maximum annotation length', () => {
  const text='First\n\nThird';const lines=sourceLines(text);
  const added=lineRangeActions(text,lines[0]).find(a=>a.action==='add');
  assert.equal(text.slice(added.next.start,added.next.end),'First\n\nThird');
  const long='a'.repeat(1000)+'\n'+'b'.repeat(500);
  assert.ok(lineRangeActions(long,{start:0,end:1000}).every(a=>a.action!=='add'));
  assert.deepEqual(lineRangeActions(text,null),[]);
});
test('an unsaved combined selection highlights both lines without creating fake community annotations', () => {
  const text='First line\nSecond line\nThird line';
  const parts=partitionPassage(text,[{start:0,end:5}],[],{start:0,end:22});
  assert.equal(parts.map(part=>part.text).join(''),text);
  assert.equal(parts.filter(part=>part.selected).map(part=>part.text).join(''),'First lineSecond line');
  assert.ok(parts.every(part=>part.community.length===0));
  assert.ok(parts.filter(part=>part.text==='\n').every(part=>!part.selected));
});
test('invalid anchors are ignored and offsets preserve Unicode and line breaks', () => {
  const text = 'Words 🌊\nmore words';
  const parts = partitionPassage(text, [], [{ start: 6, end: 8 }, { start: -1, end: 3 }, { start: 9, end: 100 }, { start: 2.5, end: 4 }]);
  assert.equal(parts.map(part => part.text).join(''), text);
  assert.equal(parts.find(part => part.community.length).text, '🌊');
  assert.deepEqual(partitionPassage('', [], []), []);
});

test('split fragments open one line with all relevant editorial readings', () => {
  const text = 'First line.\nSecond line.\nThird line.';
  const notes = [{id:'one',start:0,end:5},{id:'two',start:6,end:10},{id:'next',start:12,end:18}];
  const a = passageContext(text,{start:0,end:5},notes);
  const b = passageContext(text,{start:10,end:11},notes);
  assert.deepEqual(a,b);
  assert.equal(a.quote,'First line.');
  assert.deepEqual(a.editorials.map(n=>n.id),['one','two']);
  assert.equal(passageContext(text,{start:13,end:16},notes).quote,'Second line.');
});
test('long prose reading keeps a valid bounded range', () => {
  const text = 'word '.repeat(400);
  const result = passageContext(text,{start:5,end:9},[]);
  assert.deepEqual([result.start,result.end,result.quote],[5,9,'word']);
});

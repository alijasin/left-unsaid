import { novelSourceLines, proseBreaks } from './prose-breaks.js';

// Coalesce overlapping notes into one margin marker without moving any stored anchors.
export function annotationPassages(text,editorial=[],community=[],verse=true){
 const ranges=[...editorial.map(note=>({...note,count:1})),...community].filter(note=>Number.isInteger(note.start)&&Number.isInteger(note.end)&&note.start>=0&&note.end>note.start&&note.end<=text.length).map(note=>({...passageContext(text,note,[],verse),count:note.count||1})).sort((a,b)=>a.start-b.start||a.end-b.end);
 const passages=[];
 for(const range of ranges){
  const previous=passages.at(-1);
  if(previous&&range.start<previous.end&&Math.max(previous.end,range.end)-previous.start<=1200){previous.end=Math.max(previous.end,range.end);previous.count+=range.count;}
  else passages.push({start:range.start,end:range.end,count:range.count});
 }
 return passages;
}

// Partition once at every boundary so overlapping editorial/community ranges never nest buttons.
export function partitionPassage(text, editorial = [], community = [], active = null, cuts = []) {
  const valid = ranges => ranges.filter(range => Number.isInteger(range.start) && Number.isInteger(range.end) && range.start >= 0 && range.end > range.start && range.end <= text.length);
  const notes = valid(editorial), contributions = valid(community);
  const breaks = [...text.matchAll(/\n/g)].flatMap(match => [match.index, match.index + 1]);
  const selected = valid(active ? [active] : []);
  const boundaries = [...new Set([0, text.length, ...cuts, ...breaks, ...[...notes, ...contributions, ...selected].flatMap(range => [range.start, range.end])])].sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, index) => {
    const end = boundaries[index + 1];
    const fragment = text.slice(start, end), interactive = Boolean(fragment.trim());
    return { start, end, text: fragment, selected: interactive && selected.some(range => range.start < end && range.end > start), editorial: interactive ? notes.find(range => range.start < end && range.end > start) || null : null,
      community: interactive ? contributions.filter(range => range.start < end && range.end > start) : [] };
  });
}

export function sourceLines(text, verse = true) {
  const printedLines = !verse && novelSourceLines.get(text);
  if (!verse && !printedLines) return proseSentences(text);
  let offset = 0, lineNumber = 0, units = [];
  for (const line of printedLines || text.split('\n')) {
    // Some editions put prose letters or directions on a single verse line.
    const pieces = verse && line.length > 250 ? proseSentences(line) : [{start:0,end:line.length,text:line}];
    for (const piece of pieces) {
      lineNumber++;
      if (!piece.text.trim() || /^\s*\[[\s\S]*\]\s*$/.test(piece.text)) continue;
      units.push({line:lineNumber,start:offset+piece.start,end:offset+piece.end,text:piece.text});
    }
    offset += line.length + 1;
  }
  return units;
}

export function lineRangeActions(text, anchor, verse = true) {
  if (!anchor) return [];
  const lines = sourceLines(text, verse);
  const first = lines.findIndex(line => line.end > anchor.start && line.start < anchor.end);
  if (first < 0) return [];
  let last = first;
  while (last + 1 < lines.length && lines[last + 1].start < anchor.end) last++;
  const actions = [];
  if (first > 0 && lines[last].end - lines[first - 1].start <= 1200) actions.push({ ...lines[first - 1], action: 'add', edge: 'before', next: { start: lines[first - 1].start, end: lines[last].end } });
  actions.push({ ...lines[first], action: 'remove', edge: 'first', next: first === last ? null : { start: lines[first + 1].start, end: lines[last].end } });
  if (last !== first) actions.push({ ...lines[last], action: 'remove', edge: 'last', next: { start: lines[first].start, end: lines[last - 1].end } });
  if (last + 1 < lines.length && lines[last + 1].end - lines[first].start <= 1200) actions.push({ ...lines[last + 1], action: 'add', edge: 'after', next: { start: lines[first].start, end: lines[last + 1].end } });
  return actions;
}

// Reading uses a complete source line so split highlight fragments share the same notes.
export function passageContext(text, anchor, editorial = [], verse = true) {
  const lines = sourceLines(text, verse).filter(line => line.start < anchor.end && line.end > anchor.start);
  const start = lines[0]?.start ?? anchor.start, end = lines.at(-1)?.end ?? anchor.end;
  const range = end - start <= 1200 ? { start, end } : { start: anchor.start, end: anchor.end };
  return { ...range, quote: text.slice(range.start, range.end), editorials: editorial.filter(note => note.start < range.end && note.end > range.start) };
}

export function proseSentences(text) {
  const units = [];
  // Mask only the period for sentence detection. Source offsets still point into the original text.
  const titleBeforeName = /\b(?:Mr|Mrs|Ms|Dr|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt)\.(?=\s+\p{Lu})/gu;
  const titles = [...text.matchAll(titleBeforeName)];
  const segmentationText = text.replace(/\n/g, ' ').replace(titleBeforeName, title => title.slice(0, -1) + '_');
  const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(segmentationText);
  const sentences = [];
  for (const { segment, index } of segments) {
    const start = index + segment.length - segment.trimStart().length;
    const end = index + segment.trimEnd().length;
    const content = text.slice(start, end);
    if (!content || /^\s*\[[\s\S]*\]\s*$/.test(content)) continue;
    const previous = sentences.at(-1);
    // Keep speech attributions and lower-case continuations with the preceding utterance.
    if (previous && /^[”’"')\]]*[a-z]/.test(content) && !/\[[\s\S]*\]/.test(text.slice(previous.end, start))) previous.end = end;
    else sentences.push({ start, end });
  }
  for (const sentence of sentences) {
    const content = text.slice(sentence.start, sentence.end);
    const reviewed = proseBreaks.find(rule => content.startsWith(rule.opening));
    const boundaries = [sentence.start, ...(reviewed?.before || []).map(phrase => content.indexOf(phrase)).filter(index => index > 0).map(index => sentence.start + index), sentence.end];
    for (let i = 0; i < boundaries.length - 1; i++) appendProseRange(text, boundaries[i], boundaries[i + 1], units, titles);
  }
  return units;
}

function appendProseRange(text, start, end, units, titles) {
    while (start < end && /\s/u.test(text[start])) start++;
    while (start < end) {
      let stop = end;
      if (end - start > 180) {
        // Prefer a substantial clause; otherwise use a word boundary, never a text rewrite.
        const candidates = [...text.slice(start, start + 180).matchAll(/[;:]\s+|,\s+(?=(?:but|for|which|who|where|unless|because|when|since)\b)/g)]
          .map(match => start + match.index + (match[0].startsWith(',') ? 1 : match[0].length));
        stop = candidates.findLast(index => index - start >= 70) ?? start + 180;
        if (end - stop < 40) stop = start + 140;
        while (stop > start && !/\s/u.test(text[stop - 1]) && !/\s/u.test(text[stop])) stop--;
        const title = titles.find(({ index, 0: name }) => index > start && index + name.length <= stop && !text.slice(index + name.length, stop).trim());
        if (title) stop = title.index;
        if (stop === start) stop = start + 180;
        if (/[\uD800-\uDBFF]/u.test(text[stop - 1])) stop--;
      }
      let trimmed = stop;
      while (trimmed > start && /\s/u.test(text[trimmed - 1])) trimmed--;
      if (trimmed > start) units.push({ line: units.length + 1, start, end: trimmed, text: text.slice(start, trimmed) });
      start = stop;
      while (start < end && /\s/u.test(text[start])) start++;
    }
}

import {sourceText} from './world-parser.mjs';

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The retained Liberty Fund files use nested divs, including figures inside
// speeches. Balance elements rather than stopping at the first closing div.
function endOfElement(html, start, tag) {
 const tokens = new RegExp('<' + tag + '\\b[^>]*>|<\\/' + tag + '\\s*>', 'gi');
 tokens.lastIndex = start;
 let depth = 0;
 for (let token; (token = tokens.exec(html));) {
  if (token[0].startsWith('</')) depth--; else depth++;
  if (depth === 0) return tokens.lastIndex;
 }
 throw Error('Unclosed Goethe source element: ' + tag);
}

function removeClass(html, tag, name) {
 const opening = new RegExp('<' + tag + '\\b[^>]*class=["\x27][^"\x27]*\\b' + name + '\\b[^"\x27]*["\x27][^>]*>', 'gi');
 let output = '', cursor = 0;
 for (let match; (match = opening.exec(html));) {
  output += html.slice(cursor, match.index);
  cursor = endOfElement(html, match.index, tag);
  opening.lastIndex = cursor;
 }
 return output + html.slice(cursor);
}

const textOf = html => sourceText(html).replace(/\[\d+\]/g, '').trim();

function entirelyStage(html, attrs) {
 if (/\bindent-(?:center|justify-right)\b/.test(attrs)) return true;
 const stage = /<span\b[^>]*class=["'][^"']*\bstage\b[^"']*["'][^>]*>/i.exec(html);
 if (!stage) return false;
 const after = endOfElement(html, stage.index, 'span');
 return !textOf(html.slice(0, stage.index) + html.slice(after));
}

export function preprocessGoethe(html, cfg) {
 html = removeClass(removeClass(html, 'div', 'figcaption'), 'span', 'pb');
 const opening = /<div\b[^>]*class=["']sp["'][^>]*>/gi;
 let output = '', cursor = 0, count = 0;
 for (let match; (match = opening.exec(html));) {
  output += html.slice(cursor, match.index);
  const end = endOfElement(html, match.index, 'div');
  const speech = html.slice(match.index, end);
  const voice = /<div\b[^>]*class=["'][^"']*\bspeaker\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i.exec(speech);
  if (!voice) throw Error('Goethe speech has no semantic speaker.');
  const name = textOf(voice[1]).replace(/\.$/, '').toUpperCase();
  output += '<p class="speaker">' + escape(name) + '.</p>\n';
  let lines = [];
  const flush = () => {
   if (!lines.length) return;
   output += cfg.verse ? '<pre>' + escape(lines.join('\n')) + '</pre>\n' : '<p>' + escape(lines.join(' ')) + '</p>\n';
   lines = [];
  };
  const body = speech.slice(voice.index + voice[0].length);
  for (const token of body.matchAll(/<(p|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
   const text = textOf(token[3]);
   if (!text) continue;
   if (entirelyStage(token[3], token[2])) {
    flush();
    output += '<p class="stage">' + escape(text) + '</p>\n';
   } else lines.push(text);
  }
  flush();
  count++;
  cursor = end;
  opening.lastIndex = cursor;
 }
 if (!count) throw Error('No semantic Goethe speeches found.');
 output += html.slice(cursor);
 // Between speeches these centred paragraphs describe entrances or the cast
 // present on stage. Preserve their wording while making the role explicit.
 return output.replace(/<p\b([^>]*class=["'][^"']*\bindent-center\b[^"']*["'][^>]*)>([\s\S]*?)<\/p>/gi,
  (_, attrs, body) => '<p class="stage">' + body + '</p>');
}

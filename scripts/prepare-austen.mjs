import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { validateWork } from '../lib/work-validation.mjs';

const author = {
 id: 'jane-austen',
 name: 'Jane Austen',
 years: '1775–1817',
 bio: 'Jane Austen wrote six novels about the choices people make within families, friendships, and a society keenly aware of money and rank.',
 source: 'https://janeaustens.house/jane-austen/',
 sourceLabel: 'Jane Austen · Jane Austen’s House',
 starts: [
  { slug: 'pride-and-prejudice', reason: 'Start with Elizabeth Bennet and the trouble with first impressions.' },
  { slug: 'northanger-abbey', reason: 'A short, funny novel about what reading can do to your imagination.' }
 ]
};

const editions = [
 { id: 161, slug: 'sense-and-sensibility', title: 'Sense and Sensibility', year: 1811, chapters: [50],
  first: 'The family of Dashwood had long been settled in Sussex.', last: 'between themselves, or producing coolness between their husbands.',
  opening: 'The Dashwood sisters face a change in their family’s fortunes. Elinor and Marianne respond very differently to the expectations placed on them.',
  characters: [['Elinor Dashwood', 'Elder Dashwood sister', 'She thinks carefully about what she feels and what she says.'], ['Marianne Dashwood', 'Younger Dashwood sister', 'She prizes openness and intensity of feeling.']],
  note: ['The family of Dashwood had long been settled in Sussex.', 'Austen opens with the family’s estate. Who can inherit it will shape where the Dashwood women can live and how much independence they have.'] },
 { id: 1342, slug: 'pride-and-prejudice', title: 'Pride and Prejudice', year: 1813, chapters: [61],
  first: 'It is a truth universally acknowledged,', last: 'her into Derbyshire, had been the means of uniting them.',
  opening: 'News that a wealthy bachelor has rented Netherfield Park sets the Bennet household talking. Elizabeth Bennet watches the neighbourhood form its first impressions.',
  characters: [['Elizabeth Bennet', 'Second Bennet daughter', 'Quick to notice absurdity, she takes pleasure in judging character.'], ['Jane Bennet', 'Eldest Bennet daughter', 'Elizabeth’s sister and confidante tends to think well of others.'], ['Mr. Darcy', 'A visitor to Netherfield', 'A wealthy friend of Mr. Bingley whose reserve attracts notice.'], ['Mr. Bingley', 'New tenant at Netherfield', 'His arrival stirs the neighbourhood’s interest.']],
  note: ['It is a truth universally acknowledged', 'The narrator gives a neighbourhood assumption the weight of a universal law. The opening joke leaves room to ask who wants this marriage most: the man with a fortune or the families around him.'] },
 { id: 141, slug: 'mansfield-park', title: 'Mansfield Park', year: 1814, chapters: [48],
  first: 'About thirty years ago Miss Maria Ward,', last: 'everything else within the view and patronage of Mansfield Park had\nlong been.',
  opening: 'Fanny Price goes to live with her wealthier relatives at Mansfield Park. The house offers her security and makes her dependent on its rules.',
  characters: [['Fanny Price', 'Niece of Lady Bertram', 'She comes from Portsmouth to live with the Bertrams.'], ['Edmund Bertram', 'Younger Bertram son', 'He helps Fanny find her footing in the household.'], ['Mrs. Norris', 'Fanny’s aunt', 'She takes a keen interest in how the family spends its money and rewards its dependants.']],
  note: ['with only seven thousand pounds', '“Only” gives us the expectations of this marriage market. The fortune is substantial, yet the neighbourhood treats Maria Ward’s match as a remarkable rise.'] },
 { id: 158, slug: 'emma', title: 'Emma', year: 1815, chapters: [18, 18, 19],
  first: 'Emma Woodhouse, handsome, clever, and rich,', last: 'ceremony, were fully answered in the perfect happiness of the union.',
  opening: 'Emma Woodhouse has a comfortable home in Highbury and a high opinion of her talent for matchmaking. She is about to find someone new to advise.',
  characters: [['Emma Woodhouse', 'Young woman of Highbury', 'She is used to being listened to and trusts her own judgment.'], ['Mr. Knightley', 'Neighbour and family friend', 'He speaks frankly to Emma.'], ['Harriet Smith', 'A pupil at Mrs. Goddard’s school', 'Emma takes an interest in her company and prospects.']],
  note: ['seemed to unite some of the best blessings of existence', '“Seemed” qualifies the apparently perfect portrait. Pay attention to what Emma takes for granted and what the narrator lets us see around it.'] },
 { id: 121, slug: 'northanger-abbey', title: 'Northanger Abbey', year: 1817, chapters: [31],
  first: 'No one who had ever seen Catherine Morland', last: 'parental tyranny, or reward filial disobedience.',
  opening: 'Catherine Morland leaves home for Bath, where books and new acquaintances begin to shape her ideas of what might happen next.',
  characters: [['Catherine Morland', 'A young visitor to Bath', 'She brings a lively imagination and a love of novels.'], ['Henry Tilney', 'A new acquaintance', 'He is quick to make a joke about the customs of Bath.'], ['Isabella Thorpe', 'Catherine’s new friend', 'She makes friends quickly and likes discussing novels.']],
  note: ['supposed her born to be an heroine', 'The narrator starts by measuring Catherine against the conventions of novels. The joke invites us to watch those conventions as closely as we watch Catherine.'] },
 { id: 105, slug: 'persuasion', title: 'Persuasion', year: 1817, chapters: [24],
  first: 'Sir Walter Elliot, of Kellynch Hall,', last: 'national importance.',
  opening: 'The Elliots must reduce their expenses and consider letting Kellynch Hall. The prospect brings Anne Elliot’s past back into view.',
  characters: [['Anne Elliot', 'Middle Elliot daughter', 'She notices what her family tends to overlook.'], ['Sir Walter Elliot', 'Baronet of Kellynch Hall', 'He takes unusual pleasure in reading about his own rank and family.'], ['Lady Russell', 'Anne’s friend and adviser', 'Her judgment has long mattered to Anne.']],
  note: ['never took up any book but the Baronetage', 'Sir Walter reads a directory of hereditary rank for pleasure, particularly the entry on his own family. His choice of book shows what he values before he has said a word.'] }
];

const chapterHeading = /^CHAPTER ([IVXLCDM]+|\d+)\.?[ \t]*$/gim;
const illustration = String.raw`\[Illustration(?::(?:[^\[\]]|\[[^\[\]]*\])*)?\]`;
const volumeHeading = /^VOLUME ([IVXLCDM]+)\.?[ \t]*$/gim;
const romans = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
function number(label) {
 if (/^\d+$/.test(label)) return Number(label);
 return [...label].reduce((total, ch, i) => total + (romans[ch] < romans[label[i + 1]] ? -romans[ch] : romans[ch]), 0);
}

for (const edition of editions) {
 const source = 'https://www.gutenberg.org/ebooks/' + edition.id;
 const raw = fs.readFileSync('sources/austen/' + edition.id + '.txt', 'utf8').replace(/\r\n/g, '\n');
 const licenseStart = raw.indexOf('*** END OF THE PROJECT GUTENBERG');
 const first = raw.indexOf(edition.first), last = raw.lastIndexOf(edition.last, licenseStart);
 if (first < 0 || last < first || licenseStart < 0) throw Error('Source boundaries changed: ' + edition.slug);
 const text = raw.slice(first, last + edition.last.length)
  // Rejoin paragraphs where a plate interrupted a sentence in the 1894 edition.
  .replace(new RegExp(String.raw`\n(?:[ \t]*\n)+[ \t]*` + illustration + String.raw`[ \t]*\n(?:[ \t]*\n)+(?=[ \t]*[a-z])`, 'g'), '\n')
  .replace(new RegExp(illustration, 'gi'), '')
  .replace(/^[ \t]*\/\* (?:NIND |RIGHT )?(.+?) \*\/[ \t]*$/gm, '$1')
  .replace(/\n([ \t]+Yours ever,)[ \t]*$/gm, '\n\n$1')
  .replace(/^[ \t]*\[_Copyright 1894 by George Allen\._\][ \t]*$/gm, '');
 if (/\[Illustration\b|CHISWICK PRESS|A NOTE ON THE TEXT|\/\*|\*\//i.test(text)) throw Error('Unexpected editorial matter: ' + edition.slug);

 const chapters = [...text.matchAll(chapterHeading)].map(match => ({ start: match.index, end: match.index + match[0].length, number: number(match[1]) }));
 chapters.unshift({ start: 0, end: 0, number: 1 });
 const volumes = [...text.matchAll(volumeHeading)];
 let volume = 1;
 const counts = Array(edition.chapters.length).fill(0);
 const scenes = chapters.map((chapter, i) => {
  const boundary = chapters[i + 1]?.start ?? text.length;
  const nextVolume = volumes.find(match => match.index > chapter.start && match.index < boundary);
  if (chapter.number !== ++counts[volume - 1]) throw Error('Unexpected chapter order: ' + edition.slug);
  const chapterLabel = 'Chapter ' + chapter.number, volumeLabel = 'Volume ' + ['','I','II','III'][volume];
  const blocks = text.slice(chapter.end, nextVolume?.index ?? boundary).trim().split(/\n[ \t]*\n+/).map(paragraph => ({
   type: 'speech', speaker: '', verse: false, text: paragraph.replace(/_([^_\n]+)_/g, '$1').replace(/\s+/g, ' ').trim()
  })).filter(block => block.text);
  const scene = { id: 'chapter-' + (i + 1), act: volume, scene: chapter.number,
   actLabel: edition.chapters.length > 1 ? volumeLabel : 'Chapters', sceneLabel: chapterLabel,
   label: edition.chapters.length > 1 ? volumeLabel + ' · ' + chapterLabel : chapterLabel,
   title: chapterLabel, blocks, notes: [] };
  if (nextVolume) {
   if (number(nextVolume[1]) !== volume + 1) throw Error('Unexpected volume order: ' + edition.slug);
   volume++;
  }
  return scene;
 });
 if (counts.some((count, i) => count !== edition.chapters[i])) throw Error('Chapter count mismatch: ' + edition.slug);
 const [quote, body] = edition.note;
 const block = scenes[0].blocks.findIndex(b => b.text.includes(quote));
 if (block < 0) throw Error('Missing opening note anchor: ' + edition.slug);
 const start = scenes[0].blocks[block].text.indexOf(quote);
 scenes[0].notes.push({ id: edition.slug + '-chapter-1-n1', block, start, end: start + quote.length, quote, body, title: 'A first reading', tag: '', why: '' });
 const rightsNote = 'Original English novel by Jane Austen (1775–1817). Project Gutenberg lists this edition as public domain in the United States. The reader includes the novel text and excludes later editorial material.';
 const work = validateWork({ slug: edition.slug, authorId: author.id, title: edition.title,
  description: edition.opening, opening: edition.opening, genre: 'Novel', dateStart: edition.year, dateEnd: edition.year,
  source, sourceLabel: 'Project Gutenberg, ebook ' + edition.id, rights: 'public-domain', rightsNote,
  structureLabel: scenes.length + ' chapters', characters: edition.characters, scenes }, [author]);
 const sourceText = edition.title + '\nJane Austen\nSource: ' + source + '\n\n' +
  scenes.map(scene => scene.label + '\n\n' + scene.blocks.map(block => block.text).join('\n\n')).join('\n\n');
 const file = 'works/' + edition.slug + '.json';
 if (fs.existsSync(file)) {
  const { sourceText: download, ...retained } = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (JSON.stringify(retained) !== JSON.stringify(work)) throw Error('Refusing to change published text: ' + edition.slug);
  console.log(edition.title + ': verified ' + scenes.length + ' chapters');
  continue;
 }
 const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'marginnotes-austen-'));
 const bundle = path.join(temporary, 'edition.json');
 try {
  fs.writeFileSync(bundle, JSON.stringify({ author, work, sourceText, licenseText: rightsNote + '\n\n' + raw.slice(licenseStart) }));
  console.log(execFileSync(process.execPath, ['scripts/import-work.mjs', bundle, ...process.argv.slice(2)], { encoding: 'utf8' }).trim());
 } finally {
  fs.unlinkSync(bundle);
  fs.rmdirSync(temporary);
 }
}

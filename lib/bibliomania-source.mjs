// This source adapter keeps Bibliomania's historical dialogue and page order.
// Its input is the retained snapshot, never a live network response.
export function preprocessPhysician(snapshot, cfg = {}) {
  if (typeof snapshot === 'string') snapshot = JSON.parse(snapshot);
  if (cfg.slug && cfg.slug !== 'the-physician-in-spite-of-himself') throw Error('Unexpected Bibliomania work.');
  const expected = [11, 10, 8];
  if (snapshot?.acts?.length !== 3) throw Error('The Physician requires all three acts.');
  const urls = new Set();
  return snapshot.acts.map((part, index) => {
    if (part.act !== index + 1 || part.pages?.length !== expected[index]) throw Error('Incomplete or reordered Physician act.');
    const pages = part.pages.map((page, pageIndex) => {
      const section = [26190, 26191, 26192][index];
      const url = `https://www.bibliomania.com/0/6/4/1968/${section}/${pageIndex + 1}.html`;
      if (page.source !== url || urls.has(url) || typeof page.html !== 'string') throw Error('Invalid Physician source page.');
      urls.add(url);
      return page.html.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi, (_, attrs, body) => {
        // Scene captions remain stage directions beneath real scene headings.
        if (/^\s*<b>Scene\s+[IVXL]+\./i.test(body)) return '<h3>' + body.replace(/Scene/i, 'SCENE') + '</h3>';
        // A speaker's following parenthetical direction belongs to this turn.
        // Insert a period after the name, retaining every word of that direction.
        const actor = /^\s*<i>(Sganarelle|Martine|M\. Robert|Lucas|Valère|Géronte|Jacqueline|Lucinde|Léandre|Thibaut|Perrin)<\/i>\s*\.?\s*/i.exec(body);
        if (actor) body = actor[1].toUpperCase() + '. ' + body.slice(actor[0].length);
        return '<p' + attrs + '>' + body + '</p>';
      });
    });
    return '<h2>ACT ' + ['I', 'II', 'III'][index] + '</h2>\n' + pages.join('\n');
  }).join('\n');
}

import {authors, catalogue} from '../catalogue.mjs';

export function normalizeCatalogueQuery(value) {
 return String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’‘']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

function relevance(label, query) {
 if (label === query) return 0;
 if (label.startsWith(query)) return 1;
 if (label.split(' ').some(word => word.startsWith(query))) return 2;
 if (label.includes(query)) return 3;
 return query.split(' ').every(word => label.includes(word)) ? 4 : Infinity;
}

// Search names and titles, never descriptions that happen to mention a person.
// The optional collection makes ranking and author filters independently testable.
export function searchCatalogue(query, {author, play, limit = 8} = {}, collection = {authors, plays: catalogue}) {
 const q = normalizeCatalogueQuery(String(query || '').slice(0, 120));
 if (q.length < 2) return {writers: [], plays: []};
 const count = Math.max(0, Math.min(20, Number.isInteger(limit) ? limit : 8));
 const ranked = (rows, label) => rows.map(row => ({row, rank: relevance(normalizeCatalogueQuery(label(row)), q)})).filter(item => Number.isFinite(item.rank)).sort((a, b) => a.rank - b.rank || label(a.row).localeCompare(label(b.row))).slice(0, count).map(item => item.row);
 const available = collection.plays.filter(item => (!author || item.authorId === author) && (!play || item.slug === play));
 const writers = ranked(collection.authors.filter(item => (!author || item.id === author) && (!play || available.some(work => work.authorId === item.id))), item => item.name).map(item => ({id: item.id, name: item.name, years: item.years, works: available.filter(work => work.authorId === item.id).length, href: '/authors/' + encodeURIComponent(item.id)}));
 const plays = ranked(available, item => item.title).map(item => ({slug: item.slug, title: item.title, author: item.author || collection.authors.find(writer => writer.id === item.authorId)?.name || '', href: '/plays/' + encodeURIComponent(item.slug)}));
 return {writers, plays};
}

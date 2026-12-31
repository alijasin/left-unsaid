'use client';

import { Fragment, useState } from 'react';

const percent = value => (value > 0 && value < 0.1 ? '<0.1' : Number(value.toFixed(1))) + '%';

export default function AdminCoverage({ coverage }) {
 const [query, setQuery] = useState('');
 const [order, setOrder] = useState('reading');
 const [expanded, setExpanded] = useState('');
 const [showAll, setShowAll] = useState(false);
 const matches = coverage.filter(work => work.title.toLowerCase().includes(query.trim().toLowerCase()));
 matches.sort((a, b) => (order === 'reading' ? b.readerDays - a.readerDays : 0)
  || a.percent - b.percent || a.title.localeCompare(b.title));
 const visible = showAll ? matches : matches.slice(0, 10);

 return <section className="admin-section">
  <h2>Room for notes</h2>
  <p>Open a play to find scenes with few or no notes. Reader-days use the activity period above.</p>
  <div className="admin-coverage-controls">
   <label>Find a play <input type="search" value={query} onChange={event => { setQuery(event.target.value); setShowAll(false); }}/></label>
   <div className="shelf-order" role="group" aria-label="Coverage order">
    <button aria-pressed={order === 'reading'} onClick={() => setOrder('reading')}>Most read</button>
    <button aria-pressed={order === 'coverage'} onClick={() => setOrder('coverage')}>Least covered</button>
   </div>
  </div>
  {visible.length ? <div className="admin-table-wrap">
   <table>
    <thead><tr><th scope="col">Play</th><th scope="col">Reader-days</th><th scope="col">Coverage</th><th scope="col">Sections with notes</th><th scope="col">Built-in / reader notes</th></tr></thead>
    <tbody>{visible.map(work => {
     const open = expanded === work.slug;
     const scenes = open ? [...work.sceneCoverage].sort((a, b) => a.covered / a.total - b.covered / b.total) : [];
     return <Fragment key={work.slug}>
      <tr>
       <th scope="row"><button type="button" className="admin-coverage-play" aria-expanded={open} onClick={() => setExpanded(open ? '' : work.slug)}>{work.title} <span aria-hidden="true">{open ? '−' : '+'}</span></button></th>
       <td>{work.readerDays}</td>
       <td>{percent(work.percent)} ({work.covered} / {work.total})</td>
       <td>{work.sections} / {work.totalSections}</td>
       <td>{work.editorials} / {work.readerNotes}</td>
      </tr>
      {open && <tr><td colSpan={5}>
       {scenes.length ? <ul className="admin-coverage-scenes" aria-label={work.title + ' coverage'}>
        {scenes.map(scene => <li key={scene.id}>
         <a href={'/plays/' + work.slug + '#' + encodeURIComponent(scene.id)}>{scene.name} ↗</a>
         <span>{scene.covered ? scene.covered + ' / ' + scene.total + ' passages' : 'No notes · ' + scene.total + ' passages'}</span>
        </li>)}
       </ul> : <p>No selectable passages.</p>}
      </td></tr>}
     </Fragment>;
    })}</tbody>
   </table>
  </div> : <p>No matching plays.</p>}
  {matches.length > 10 && <button type="button" className="admin-coverage-play admin-coverage-more" onClick={() => setShowAll(!showAll)}>
   {showAll ? 'Show first 10' : 'Show all ' + matches.length + ' plays'}
  </button>}
 </section>;
}

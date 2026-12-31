export function validateWork(work,authors){
 if(!work||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(work.slug||''))throw Error('Give the work a stable lowercase slug.');
 if(!authors.some(a=>a.id===work.authorId))throw Error('Register the author before importing the work.');
 for(const field of ['title','description','source','rightsNote'])if(typeof work[field]!=='string'||!work[field].trim())throw Error('Missing '+field);
 if(!/^https:\/\//.test(work.source))throw Error('Use an HTTPS source URL.');
 if(!['public-domain','licensed'].includes(work.rights))throw Error('Record the source rights.');
 if(!Array.isArray(work.scenes)||!work.scenes.length)throw Error('The work needs reading sections.');
 const ids=new Set(),noteIds=new Set();
 for(const s of work.scenes){
  if(!/^[a-z0-9-]+$/.test(s.id||'')||ids.has(s.id))throw Error('Section IDs must be unique and stable.');
  ids.add(s.id);
  if(!s.label||!s.title||!Number.isInteger(s.act)||s.act<1||!Number.isInteger(s.scene)||s.scene<0||!Array.isArray(s.blocks)||!s.blocks.length)throw Error('Each section needs a label, title, act, scene and text.');
  s.notes??=[];s.location??='';s.summary??='';s.thread??='';
  for(const b of s.blocks)if(!['speech','stage'].includes(b.type)||typeof b.text!=='string'||!b.text.trim()||b.type==='speech'&&typeof b.verse!=='boolean')throw Error('Invalid source block.');
  for(const n of s.notes){if(!/^[a-z0-9-]+$/.test(n.id||'')||noteIds.has(n.id)||![n.block,n.start,n.end].every(Number.isInteger)||n.start<0||n.end<=n.start||n.end-n.start>1200||s.blocks[n.block]?.type!=='speech'||n.end>s.blocks[n.block].text.length||s.blocks[n.block].text.slice(n.start,n.end)!==n.quote||typeof n.body!=='string'||!n.body.trim())throw Error('An annotation does not match its source or has an invalid ID.');noteIds.add(n.id);}
 }
 if(!Array.isArray(work.characters)||work.characters.some(c=>!Array.isArray(c)||c.length<3||c.some(v=>typeof v!=='string')))throw Error('Include the cast as name, starting role and description, even if empty.');
 return work;
}

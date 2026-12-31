// Explicit source acquisition; normal builds remain offline.
import fs from 'node:fs/promises';
for(const value of process.argv.slice(2)){
 if(!/^\d+$/.test(value))throw Error('Supply Gutenberg ebook numbers only.');
 const id=Number(value);
 for(const [ext,url] of [['html',`https://www.gutenberg.org/cache/epub/${id}/pg${id}-images.html`],['txt',`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`],['rdf',`https://www.gutenberg.org/ebooks/${id}.rdf`]]){
  const file=`sources/world/${id}.${ext}`;try{await fs.access(file);continue;}catch{}
  const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(`${id} ${ext}: ${r.status}`);
  const text=await r.text();if(!text.includes(ext==='rdf'?'rdf:RDF':'Gutenberg'))throw Error('Unexpected source response: '+url);
  await fs.writeFile(file,text);
 }
 console.log('Retained',id);
}

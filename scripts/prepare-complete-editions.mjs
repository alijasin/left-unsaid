import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {completeEditions,sourceFile} from '../complete-editions.mjs';
import {sourceText} from '../lib/world-parser.mjs';
import {parseComplete} from '../lib/complete-parser.mjs';
import {validateWork} from '../lib/work-validation.mjs';
import {sourceLines} from '../public/annotation-anchors.js';
const hash=s=>createHash('sha256').update(s).digest('hex');
const authors=JSON.parse(fs.readFileSync('author-registry.json')),registry=JSON.parse(fs.readFileSync('works/registry.json'));
const pending=[],receipts=[];
for(const cfg of completeEditions){
 const original=fs.readFileSync(sourceFile(cfg),'utf8');
 const isPG=Number.isInteger(cfg.id),source=cfg.source||(isPG?'https://www.gutenberg.org/ebooks/'+cfg.id:null);
 let license;
 if(isPG){
  const rdf=fs.readFileSync('sources/world/'+cfg.id+'.rdf','utf8');if(!rdf.includes('Public domain in the USA.'))throw Error('Missing US declaration: '+cfg.slug);
  const text=fs.readFileSync('sources/world/'+cfg.id+'.txt','utf8'),at=text.indexOf('*** END OF THE PROJECT GUTENBERG');
  if(at<0)throw Error('Missing retained license: '+cfg.slug);license=text.slice(at);
 }else if(cfg.profile==='goethe-oll'){
  const metadata=fs.readFileSync('sources/world/'+cfg.sourceKey+'-metadata.html','utf8');if(!/text is in the public domain/i.test(metadata))throw Error('Missing publisher declaration: '+cfg.slug);
  license='Online Library of Liberty declares this historical text public domain.\n'+source+'\nEdition: George Barrie, 1885.\n'+fs.readFileSync('sources/world/'+cfg.sourceKey+'-license.html','utf8').replace(/<[^>]*>/g,' ');
 }else if(cfg.profile==='misanthrope-wiki')license='Curtis Hidden Page translation, first published 1908; translator died 1946. Public-domain historical text.\nFixed source transcription: '+source+'\nTranscription attribution and history: https://en.wikisource.org/wiki/The_Misanthrope_(Moli%C3%A8re)\n';
 else if(cfg.rights==='licensed'&&cfg.profile==='bibliomania'){
  const snapshot=JSON.parse(original);const policy=snapshot.policy||snapshot.reuse||snapshot.copyright||snapshot.license;license='Bibliomania permission statement: https://www.bibliomania.com/copyright/\n'+[...String(policy||'').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].slice(0,3).map(m=>sourceText(m[1])).join('\n\n');if(!license||!/free|public domain/i.test(license))throw Error('Missing provider reuse permission.');
 }else if(cfg.licenseFile){license=fs.readFileSync(cfg.licenseFile,'utf8');}
 else throw Error('Missing rights evidence: '+cfg.slug);
 const latest=Math.max(cfg.translatorDeath||0,cfg.editorDeath||0);
 if(cfg.rights!=='licensed'&&!(cfg.anonymousPublication?cfg.anonymousPublication+71<=2026:latest>0?latest+71<=2026:['oscar-wilde','christopher-marlowe','bernard-shaw'].includes(cfg.authorId)))throw Error('Unverified translation term: '+cfg.slug);
 const parsed=parseComplete(original,cfg),blocks=parsed.scenes.flatMap(s=>s.blocks),words=blocks.reduce((n,b)=>n+b.text.split(/\s+/).length,0);
 if(words<(cfg.minWords||1000))throw Error('Short edition: '+cfg.slug+' '+words+' < '+cfg.minWords);
 if(cfg.expectedEnding&&!blocks.at(-1).text.endsWith(cfg.expectedEnding))throw Error('Ending mismatch: '+cfg.slug+' '+blocks.at(-1).text.slice(-140));
 if(cfg.acts&&new Set(parsed.scenes.map(s=>s.act)).size!==cfg.acts)throw Error('Incomplete acts: '+cfg.slug);
 for(const b of blocks){if(b.type!=='speech')continue;for(const unit of sourceLines(b.text,b.verse))if(unit.end-unit.start>1200)throw Error('Oversized line: '+cfg.slug+' '+b.text.slice(unit.start,unit.end).slice(0,100));}
 const rightsNote=cfg.rightsNote||(cfg.anonymousPublication?'Historical anonymous English translation, published '+cfg.anonymousPublication+'. Publication plus 70 full calendar years has elapsed. ':cfg.translator?'English translation by '+cfg.translator+' (latest translator death: '+cfg.translatorDeath+'). ':'Original English text. ')+(isPG?'Project Gutenberg identifies this edition as public domain in the USA. ':'')+'The selected historical text is freely reusable; modern introductory matter is excluded.';
 const work={...parsed,slug:cfg.slug,title:cfg.title,authorId:cfg.authorId,description:cfg.description,opening:cfg.opening,genre:cfg.genre||'Play',dateStart:cfg.date,dateEnd:cfg.date,source,sourceLabel:cfg.sourceLabel||(isPG?'Project Gutenberg, ebook '+cfg.id:'Source edition'),sourceText:'/texts/'+cfg.slug+'.txt',translator:cfg.translator||null,rights:cfg.rights||'public-domain',rightsNote,...(cfg.coauthor?{coauthor:cfg.coauthor}:{}),...(cfg.coauthors?{coauthor:cfg.coauthors.join(', ')}:{})};
 validateWork(work,authors);
 // Publish the selected drama and retained permission, not an unrelated or newer introduction.
 const publicText=cfg.title+'\n'+authors.find(a=>a.id===cfg.authorId).name+'\n'+(cfg.translator?'English text: '+cfg.translator+'\n':'')+'Source: '+source+'\n\n'+work.scenes.map(s=>s.label+'\n\n'+s.blocks.map(b=>(b.type==='speech'?b.speaker+'\n':'')+b.text).join('\n\n')).join('\n\n')+'\n\nSOURCE AND REUSE\n'+rightsNote+'\n\n'+license;
 const sourceSHA256=hash(original),publicTextSHA256=hash(publicText),existing=registry.find(p=>p.slug===cfg.slug),dataFile='works/'+cfg.slug+'.json';
 if(existing){const old=JSON.parse(fs.readFileSync(existing.dataFile));if(JSON.stringify(old)!==JSON.stringify(work)||hash(fs.readFileSync('public'+work.sourceText,'utf8'))!==publicTextSHA256)throw Error('Refusing changed published edition: '+cfg.slug);}
 else pending.push({work,publicText,dataFile,meta:{slug:cfg.slug,title:cfg.title,authorId:cfg.authorId,description:cfg.description,genre:work.genre,dateStart:cfg.date,dateEnd:cfg.date,source,sourceLabel:work.sourceLabel,sourceText:work.sourceText,rights:work.rights,rightsNote,translator:work.translator,sourceSHA256,dataFile,...(work.coauthor?{coauthor:work.coauthor}:{})}});
 receipts.push({slug:cfg.slug,source,sourceFile:sourceFile(cfg),sourceSHA256,publicTextSHA256,translator:work.translator,latestTextContributorDeath:latest||null,anonymousPublication:cfg.anonymousPublication||null,words,sections:work.scenes.length,speeches:blocks.filter(b=>b.type==='speech').length,opening:blocks.find(b=>b.type==='speech')?.text.slice(0,160),ending:blocks.at(-1).text.slice(-180)});
}
if(process.argv.includes('--write')){
 for(const row of pending){fs.writeFileSync(row.dataFile,JSON.stringify(row.work));fs.writeFileSync('public'+row.work.sourceText,row.publicText);registry.push(row.meta);}
 fs.writeFileSync('works/registry.json',JSON.stringify(registry,null,2)+'\n');fs.writeFileSync('docs/complete-editions-audit.json',JSON.stringify(receipts,null,2)+'\n');
}
console.log(JSON.stringify({validated:receipts.length,newWorks:pending.length,written:process.argv.includes('--write'),words:receipts.reduce((n,r)=>n+r.words,0)}));

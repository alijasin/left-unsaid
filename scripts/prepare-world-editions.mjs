import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editions} from '../world-editions.mjs';
import {parseEdition} from '../lib/world-parser.mjs';
import {parseExpansion} from '../lib/expansion-parser.mjs';
import {sourceLines} from '../public/annotation-anchors.js';
import {validateWork} from '../lib/work-validation.mjs';
const authors=JSON.parse(fs.readFileSync('author-registry.json')),registry=JSON.parse(fs.readFileSync('works/registry.json')),receipts=[];
for(const cfg of editions){
 const base='sources/world/'+cfg.id,html=fs.readFileSync(base+'.html','utf8'),original=fs.readFileSync(base+'.txt','utf8'),rdf=fs.readFileSync(base+'.rdf','utf8');
 if(!rdf.includes('Public domain in the USA.'))throw Error('Missing public-domain declaration.');
 const latest=Math.max(cfg.death,cfg.translatorDeath||0,cfg.editorDeath||0);
 if(latest+71>2026)throw Error('Selected contribution has not cleared life + 70.');
 if(cfg.anonymousPublication&&cfg.anonymousPublication+71>2026)throw Error('Anonymous translation has not cleared publication + 70.');
 const source='https://www.gutenberg.org/ebooks/'+cfg.id,author={id:cfg.authorId,name:cfg.name,years:cfg.years,bio:cfg.bio,source,sourceLabel:'Source edition · Project Gutenberg',starts:[{slug:cfg.slug,reason:'Start with '+cfg.title+'.'}]};
 const edition={...(cfg.expanded?parseExpansion:parseEdition)(html,cfg),slug:cfg.slug,title:cfg.title,authorId:cfg.authorId,description:cfg.description,opening:cfg.opening,genre:cfg.genre,dateStart:cfg.date,dateEnd:cfg.date,source,sourceLabel:'Project Gutenberg, ebook '+cfg.id,translator:cfg.translator||null,rights:'public-domain',rightsNote:'Project Gutenberg records this edition as public domain in the USA. '+(cfg.anonymousPublication?'Anonymous English translation, Athenian Society, '+cfg.anonymousPublication+'. ':cfg.translator?'English translation by '+cfg.translator+' (d. '+cfg.translatorDeath+'). ':cfg.editor?'Edited by '+cfg.editor+' (d. '+cfg.editorDeath+'). ':'Original English text. ')+(cfg.anonymousPublication?'The anonymous translation was published more than 70 full calendar years ago (EU Directive 2006/116/EC, Article 1(3)); no modern translation is used.':'Selected text contributors died more than 70 full calendar years ago; no modern translation is used.'),sourceText:'/texts/'+cfg.slug+'.txt'};
 const wordCount=edition.scenes.reduce((n,s)=>n+s.blocks.reduce((n,b)=>n+b.text.split(/\s+/).length,0),0);
 const readings={
  844:'Algernon treats music as an opportunity for expression rather than accuracy. The distinction introduces his habit of turning a practical question into a statement about taste.',
  2542:'Nora wants the Christmas tree hidden until it is ready. The ordinary work of arranging a celebration establishes the household through small purchases, errands and expectations.',
  7986:'Lopakhin’s opening question places us among the people waiting for an arrival. The household is not yet reunited: time is being measured by a train and a late-night vigil.',
  2027:'The play begins with a departure that nobody can quite complete. Madame Pernelle’s attempt to leave gives her a reason to judge each member of the household in turn.',
  779:'The Chorus begins by naming the kinds of grand public action this play will not present. Its subject is a scholar, so intellectual ambition takes the place of a military campaign.',
  3618:'The first exchange belongs to a household reacting to news of a battle. We encounter war through excited reports before hearing from anyone who has experienced the fighting.',
  14347:'Jean introduces the evening through his account of Miss Julia’s behaviour. Before she appears, the audience already has a description shaped by a servant’s position in the household.',
  14591:'The dedication addresses returning forms and remembered companions. Before the dramatic action begins, the poem places the act of writing inside a history of memory and loss.',
  31:'Oedipus addresses the suppliants as children. The word presents the king as a protective figure, while his questions show that he still needs others to explain the city’s suffering.',
  7998:'The comedy begins by discussing which jokes a comedy should use. Xanthias addresses his master, but his question also invites the audience to recognise the conventions being mocked.'
 };
 const first=edition.scenes[0],block=first.blocks.findIndex(b=>b.type==='speech'),text=first.blocks[block].text,unit=sourceLines(text,first.blocks[block].verse)[0],end=unit.end;
 first.notes=[{id:cfg.slug+'-opening',block,start:unit.start,end,quote:text.slice(unit.start,end),body:cfg.note||readings[cfg.id],title:'',tag:'',why:'',aiGenerated:true}];
 if(wordCount<cfg.minWords)throw Error(cfg.slug+': suspiciously short '+wordCount+' < '+cfg.minWords);
 if(cfg.acts&&new Set(edition.scenes.filter(s=>s.actLabel!=='Afterword').map(s=>s.act)).size!==cfg.acts)throw Error('Incomplete acts: '+cfg.slug);
 const sourceSHA256=createHash('sha256').update(original).digest('hex');
 receipts.push({slug:cfg.slug,source,translator:edition.translator,latestTextContributorDeath:cfg.anonymousPublication?null:latest,...(cfg.anonymousPublication?{anonymousPublication:cfg.anonymousPublication}:{}),sourceSHA256,sections:edition.scenes.length,words:wordCount,speeches:edition.scenes.reduce((n,s)=>n+s.blocks.filter(b=>b.type==='speech').length,0)});
 const existing=registry.find(p=>p.slug===cfg.slug);
 if(existing){const old=JSON.parse(fs.readFileSync(existing.dataFile));if(JSON.stringify(old.scenes)!==JSON.stringify(edition.scenes))throw Error('Refusing to overwrite a published edition: '+cfg.slug);continue;}
 if(!authors.some(a=>a.id===author.id))authors.push(author);
 validateWork(edition,authors);
 const dataFile='works/'+cfg.slug+'.json';
 fs.writeFileSync(dataFile,JSON.stringify(edition));fs.writeFileSync('public'+edition.sourceText,original);
 registry.push({slug:cfg.slug,title:cfg.title,authorId:cfg.authorId,description:cfg.description,genre:cfg.genre,dateStart:cfg.date,dateEnd:cfg.date,source,sourceLabel:edition.sourceLabel,sourceText:edition.sourceText,rights:edition.rights,rightsNote:edition.rightsNote,translator:edition.translator,sourceSHA256,dataFile});

}
fs.writeFileSync('author-registry.json',JSON.stringify(authors,null,2)+'\n');fs.writeFileSync('works/registry.json',JSON.stringify(registry,null,2)+'\n');
fs.writeFileSync('docs/world-editions-audit.json',JSON.stringify(receipts,null,2)+'\n');console.log(receipts);

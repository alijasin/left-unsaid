import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validateWork} from '../lib/work-validation.mjs';
const input=process.argv.slice(2).find(a=>!a.startsWith('--'));
if(!input)throw Error('Usage: node scripts/import-work.mjs bundle.json [--write]. Default is validation only.');
const bundle=JSON.parse(fs.readFileSync(path.resolve(input),'utf8'));
const authors=JSON.parse(fs.readFileSync('author-registry.json')),registry=JSON.parse(fs.readFileSync('works/registry.json'));
if(bundle.author&&!authors.some(a=>a.id===bundle.author.id)){
 if(!/^[a-z0-9-]+$/.test(bundle.author.id||'')||!bundle.author.name||!bundle.author.bio)throw Error('An author needs an ID, name and introduction.');
 authors.push(bundle.author);
}
const work=validateWork(bundle.work,authors);
if(typeof bundle.sourceText!=='string'||!bundle.sourceText.trim()||typeof bundle.licenseText!=='string'||!bundle.licenseText.trim())throw Error('Include the complete original sourceText and licenseText.');
if(registry.some(p=>p.slug===work.slug)||fs.existsSync('public/plays/'+work.slug+'.json')||fs.existsSync('works/'+work.slug+'.json')||fs.existsSync('public/texts/'+work.slug+'.txt'))throw Error('This work already exists. Never overwrite a published edition or its anchors.');
const sourceSHA256=createHash('sha256').update(bundle.sourceText).digest('hex');
if(!process.argv.includes('--write')){console.log(JSON.stringify({valid:true,slug:work.slug,sections:work.scenes.length,sourceSHA256,written:false}));}
else{
 fs.mkdirSync('works',{recursive:true});fs.mkdirSync('public/texts',{recursive:true});
 const sourceText='/texts/'+work.slug+'.txt',dataFile='works/'+work.slug+'.json';
 fs.writeFileSync('public'+sourceText,bundle.sourceText+'\n\n'+bundle.licenseText);
 fs.writeFileSync(dataFile,JSON.stringify({...work,sourceText}));
 registry.push({slug:work.slug,title:work.title,description:work.description,genre:work.genre||'Play',authorId:work.authorId,source:work.source,sourceLabel:work.sourceLabel||'Source edition',sourceText,rights:work.rights,rightsNote:work.rightsNote,sourceSHA256,dataFile,dateStart:work.dateStart,dateEnd:work.dateEnd});
 fs.writeFileSync('works/registry.json',JSON.stringify(registry,null,2)+'\n');fs.writeFileSync('author-registry.json',JSON.stringify(authors,null,2)+'\n');
 console.log(JSON.stringify({written:true,slug:work.slug,next:'Run npm run build:reader and review the work and author page before publishing.'}));
}

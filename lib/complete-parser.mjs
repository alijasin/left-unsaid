import {preprocessIbsen,preprocessStrindberg} from './ibsen-source.mjs';
import {preprocessGoethe} from './goethe-source.mjs';
import {preprocessMisanthrope} from './wikisource-drama.mjs';
import {preprocessPhysician} from './bibliomania-source.mjs';
import {sourceText} from './world-parser.mjs';
const numbers={FIRST:1,SECOND:2,THIRD:3,FOURTH:4,FIFTH:5,ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5,I:1,II:2,III:3,IV:4,V:5};
const roman=n=>['','I','II','III','IV','V'][n]||n;
const norm=s=>s.toUpperCase().replace(/[ÉÈÊ]/g,'E').replace(/Á/g,'A').replace(/[’]/g,"'").replace(/\s+/g,' ').trim();
export function parseComplete(html,cfg){
 if(!cfg.preprocessed){
  if(cfg.profile==='ibsen-collected')html=preprocessIbsen(html);
  if(cfg.profile==='strindberg-small-c')html=preprocessStrindberg(html);
  if(cfg.profile==='goethe-oll')html=preprocessGoethe(html,cfg);
  if(cfg.profile==='bibliomania')html=preprocessPhysician(html,cfg);
  if(cfg.profile==='misanthrope-wiki')html=preprocessMisanthrope(html,cfg);
  cfg={...cfg,preprocessed:true};
 }
 if(cfg.parts){
  const scenes=[],characters=new Map();let offset=0;
  for(const [index,part]of cfg.parts.entries()){
   const base={...cfg,parts:null,startHeading:undefined,startText:undefined,afterHeading:undefined,occurrence:undefined,stopHeading:undefined,stopText:undefined,...part};
   const result=parseComplete(html,base);for(const item of result.characters)characters.set(item[0],item);
   for(const scene of result.scenes)scenes.push({...scene,id:'part-'+(index+1)+'-'+scene.id,act:scene.act+offset,label:part.title+' · '+scene.label,title:part.title+' · '+scene.title,actLabel:part.title+' · '+scene.actLabel});
   offset=Math.max(...scenes.map(s=>s.act));
  }
  return {scenes,characters:[...characters.values()],structureLabel:cfg.parts.length+' parts · '+scenes.length+' reading sections'};
 }
 if(cfg.stopHTML)cfg={...cfg,sourceEnd:cfg.stopHTML};
 if(cfg.id===15850)html=html.slice(0,html.indexOf('<div class="intro_ad">'));
 if(cfg.id===885)html=html.slice(0,html.indexOf('northumberland press'));
 if(cfg.sourceStart){const at=html.indexOf(cfg.sourceStart);if(at<0)throw Error('Missing source start '+cfg.slug);html=html.slice(at);}
 if(cfg.sourceEnd){const at=html.indexOf(cfg.sourceEnd);if(at<0)throw Error('Missing source end '+cfg.slug);html=html.slice(0,at);}
 if(cfg.id===16169)html=html.replace(/<p\b[^>]*>\s*Actus (\d)[.]?(?: Scena [^<]*)?\s*<\/p>/gi,'<h2>ACT $1</h2>');
 // Footnotes can span several HTML paragraphs; remove the whole balanced note.
 for(let start;(start=html.search(/\[Footnote:/i))>=0;){let depth=0,end=start;for(;end<html.length;end++){if(html[end]==='[')depth++;if(html[end]===']'&&!--depth){end++;break;}}if(depth)throw Error('Unclosed editorial footnote: '+cfg.slug);html=html.slice(0,start)+html.slice(end);}
 // This adapter is separate so new layout rules cannot move published anchors.
 html=html.replace(/<div\b[^>]*class=["'][^"']*\bpoem(?:top)?\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi,'<pre class="verse">$1</pre>');
 html=html.replace(/<p\b[^>]*>\s*(<pre\b[\s\S]*?<\/pre>)\s*<\/p>/gi,'$1');
 if(cfg.preDialogue)html=html.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi,(_,body)=>body.split(/\n\s*\n/).map(p=>'<p class="dialog">'+p+'</p>').join(''));
 html=html.replace(/<span\b[^>]*class=["']speaker["'][^>]*>([\s\S]*?)<\/span>/gi,(_,name)=>'<span class="smcap">'+sourceText(name).replace(/\.$/,'')+'</span>. ');
 const clean=s=>s.replace(/\[Footnote:[\s\S]*?\]/gi,'').replace(/<a\b[^>]*(?:href=["']#(?:Footnote|footnote|linknote|note-|fn)|class=["'][^"']*noteref)[^>]*>[\s\S]*?<\/a>/gi,'').replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi,a=>/^\[?\d+\]?$/.test(sourceText(a))?'':a).replace(/<span\b[^>]*class=["'][^"']*(?:pagenum|pageno|dpgn|linenum)[^"']*["'][^>]*>[\s\S]*?<\/span>/gi,'');
 let tokens=[...html.matchAll(/<(h[1-6]|p|pre)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map(m=>({tag:m[1],attrs:m[2],html:clean(m[3]),text:sourceText(clean(m[3]),{pre:m[1]==='pre'||Boolean(cfg.physicalVerse)})})).filter(t=>!/class=["'][^"']*\btoc\b/.test(t.attrs));
 const heading=(t,s)=>/^h/.test(t.tag)&&norm(t.text)===norm(s);
 let from=0;
 if(cfg.afterHeading){from=tokens.findIndex(t=>heading(t,cfg.afterHeading));if(from<0)throw Error('Missing heading '+cfg.afterHeading);}
 if(cfg.startHeading){const hits=tokens.map((t,i)=>i>=from&&heading(t,cfg.startHeading)?i:-1).filter(i=>i>=0);from=hits[(cfg.occurrence||1)-1];if(from===undefined)throw Error('Missing start '+cfg.slug);}
 if(cfg.startText){from=tokens.findIndex((t,i)=>i>=from&&norm(t.text).startsWith(norm(cfg.startText)));if(from<0)throw Error('Missing opening '+cfg.slug);}
 tokens=tokens.slice(from);
 const end=tokens.findIndex((t,i)=>i>0&&(cfg.stopHeading&&heading(t,cfg.stopHeading)||cfg.stopText&&norm(t.text).startsWith(norm(cfg.stopText))||/THE FULL PROJECT GUTENBERG/.test(t.text)||/^FOOTNOTES[:.]?$/i.test(t.text)));
 if(end>=0)tokens=tokens.slice(0,end);
 let framingLabel='',inCast=false,partTitle='',act=1,current=null,serial=0,speaker='',buffer=[],stage=false;const scenes=[],seen=new Set(),roles=Object.fromEntries(Object.entries(cfg.roles||{}).filter(([n])=>n.length<45&&!/[\[\]]/.test(n)).map(([n,r])=>[norm(n),r]));
 for(const t of tokens){
  const label=/^\s*(?:<(?:i|b)>\s*)?<span\b[^>]*class=["'][^"']*(?:smcap|smallcaps|sc|cnm)[^"']*["'][^>]*>([\s\S]*?)<\/span>/.exec(t.html);
  if(label){const n=norm(sourceText(label[1]).replace(/\.$/,''));if(n.length<45&&!/^(?:SCENE|ACT|CURTAIN|THE END|FINIS)\b/.test(n))roles[n]??='A speaker in this play';}
  const bare=norm(t.text.replace(/\.$/,''));if(t.tag==='p'&&/^[A-ZÆŒÉÈ .'’—-]{2,40}$/.test(bare)&&bare===t.text.replace(/\.$/,'')&&!/^(?:ACT|SCENE|THE |END|CURTAIN|FINIS|CHORUS OF|FIRST ACT|SECOND ACT)\b/.test(bare))roles[bare]??='A speaker in this play';
 }
 const known=name=>Object.hasOwn(roles,norm(name));
 function section(label,sceneLabel=label,actLabel='Act '+roman(act)){serial++;current={id:'part-'+serial,act,scene:serial,label,title:label,actLabel,sceneLabel,location:'',summary:'',thread:'',blocks:[],notes:[]};scenes.push(current);}
 function flush(){let text=buffer.join(cfg.verse&&!current?.afterword?'\n':' ').trim();buffer=[];if(!text)return;if(!current)section('Section 1','Section 1','Play');
  if(cfg.continuous&&current.blocks.reduce((n,b)=>n+b.text.length,0)>10500)section('Section '+(serial+1),'Section '+(serial+1),'Play');
  current.blocks.push(stage||!speaker?{type:'stage',text}:{type:'speech',speaker,text,verse:Boolean((cfg.verse||cfg.prologueVerse&&current.actLabel==='Prologue')&&!current.afterword)});if(speaker&&!stage)seen.add(speaker);
 }
 function voice(name){return norm(name.replace(/\.$/,''));}
 if(cfg.implicitAct)section('Act I','Act I','Act I');
 for(const t of tokens){
  const value=t.text.replace(/\[\d+\]/g,'').replace(/\n\s*\n/g,'\n').trim();if(!value||/^End of Project Gutenberg|^\*\*\* END OF/.test(value)||/^[*\s]+$/.test(value)||/class=["'][^"']*footnote|id=["'](?:fn-\d|Footnote)/i.test(t.attrs))continue;
  if(inCast&&!/^ACT /.test(value))continue;
  const partMatch=cfg.partHeadings&&/^PART ([IVX]+)[—. -]*(.*)$/i.exec(value);
  if(partMatch){flush();partTitle='Part '+partMatch[1].toUpperCase()+(partMatch[2]?' · '+partMatch[2]:'');act=({I:1,II:2,III:3,IV:4,V:5})[partMatch[1]]||act+1;speaker='';section(partTitle,partTitle,partTitle);continue;}
  if(/^DRAMATIS PERSONAE[.]?/.test(value)||/^\* The game played is/.test(value))continue;
  const actMatch=/^ACT (?:(?:THE )?(FIRST|SECOND|THIRD|FOURTH|FIFTH|ONE|TWO|THREE|FOUR|FIVE|I|II|III|IV|V|1|2|3|4|5))[.]?$|^(FIRST|SECOND|THIRD|FOURTH|FIFTH) ACT$/.exec(value.replace(/\s+(?:FIRST|SECOND) SCENE$/,''));
  if(actMatch){inCast=false;framingLabel='';flush();const local=numbers[actMatch[1]||actMatch[2]]||Number(actMatch[1]);if(!partTitle)act=local;speaker='';section(partTitle?partTitle+' · Act '+roman(local):'Act '+roman(act),'Act '+roman(local),partTitle||'Act '+roman(act));continue;}
  if(/^(?:PROLOGUE|INDUCTION|EPILOGUE)[.]?$/.test(value)&&/^h/.test(t.tag)){flush();speaker='';const label=value[0]+value.slice(1).toLowerCase().replace(/\.$/,'');section(label,label,label);framingLabel=label;if(label==='Prologue')speaker=cfg.prologueSpeaker||'';continue;}
  const sc=/^SCENE ([IVXL]+)[.\s—-]*(.*)$/i.exec(value.replace(/^\[|\]$/g,''));
  if(sc&&(cfg.sceneDivisions||/^h/.test(t.tag))){flush();speaker='';section(cfg.sceneOnly?'Scene '+sc[1].toUpperCase():(framingLabel||'Act '+roman(act))+' · Scene '+sc[1].toUpperCase(),'Scene '+sc[1].toUpperCase(),cfg.sceneOnly?'Play':framingLabel||undefined);if(sc[2])current.blocks.push({type:'stage',text:sc[2]});continue;}
  if(t===tokens[0]&&/^h/.test(t.tag)&&cfg.startHeading&&!/^(?:ACT|PROLOGUE|PART|SCENE|FIRST ACT)\b/.test(norm(value)))continue;
  if(/^h/.test(t.tag)&&/^(?:DRAMATIS PERSON(?:AE|Æ)|PERSONS|CHARACTERS)[.]?$/.test(value)){flush();speaker='';stage=true;inCast=true;continue;}
  if(/^h/.test(t.tag)&&/^[A-ZÆŒÉÈ][A-ZÆŒÉÈ .'-]{0,35}\.\s+/.test(value)){t.tag='p';}
  if(/^h/.test(t.tag)&&known(value.replace(/\.$/,''))){flush();speaker=voice(value);stage=false;continue;}
  if(/^h/.test(t.tag)){if(/INTERLUDE|BALLET/.test(value)){flush();speaker='';section(value[0]+value.slice(1).toLowerCase(),'Interlude');}continue;}
  if(cfg.afterword&&/^The rest of the story/i.test(value)){flush();act=6;section('Afterword · Spoilers','Afterword','Afterword');current.afterword=true;speaker='AUTHOR';roles.AUTHOR='Bernard Shaw’s afterword';}
  if(current?.afterword){stage=false;buffer=[value];flush();continue;}
  if(!current){if(!cfg.continuous&&!cfg.prologue)continue;section(cfg.prologue?'Prologue':'Section 1',cfg.prologue?'Prologue':'Section 1',cfg.prologue?'Prologue':'Play');}
  if(/^(?:ACT DROP|THE END|CURTAIN|TABLEAU|FINIS|The curtain (?:slowly )?falls)\.?$/i.test(value)){flush();stage=true;buffer=[value];flush();continue;}
  if(/class=["'][^"']*\b(?:sdn|stage|stage-direction)\b/.test(t.attrs)){flush();stage=true;buffer=[value];flush();continue;}
  if(cfg.firstSpeaker&&!speaker&&/^(?:poetry|verse)$/.test(/class=["']([^"']+)/.exec(t.attrs)?.[1]||''))speaker=norm(cfg.firstSpeaker);
  // Speaker names printed in small capitals are title case in the source HTML.
  const marked=/^\s*(?:<i>)?<span\b[^>]*class=["'][^"']*(?:smcap|smallcaps|sc|cnm)[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*(?:<\/i>)?\s*\./i.exec(t.html);
  if(marked){roles[voice(sourceText(marked[1]))]??='A speaker in this edition';}
  const labelOnly=/^\s*<span\b[^>]*class=["'][^"']*(?:smcap|smallcaps|sc|cnm)[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*([\s\S]*)$/i.exec(t.html);
  if(labelOnly&&known(sourceText(labelOnly[1]).replace(/\.$/,''))&&(!sourceText(labelOnly[2])||/^[[(]/.test(sourceText(labelOnly[2]))&&/^[[(][\s\S]*[)\]]\.?$/.test(sourceText(labelOnly[2])))){
   flush();speaker=voice(sourceText(labelOnly[1]));stage=false;if(sourceText(labelOnly[2])){stage=true;buffer=[sourceText(labelOnly[2])];flush();stage=false;}continue;
  }
  if(t.tag==='pre'&&cfg.preStage){flush();stage=true;buffer=[value];flush();continue;}
  if(cfg.verse&&/class=["']char["']/.test(t.attrs)){
   flush();const name=value.replace(/\.$/,'');
   if(known(name)){speaker=norm(name);stage=false;continue;}
   const leading=Object.keys(roles).find(n=>norm(value).startsWith(n+', '));if(leading)speaker=leading;
   stage=true;buffer=[value];flush();continue;
  }
  if(!cfg.verse){
   flush();let name='',text=value;
   const names=Object.keys(roles).sort((a,b)=>b.length-a.length);
   const matched=names.find(n=>{const prefix=norm(value.slice(0,n.length));return prefix===n&&(/[.]/.test(value[n.length]||'.')||Boolean(labelOnly)&&/[[(]/.test(value[n.length]||'')||/class=["'][^"']*dialog/.test(t.attrs)&&value.slice(0,n.length)===value.slice(0,n.length).toUpperCase()&&/[\s[(]/.test(value[n.length]||'.')||[8688,8689].includes(cfg.id)&&/[\s(]/.test(value[n.length]||'.'));});
   const candidate=/^([A-ZÆŒÉÈ][A-ZÆŒÉÈ .'’—-]{0,60})\.\s+/.exec(value);
   const upper=candidate&&!/^(?:MR|MRS|DR|ST|MISS)$/.test(candidate[1])?candidate:null;
   if(matched){name=matched;text=value.slice(matched.length).replace(/^\.\s*/,'').trimStart();}
   else if(marked){name=voice(sourceText(marked[1]));text=value.slice(sourceText(marked[1]).length).replace(/^\.\s*/,'').trimStart();}
   else if(upper){name=voice(upper[1]);text=value.slice(upper[0].length);}
   if(name){speaker=name;stage=false;buffer=[text];flush();}
   else if(/^[A-ZÆŒÉÈ .'’—-]{2,60}\.?$/.test(value)&&!/\bSCENE|CURTAIN|TABLEAU|ACT DROP|THE END\b/.test(value)){speaker=voice(value);seen.add(speaker);}
   else{stage=!speaker||/^\s*[[\x28][\s\S]*[\]\x29]\s*\.?$/.test(value)||/^(?:Enter|Exit|Exeunt|Curtain|TABLEAU|THE END|ACT DROP)\b/i.test(value)||/class=["'][^"']*(?:stage|char)[^"']*["']/.test(t.attrs)||/^\s*<(?:i|em)>[\s\S]*<\/(?:i|em)>\s*\.?\s*$/.test(t.html);buffer=[value];flush();}
   continue;
  }
  for(const m of t.html.matchAll(/(?:^|\n|<br\s*\/?>)\s*<i>\s*([\p{Lu}][\p{L}. -]{0,35})\.\s*<\/i>/gu))if(!/^(?:Enter|Exit|Exeunt|Aside|To)\b/i.test(m[1]))roles[voice(m[1])]??='A speaker in this edition';
  flush();let balance=0;stage=false;
  for(const line of value.split('\n')){
   if(!line){buffer.push('');continue;}
   const names=Object.keys(roles).sort((a,b)=>b.length-a.length),matched=names.find(n=>norm(line.slice(0,n.length))===n&&/^\.\s+/.test(line.slice(n.length)));
   const generic=/^([A-ZÆŒÉÈ][A-ZÆŒÉÈ -]{0,35})\.\s+(.+)$/.exec(line);
   const prefix=matched?[line.slice(0,matched.length+2),matched,line.slice(matched.length).replace(/^\.\s+/,'')]:generic,bare=voice(line);
   const printed=Boolean(prefix);
   if(known(bare)||printed){flush();speaker=printed?voice(prefix[1]):bare;stage=false;balance=0;if(printed)buffer.push(prefix[2]);continue;}
   const next=balance>0||/^[[(]|^(?:Enter|Re-enter|Exit|Exeunt)\b/.test(line);
   if(next!==stage){flush();stage=next;}buffer.push(line);if(next)balance=Math.max(0,balance+(line.match(/[[\x28]/g)||[]).length-(line.match(/[\]\x29]/g)||[]).length);
  }flush();
 }
 flush();const nonempty=scenes.filter(s=>s.blocks.length).map(({afterword,...s})=>s);
 if(!seen.size)throw Error('No speakers: '+cfg.slug);
 return {scenes:nonempty,characters:[...new Set([...Object.keys(cfg.roles||{}).filter(n=>n.length<45&&!/[\[\]]/.test(n)).map(norm),...seen])].map(n=>[n,roles[n]||'A speaker in this edition','']),structureLabel:cfg.afterword?'5 acts · with the author’s afterword':cfg.continuous?'Continuous play · '+nonempty.length+' reading sections':undefined};
}

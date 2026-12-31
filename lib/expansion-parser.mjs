import {sourceText} from './world-parser.mjs';
const numbers={FIRST:1,SECOND:2,THIRD:3,FOURTH:4,FIFTH:5,ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5,I:1,II:2,III:3,IV:4,V:5};
const roman=n=>['','I','II','III','IV','V'][n]||n;
const norm=s=>s.toUpperCase().replace(/[ÉÈÊ]/g,'E').replace(/Á/g,'A').replace(/[’]/g,"'").replace(/\s+/g,' ').trim();
export function parseExpansion(html,cfg){
 if(cfg.id===15850)html=html.slice(0,html.indexOf('<div class="intro_ad">'));
 if(cfg.id===885)html=html.slice(0,html.indexOf('northumberland press'));
 // This adapter is separate so new layout rules cannot move published anchors.
 html=html.replace(/<div\b[^>]*class=["'][^"']*\bpoem(?:top)?\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi,'<pre class="verse">$1</pre>');
 const clean=s=>s.replace(/<a\b[^>]*(?:href=["']#(?:Footnote|footnote|linknote|note-|fn)|class=["'][^"']*noteref)[^>]*>[\s\S]*?<\/a>/gi,'').replace(/<span\b[^>]*class=["'][^"']*pagenum[^"']*["'][^>]*>[\s\S]*?<\/span>/gi,'');
 let tokens=[...html.matchAll(/<(h[1-6]|p|pre)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map(m=>({tag:m[1],attrs:m[2],html:clean(m[3]),text:sourceText(clean(m[3]),{pre:m[1]==='pre'||cfg.id===20288})}));
 const heading=(t,s)=>/^h/.test(t.tag)&&norm(t.text)===norm(s);
 let from=0;
 if(cfg.afterHeading){from=tokens.findIndex(t=>heading(t,cfg.afterHeading));if(from<0)throw Error('Missing heading '+cfg.afterHeading);}
 if(cfg.startHeading){const hits=tokens.map((t,i)=>i>=from&&heading(t,cfg.startHeading)?i:-1).filter(i=>i>=0);from=hits[(cfg.occurrence||1)-1];if(from===undefined)throw Error('Missing start '+cfg.slug);}
 if(cfg.startText){from=tokens.findIndex((t,i)=>i>=from&&norm(t.text).startsWith(norm(cfg.startText)));if(from<0)throw Error('Missing opening '+cfg.slug);}
 tokens=tokens.slice(from);
 const end=tokens.findIndex((t,i)=>i>0&&(cfg.stopHeading&&heading(t,cfg.stopHeading)||/THE FULL PROJECT GUTENBERG/.test(t.text)||/^FOOTNOTES[:.]?$/i.test(t.text)));
 if(end>=0)tokens=tokens.slice(0,end);
 let act=1,current=null,serial=0,speaker='',buffer=[],stage=false;const scenes=[],seen=new Set(),roles=Object.fromEntries(Object.entries(cfg.roles).map(([n,r])=>[norm(n),r]));
 const known=name=>Object.hasOwn(roles,norm(name));
 function section(label,sceneLabel=label,actLabel='Act '+roman(act)){serial++;current={id:'part-'+serial,act,scene:serial,label,title:label,actLabel,sceneLabel,location:'',summary:'',thread:'',blocks:[],notes:[]};scenes.push(current);}
 function flush(){let text=buffer.join(cfg.verse&&!current?.afterword?'\n':' ').trim();buffer=[];if(!text)return;if(!current)section('Section 1','Section 1','Play');
  if(cfg.continuous&&current.blocks.reduce((n,b)=>n+b.text.length,0)>10500)section('Section '+(serial+1),'Section '+(serial+1),'Play');
  current.blocks.push(stage||!speaker?{type:'stage',text}:{type:'speech',speaker,text,verse:Boolean(cfg.verse&&!current.afterword)});if(speaker&&!stage)seen.add(speaker);
 }
 function voice(name){return norm(name.replace(/\.$/,''));}
 for(const t of tokens){
  const value=t.text.replace(/\[\d+\]/g,'').replace(/\n\s*\n/g,'\n').trim();if(!value||/^End of Project Gutenberg|^\*\*\* END OF/.test(value)||/^[*\s]+$/.test(value)||/footnote|id=["'](?:fn|Footnote)/i.test(t.attrs))continue;
  const actMatch=/^ACT (?:(?:THE )?(FIRST|SECOND|THIRD|FOURTH|FIFTH|ONE|TWO|THREE|FOUR|FIVE|I|II|III|IV|V))[.]?$|^(FIRST|SECOND|THIRD|FOURTH|FIFTH) ACT$/.exec(value);
  if(actMatch){flush();act=numbers[actMatch[1]||actMatch[2]];speaker='';section('Act '+roman(act),'Act '+roman(act));continue;}
  const sc=/^SCENE ([IVXL]+)[.\s—-]*(.*)$/i.exec(value);
  if(sc&&(cfg.sceneDivisions||/^h/.test(t.tag))){flush();speaker='';section('Act '+roman(act)+' · Scene '+sc[1].toUpperCase(),'Scene '+sc[1].toUpperCase());if(sc[2])current.blocks.push({type:'stage',text:sc[2]});continue;}
  if(/^h/.test(t.tag)){if(/INTERLUDE/.test(value)){flush();speaker='';section(value[0]+value.slice(1).toLowerCase(),'Interlude');}continue;}
  if(cfg.afterword&&/^The rest of the story/i.test(value)){flush();act=6;section('Afterword · Spoilers','Afterword','Afterword');current.afterword=true;speaker='AUTHOR';roles.AUTHOR='Bernard Shaw’s afterword';}
  if(current?.afterword){stage=false;buffer=[value];flush();continue;}
  if(!current){if(!cfg.continuous&&!cfg.prologue)continue;section(cfg.prologue?'Prologue':'Section 1',cfg.prologue?'Prologue':'Section 1',cfg.prologue?'Prologue':'Play');}
  if(/^(?:ACT DROP|THE END|CURTAIN|TABLEAU)\.?$/i.test(value)){flush();stage=true;buffer=[value];flush();continue;}
  // Speaker names printed in small capitals are title case in the source HTML.
  const marked=/^\s*(?:<i>)?<span\b[^>]*class=["'][^"']*(?:smcap|smallcaps)[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*(?:<\/i>)?\s*\./i.exec(t.html);
  if(marked){roles[voice(sourceText(marked[1]))]??='A speaker in this edition';}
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
   const matched=names.find(n=>{const prefix=norm(value.slice(0,n.length));return prefix===n&&(/[.]/.test(value[n.length]||'.')||/class=["'][^"']*dialog/.test(t.attrs)&&/[\s[(]/.test(value[n.length]||'.')||cfg.id===8688&&/[\s(]/.test(value[n.length]||'.'));});
   const upper=/^([A-ZÆŒÉÈ][A-ZÆŒÉÈ .'’—-]{1,60}?)\.\s+/.exec(value);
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
 return {scenes:nonempty,characters:[...new Set([...Object.keys(cfg.roles).map(norm),...seen])].map(n=>[n,roles[n]||'A speaker in this edition','']),structureLabel:cfg.afterword?'5 acts · with the author’s afterword':cfg.continuous?'Continuous play · '+nonempty.length+' reading sections':undefined};
}

const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',mdash:'—',ndash:'–',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',hellip:'…',aelig:'æ',AElig:'Æ',oelig:'œ',OElig:'Œ',eacute:'é',Eacute:'É',uuml:'ü',ouml:'ö',auml:'ä',szlig:'ß',egrave:'è',agrave:'à',ccedil:'ç',pound:'£'};
export function sourceText(html,{pre=false}={}){
 const clean=html.replace(/<a\b[^>]*(?:id=["'](?:noteref|FNanchor)|href=["']#(?:note-|Footnote|fn|linknote))[^>]*>[\s\S]*?<\/a>/gi,'').replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,'').replace(/<br\s*\/?\s*>/gi,'\u0001').replace(/<[^>]*>/g,'');
 return clean.replace(/&#(x[\da-f]+|\d+);/gi,(_,v)=>String.fromCodePoint(v[0].toLowerCase()==='x'?parseInt(v.slice(1),16):Number(v))).replace(/&([a-z]+);/gi,(_,name)=>entities[name]??'&'+name+';').replace(/\r/g,'').split(pre?/\n|\u0001/:/\u0001/).map(line=>line.replace(/\s+/g,' ').trim()).join('\n').trim();
}
const roman=n=>['','I','II','III','IV','V'][n]||String(n);
const ordinals={FIRST:1,SECOND:2,THIRD:3,FOURTH:4,FIFTH:5,ONE:1,TWO:2,THREE:3,FOUR:4,I:1,II:2,III:3,IV:4,V:5};
export function parseEdition(html,cfg){
 const tokens=[...html.matchAll(/<(h[1-6]|p|pre)\b([^>]*)>([\s\S]*?)<\/\1>/gi)].map(m=>({tag:m[1],attrs:m[2],html:m[3],text:sourceText(m[3],{pre:m[1]==='pre'})}));
 const heading=(t,value)=>/^h/.test(t.tag)&&t.text===value;
 let selected=tokens,scenes=[],current=null,act=1,number=0;
 if(cfg.id===844)selected=tokens.slice(tokens.findIndex(t=>heading(t,'FIRST ACT')));
 if(cfg.id===2542||cfg.id===3618)selected=tokens.slice(tokens.findIndex(t=>heading(t,'ACT I')));
 if(cfg.id===2027)selected=tokens.slice(tokens.findIndex(t=>heading(t,'ACT I')));
 if(cfg.id===7986)selected=tokens.slice(tokens.findIndex(t=>heading(t,'THE CHERRY ORCHARD'))).filter((t,i)=>i>0);
 if(cfg.id===14347){const people=tokens.findIndex(t=>heading(t,'PERSONS'));selected=tokens.slice(tokens.findIndex((t,i)=>i>people&&heading(t,'SCENE')));selected=selected.slice(0,selected.findIndex(t=>heading(t,'THE STRONGER')));}
 if(cfg.id===31){const cast=tokens.findIndex(t=>heading(t,'DRAMATIS PERSONAE')),start=tokens.findIndex((t,i)=>i>cast&&heading(t,'OEDIPUS THE KING'));selected=tokens.slice(start);selected=selected.slice(0,selected.findIndex(t=>heading(t,'FOOTNOTES')));}
 if(cfg.id===779)selected=tokens.filter(t=>t.tag==='pre'&&t.text.includes('FROM THE QUARTO OF 1604.'));
 if(cfg.id===7998)selected=tokens.filter(t=>t.tag==='pre'&&t.text.includes('Shall I crack any'));
 if(cfg.faust)selected=tokens.slice(tokens.findIndex(t=>heading(t,'DEDICATION')));
 const stop=selected.findIndex(t=>/THE FULL PROJECT GUTENBERG/.test(t.text));if(stop>=0)selected=selected.slice(0,stop);
 if(!selected.length)throw Error('No drama selected for '+cfg.id);
 function section({label,title,actLabel,sceneLabel,id}={}){
  number++;current={id:id||'section-'+number,act,scene:number,actLabel:actLabel||'Play',sceneLabel:sceneLabel||'Section '+number,label:label||'Section '+number,title:title||label||'Section '+number,location:'',summary:'',thread:'',blocks:[],notes:[]};scenes.push(current);
 }
 let speaker='',buffer=[],asStage=false,brackets=0;const seen=new Set();
 function flush(){if(!buffer.length)return;let text=buffer.join(cfg.verse?'\n':' ').trim();buffer=[];if(!text)return;
  if(!current)section();if(cfg.continuous&&current.blocks.reduce((n,b)=>n+b.text.length,0)>10500)section();
  let verse=Boolean(cfg.verse);if(cfg.id===779&&/WAGNER|CLOWN|ROBIN|RALPH|HORSE-COURSER/.test(speaker))verse=false;
  current.blocks.push(asStage||!speaker?{type:'stage',text}:{type:'speech',speaker,text,verse});if(!asStage&&speaker)seen.add(speaker);
 }
 const voice=name=>Boolean(cfg.roles[name]||/^(?:FIRST|SECOND|THIRD|FOURTH|OLD|YOUNG|A|AN|THE) [A-ZÆŒ ’'-]+$/.test(name)||/^CHORUS\b/.test(name));
 for(const token of selected){
  if(/^h/.test(token.tag)){
   const value=token.text,actMatch=/^(?:ACT ([IVX]+|ONE|TWO|THREE|FOUR|FIVE)|((?:FIRST|SECOND|THIRD|FOURTH|FIFTH)) ACT)$/.exec(value);
   if(actMatch){flush();act=ordinals[actMatch[1]||actMatch[2]];speaker='';if(cfg.id!==2027)section({label:'Act '+roman(act),actLabel:'Act '+roman(act),sceneLabel:'Act '+roman(act),id:'act-'+act});continue;}
   if(cfg.id===2027&&/^SCENE [IVXL]+$/.test(value)){flush();speaker='';const label='Act '+roman(act)+' · '+value[0]+value.slice(1).toLowerCase();section({label,actLabel:'Act '+roman(act),sceneLabel:value[0]+value.slice(1).toLowerCase()});continue;}
   if(cfg.faust&&/^(DEDICATION|PRELUDE AT THE THEATRE|PROLOGUE IN HEAVEN|[IVX]+)$/.test(value)){flush();speaker=value==='DEDICATION'?'POET':'';section({label:/^[IVX]+$/.test(value)?'Scene '+value:value[0]+value.slice(1).toLowerCase(),actLabel:'Faust, Part One',sceneLabel:/^[IVX]+$/.test(value)?'Scene '+value:value[0]+value.slice(1).toLowerCase()});continue;}
   if(cfg.id===14347&&/PANTOMIME|BALLET/.test(value)){flush();asStage=true;buffer=[value];flush();}
   continue;
  }
  let value=token.text;if(!value||/^End of Project Gutenberg|^\*\*\* END OF/.test(value))continue;
  if(cfg.id===7998)value=value.replace(/^AESCH\. EUR\./gm,'AESCHYLUS AND EURIPIDES.');
  if(cfg.id===779)value=value.replace(/^FROM THE QUARTO OF 1604\.\s*/,'');
  if(/<\/?[^>]+>/.test(value))throw Error('Unparsed markup');
  if(!current&&!cfg.continuous)continue;
  if(!cfg.verse){
   flush();const match=/^([A-ZÆŒ][A-ZÆŒ .'’—-]{0,60}?)\.\s+/.exec(value);
   if(match){speaker=match[1];value=value.slice(match[0].length);asStage=false;}
   else asStage=/^\s*[\[(]/.test(value)||/class=["'][^"']*stage/.test(token.attrs)||/^\s*<i\b[\s\S]*<\/i>\s*$/.test(token.html)||/^(?:TABLEAU|Curtain[.!]?|The curtain)/i.test(value)||!speaker;
   buffer=[value];flush();continue;
  }
  flush();asStage=false;brackets=0;
  for(const line of value.split('\n')){
   if(!line){buffer.push('');continue;}
   const inline=/^([A-ZÆŒ][A-ZÆŒ .'’—-]{0,60}?)\.\s+(.+)$/.exec(line);
   const standalone=line.replace(/\.$/,'');
   if(voice(standalone)||inline&&voice(inline[1])){flush();speaker=inline?inline[1]:standalone;asStage=false;brackets=0;if(inline)buffer.push(inline[2]);continue;}
   const stage=brackets>0||/^\s*[\[(]/.test(line)||/^(?:Enter|Re-enter|Exit|Exeunt)\b/.test(line);
   if(stage!==asStage){flush();asStage=stage;}
   buffer.push(line);if(stage){brackets+=(line.match(/[\[(]/g)||[]).length-(line.match(/[\])]/g)||[]).length;brackets=Math.max(0,brackets);}
  }
  flush();
 }
 flush();scenes=scenes.filter(s=>s.blocks.length);
 const characters=[...new Set([...Object.keys(cfg.roles),...seen])].map(name=>[name,cfg.roles[name]||'A speaker in this play','']);
 if(!scenes.length||!seen.size)throw Error('No speakers in '+cfg.slug);
 return {scenes,characters,structureLabel:cfg.faust?'Part One · 25 scenes, with dedication, prelude and prologue':cfg.continuous?'Continuous play · '+scenes.length+' reading sections':undefined};
}

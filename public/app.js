import {sourceSpeakerMarks} from './source-display.js';
import {presentationFor} from './reading-presentation.js';
import {novelSourceLines} from './prose-breaks.js';
import {passageFromURL,passageHref} from './passage-url.js';
import {installReadingComfort} from './reading-comfort.js';
import { partitionPassage, sourceLines, lineRangeActions, passageContext, annotationPassages } from './annotation-anchors.js';
import { EDITORIAL_AUTHOR } from './editorial-author.js';
import { resolvePassage } from './passage-links.js';
import { startReadingTracker } from './reading-tracker.js';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const playSlug=document.getElementById('reader-app')?.dataset.play||'the-merchant-of-venice';
const key=playSlug==='the-merchant-of-venice'?'margin-merchant-reading-v2':'margin-reading-'+playSlug+'-v1';
const roman=['','I','II','III','IV','V'];
let searchCleanup=null;
let data,sceneIndex=0,noteIndex=0,saveTimer,restoring=false,lastFocus,storage=true,saved={};
let communityAnchors=[],activeAnchor=null,pendingAnchors=null,lineLayoutFrame=0,hiddenEditorialIds=new Set();
let composingAnchor=null,lineControlsLocked=false,lineControlsHidden=false,bookmarkAnchors=[],bookmarksBusy=false;
let revealedControls=null;
try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};if(localStorage.getItem('margin-progress-accounts-used'))saved={highlights:saved.highlights};}catch{storage=false}
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
const scene=()=>data.scenes[sceneIndex];
const readingVerse=block=>presentationFor(data,scene(),block).verse;
const isNovel=()=>data?.genre==='Novel';
const sceneName=s=>s.label||`Act ${roman[s.act]} · Scene ${s.scene}`;
const actName=number=>data.scenes.find(s=>s.act===number)?.actLabel||`Act ${roman[number]}`;
const normalized=s=>s.toLocaleLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
function characterMatchRank(character,query){
 const name=normalized(character[0]);
 if(!query||name===query)return 0;
 if(name.startsWith(query))return 1;
 if(name.split(/[^\p{L}\p{N}]+/u).some(word=>word.startsWith(query)))return 2;
 if(name.includes(query))return 3;
 if(normalized(character[1]).includes(query))return 4;
 return normalized(character[2]).includes(query)?5:Infinity
}
function closeScenePicker({focus=false}={}){
 $('scene-menu').hidden=true;$('scene-select').setAttribute('aria-expanded','false');
 if(focus)$('scene-select').focus({preventScroll:true})
}
function renderScenePicker(act){
 $('act-tabs').replaceChildren();$('scene-options').replaceChildren();
 const groups=[...new Set(data.scenes.map(s=>s.act))];
 $('act-tabs').hidden=isNovel()&&groups.length===1;
 groups.forEach(number=>{
  const tab=el('button','act-tab',actName(number));tab.type='button';tab.setAttribute('aria-pressed',String(number===act));
  tab.onclick=()=>{renderScenePicker(number);$('act-tabs').querySelector('[aria-pressed=true]')?.focus()};$('act-tabs').append(tab)
 });
 data.scenes.forEach((s,index)=>{if(s.act!==act)return;
  const hasPage=$('scene-options').dataset.sectionPages==='true';
  const option=el(hasPage?'a':'button',isNovel()?'scene-option chapter-option':'scene-option');
  if(hasPage){const sectionKey=s.id==='0-prologue'?'prologue':s.id;option.href='/plays/'+document.getElementById('reader-app').dataset.play+'/sections/'+sectionKey}else option.type='button';
  if(!isNovel())option.append(el('span','scene-number',s.sceneLabel||`Scene ${s.scene}`));
  const label=el('span','scene-option-label');label.append(el('strong','',s.title));if(s.location)label.append(el('small','',s.location));option.append(label,el('span','scene-check',index===sceneIndex?'✓':'↗'));
  if(index===sceneIndex)option.setAttribute('aria-current','true');
  option.onclick=e=>{if(hasPage&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0))return;e.preventDefault();closeScenePicker({focus:true});renderScene(index)};$('scene-options').append(option)
 })
}
function openScenePicker({focus=false}={}){
 renderScenePicker(scene().act);$('scene-menu').hidden=false;$('scene-select').setAttribute('aria-expanded','true');
 if(focus)($('scene-options').querySelector('[aria-current]')||$('scene-options').firstElementChild)?.focus()
}
function persist(){if(!data||restoring||!storage)return;try{localStorage.setItem(key,JSON.stringify({scene:scene().id,note:noteIndex,y:Math.round(scrollY),highlights:$('highlights').getAttribute('aria-pressed')==='true'}))}catch{storage=false;$('save-status').textContent='Reading position could not be saved in this browser'}}
function setHighlights(on){$('highlights').setAttribute('aria-pressed',String(on));$('highlights').textContent=on?'Highlights on':'Highlights off';$('passage').classList.toggle('clean',!on)}
function readingAnchor(input){
 const s=scene(),b=s.blocks[input.block];if(!b)return input;
 return {play:playSlug,scene:s.id,block:input.block,...passageContext(b.text,input,s.notes.filter(n=>n.block===input.block&&!hiddenEditorialIds.has(n.id)),readingVerse(input.block))}
}
function paintSpeech(body,block){
 const s=scene(),b=s.blocks[block],seen=new Set(),fragment=document.createDocumentFragment(),verse=readingVerse(block),marks=sourceSpeakerMarks(playSlug,s.id,block,b.text),units=verse?[]:sourceLines(b.text,false);let unitHost=null,unitIndex=-1;
 const append=node=>unitHost?unitHost.append(node):fragment.append(node);
 partitionPassage(b.text,s.notes.filter(note=>note.block===block&&!hiddenEditorialIds.has(note.id)),communityAnchors.filter(note=>note.block===block),activeAnchor?.block===block?activeAnchor:null,[...units.flatMap(unit=>[unit.start,unit.end]),...marks.flatMap(mark=>[mark.start,mark.end])]).forEach(part=>{
  const index=units.findIndex(unit=>part.start>=unit.start&&part.end<=unit.end);if(index!==unitIndex){unitIndex=index;unitHost=index<0?null:el('span','prose-unit');if(unitHost){unitHost.dataset.line=units[index].line;fragment.append(unitHost)}}
  if(marks.some(mark=>part.start>=mark.start&&part.end<=mark.end)&&!part.editorial&&!part.community.length){append(el('span','embedded-speaker',part.text));return}
  if(!part.editorial&&!part.community.length){if(part.selected){const mark=el('span','range-selection range-active',part.text);mark.dataset.start=part.start;mark.dataset.end=part.end;append(mark)}else if(/^\s*\[[\s\S]*\]\s*$/.test(part.text))append(el('span','inline-stage',part.text));else append(document.createTextNode(part.text));return}
  const n=part.editorial,button=el('span',`${n?'highlight':'community-highlight'}${part.community.length?' has-community':''}`,part.text);
  button.setAttribute('role','button');button.tabIndex=0;button.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();button.click()}};button.dataset.start=part.start;button.dataset.end=part.end;
  if(n){button.dataset.editorialId=n.id;if(!seen.has(n.id)){button.id=n.id;seen.add(n.id)}}
  button.setAttribute('aria-label',n?`Read annotation: ${n.quote}`:`Read community annotations: ${readingAnchor({block,start:part.start,end:part.end}).quote}`);
  button.setAttribute('aria-controls',$('community')?'community-panel':'annotation');button.setAttribute('aria-expanded','false');
  button.onclick=()=>{const selection=getSelection();if(selection&&!selection.isCollapsed&&body.contains(selection.anchorNode))return;
   if($('community'))document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:readingAnchor({block,start:part.start,end:part.end})}));
   else if(n)selectNote(s.notes.findIndex(note=>note.id===n.id),{open:true})};
  append(button)
 });
 body.replaceChildren(fragment);renderPassageMarkers(body,block);markActiveAnchor()
}
function renderPassageMarkers(body,block){
 const wrap=body.parentElement;if(!wrap)return;
 wrap.querySelector('.passage-markers')?.remove();const b=scene().blocks[block],host=el('div','passage-markers');
 annotationPassages(b.text,scene().notes.filter(note=>note.block===block&&!hiddenEditorialIds.has(note.id)),communityAnchors.filter(note=>note.block===block),readingVerse(block)).forEach(range=>{
  const button=el('button','passage-notes');button.type='button';button.dataset.start=range.start;button.dataset.end=range.end;
  button.innerHTML='<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 3.5h14v10H8l-4 3v-3H3z"/></svg>';button.append(document.createTextNode(String(range.count)));
  button.setAttribute('aria-label',`Read ${range.count} ${range.count===1?'annotation':'annotations'}: ${b.text.slice(range.start,range.end)}`);button.setAttribute('aria-controls','community-panel');button.setAttribute('aria-expanded','false');
  button.onclick=()=>document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:readingAnchor({block,start:range.start,end:range.end})}));host.append(button);
 });wrap.append(host);
}
function sourceRange(body,start,end){
 const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);let node,offset=0,startNode,endNode,startOffset,endOffset;
 while(node=walker.nextNode()){const next=offset+node.length;if(!startNode&&start>=offset&&start<next){startNode=node;startOffset=start-offset}if(end>offset&&end<=next){endNode=node;endOffset=end-offset;break}offset=next}
 if(!startNode||!endNode)return null;const range=document.createRange();range.setStart(startNode,startOffset);range.setEnd(endNode,endOffset);return range
}
function layoutLineControls(){
 cancelAnimationFrame(lineLayoutFrame);lineLayoutFrame=requestAnimationFrame(()=>{
  const positions=[];document.querySelectorAll('#passage .line-controls').forEach(controls=>{
   const wrap=controls.parentElement,body=wrap.querySelector('.speech-text'),top=wrap.getBoundingClientRect().top;
   let rangeBottom=0;
   controls.querySelectorAll('.line-add,.line-bookmark').forEach(button=>{
    const rect=sourceRange(body,Number(button.dataset.start),Number(button.dataset.end))?.getClientRects()[0];
    let offset=rect?rect.top-top-5:null;
    if(isNovel()&&offset!==null&&button.classList.contains('is-range-control')){
     offset=Math.max(offset,rangeBottom);rangeBottom=offset+36;
    }
    positions.push({button,top:offset});
   });
   if(isNovel())wrap.style.paddingBottom=rangeBottom?Math.max(0,rangeBottom-body.offsetHeight)+'px':'';
  });
  document.querySelectorAll('#passage .passage-markers').forEach(host=>{const wrap=host.parentElement,body=wrap.querySelector('.speech-text'),base=wrap.getBoundingClientRect().top;let previous=-Infinity;
   host.querySelectorAll('.passage-notes').forEach(button=>{const rect=sourceRange(body,Number(button.dataset.start),Number(button.dataset.end))?.getClientRects()[0];const top=rect?Math.max(rect.top-base-6,previous+30):null;positions.push({button,top});if(top!==null)previous=top;});
  });positions.forEach(({button,top})=>{button.hidden=top===null||button.dataset.allowed==='false';if(top!==null)button.style.top=`${top}px`})
 })
}
function applyCommunityAnchors(anchors){
 const selection=getSelection(),selectedBody=selection&&!selection.isCollapsed?(selection.anchorNode.nodeType===Node.TEXT_NODE?selection.anchorNode.parentElement:selection.anchorNode)?.closest?.('.speech-text'):null;
 if(selectedBody){pendingAnchors=anchors;return}
 if(JSON.stringify(anchors)===JSON.stringify(communityAnchors)){pendingAnchors=null;return}
 const previous=communityAnchors;communityAnchors=anchors;pendingAnchors=null;
 $('passage').querySelectorAll('.speech-text').forEach(body=>{const block=Number(body.dataset.block);if(JSON.stringify(previous.filter(a=>a.block===block))!==JSON.stringify(anchors.filter(a=>a.block===block)))paintSpeech(body,block)});
 selectNote(noteIndex);markActiveAnchor();layoutLineControls()
}
function addLineControls(wrap,body,block){
 const s=scene(),b=s.blocks[block],controls=el('div','line-controls'),speaker=isNovel()?'':presentationFor(data,s,block).speaker||'speaker';controls.setAttribute('role','group');controls.setAttribute('aria-label',speaker?`Annotate lines by ${speaker}`:'Annotate this passage');
 sourceLines(b.text,readingVerse(block)).forEach((line,index)=>{
  const button=el('button','line-add','＋');button.type='button';button.dataset.start=line.start;button.dataset.end=line.end;button.dataset.line=line.line;
  button.tabIndex=index===0?0:-1;
  button.dataset.unit=readingVerse(block)?'line':'passage';button.dataset.speaker=speaker;button.setAttribute('aria-label',`Annotate ${button.dataset.unit} ${line.line}${speaker?' by '+speaker:''}`);button.title='Annotate this '+button.dataset.unit;
  button.onclick=()=>{if(lineControlsLocked)return;if(composingAnchor){adjustLineRange(line.line,block);return}beginLineAnnotation({play:playSlug,scene:s.id,block,start:line.start,end:line.end})};controls.append(button);
  const bookmark=el('button','line-bookmark');bookmark.type='button';bookmark.innerHTML='<svg width="15" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>';bookmark.dataset.start=line.start;bookmark.dataset.end=line.end;bookmark.dataset.line=line.line;bookmark.dataset.unit=button.dataset.unit;bookmark.dataset.block=block;bookmark.tabIndex=-1;bookmark.onclick=()=>document.dispatchEvent(new CustomEvent('margin:bookmark-toggle',{detail:{play:playSlug,scene:s.id,block,start:line.start,end:line.end}}));controls.append(bookmark)
 });
 wrap.append(controls);
 controls.addEventListener('keydown',event=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;const buttons=[...controls.querySelectorAll('.line-add,.line-bookmark')].filter(button=>!button.hidden&&!button.disabled),index=buttons.indexOf(event.target);if(index<0)return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1)));buttons.forEach((button,i)=>button.tabIndex=i===next?0:-1);buttons[next].focus()});
 let lastPointerX;
 const reveal=event=>{
  let line=isNovel()?event.target.closest('.prose-unit,.line-add,.line-bookmark')?.dataset.line:null;
  if(isNovel()){
   const current=controls.querySelector('.line-add.is-near:not([hidden])');
   if(current){
    const row=current.getBoundingClientRect();
    // Moving left to the gutter can cross an earlier sentence on the same row.
    const movingToGutter=event.type==='pointermove'&&event.clientX<=lastPointerX&&(!line||Number(line)<Number(current.dataset.line))&&event.clientY>=row.top&&event.clientY<=row.bottom;
    if(movingToGutter||(!line&&event.clientX<body.getBoundingClientRect().left))line=current.dataset.line;
   }
   lastPointerX=event.clientX;
  }
  if(!line){
   let distance=Infinity;
   controls.querySelectorAll('.line-add:not([hidden])').forEach(button=>{const rect=button.getBoundingClientRect(),d=Math.abs(event.clientY-(rect.top+rect.height/2));if(d<distance){distance=d;line=button.dataset.line}});
  }
  if(revealedControls!==controls){
   revealedControls?.querySelectorAll('.is-near').forEach(button=>button.classList.remove('is-near'));
   revealedControls=controls;
  }
  controls.querySelectorAll('.line-add,.line-bookmark').forEach(button=>button.classList.toggle('is-near',button.dataset.line===line));
 };
 wrap.addEventListener('pointermove',event=>{if(event.pointerType!=='touch')reveal(event)});
 wrap.addEventListener('pointerdown',reveal);
 wrap.addEventListener('pointerleave',event=>{
  if(event.pointerType==='touch')return;
  controls.querySelectorAll('.is-near').forEach(button=>button.classList.remove('is-near'));
  if(revealedControls===controls)revealedControls=null;
 });
}
function beginLineAnnotation(input){
 if(lineControlsLocked||!input||input.scene!==scene().id)return;const b=scene().blocks[input.block];if(!b)return;
 const lines=sourceLines(b.text,readingVerse(input.block)).filter(line=>line.start<input.end&&line.end>input.start);if(!lines.length)return;
 const anchor={play:playSlug,scene:scene().id,block:input.block,start:lines[0].start,end:lines.at(-1).end};
 if(anchor.end-anchor.start>1200){document.dispatchEvent(new CustomEvent('margin:range-error',{detail:'Choose fewer lines: an annotation can cover up to 1,200 characters.'}));return}
 anchor.quote=b.text.slice(anchor.start,anchor.end);getSelection()?.removeAllRanges();document.dispatchEvent(new CustomEvent('margin:compose',{detail:anchor}))
}
function adjustLineRange(line,block){
 if(lineControlsLocked||!composingAnchor||block!==composingAnchor.block)return;
 const b=scene().blocks[block],action=lineRangeActions(b.text,composingAnchor,readingVerse(block)).find(action=>action.line===line);if(!action)return;
 const anchor=action.next?{play:playSlug,scene:scene().id,block,...action.next,quote:b.text.slice(action.next.start,action.next.end)}:null;
 getSelection()?.removeAllRanges();document.dispatchEvent(new CustomEvent('margin:range-adjusted',{detail:anchor}))
}
function updateLineControls(){
 const actions=composingAnchor?lineRangeActions(scene().blocks[composingAnchor.block].text,composingAnchor,scene().blocks[composingAnchor.block].verse):[];
 document.querySelectorAll('#passage .line-controls').forEach(controls=>{const block=Number(controls.parentElement.querySelector('.speech-text').dataset.block);let first=true;
  controls.querySelectorAll('.line-add').forEach(button=>{const line=Number(button.dataset.line),action=composingAnchor&&block===composingAnchor.block?actions.find(action=>action.line===line):null,allowed=!lineControlsHidden&&(!composingAnchor||Boolean(action));
   button.dataset.allowed=String(allowed);button.hidden=!allowed;button.disabled=lineControlsLocked;button.classList.toggle('is-range-control',Boolean(action));button.classList.toggle('is-remove',action?.action==='remove');button.textContent=action?.action==='remove'?'−':'＋';
   const label=action?`${action.action==='remove'?'Remove':'Add'} ${button.dataset.unit} ${line} ${action.action==='remove'?'from':'to'} annotation`:`Annotate ${button.dataset.unit} ${line}${button.dataset.speaker?' by '+button.dataset.speaker:''}`;
   button.setAttribute('aria-label',label);button.title=label;button.tabIndex=allowed&&first?0:-1;if(allowed)first=false
  })
 });
 updateBookmarkControls();
 document.dispatchEvent(new CustomEvent('margin:range-options',{detail:actions.map(({line,action,edge})=>({line,action,edge,unit:scene().blocks[composingAnchor.block].verse?'line':'passage',block:composingAnchor.block}))}));layoutLineControls()
}
function updateBookmarkControls(){
 document.querySelectorAll('#passage .line-bookmark').forEach(button=>{const saved=bookmarkAnchors.some(note=>(note.play||'the-merchant-of-venice')===playSlug&&note.scene===scene().id&&note.block===Number(button.dataset.block)&&note.start===Number(button.dataset.start)&&note.end===Number(button.dataset.end));const allowed=!composingAnchor&&!lineControlsHidden;button.dataset.allowed=String(allowed);button.hidden=!allowed;button.setAttribute('aria-pressed',String(saved));const label=(saved?'Remove bookmark for ':'Bookmark ')+button.dataset.unit+' '+button.dataset.line;button.setAttribute('aria-label',label);button.title=label;button.disabled=bookmarksBusy;button.tabIndex=allowed&&button.dataset.line==='1'?0:-1;});
}
function markActiveAnchor(){document.querySelectorAll('#passage .speech-text [data-start],#passage .passage-notes').forEach(button=>{const block=Number(button.closest('.speech').querySelector('.speech-text').dataset.block),active=Boolean(activeAnchor&&block===activeAnchor.block&&Number(button.dataset.start)<activeAnchor.end&&Number(button.dataset.end)>activeAnchor.start);if(!button.classList.contains('passage-notes'))button.classList.toggle('range-active',active);if($('community')&&button.matches('button,[role=button]'))button.setAttribute('aria-expanded',String(active))})}
function renderScene(index,{push=true,restoreY=null,restoreNote=0}={}){
 if(index<0||index>=data.scenes.length)return;
 restoring=true;clearTimeout(saveTimer);sceneIndex=index;communityAnchors=[];hiddenEditorialIds=new Set();pendingAnchors=null;activeAnchor=null;composingAnchor=null;const s=scene();
 if(push&&location.hash!==`#${s.id}`){const url=new URL(location.href);url.hash=s.id;for(const key of ['p','annotation','resume','at'])url.searchParams.delete(key);history.pushState(null,'',url);}
 closeScenePicker();$('scene-select-label').textContent=sceneName(s);$('scene-kicker').textContent=`${sceneName(s)} / ${String(index+1).padStart(2,'0')} of ${data.scenes.length}`;
 $('scene-title').textContent=s.title;$('location').textContent=s.location===s.title?'':s.location;$('scene-notes').textContent='Notes';
 $('scene-summary').textContent=s.summary;$('scene-thread').textContent=s.thread;$('context').open=false;$('context').hidden=!s.summary&&!s.thread;$('context').querySelector('summary').textContent='Scene summary · Spoilers';
 document.title=`${data.title} — ${data.author} | Left Unsaid`;
 $('previous-scene').disabled=index===0;$('next-scene').disabled=index===data.scenes.length-1;
 const frag=document.createDocumentFragment();
 s.blocks.forEach((b,i)=>{
  const display=presentationFor(data,s,i),wrap=el('section',display.stage?'stage':display.direction?'speech source-direction':'speech');wrap.id=`block-${i}`;
  if(display.stage)wrap.textContent=b.text;
  else{
   const marks=sourceSpeakerMarks(playSlug,s.id,i,b.text);
   if(b.speaker&&!display.direction&&!marks.some(mark=>mark.start===0)){const speaker=el('button','speaker speaker-trigger',display.speaker||b.speaker);speaker.type='button';speaker.onclick=()=>openSpeaker(display.speaker||b.speaker);wrap.append(speaker);}
   const body=el('div',`speech-text ${display.verse?'verse':isNovel()&&!novelSourceLines.has(b.text)?'prose novel-prose':'prose'}`);body.dataset.block=String(i);wrap.append(body);paintSpeech(body,i);
   if($('community'))addLineControls(wrap,body,i)
  }
  frag.append(wrap)
 });
 revealedControls=null;
 $('passage').replaceChildren(frag);$('annotation').classList.remove('open');selectNote(Math.min(Math.max(restoreNote,0),s.notes.length-1));
 updateBookmarkControls();layoutLineControls();
 $('passage').dataset.scene=s.id;$('passage').dataset.sceneName=sceneName(s);document.dispatchEvent(new CustomEvent('margin:scene',{detail:{id:s.id,name:sceneName(s),play:playSlug}}));
 const next=data.scenes[index+1];$('end-label').textContent=next?`UP NEXT / ${sceneName(next)}`:isNovel()?'FINIS / THE END':'FINIS / THE END OF THE PLAY';$('end-caption').textContent=next?next.title:'The end of '+data.title;$('continue').textContent=next?'Continue reading →':'Back to the beginning ↗';
 requestAnimationFrame(()=>{scrollTo({top:restoreY??0,behavior:'instant'});restoring=false;persist()})
}
function selectNote(index,{open=false,scroll=false}={}){
 const s=scene(),n=s.notes[index];if(!n){$('previous-note').disabled=true;$('next-note').disabled=true;return;}noteIndex=index;
 $('passage').querySelectorAll('.highlight').forEach(b=>{const active=b.dataset.editorialId===n.id;b.classList.toggle('active',active);b.setAttribute('aria-expanded',String(active&&(!matchMedia('(max-width:800px)').matches||open||$('annotation').classList.contains('open'))))});
 $('note-counter').textContent=`${String(index+1).padStart(2,'0')} / ${s.notes.length}`;$('note-tag').textContent=n.tag;$('note-title').textContent=n.title;$('note-quote').textContent=n.quote;$('note-body').textContent=n.body;$('note-why').textContent=n.why;
 if($('note-author'))$('note-author').textContent=EDITORIAL_AUTHOR;
 $('previous-note').disabled=index===0;$('next-note').disabled=index===s.notes.length-1;
 if(open)$('annotation').classList.add('open');$('annotation').scrollTop=0;
 if(open&&$('community'))document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:{scene:s.id,block:n.block,start:n.start,end:n.end,...readingAnchor(n)}}));
 if(scroll)$(n.id).scrollIntoView({behavior:motion(),block:matchMedia('(max-width:800px)').matches?'start':'center'});
 persist()
}
function closeNote(){const b=$(scene().notes[noteIndex].id);$('annotation').classList.remove('open');b?.setAttribute('aria-expanded','false');b?.focus({preventScroll:true})}
function panel(title,kicker='YOUR READING COMPANION'){
 searchCleanup?.();searchCleanup=null;closeScenePicker();lastFocus=document.activeElement;$('library-title').textContent=title;$('library-kicker').textContent=kicker;$('library-tools').replaceChildren();$('library-content').replaceChildren();$('library').showModal()
}
function closePanel(){searchCleanup?.();searchCleanup=null;$('library').close();lastFocus?.focus({preventScroll:true})}
function jumpTo(index,block,note){
 closePanel();renderScene(index);requestAnimationFrame(()=>{const target=note?$(note.id):$(`block-${block}`);if(target){target.scrollIntoView({behavior:'instant',block:'start'});if(note)selectNote(scene().notes.findIndex(n=>n.id===note.id),{open:true});else{target.classList.add('target');target.tabIndex=-1;target.focus({preventScroll:true})}};persist()})
}
function followPassage({target}){
 const destination=resolvePassage(data,target);if(!destination)return;
 renderScene(destination.sceneIndex);
 requestAnimationFrame(()=>{
  const block=$('block-'+destination.block);
  const element=(destination.id&&$(destination.id))||[...block.querySelectorAll('.speech-text [data-start]')].find(node=>Number(node.dataset.start)<destination.end&&Number(node.dataset.end)>destination.start)||block;
  element?.scrollIntoView({behavior:'instant',block:'center'});
  if(element){if(!element.matches('button,[tabindex]'))element.tabIndex=-1;element.focus({preventScroll:true});}
  document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:{...readingAnchor(destination),annotation:target.annotation}}));
  persist();
 })
}
function alignPassageSidebar(){
 requestAnimationFrame(()=>{
  if(!activeAnchor||matchMedia('(max-width:800px)').matches)return;
  const mount=$('community-panel-mount'),panel=$('community-panel');if(!mount||!panel||panel.hidden)return;
  const offset=panel.getBoundingClientRect().top-(parseFloat(getComputedStyle(mount).top)||0);
  if(offset< -1)scrollBy({top:offset,behavior:'instant'});
 })
}
function openContents(){panel(isNovel()?'Find your chapter':'Find your scene',data.title);let act=0;data.scenes.forEach((s,i)=>{if(s.act!==act){act=s.act;$('library-content').append(el('h3','act-heading',actName(act).toUpperCase()))}const row=el('button',`contents-row${i===sceneIndex?' current':''}`);if(!isNovel())row.append(el('span','number',s.sceneLabel||`Scene ${s.scene}`));else row.classList.add('chapter-option');const label=el('span');label.append(el('strong','',s.title),el('small','',[s.location,`${s.notes.length} ${s.notes.length===1?'note':'notes'}`].filter(Boolean).join(' · ')));row.append(label,el('span','arrow',i===sceneIndex?'●':'↗'));row.onclick=()=>{closePanel();renderScene(i)};if(i===sceneIndex)row.setAttribute('aria-current','true');$('library-content').append(row)})}
function searchInput(placeholder,label){const input=el('input');input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',label);input.autocomplete='off';$('library-tools').append(input);requestAnimationFrame(()=>input.focus());return input}
function openCharacters(){panel('Meet the characters','THE PEOPLE / QUICK REFERENCE');const input=searchInput('Find a character…','Find a character');const render=()=>{const query=normalized(input.value.trim());const matches=data.characters.map((character,index)=>({character,index,rank:characterMatchRank(character,query)})).filter(match=>Number.isFinite(match.rank)).sort((a,b)=>a.rank-b.rank||a.index-b.index);const frag=document.createDocumentFragment();matches.forEach(({character:c})=>{const card=el('section','character');card.append(el('h3','',c[0]),el('div','role',c[1]),el('p','',c[2]));frag.append(card)});if(!matches.length)frag.append(el('p','panel-help','No matching characters. Try another name.'));$('library-content').replaceChildren(frag)};input.oninput=render;render()}
function openSceneNotes(){if($('community')){document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:null}));return;}panel('The scene’s annotations',sceneName(scene()));scene().notes.forEach((n,j)=>{const b=el('button','result');b.append(el('strong','',n.quote.replaceAll('\n',' ')),el('p','',n.body));b.onclick=()=>jumpTo(sceneIndex,n.block,n);$('library-content').append(b)})}
function snippet(text,q){const clean=text.replace(/\s+/g,' ');const at=normalized(clean).indexOf(q);const start=Math.max(0,at-55),end=Math.min(clean.length,Math.max(at+q.length+80,start+150));return (start?'…':'')+clean.slice(start,end)+(end<clean.length?'…':'')}
function openSearch(){
 panel('Search','PLAYS / PASSAGES / NOTES');const input=searchInput('Find a play, line or note…','Search');let timer,controller,scope='play';searchCleanup=()=>{clearTimeout(timer);controller?.abort();};
 const controls=el('div','search-scopes');for(const [value,label] of [['play','This play'],['library','Library']]){const button=el('button','',label);button.type='button';button.setAttribute('aria-pressed',String(value===scope));button.onclick=()=>{scope=value;controls.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));run()};controls.append(button)}$('library-tools').append(controls);
 async function run(){controller?.abort();const q=input.value.trim(),host=$('library-content');host.replaceChildren();if(q.length<2){host.append(el('p','panel-help','Enter a word or phrase.'));return;}controller=new AbortController();const signal=controller.signal;host.append(el('p','panel-help','Searching…'));
 try{const params=new URLSearchParams({q,...(scope==='play'?{play:playSlug}:{})}),response=await fetch('/api/search?'+params,{signal});if(!response.ok)throw Error();const result=await response.json();if(signal.aborted)return;host.replaceChildren();
 if(scope==='library'){const c=await fetch('/catalogue.json',{signal}).then(r=>r.json());if(signal.aborted)return;for(const author of c.authors.filter(a=>normalized(a.name).includes(normalized(q)))){const link=el('a','result',author.name+' · Author');link.href='/authors/'+author.id;host.append(link);}for(const play of c.plays.filter(p=>normalized(p.title+' '+p.author).includes(normalized(q))).slice(0,15)){const link=el('a','result',play.title);link.href='/plays/'+play.slug;host.append(link);}}
 if(!result.results.length)host.append(el('p','panel-help','No matching passages or notes.'));
 for(const r of result.results){const button=el('a','result');button.href=passageHref(r);button.append(el('small','',r.title+' · '+r.sceneName+' · '+r.kind),el('strong','',r.quote),...(r.excerpt?[el('p','',r.excerpt)]:[]));button.onclick=event=>{if(r.play!==playSlug||event.ctrlKey||event.metaKey)return;event.preventDefault();closePanel();history.replaceState(null,'',passageHref(r));followPassage({target:r});};host.append(button);}
 }catch(error){if(error.name!=='AbortError')host.replaceChildren(el('p','panel-help','Search is unavailable. Please try again.'));}}
 input.oninput=()=>{controller?.abort();clearTimeout(timer);timer=setTimeout(run,250)};run();
}
function openSpeaker(name){
 const n=normalized(name).replace(/[^a-z ]/g,'').trim(),aliases=data.slug==='hamlet'?{king:'claudius',queen:'gertrude'}:data.slug==='romeo-and-juliet'?{prince:'escalus'}:{};
 const wanted=aliases[n]||n,character=data.characters.find(c=>normalized(c[0]).replace(/[^a-z ]/g,'').trim()===wanted)||data.characters.find(c=>normalized(c[0]).startsWith(wanted+' '));
 panel(character?.[0]||name,'WHO’S SPEAKING');const role=character?.[1];$('library-content').append(el('p','speaker-role',role&&!/later|becomes|disguis|murder|kill|death/i.test(role)?role:/chorus|prologue/i.test(name)?'Addresses the audience.':/ghost/i.test(name)?'An apparition.':'A speaker in this scene.'));
 const all=el('button','result','All characters ↗');all.onclick=openCharacters;$('library-content').append(all);
}
async function start(){
 const resumeAllowed=!location.hash||new URLSearchParams(location.search).get('resume')==='1';let passageIntent=false;try{passageIntent=Boolean(sessionStorage.getItem('margin-open-passage'));}catch{}
 const response=await fetch(document.getElementById('reader-app')?.dataset.textUrl||'/play.json?v=3');if(!response.ok)throw Error('The text could not be loaded.');data=await response.json();const linked=passageFromURL(location.href,data);passageIntent=passageIntent||Boolean(linked);installReadingComfort({relayout:layoutLineControls});
 if(isNovel()){
  for(const [id,label] of [['scene-select','Choose chapter'],['scene-menu','Choose chapter'],['act-tabs','Choose a volume'],['scene-options','Chapters'],['previous-scene','Previous chapter'],['next-scene','Next chapter']])$(id).setAttribute('aria-label',label);
  $('scene-menu').querySelector('.picker-heading').textContent='FIND YOUR CHAPTER';
 }
 $('edition-count').textContent=data.structureLabel||`${new Set(data.scenes.filter(s=>!s.actLabel||/^Act (?:[IVXLCDM]+|[0-9]+)$/i.test(s.actLabel)).map(s=>s.act)).size} acts · ${data.scenes.length} ${playSlug==='the-merchant-of-venice'?'scenes':'sections'}${data.totalNotes?' · '+data.totalNotes+(data.totalNotes===1?' note':' notes'):''}`;
 if(!storage)$('save-status').textContent='Reading position saving is unavailable in this browser';
 $('contents').onclick=openContents;$('characters').onclick=openCharacters;$('search-open').onclick=openSearch;$('scene-notes').onclick=openSceneNotes;
 document.querySelectorAll('.brand[href^="#"]').forEach(link=>link.onclick=e=>{e.preventDefault();renderScene(0)});
 $('scene-select').onclick=()=>{if($('scene-menu').hidden)openScenePicker();else closeScenePicker()};
 $('scene-select').onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();openScenePicker({focus:true})}};
 $('scene-picker').addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('scene-menu').hidden){e.preventDefault();e.stopPropagation();closeScenePicker({focus:true});return}
  const group=e.target.closest('.act-tabs,.scene-options');if(!group)return;
  const buttons=[...group.querySelectorAll('button,a[href]')],index=buttons.indexOf(document.activeElement);if(index<0)return;
  const previous=group.id==='act-tabs'?'ArrowLeft':'ArrowUp',next=group.id==='act-tabs'?'ArrowRight':'ArrowDown';
  if(![previous,next,'Home','End'].includes(e.key))return;e.preventDefault();
  const target=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key===next?1:-1)+buttons.length)%buttons.length;buttons[target].focus()
 });
 document.addEventListener('click',e=>{if(!e.composedPath().includes($('scene-picker')))closeScenePicker()});
 $('scene-picker').addEventListener('focusout',()=>requestAnimationFrame(()=>{if(!$('scene-picker').contains(document.activeElement))closeScenePicker()}));
 $('previous-scene').onclick=()=>renderScene(sceneIndex-1);$('next-scene').onclick=()=>renderScene(sceneIndex+1);$('continue').onclick=()=>renderScene(sceneIndex===data.scenes.length-1?0:sceneIndex+1);
 $('highlights').onclick=()=>{setHighlights($('highlights').getAttribute('aria-pressed')!=='true');persist()};setHighlights(saved.highlights!==false);
 $('previous-note').onclick=()=>selectNote(noteIndex-1,{open:true,scroll:true});$('next-note').onclick=()=>selectNote(noteIndex+1,{open:true,scroll:true});$('close-note').onclick=closeNote;$('close-library').onclick=closePanel;
 $('library').addEventListener('close',()=>{searchCleanup?.();searchCleanup=null;});
 $('library').addEventListener('click',e=>{if(e.target===$('library')){const r=$('library').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel()}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('library').open&&$('annotation').classList.contains('open'))closeNote()});
 addEventListener('hashchange',()=>{const index=data.scenes.findIndex(s=>s.id===location.hash.slice(1));if(index>=0&&index!==sceneIndex)renderScene(index,{push:false})});
 addEventListener('scroll',()=>{const max=document.documentElement.scrollHeight-innerHeight;$('progress').style.width=`${max>0?scrollY/max*100:0}%`;clearTimeout(saveTimer);saveTimer=setTimeout(persist,220)},{passive:true});
 addEventListener('pagehide',persist);
 document.addEventListener('selectionchange',()=>{if(getSelection()?.isCollapsed&&pendingAnchors)applyCommunityAnchors(pendingAnchors)});
 document.addEventListener('margin:community-markers',event=>{
  if(event.detail.scene!==scene().id)return;const next=new Set(event.detail.hiddenEditorialIds||[]),changed=JSON.stringify([...next].sort())!==JSON.stringify([...hiddenEditorialIds].sort());hiddenEditorialIds=next;applyCommunityAnchors(event.detail.anchors||[]);if(changed){$('passage').querySelectorAll('.speech-text').forEach(body=>paintSpeech(body,Number(body.dataset.block)));layoutLineControls()}
 });
 document.addEventListener('margin:bookmark-busy',event=>{bookmarksBusy=event.detail;updateBookmarkControls()});
 document.addEventListener('margin:bookmark-markers',event=>{bookmarkAnchors=event.detail||[];updateBookmarkControls();layoutLineControls()});
 document.addEventListener('margin:bookmark-open',event=>{const note=event.detail;if((note.play||'the-merchant-of-venice')!==playSlug){try{sessionStorage.setItem('margin-open-passage',JSON.stringify(note));}catch{}location.href='/plays/'+(note.play||'the-merchant-of-venice')+'#'+note.scene;return;}const index=data.scenes.findIndex(s=>s.id===note.scene);if(index<0)return;if(index!==sceneIndex)renderScene(index);$('block-'+note.block)?.scrollIntoView({behavior:motion(),block:'center'});document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:readingAnchor(note)}))});
 document.addEventListener('margin:begin-lines',event=>beginLineAnnotation(event.detail));
 document.addEventListener('margin:adjust-lines',event=>adjustLineRange(event.detail.line,event.detail.block));
 document.addEventListener('margin:composition-range',event=>{composingAnchor=event.detail.anchor;lineControlsLocked=event.detail.locked;lineControlsHidden=event.detail.hidden;updateLineControls()});
 document.addEventListener('margin:clear-native-selection',()=>{getSelection()?.removeAllRanges();if(pendingAnchors)applyCommunityAnchors(pendingAnchors)});
 new ResizeObserver(layoutLineControls).observe($('passage'));addEventListener('resize',layoutLineControls);document.fonts?.ready.then(layoutLineControls);
 document.addEventListener('margin:active-anchor',event=>{const previous=activeAnchor;activeAnchor=event.detail;const blocks=new Set([previous?.block,activeAnchor?.block]);blocks.forEach(block=>{const body=$(`block-${block}`)?.querySelector('.speech-text');if(body)paintSpeech(body,block)});markActiveAnchor();layoutLineControls();alignPassageSidebar()});
 document.addEventListener('margin:read-passage',event=>document.dispatchEvent(new CustomEvent('margin:community-pick',{detail:readingAnchor(event.detail)})));
 document.addEventListener('margin:follow-passage',event=>followPassage(event.detail));
 document.addEventListener('margin:reveal',event=>{const note=event.detail;if(note.scene!==scene().id)return;const target=$(`block-${note.block}`);target?.scrollIntoView({behavior:motion(),block:'center'});target?.classList.add('target');setTimeout(()=>target?.classList.remove('target'),2500)});
 const hashIndex=data.scenes.findIndex(s=>s.id===location.hash.slice(1));const savedIndex=data.scenes.findIndex(s=>s.id===saved.scene);const index=hashIndex>=0?hashIndex:savedIndex>=0?savedIndex:0;
 try{localStorage.setItem('margin-last-play',JSON.stringify({slug:playSlug,title:data.title}));}catch{}
 const restore=!new URLSearchParams(location.search).has('resume')&&!passageIntent&&data.scenes[index].id===saved.scene;renderScene(index,{push:false,restoreY:restore&&Number.isFinite(saved.y)?Math.max(0,saved.y):null,restoreNote:restore&&Number.isInteger(saved.note)?saved.note:0});
 try{const target=JSON.parse(sessionStorage.getItem('margin-open-passage')||'null');if(target&&(target.play||'the-merchant-of-venice')===playSlug){sessionStorage.removeItem('margin-open-passage');document.dispatchEvent(new CustomEvent('margin:bookmark-open',{detail:target}));}}catch{}
 if(linked)followPassage({target:linked});
 if($('reader-app'))startReadingTracker(data,{getScene:scene,canRestore:resumeAllowed&&!passageIntent,restore:target=>{
  const index=data.scenes.findIndex(s=>s.id===target.scene),block=data.scenes[index]?.blocks[target.block];
  if(!block||!Number.isInteger(target.offset)||target.offset<0||target.offset>block.text.length)return;
  renderScene(index,{push:false});
  if(target.startOnly)return;
  requestAnimationFrame(()=>{const element=$('block-'+target.block),body=element?.querySelector('.speech-text');let top=element?.getBoundingClientRect().top;
   if(body&&block.text.length){const offset=Math.min(target.offset,block.text.length-1),range=sourceRange(body,offset,offset+1);if(range)top=range.getBoundingClientRect().top;}
   if(Number.isFinite(top))scrollBy({top:top-Math.max(110,innerHeight*.38),behavior:'instant'});persist();
  });
 }});
}
start().catch(error=>{$('scene-title').textContent='The play could not be opened';$('error').hidden=false;$('error').textContent=`${error.message} Please reload this page, or use the complete source text linked below.`;console.error(error)});

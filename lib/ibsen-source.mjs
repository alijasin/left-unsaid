import {sourceText} from './world-parser.mjs';

const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const classes=attrs=>/\bclass=["']([^"']*)["']/i.exec(attrs)?.[1].split(/\s+/)||[];

// The collected Ibsen editions print speaker labels and verse in nested DIVs.
// Convert those source containers into the P/PRE vocabulary of the importer;
// no rules here are applied to already published editions.
export function preprocessIbsen(html){
 const footer=html.search(/<footer\b/i);if(footer>=0)html=html.slice(0,footer);
 html=html.replace(/<span\b[^>]*class=["'][^"']*\b(?:pageno|pagenum|epubonly)\b[^"']*["'][^>]*>[\s\S]*?<\/span>/gi,'');
 html=html.replace(/<span\b[^>]*class=["'][^"']*\bhtmlonly\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi,'$1').replace(/<\/?ins\b[^>]*>/gi,'');
 const roots=[],stack=[];
 for(const m of html.matchAll(/<div\b([^>]*)>|<\/div\s*>/gi)){
  if(m[1]!==undefined){const node={from:m.index,start:m.index+m[0].length,attrs:m[1],children:[]};if(stack.length)stack.at(-1).children.push(node);else roots.push(node);stack.push(node);}
  else if(stack.length){const node=stack.pop();node.end=m.index;node.to=m.index+m[0].length;}
 }
 function inside(node){let text='',cursor=node.start;for(const child of node.children){if(!child.to)continue;text+=html.slice(cursor,child.from)+render(child);cursor=child.to;}return text+html.slice(cursor,node.end);}
 function render(node){
  const cls=classes(node.attrs);if(cls.includes('footnote')||cls.includes('tnotes'))return '';
  if(cls.includes('linegroup')){
   const lines=[];
   function collect(n){if(classes(n.attrs).includes('line')&&!classes(n.attrs).includes('linegroup')){lines.push(html.slice(n.start,n.end).trim());return;}for(const child of n.children)collect(child);}
   collect(node);return '<pre>'+lines.join('\n')+'</pre>';
  }
  const body=inside(node);
  if(node.children.length||/<(?:p|pre|h[1-6])\b/i.test(body))return body;
  const plain=sourceText(body).trim();if(!plain)return '';
  // A single leaf can contain a speaker, a short reply and the next speaker.
  // Treat each small-cap name ending in a period as a separate label.
  const marks=[...body.matchAll(/<span\b[^>]*class=["'][^"']*\bsc\b[^"']*["'][^>]*>([^<]+)<\/span>/gi)].filter(m=>/\.$/.test(sourceText(m[1]).trim()));
  if(marks.length&&sourceText(body.slice(0,marks[0].index)).trim()===''){
   let result='';for(let i=0;i<marks.length;i++){
    const mark=marks[i],name=sourceText(mark[1]).trim().replace(/\.$/,'').toUpperCase();
    const rest=body.slice(mark.index+mark[0].length,i+1<marks.length?marks[i+1].index:body.length).trim();
    const restText=sourceText(rest).trim();
    if(restText&&!/^[[\x28][\s\S]*[\]\x29]\.?$/.test(restText))result+='<pre>'+escape(name)+'. '+rest+'</pre>';
    else{result+='<p class="source-speaker">'+escape(name)+'.</p>';if(rest)result+='<p>'+rest+'</p>';}
   }return result;
  }
  // A leaf is also used for standalone stage directions or lines of song.
  return '<p>'+body+'</p>';
 }
 let result='',cursor=0;for(const root of roots){if(!root.to)continue;result+=html.slice(cursor,root.from)+render(root);cursor=root.to;}result+=html.slice(cursor);
 result=result.replace(/<p\b[^>]*>\s*(?:Footnotes[:.]?|START: FULL LICENSE)\s*<\/p>/gi,'');
 // The play ends before the old printer's colophon, which is not dialogue.
 const printed=/<p>\s*(?:<span[^>]*>)?PRINTED BY\b/i.exec(result);if(printed)result=result.slice(0,printed.index);
 result=result.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi,(whole,attrs,body)=>{
  const match=/^\s*<span\b[^>]*class=["'][^"']*\bsc\b[^"']*["'][^>]*>([^<]+)<\/span>([\s\S]*)$/i.exec(body);
  if(!match||!/^\s*\[/.test(sourceText(match[2])))return whole;
  const name=sourceText(match[1]).trim().replace(/\.$/,'').toUpperCase();
  return '<p class="source-speaker">'+escape(name)+'.</p><p>'+match[2]+'</p>';
 });
 return result;
}

export function preprocessStrindberg(html){
 const footer=html.search(/<footer\b/i);if(footer>=0)html=html.slice(0,footer);
 const adverts=/<blockquote>\s*<div>\s*<p>PLAYS BY AUGUST STRINDBERG<\/p>/i.exec(html);if(adverts)html=html.slice(0,adverts.index);
 html=html.replace(/<div\b[^>]*class=["'][^"']*\bfootnote\b[^"']*["'][^>]*>[\s\S]*?<\/div>/gi,'');
 html=html.replace(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi,(whole,tag,body)=>/^Curtain(?:\s+and intermission)?\.?$/i.test(sourceText(body).trim())?'<p class="source-stage">'+body+'</p>':whole);
 // A heading such as DAUGHTER [from above]. announces the following speech;
 // it is not itself a spoken sentence and must not swallow the next label.
 return html.replace(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi,(whole,attrs,body)=>{
  if(/^(?:FIRST|SECOND|THIRD|FOURTH|FIFTH|SIXTH) SCENE$/.test(sourceText(body).trim()))return '<h3>'+body+'</h3>';
  const match=/^\s*<span\b[^>]*class=["'][^"']*\bsmall-c\b[^"']*["'][^>]*>([^<]+)<\/span>([\s\S]*)$/i.exec(body);
  if(!match)return whole;
  const name=sourceText(match[1]).trim();if(!name||name.length>55||name!==name.toUpperCase())return whole;
  const rest=match[2].trim();
  if(/^(?:and |or |(?:sits?|stands?|enters?|comes?|goes?|appears?|is |are |has |holds? |wears? |opens? |reads? |kneels? |walks? |takes? |turns? |crosses? ))/i.test(sourceText(rest))){
   return '<p class="stage-direction">'+body+'</p>';
  }
  if(!rest)return '<p class="source-speaker">'+escape(name.replace(/\.$/,''))+'.</p>';
  if(/^\./.test(rest))return '<p'+attrs+'>'+escape(name.replace(/\.$/,''))+rest+'</p>';
  if(/^[[\x28]/.test(sourceText(rest))||/^<(?:i|em)>/.test(rest)){
   return '<p class="source-speaker">'+escape(name.replace(/\.$/,''))+'.</p><p>'+rest+'</p>';
  }
  return whole;
 });
}

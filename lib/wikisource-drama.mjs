// The fixed Page (1908) transcription has one source verse line per line.
export function preprocessMisanthrope(wiki,cfg){
 const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const body=wiki.slice(wiki.indexOf('==ACT I==')).split(/THE END/)[0];
 let result='',verse=[];
 const flush=()=>{if(verse.length)result+='<pre>'+verse.map(escape).join('\n')+'</pre>';verse=[];};
 for(const line0 of body.split(/\r?\n/)){
  const line=line0.trim();if(!line)continue;
  const act=/^==([^=]+)==$/.exec(line),scene=/^SCENE\s+([IVX]+)\.?$/.exec(line);
  if(act||scene){flush();result+='<h2>'+escape(act?act[1]:line)+'</h2>';continue;}
  const name=Object.keys(cfg.roles).find(n=>line===n||line.startsWith(n+', '));
  if(name){flush();const rest=line.slice(name.length).replace(/^,\s*/,'');
   if(rest&&rest===rest.toUpperCase())result+='<p class="stage">'+escape(line)+'</p>';
   else{result+='<p>'+escape(name)+'.</p>';if(rest)result+='<p class="stage">'+escape(rest)+'</p>';}
  }else verse.push(line);
 }
 flush();return result;
}

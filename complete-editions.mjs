import fs from 'node:fs';
const read=name=>JSON.parse(fs.readFileSync(new URL('./docs/'+name+'-candidates.json',import.meta.url)));
const sets=['core','moliere-greek','shaw-goethe','ibsen-strindberg','goethe-oll'];
const recipes=sets.flatMap(name=>{const data=read(name);return [...data.candidates,...(data.externalCandidates||[])];});
if(fs.existsSync(new URL('./docs/shaw-external-candidates.json',import.meta.url)))recipes.push(...read('shaw-external').candidates);
const endings={
 'a-woman-of-no-importance':'Curtain','the-duchess-of-padua':'Curtain','vera-or-the-nihilists':'TABLEAU.',salome:'CURTAIN.',
 ivanov:'The curtain falls.','the-seagull':'The curtain falls.','uncle-vanya':'The curtain slowly falls.','swan-song':'They go out together, the curtain falls slowly.',
 'on-the-high-road':'Curtain.','the-proposal':'Curtain.','the-wedding':'Curtain.','a-tragedian-in-spite-of-himself':'Curtain.','the-anniversary':'Curtain.',
 'tamburlaine-part-one':'[Exeunt.]','tamburlaine-part-two':'[Exeunt.]','the-massacre-at-paris':'FINIS.','dido-queen-of-carthage':'Now sweet Iarbus stay, I come to thee.',
 'fannys-first-play':'Hear, hear! [They start the applause].','monsieur-de-pourceaugnac':'A BALLET'
};
export const completeEditions=recipes.map(input=>{
 const cfg={...input,roles:Object.fromEntries(Object.entries(input.roles||{}).filter(([n])=>n.length<45&&!/[\[\]]/.test(n))),complete:true};
 if(endings[cfg.slug])cfg.expectedEnding=endings[cfg.slug];
 if([943,5604].includes(cfg.id))cfg.preDialogue=true;
 if(cfg.slug==='back-to-methuselah')cfg.partHeadings=true;
 if(cfg.id===76323)cfg.sceneOnly=true;
 if(cfg.slug==='the-bores'){cfg.prologueSpeaker='NAIAD';cfg.prologueVerse=true;cfg.roles.NAIAD='The speaker of the prologue';}
 if(cfg.slug==='dido-queen-of-carthage'){cfg.continuous=false;cfg.implicitAct=true;cfg.acts=5;}
 if(cfg.sourceKey?.startsWith('oll-')){cfg.profile='goethe-oll';cfg.minWords=Math.floor(cfg.words*.88);}
 if(cfg.slug==='the-misanthrope'){cfg.profile='misanthrope-wiki';cfg.sourceKey='misanthrope-wikisource';cfg.sourceExtension='wiki';cfg.minWords=15000;}
 if(cfg.slug==='the-physician-in-spite-of-himself'){cfg.profile='bibliomania';cfg.sourceKey='physician-bibliomania';cfg.sourceExtension='snapshot.json';}
 if(cfg.slug==='the-road-to-damascus'){
  cfg.parts=cfg.parts.map((part,i)=>({...part,...(i===0?{stopHeading:'PART II'}:i===1?{stopHeading:'PART III.'}:{})}));
 }
 if(cfg.expectedEnding)for(const role of Object.keys(cfg.roles).sort((a,b)=>b.length-a.length)){if(cfg.expectedEnding.toUpperCase().startsWith(role.toUpperCase()+'. ')){cfg.expectedEnding=cfg.expectedEnding.slice(role.length+2);break;}}
 if(cfg.expectedEnding)cfg.expectedEnding=cfg.expectedEnding.replace(/^(?:[A-ZÆŒÉÈ][A-ZÆŒÉÈ .'’-]+|Vill|N)\. /,'');
 return cfg;
});
export const sourceFile=cfg=>'sources/world/'+(cfg.sourceKey||cfg.id)+'.'+(cfg.sourceExtension||'html');

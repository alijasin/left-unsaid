// Reading gates are presentation choices, never access controls on the public play text.
export function hasReachedPassage(target,{play,scene,anchor,rows=[],sections=[]}){
 if(!target||target.play!==play)return false;
 const destination=sections.findIndex(s=>s.id===target.scene),current=sections.findIndex(s=>s.id===scene);
 if(destination<0)return false;
 if(current>=0&&destination<current)return true;
 if(destination===current&&anchor&&(target.block<anchor.block||target.block===anchor.block&&target.end<=anchor.end))return true;
 const progress=rows.find(row=>row.play===play&&row.scene===target.scene);
 return Boolean(progress&&(progress.completed||Number.isFinite(target.position)&&progress.furthest>=target.position));
}

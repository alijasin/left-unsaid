// Classify public entry pages without storing URLs or annotation IDs.
export function activityPage(path){
 if(typeof path!=='string')return {area:null,play:null};
 const play=/^\/plays\/([a-z0-9-]+)(?:\/sections\/[a-z0-9-]+|\/text)?\/?$/.exec(path)?.[1]||null;
 const area=play?'reader':/^\/annotations\/[a-f0-9-]{36}\/?$/i.test(path)?'annotation':path==='/'?'library':path.startsWith('/authors/')?'author':path==='/profile'?'profile':null;
 return {area,play};
}

export const titleKey = play => play.title.replace(/^(?:The |A |An )/i, '');
export function sortPlays(plays, order = 'timeline') {
 return [...plays].sort((a,b) => (order==='timeline' ? (a.dateStart??Infinity)-(b.dateStart??Infinity) : 0) || titleKey(a).localeCompare(titleKey(b)));
}
export const compositionDate = play => Number.isInteger(play.dateStart) ? 'c. '+(play.dateStart<0?Math.abs(play.dateStart)+(play.dateEnd>play.dateStart?'–'+Math.abs(play.dateEnd):'')+' BCE':play.dateStart+(play.dateEnd>play.dateStart?'–'+play.dateEnd:'')) : 'Undated';

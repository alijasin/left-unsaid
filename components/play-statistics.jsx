export default function PlayStatistics({play,statistics}){
 const covered=statistics?.annotatedPassages??play.editorialPassages??0;
 const visits=statistics?.readingVisits??0;
 if(!visits&&!covered)return null;
 return <p className="play-statistics">
  {visits>0&&<span title="One recorded reading visit per browser, per play, per day">{visits.toLocaleString('en')} reading {visits===1?'visit':'visits'}</span>}
  {visits>0&&covered>0&&<span aria-hidden="true"> · </span>}
  {covered>0&&<span>{covered.toLocaleString('en')} {covered===1?'passage':'passages'} with {statistics?'notes':'editorial notes'}</span>}
 </p>;
}

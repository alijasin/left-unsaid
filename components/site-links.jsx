export default function SiteLinks({ current }) {
 return <>
  {current !== 'library' && <a className="library-nav" href="/">Library</a>}
 </>;
}

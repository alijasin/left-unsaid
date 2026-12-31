import {withCommunityDatabase} from '../../lib/community-db.js';
import {publicProfileDirectory} from '../../lib/public-profile.js';
import SiteLinks from '../../components/site-links.jsx';
import AccountMenu from '../../components/account-menu.jsx';
import GlobalSearch from '../../components/global-search.jsx';
import VoteCounts from '../../components/vote-counts.jsx';
import SiteHeader from '../../components/site-header.jsx';
import SiteFooter from '../../components/site-footer.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'Annotators — Left Unsaid',robots:{index:false,follow:false}};
export default async function ReadersPage({searchParams}){
 const params=await searchParams,page=Number(params.page||0);let data,error='';
 try{data=await withCommunityDatabase(db=>publicProfileDirectory(db,{page}));}catch{error='The annotators are unavailable just now. Please try again.';}
 return <div className="collection-page"><SiteHeader navLabel="Site navigation"><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader><main className="collection-main"><section className="collection-intro"><span className="eyebrow">IN GOOD COMPANY</span><h1>Annotators.</h1><p>Different eyes. Another way to read a line.</p></section>{error?<p role="status">{error} <a href="/readers">Try again</a></p>:<><div className="author-grid annotator-directory">{data.readers.map(reader=><a className="author-card" href={reader.href} key={reader.id}><h3>{reader.name}</h3><p>{reader.total} {reader.total===1?'annotation':'annotations'} <span aria-hidden="true">↗</span></p><VoteCounts upvotes={reader.upvotes} downvotes={reader.downvotes}/></a>)}</div>{!data.total&&<p>No published annotations yet.</p>}{data.total>data.limit&&<nav className="admin-pagination" aria-label="Annotator pages">{page>0?<a href={'/readers?page='+(page-1)}>← Previous</a>:<span/>}{(page+1)*data.limit<data.total&&<a href={'/readers?page='+(page+1)}>Next →</a>}</nav>}<p className="profile-footnote">Published annotations only. Bookmarks and reading history stay private.</p></>}</main><SiteFooter description="Only public annotations appear here."/></div>;
}

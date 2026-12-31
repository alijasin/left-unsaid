import SiteHeader from '../../components/site-header.jsx';
import SiteFooter from '../../components/site-footer.jsx';
import SiteLinks from '../../components/site-links.jsx';
import AccountMenu from '../../components/account-menu.jsx';
import {SearchPanel} from '../../components/global-search.jsx';
import {searchEverything} from '../../lib/global-search.js';
import styles from '../../components/global-search.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Search — Left Unsaid',robots:{index:false,follow:false}};
export default async function SearchPage({searchParams}){
 const params=await searchParams,query=String(params.q||'').trim().slice(0,120),data=await searchEverything(query);
 return <div className="collection-page"><SiteHeader className={styles.pageHeader} navLabel="Site navigation"><SiteLinks/><AccountMenu/></SiteHeader><main className={styles.pageMain}><h1>Search</h1><SearchPanel initialQuery={query} initialData={data}/></main><SiteFooter description="A little context goes a long way."/></div>;
}

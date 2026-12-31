import {canonicalUrl} from '../lib/site-origin.js';
export const metadata={alternates:{canonical:canonicalUrl('/')}};
import { redirect } from 'next/navigation';
import LibraryCatalogue from '../components/library-catalogue.jsx';
import AccountMenu from '../components/account-menu.jsx';
import catalogue from '../public/catalogue.json';
import SiteLinks from '../components/site-links.jsx';
export const dynamic='force-dynamic';
export default async function LibraryPage({searchParams}) {
 const {view,author}=await searchParams;
 if(view==='author-timeline'&&catalogue.authors.some(item=>item.id===author))redirect('/authors/'+author);
 return <LibraryCatalogue catalogue={catalogue} headerLinks={<><SiteLinks current="library"/><AccountMenu/></>}/>;
}

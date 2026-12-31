import {canonicalUrl} from '../../../lib/site-origin.js';
import {notFound} from 'next/navigation';
import catalogue from '../../../public/catalogue.json';
import LibraryCatalogue from '../../../components/library-catalogue.jsx';
import SiteLinks from '../../../components/site-links.jsx';
import AccountMenu from '../../../components/account-menu.jsx';
export async function generateMetadata({params}){const {id}=await params;const author=catalogue.authors.find(a=>a.id===id);return author?{title:author.name+' — Left Unsaid',description:author.bio,alternates:{canonical:canonicalUrl('/authors/'+id)}}:{title:'Author not found',robots:{index:false,follow:false}};}
export default async function AuthorPage({params}){const {id}=await params;const author=catalogue.authors.find(a=>a.id===id);if(!author)notFound();return <LibraryCatalogue authorView={author} catalogue={{...catalogue,authors:[author],plays:catalogue.plays.filter(p=>p.authorId===id)}} headerLinks={<><SiteLinks/><AccountMenu/></>}/>;}

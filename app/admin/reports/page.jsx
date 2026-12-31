import {notFound} from 'next/navigation';
import {viewer} from '../../../lib/community-http.js';
import ReportsPage from '../../../components/reports-page.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'Reports — Left Unsaid',robots:{index:false,follow:false}};
export default async function Page(){if(!(await viewer()).canModerate)notFound();return <ReportsPage/>;}

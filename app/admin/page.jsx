import {notFound} from 'next/navigation';
import {viewer} from '../../lib/community-http.js';
import {isSiteAdmin} from '../../lib/admin-policy.js';
import AdminActivity from '../../components/admin-activity.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'Site activity — Left Unsaid',robots:{index:false,follow:false}};
export default async function AdminPage(){const {userId}=await viewer();if(!isSiteAdmin(userId))notFound();return <AdminActivity/>;}

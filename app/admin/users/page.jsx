import {notFound} from 'next/navigation';
import {viewer} from '../../../lib/community-http.js';
import {isSiteAdmin} from '../../../lib/admin-policy.js';
import ModeratorUsers from '../../../components/moderator-users.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'Users — Left Unsaid',robots:{index:false,follow:false}};
export default async function UsersPage(){
 const user=await viewer();if(!user.canModerate)notFound();
 return <ModeratorUsers showActivity={isSiteAdmin(user.userId)}/>;
}

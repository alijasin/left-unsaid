import {notFound} from 'next/navigation';
import {auth} from '@clerk/nextjs/server';
import {getClerkSettings} from '../../../lib/clerk-settings.js';
import GlobalSearch from '../../../components/global-search.jsx';
import SiteLinks from '../../../components/site-links.jsx';
import AccountMenu from '../../../components/account-menu.jsx';
import PublicReaderContent from '../../../components/public-reader-content.jsx';
import styles from '../../../components/public-profile.module.css';
import {withCommunityDatabase} from '../../../lib/community-db.js';
import {isPublicProfileId,readPublicProfile} from '../../../lib/public-profile.js';
import SiteHeader from '../../../components/site-header.jsx';
import SiteFooter from '../../../components/site-footer.jsx';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const metadata={title:'Public annotations — Left Unsaid',robots:{index:false,follow:true}};
export default async function PublicReaderPage({params,searchParams}){
 const {id}=await params;if(!isPublicProfileId(id))notFound();
 const query=await searchParams,page=Number(query?.page||0);if(!Number.isInteger(page)||page<0||page>5000)notFound();
 const authEnabled=getClerkSettings().enabled;
 const userId=authEnabled?(await auth()).userId:null;
 let profile,error=false;
 try{profile=await withCommunityDatabase(db=>readPublicProfile(db,id,{offset:page*20,viewerId:userId}));}
 catch(e){if(e.status===404)notFound();error=true;}
 return <div className="profile-page"><SiteHeader strap="Read between the lines." navLabel="Site navigation"><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader><main className={styles.page}>{error?<div className={styles.unavailable}><h1>Annotations will be back soon.</h1><p>This public profile is temporarily unavailable. Please try again shortly.</p></div>:<PublicReaderContent profile={profile} voting={Boolean(userId&&!profile.own)} signInToVote={authEnabled&&!userId}/>}</main><SiteFooter description="Only the public words you share."/></div>;
}

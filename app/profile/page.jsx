import SiteLinks from '../../components/site-links.jsx';
import AccountMenu from '../../components/account-menu.jsx';
import GlobalSearch from '../../components/global-search.jsx';
import {getClerkSettings} from '../../lib/clerk-settings.js';
import ProfileView,{ClerkProfile} from '../../components/profile-view.jsx';
import SiteHeader from '../../components/site-header.jsx';
import SiteFooter from '../../components/site-footer.jsx';
export const dynamic='force-dynamic';
export const metadata={title:'Your profile — Left Unsaid',robots:{index:false,follow:false}};
export default function ProfilePage(){return <div className="profile-page"><SiteHeader strap="Read between the lines." navLabel="Site navigation"><GlobalSearch/><SiteLinks/><AccountMenu/></SiteHeader>{getClerkSettings().enabled?<ClerkProfile/>:<ProfileView/>}<SiteFooter description="Your place in the margins."/></div>;}

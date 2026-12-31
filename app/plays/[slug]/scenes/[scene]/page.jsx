import {notFound,permanentRedirect} from 'next/navigation';
import {getPlay} from '../../../../../lib/play-catalogue.js';
import {legacySectionDestination} from '../../../../../lib/legacy-sections.mjs';

export const dynamic='force-dynamic';
export default async function LegacyPage({params}){
 const {slug,scene:key}=await params;
 const destination=legacySectionDestination(slug,'scenes',key,getPlay);
 if(!destination)notFound();
 permanentRedirect(destination);
}

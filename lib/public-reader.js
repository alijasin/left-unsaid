import {CommunityError} from './community-validation.js';
import {communityConfigured,withCommunityDatabase} from './community-db.js';
import {ensurePublicProfile,publicContributions,findPublicReaders} from './public-profile.js';

// A reader card resolves only through an annotation that is still public.
export async function publicReader(db,annotationId){
 const anchor=await db.query("SELECT author_id FROM community_annotations WHERE id=$1 AND status='visible'",[annotationId]);
 if(!anchor.rows[0])throw new CommunityError('This reader profile is unavailable.',404);
 const userId=anchor.rows[0].author_id,id=await ensurePublicProfile(db,userId);
 return {id,href:'/readers/'+id,...await publicContributions(db,userId)};
}

// The library searches published display names, never the authentication directory.
export async function searchPublicReaders({query,limit=8}={},database=null){
 if(database)return findPublicReaders(database,{query,limit});
 if(!communityConfigured())return [];
 return withCommunityDatabase(db=>findPublicReaders(db,{query,limit}));
}

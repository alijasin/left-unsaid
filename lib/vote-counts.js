export const voteCountsSQL=`SELECT annotation_id,SUM(value) AS score,
 SUM(CASE WHEN value=1 THEN 1 ELSE 0 END) AS upvotes,
 SUM(CASE WHEN value=-1 THEN 1 ELSE 0 END) AS downvotes
 FROM community_votes GROUP BY annotation_id`;

export async function receivedVotes(db,userId){
 const {rows}=await db.query(`SELECT
  COALESCE(SUM(CASE WHEN v.value=1 THEN 1 ELSE 0 END),0) AS upvotes,
  COALESCE(SUM(CASE WHEN v.value=-1 THEN 1 ELSE 0 END),0) AS downvotes
  FROM community_votes v JOIN community_annotations a ON a.id=v.annotation_id
  WHERE a.author_id=$1 AND a.status='visible' AND v.user_id<>$1`,[userId]);
 return {helpfulVotes:Number(rows[0].upvotes),downvotes:Number(rows[0].downvotes)};
}

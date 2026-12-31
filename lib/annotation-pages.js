// Public IDs are generated as UUIDs for both editorial and reader annotations.
export function validAnnotationId(id){return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);}
export function annotationPath(id){return '/annotations/'+encodeURIComponent(id);}
export function indexableAnnotation(note){return note.status==='visible'&&(note.editorial||Number(note.upvotes)>0);}
// Only public, sufficiently supported notes enter search discovery. Hidden notes never enter the sitemap.
export async function annotationSitemapIds(db){
 const {rows}=await db.query(`SELECT a.id FROM community_annotations a
 WHERE a.status='visible' AND (a.source_note_id IS NOT NULL OR EXISTS
 (SELECT 1 FROM community_votes v WHERE v.annotation_id=a.id AND v.value=1))
 ORDER BY a.id LIMIT 45000`);
 return rows.map(r=>r.id).filter(validAnnotationId);
}

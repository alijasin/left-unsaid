import {sourceLines} from '../public/annotation-anchors.js';
import {presentationFor} from '../public/reading-presentation.js';
import {sceneLabel} from '../public/reading-model.js';
export function annotationCoverage(play, readerNotes = [], { includeSections = false } = {}) {
 let total = 0, covered = 0, editorials = 0, sections = 0;
 const notes = readerNotes.filter(note => note.play_slug === play.slug && note.status === 'visible');
 const sceneCoverage = [];
 for (const scene of play.scenes) {
  let sceneTotal = 0, sceneCovered = 0;
  editorials += scene.notes.length;
  const sceneNotes = notes.filter(note => note.scene === scene.id);
  for (const [block, speech] of scene.blocks.entries()) {
   if (presentationFor(play, scene, block).stage) continue;
   const ranges = [
    ...scene.notes.filter(note => note.block === block),
    ...sceneNotes.filter(note => note.block_index === block).map(note => ({ start: note.start_offset, end: note.end_offset }))
   ];
   for (const unit of sourceLines(speech.text, speech.verse)) {
    sceneTotal++;
    if (ranges.some(note => note.start < unit.end && note.end > unit.start)) sceneCovered++;
   }
  }
  total += sceneTotal;
  covered += sceneCovered;
  if (sceneCovered) sections++;
  if (includeSections && sceneTotal) sceneCoverage.push({ id: scene.id, name: sceneLabel(scene), total: sceneTotal, covered: sceneCovered });
 }
 return { slug: play.slug, title: play.title, total, covered, percent: total ? covered / total * 100 : 0,
  sections, totalSections: play.scenes.length, editorials, readerNotes: notes.length,
  ...(includeSections ? { sceneCoverage } : {}) };
}

import { chronology, chronologySource } from './chronology.mjs';
import authorRegistry from './author-registry.json' with {type:'json'};
import additionalWorks from './works/registry.json' with {type:'json'};
export const authors = authorRegistry;
// Public-domain PG Shakespeare Team editions; Merchant retains its existing source and anchors.
const shakespeare = [
  ['alls-well-that-ends-well', "All’s Well That Ends Well",1529,'Comedy','A determined healer pursues a marriage that her reluctant husband tries to escape.'],
  ['antony-and-cleopatra','Antony and Cleopatra',1534,'Tragedy','Love and political ambition pull two rulers between Rome and Egypt.'],
  ['as-you-like-it','As You Like It',1523,'Comedy','Exile leads to disguise, unlikely friendships and courtship in the Forest of Arden.'],
  ['the-comedy-of-errors','The Comedy of Errors',1504,'Comedy','Two pairs of identical twins turn a day in Ephesus into a tangle of mistaken identities.'],
  ['coriolanus','Coriolanus',1535,'Tragedy','A celebrated soldier struggles with the compromises that public power demands.'],
  ['cymbeline','Cymbeline',1538,'Romance','A stolen bracelet and a false accusation set a British princess on a dangerous journey.'],
  ['hamlet','Hamlet',1524,'Tragedy','A prince follows a ghost’s accusation into grief, doubt and revenge.'],
  ['julius-caesar','Julius Caesar',1522,'Tragedy','An assassination intended to save Rome opens the way to civil war.'],
  ['henry-iv-part-1','Henry IV, Part 1',1516,'History','A wayward prince moves between tavern life and a rebellion against his father.'],
  ['henry-iv-part-2','Henry IV, Part 2',1518,'History','As a king weakens, his son must decide which friendships belong in his future.'],
  ['henry-v','Henry V',1521,'History','A young king takes his army to France and tests the burdens of leadership.'],
  ['henry-vi-part-1','Henry VI, Part 1',1500,'History','War in France and rivalry at home undermine an inexperienced king.'],
  ['henry-vi-part-2','Henry VI, Part 2',1501,'History','Court intrigue, rebellion and competing claims push England towards civil war.'],
  ['henry-vi-part-3','Henry VI, Part 3',1502,'History','The struggle between York and Lancaster turns families and loyalties against themselves.'],
  ['henry-viii','Henry VIII',1541,'History','Power shifts at court as a royal marriage ends and another begins.'],
  ['king-john','King John',1511,'History','A disputed crown draws England into conflict over legitimacy and allegiance.'],
  ['king-lear','King Lear',1532,'Tragedy','A king divides his kingdom and discovers how badly he has judged his daughters.'],
  ['richard-ii','Richard II',1512,'History','A king’s certainty in his right to rule meets a rival who can take the throne.'],
  ['richard-iii','Richard III',1503,'History','An ambitious outsider manipulates his way to the crown and fights to keep it.'],
  ['loves-labours-lost','Love’s Labour’s Lost',1510,'Comedy','Four men swear off love and promptly meet four women who test their resolve.'],
  ['macbeth','Macbeth',1533,'Tragedy','A promise of kingship turns ambition into murder, fear and further violence.'],
  ['measure-for-measure','Measure for Measure',1530,'Comedy','A ruler’s absence exposes the distance between public virtue and private desire.'],
  ['the-merchant-of-venice','The Merchant of Venice',1515,'Comedy','A loan made for love puts friendship, justice and mercy under pressure.'],
  ['the-merry-wives-of-windsor','The Merry Wives of Windsor',1517,'Comedy','Two women turn a would-be seducer’s schemes back upon him.'],
  ['a-midsummer-nights-dream','A Midsummer Night’s Dream',1514,'Comedy','Runaway lovers, amateur actors and meddling fairies share an unpredictable night.'],
  ['much-ado-about-nothing','Much Ado About Nothing',1519,'Comedy','Witty sparring and deliberate deception lead two couples towards very different crises.'],
  ['othello','Othello',1531,'Tragedy','A trusted subordinate turns a marriage’s doubts into a weapon.'],
  ['pericles','Pericles',1537,'Romance','A wandering prince survives shipwreck, separation and a long search for his family.'],
  ['romeo-and-juliet','Romeo and Juliet',1513,'Tragedy','Two young lovers try to build a future inside their families’ feud.'],
  ['the-taming-of-the-shrew','The Taming of the Shrew',1508,'Comedy','Courtship becomes a struggle over money, marriage and the power to command.'],
  ['the-tempest','The Tempest',1540,'Romance','An exiled ruler uses a storm to bring old enemies to his island.'],
  ['timon-of-athens','Timon of Athens',1536,'Tragedy','A generous man loses his fortune and discovers the limits of his friends’ gratitude.'],
  ['titus-andronicus','Titus Andronicus',1507,'Tragedy','A Roman general and a captive queen draw their families into a cycle of revenge.'],
  ['troilus-and-cressida','Troilus and Cressida',1528,'Tragedy','Love and military honour come under strain during the siege of Troy.'],
  ['twelfth-night','Twelfth Night',1526,'Comedy','A shipwreck and a disguise unsettle a household’s tangled desires.'],
  ['the-two-gentlemen-of-verona','The Two Gentlemen of Verona',1509,'Comedy','Friendship collides with love when two young men leave home.'],
  ['the-two-noble-kinsmen','The Two Noble Kinsmen',1506,'Romance','Two imprisoned cousins fall in love with the same woman, turning friendship into rivalry.'],
  ['the-winters-tale','The Winter’s Tale',1539,'Romance','A king’s jealousy breaks a family apart; years later, a chance meeting offers hope.'],
].map(([slug,title,sourceId,genre,description]) => ({ slug,title,sourceId,genre,description,dateStart:chronology[slug]?.[0],dateEnd:chronology[slug]?.[1],authorId:'william-shakespeare',author:'William Shakespeare',...(slug==='the-two-noble-kinsmen'?{coauthor:'John Fletcher'}:{}) })).sort((a,b)=>a.title.replace(/^(?:The |A )/,'').localeCompare(b.title.replace(/^(?:The |A )/,'')));

export const catalogue=[...shakespeare,...additionalWorks.map(work=>({...work,author:authors.find(a=>a.id===work.authorId)?.name}))];

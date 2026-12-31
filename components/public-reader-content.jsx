import {passageHref} from '../public/passage-url.js';
import styles from './public-profile.module.css';
import VoteCounts from './vote-counts.jsx';
import {CommentGif} from './comment-gifs.jsx';
import ProfileAnnotationVote from './profile-annotation-vote.jsx';

export default function PublicReaderContent({profile,voting=false,signInToVote=false}){
 const page=Math.floor(profile.offset/profile.limit),more=profile.offset+profile.annotations.length<profile.total;
 return <section className={styles.content} aria-label={'Public annotations by '+profile.name}>
  <span className="eyebrow">IN THE MARGINS</span><h1>{profile.name}</h1>
  <div className={styles.stats}><span><strong>{profile.total}</strong> {profile.total===1?'annotation':'annotations'}</span><VoteCounts upvotes={profile.helpfulVotes} downvotes={profile.downvotes}/></div>
  {profile.about&&<p className={styles.assurance}>{profile.about}</p>}
  <p className={styles.assurance}>Public annotations only. Bookmarks and reading history stay private.</p>
  {signInToVote&&profile.annotations.length>0&&<p className={styles.assurance}><a href={'/login?redirect_url='+encodeURIComponent(profile.href+(page?'?page='+page:''))}>Sign in</a> to vote on annotations.</p>}
  {!profile.total?<p className={styles.empty}>No public annotations yet.</p>:<div className={styles.notes}>{profile.annotations.map(note=><article key={note.id} className={styles.note}>
   <a className={styles.passage} href={passageHref({...note,annotation:note.id})}><strong>{note.title}</strong><span>{note.sceneName} · {note.passage} <span aria-hidden="true">↗</span></span></a>
   <blockquote className={styles.excerpt}>{note.quote}</blockquote>
   <div className={styles.noteMeta}><details><summary>Read annotation</summary>{note.body&&<p>{note.body}</p>}<CommentGif gif={note.gif}/></details>{voting?<ProfileAnnotationVote note={note} author={profile.name}/>:<VoteCounts upvotes={note.upvotes} downvotes={note.downvotes}/>}</div>
  </article>)}</div>}
  {(page>0||more)&&<nav className={styles.pagination} aria-label="Public annotation pages">{page>0&&<a href={profile.href+(page>1?'?page='+(page-1):'')}>← Newer annotations</a>}{more&&<a href={profile.href+'?page='+(page+1)}>Older annotations →</a>}</nav>}
 </section>;
}

'use client';

import {useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import VoteCounts from './vote-counts.jsx';
import styles from './public-profile.module.css';

export default function ProfileAnnotationVote({note,author}){
 const router=useRouter();
 const [saving,setSaving]=useState(false);
 const [refreshing,startTransition]=useTransition();
 const [error,setError]=useState('');

 async function castVote(value){
  setSaving(true);
  setError('');
  try {
   const response=await fetch('/api/community/'+note.id+'/vote',{
    method:'PUT',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({value})
   });
   if(!response.ok){
    const result=await response.json();
    throw new Error(result.error||'Vote could not be saved.');
   }
   startTransition(()=>router.refresh());
  } catch(error) {
   setError(error.message);
  } finally {
   setSaving(false);
  }
 }

 return <div className={styles.noteVotes}>
  <VoteCounts upvotes={note.upvotes} downvotes={note.downvotes} vote={note.vote} author={author} disabled={saving||refreshing} onVote={castVote}/>
  {error&&<p className={styles.voteError} role="alert">{error}</p>}
 </div>;
}

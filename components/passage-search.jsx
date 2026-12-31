'use client';
import {useEffect,useState} from 'react';
import {passageHref} from '../public/passage-url.js';
export default function PassageSearch({query,author}){
 const [results,setResults]=useState([]),[state,setState]=useState('');
 useEffect(()=>{setResults([]);if(query.trim().length<2){setState('');return;}setState('Searching passages…');const controller=new AbortController(),timer=setTimeout(async()=>{try{const response=await fetch('/api/search?'+new URLSearchParams({q:query,...(author?{author}:{})}),{signal:controller.signal});if(!response.ok)throw Error();const data=await response.json();setResults(data.results);setState(data.results.length?'':'No matching passages or notes.');}catch(error){if(error.name!=='AbortError')setState('Passage search is unavailable. Please try again.');}},250);return()=>{clearTimeout(timer);controller.abort();};},[query,author]);
 if(query.trim().length<2)return null;
 return <section className="passage-search" aria-label="Passages and notes"><h3>Passages & notes</h3><p role="status">{state}</p>{results.map((r,i)=><a className="search-passage" href={passageHref(r)} key={i}><small>{r.title} · {r.sceneName} · {r.kind}</small><p>{r.quote}</p>{r.excerpt&&<span>{r.excerpt}</span>}</a>)}</section>;
}

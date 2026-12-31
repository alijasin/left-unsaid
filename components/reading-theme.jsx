'use client';
import {useEffect,useState} from 'react';
export default function ReadingTheme(){
 const [dark,setDark]=useState(false);
 useEffect(()=>{const sync=()=>setDark(document.documentElement.dataset.theme==='dark');sync();addEventListener('margin:theme',sync);return()=>removeEventListener('margin:theme',sync);},[]);
 function toggle(){const value=dark?'light':'dark';document.documentElement.dataset.theme=value;try{localStorage.setItem('margin-theme',value);}catch{}dispatchEvent(new Event('margin:theme'));}
 return <button type="button" className={'theme-toggle'+(dark?' is-dark':'')} onClick={toggle} aria-label={dark?'Switch to light reading mode':'Switch to dark reading mode'} title={dark?'Light reading mode':'Dark reading mode'}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{dark?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>:<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>}</svg></button>;
}

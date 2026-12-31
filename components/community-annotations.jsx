'use client';
import {passageHref} from '../public/passage-url.js';
import {annotationPath} from '../lib/annotation-pages.js';


import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {restoreReadingSpot,trackSheetViewport} from './annotation-sheet-viewport.js';
import { useAuth } from '@clerk/nextjs';
import ReaderProfileCard from './reader-profile-card.jsx';
import VoteCounts from './vote-counts.jsx';
import ModeratorBadge from './moderator-badge.jsx';
import {CommentGif,CommentGifPicker} from './comment-gifs.jsx';

async function api(url, method = 'GET', body) {
  const response = await fetch(url, { method, credentials: 'same-origin', cache: 'no-store', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) { const error = new Error(data.error || 'Please try again.'); error.status = response.status; if(method!=='GET'&&response.status>=500)document.dispatchEvent(new CustomEvent('margin:request-error',{detail:{area:'annotation'}}));throw error; }
  return data;
}
function Identity({ refresh }) {
  const { isLoaded, userId } = useAuth(); const latest = useRef(refresh); latest.current = refresh;
  useEffect(() => { if (isLoaded) latest.current(); }, [isLoaded, userId]);
  return null;
}
const date = value => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export default function CommunityAnnotations({ authEnabled = false, playSlug = 'the-merchant-of-venice' }) {
  const [scene, setScene] = useState(null), [active, setActive] = useState(null);
  const [open, setOpen] = useState(false), [mode, setMode] = useState('notes'), [editing, setEditing] = useState(null), [body, setBody] = useState('');
  const [gif, setGif] = useState(null);
  const [target, setTarget] = useState(null), [reason, setReason] = useState('spam'), [details, setDetails] = useState('');
  const [result, setResult] = useState({ annotations: [], anchors: [], total: 0, signedIn: false, canModerate: false, available: true });
  const [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
  const [mounts, setMounts] = useState(null), [choosingLines, setChoosingLines] = useState(false);
  const request = useRef(0), current = useRef({}), focusBack = useRef(null), panel = useRef(null), draft = useRef(null), mobileFocus = useRef(false), resultKey = useRef('');
  const readingSpot = useRef(null), stopRestoring = useRef(null);
  const writing = mode === 'edit' && !choosingLines && result.signedIn;
  current.current = { scene, active, open, busy, mode, editing };

  async function load(sceneId, anchor = null, append = false, offset = 0) {
    if (!sceneId) return; const token = ++request.current; setLoading(true);
    const key = `${sceneId}:${anchor?.block ?? ''}:${anchor?.start ?? ''}:${anchor?.end ?? ''}`;
    if (!append && resultKey.current !== key) { resultKey.current = key; setResult(previous => ({ ...previous, annotations: [], total: 0 })); }
    try {
      const query = new URLSearchParams({ play:playSlug, scene: sceneId, offset: String(offset) });
      if (anchor) for (const key of ['block', 'start', 'end']) query.set(key, String(anchor[key]));
      const data = await api(`/api/community?${query}`);
      const sharedId=anchor?.annotation||new URLSearchParams(location.search).get('annotation');if(sharedId&&anchor&&/^[a-f0-9-]{36}$/i.test(sharedId)){try{const shared=(await api('/api/community/'+sharedId)).annotation;if(shared.play===playSlug&&shared.scene===sceneId&&shared.block===anchor.block&&shared.start<anchor.end&&shared.end>anchor.start){data.annotations=[shared,...data.annotations.filter(n=>n.id!==shared.id)];}}catch(error){if(token===request.current)setNotice(error.message);}}
      if (token !== request.current) return;
      setResult(previous => ({ ...data, annotations: append ? [...new Map([...previous.annotations,...data.annotations].map(n=>[n.id,n])).values()] : data.annotations }));
      document.dispatchEvent(new CustomEvent('margin:community-markers', { detail: { scene: sceneId, anchors: data.anchors || [], hiddenEditorialIds: data.hiddenEditorialIds || [] } }));
    } catch (error) { if (token === request.current) setNotice(error.message); }
    finally { if (token === request.current) setLoading(false); }
  }
  function show(anchor, nextMode = 'notes') {
    if (current.current.busy) return;
    document.dispatchEvent(new Event('margin:clear-native-selection'));
    const source = document.activeElement;
    if (!current.current.open || !panel.current?.contains(source)) {
      stopRestoring.current?.();
      focusBack.current = source;
      readingSpot.current = anchor && matchMedia('(max-width:800px)').matches ? window.scrollY : null;
    }
    mobileFocus.current = !current.current.open;
    setChoosingLines(nextMode === 'edit'); setActive(anchor); setOpen(true); setMode(nextMode); setNotice(''); setEditing(null); setBody(''); setGif(null); setTarget(null);
  }
  function close({returnToPassage=true} = {}) {
    if (current.current.busy) return;
    const keyboardOpen = panel.current?.hasAttribute('data-keyboard');
    const anchor = current.current.active;
    const top = readingSpot.current;
    setOpen(false); setMode('notes'); setNotice('');
    if (!returnToPassage) return;
    requestAnimationFrame(() => {
      const block = document.getElementById('block-'+anchor?.block);
      const fallback = anchor && [...(block?.querySelectorAll('.speech-text [data-start]') || [])]
        .find(node => Number(node.dataset.start)<anchor.end && Number(node.dataset.end)>anchor.start);
      const trigger = focusBack.current;
      const source = trigger?.isConnected && trigger !== document.body && !panel.current?.contains(trigger) && !trigger.hidden ? trigger : fallback;
      if (source && !source.matches('button,a[href],[tabindex]')) source.tabIndex = -1;
      source?.focus({preventScroll:true});
      if (top !== null) stopRestoring.current = restoreReadingSpot(top,keyboardOpen);
    });
  }
  useEffect(() => {
    setMounts({ panel: document.getElementById('community-panel-mount') });
    try { draft.current = JSON.parse(sessionStorage.getItem('margin-annotation-draft') || 'null'); sessionStorage.removeItem('margin-annotation-draft'); } catch {}
    const onScene = event => {
      stopRestoring.current?.(); readingSpot.current = null;
      request.current++; setScene(event.detail); setActive(null); setOpen(false); setMode('notes'); setNotice('');
      setResult(previous => ({ ...previous, annotations: [], anchors: [], total: 0 }));
      setGif(null);
      const saved = draft.current;
      if ((saved?.anchor?.play || 'the-merchant-of-venice') === playSlug && saved?.anchor?.scene === event.detail.id && typeof saved.body === 'string') { setActive(saved.anchor); setBody(saved.body.slice(0, 3000)); setMode('edit'); setOpen(true); draft.current = null; }
    };
    const onPick = event => show(event.detail);
    const onCompose = event => {
      if (current.current.busy) return;
      if (current.current.mode === 'edit' && !current.current.editing) { setActive(event.detail); setOpen(true); setNotice(''); }
      else show(event.detail, 'edit');
      setChoosingLines(true);
    };
    const onRangeAdjusted = event => { if (current.current.busy || current.current.mode !== 'edit' || current.current.editing) return; setActive(event.detail); if (!event.detail) setOpen(false); setNotice(''); };
    const onRangeError = event => { setNotice(event.detail); setOpen(true); };
    const onKey = event => { if(document.querySelector('.reader-profile-card[open]'))return; if (event.key === 'Escape' && panel.current?.querySelector('.note-actions-menu[open]')) { panel.current.querySelectorAll('.note-actions-menu[open]').forEach(menu => { menu.open = false; menu.querySelector('summary')?.focus(); }); event.preventDefault(); return; } if (event.key === 'Escape' && !document.getElementById('library')?.open && current.current.open) { event.preventDefault(); close(); } };
    const onOutside = event => {const state=current.current;if(!state.open||state.busy)return;if(event.target.closest?.('#community-panel,.line-controls,.passage-markers,.speech-text [role=button],.reader-profile-card'))return;close({returnToPassage:false});};
    const listeners = [['click',onOutside,true], ['margin:scene', onScene], ['margin:community-pick', onPick], ['margin:compose', onCompose], ['margin:range-adjusted', onRangeAdjusted], ['margin:range-error', onRangeError], ['keydown', onKey]];
    listeners.forEach(([name, fn, capture]) => document.addEventListener(name, fn, capture));
    const passage = document.getElementById('passage');
    if (passage?.dataset.scene) onScene({ detail: { id: passage.dataset.scene, name: passage.dataset.sceneName } });
    if (draft.current?.anchor?.scene && /^[a-z0-9-]+$/.test(draft.current.anchor.scene)) { const dest=draft.current.anchor.play||'the-merchant-of-venice';if(dest===playSlug)location.hash=draft.current.anchor.scene;else{sessionStorage.setItem('margin-annotation-draft',JSON.stringify(draft.current));location.href='/plays/'+dest+'#'+draft.current.anchor.scene;} }
    return () => { stopRestoring.current?.(); request.current++; listeners.forEach(([name, fn, capture]) => document.removeEventListener(name, fn, capture)); document.getElementById('reader')?.classList.remove('community-active'); };
  }, []);
  useEffect(() => { load(scene?.id, active); }, [scene?.id, active?.block, active?.start, active?.end, active?.annotation]);
  useEffect(() => {
    document.getElementById('reader')?.classList.toggle('community-active', open);
    document.dispatchEvent(new CustomEvent('margin:active-anchor', { detail: open ? active : null }));
    if (open && mobileFocus.current && matchMedia('(max-width:800px)').matches) { panel.current?.focus({ preventScroll: true }); mobileFocus.current = false; }
  }, [open, active]);
  useEffect(() => {
    const anchor = open && mode === 'edit' && !editing ? active : null;
    document.dispatchEvent(new CustomEvent('margin:composition-range', {
      detail: {
        anchor,
        locked: busy || Boolean(open && mode === 'edit' && (editing || !choosingLines)),
        hidden: Boolean(open && mode === 'edit' && !choosingLines)
      }
    }));
    if (!anchor || !choosingLines || !matchMedia('(max-width:800px)').matches) return;

    // The bottom sheet can cover the next line as soon as selection opens.
    const frame = requestAnimationFrame(() => {
      const sheet = panel.current?.getBoundingClientRect();
      if (!sheet) return;
      const controls = document.querySelectorAll('#passage .line-add.is-range-control:not([hidden])');
      const bottom = Math.max(0, ...Array.from(controls, button => button.getBoundingClientRect().bottom));
      const overlap = bottom - sheet.top + 12;
      if (overlap > 0) window.scrollBy({top: overlap, behavior: 'instant'});
    });
    return () => cancelAnimationFrame(frame);
  }, [open, mode, editing, active, busy, choosingLines]);
  useEffect(() => { if (open && panel.current) panel.current.scrollTop = 0; }, [open, mode, active, choosingLines]);
  useEffect(() => { if (open) return trackSheetViewport(panel.current); }, [open,mounts]);
  useEffect(() => {
    if (open && writing && !matchMedia('(max-width:800px)').matches) {
      panel.current?.querySelector('#annotation-body')?.focus({preventScroll:true});
    }
  }, [open,writing]);

  function beginWriting(update) {
    if (!result.signedIn || !matchMedia('(max-width:800px)').matches) {
      update();
      return;
    }
    // Keep focus inside the tap handler so iOS can open the keyboard.
    flushSync(update);
    panel.current?.querySelector('#annotation-body')?.focus({preventScroll:true});
  }

  async function mutate(work, success) {
    if (busy) return; setBusy(true); setNotice('');
    try { await work(); document.dispatchEvent(new Event('margin:contribution-updated')); setMode('notes'); setEditing(null); setBody(''); setGif(null); setTarget(null); setNotice(success); await load(current.current.scene?.id, current.current.active); }
    catch (error) { setNotice(error.message); if (error.status === 401) setResult(previous => ({ ...previous, signedIn: false })); }
    finally { setBusy(false); }
  }
  function edit(note) { if(note.editLocked){setNotice('Editing is locked after a reader’s first upvote. You can still delete this annotation.');return} beginWriting(() => { setChoosingLines(false); setEditing(note); setBody(note.body); setGif(note.gif ?? null); setMode('edit'); setNotice(''); }); }
  async function moderate(id, action) {
    if (busy) return; setBusy(true); setNotice('');
    try { await api(`/api/moderation/${id}`, 'PATCH', { action }); await load(scene?.id, active); setNotice('Moderation saved.'); }
    catch (error) { setNotice(error.message); } finally { setBusy(false); }
  }
  async function copyPassage(note){const anchor=note||active;if(!anchor)return;const url=new URL(note?.id?annotationPath(note.id):passageHref({...anchor,play:playSlug,scene:scene.id}),location.origin).href;try{await navigator.clipboard.writeText(url);setNotice('Link copied.');}catch{setNotice('Copy this link: '+url);}}
  function rememberDraft() { if (!active) return; try { sessionStorage.setItem('margin-annotation-draft', JSON.stringify({ anchor: active, body })); } catch {} }
  const editorials = active?.editorials || (active?.editorial ? [active.editorial] : []);
  const quote = editing?.quote || active?.quote;
  const title = mode === 'edit' ? editing ? 'Edit annotation' : choosingLines ? 'Choose your passage' : 'Add your interpretation' : mode === 'report' ? 'Report annotation' : mode === 'delete' ? 'Delete annotation?' : active ? 'Notes' : 'Scene annotations';

  return <div id="community">
    {authEnabled && <Identity refresh={() => load(current.current.scene?.id, current.current.active)} />}
    {mounts?.panel && createPortal(<aside ref={panel} id="community-panel" className={`passage-panel${open ? ' is-open' : ''}${mode === 'edit' ? ' is-composing' : ''}${writing ? ' is-writing' : ''}`} aria-label="Passage annotations" tabIndex={-1} hidden={!open}>
      <div className="passage-panel-head"><div><span className="eyebrow">IN THE MARGINS</span><h2>{title}</h2></div><button className="panel-close" aria-label="Close passage annotations" disabled={busy} onClick={() => close()}>×</button></div>
      <div className="passage-panel-content">
        {quote && <blockquote className="panel-quote">{quote}</blockquote>}
        {notice && <p className="community-notice" role="status">{notice}</p>}
        {(mode === 'report' || mode === 'delete') && <button className="panel-back" disabled={busy} onClick={() => { setMode('notes'); setNotice(''); }}>← Back to annotations</button>}
        {mode === 'edit' ? choosingLines ? <div className="range-confirm"><p>This is the passage your annotation will explain.</p><button className="community-button primary" onClick={() => beginWriting(() => setChoosingLines(false))}>Write annotation →</button></div> : !result.signedIn ? <div className="panel-empty"><h3>Your voice belongs here.</h3><p>Sign in to add your interpretation of these lines.</p><a href="/login" className="community-button primary" onClick={rememberDraft}>Sign in to annotate ↗</a></div> : <form id="annotation-form" onSubmit={event => { event.preventDefault(); mutate(() => editing ? api(`/api/community/${editing.id}`, 'PATCH', { body, gifToken:gif?.token ?? (gif ? undefined : null) }) : api('/api/community', 'POST', { play:playSlug, scene: active.scene, block: active.block, start: active.start, end: active.end, body, gifToken:gif?.token }), editing ? 'Annotation updated.' : 'Your annotation is published.'); }}>
          <label htmlFor="annotation-body">Your interpretation</label><textarea id="annotation-body" required={!gif} minLength={gif?0:5} maxLength={3000} rows={3} value={body} onChange={event => setBody(event.target.value)} placeholder="What do these words mean? Point to the text and offer your reading." />
          <CommentGifPicker value={gif} onChange={setGif} disabled={busy}/>
        </form> : mode === 'report' ? !result.signedIn ? <p><a href="/login">Sign in</a> to report an annotation.</p> : <form onSubmit={event => { event.preventDefault(); mutate(() => api(`/api/community/${target.id}/report`, 'POST', { reason, details }), 'Report sent for review.'); }}>
          <label htmlFor="report-reason">Reason</label><select id="report-reason" value={reason} onChange={event => setReason(event.target.value)}><option value="spam">Spam or advertising</option><option value="abuse">Abuse or harassment</option><option value="incorrect">Incorrect or misleading</option><option value="other">Something else</option></select><label htmlFor="report-details">Details (optional)</label><textarea id="report-details" rows={3} maxLength={500} value={details} onChange={event => setDetails(event.target.value)} /><p className="composer-meta">A moderator will review this report.</p><button className="community-button primary" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </form> : mode === 'delete' ? <div className="panel-empty"><p>This removes your annotation from the play and cannot be undone.</p><button className="community-button primary" disabled={busy} onClick={() => mutate(() => api(`/api/community/${target.id}`, 'DELETE', {}), 'Annotation deleted.')}>Delete annotation</button></div> : <>
          {!result.available && editorials.map(editorial => <article key={editorial.id} className="editorial-reading"><p>{editorial.body}</p>{editorial.why&&<p>{editorial.why}</p>}</article>)}
          <div className="reader-notes-heading"><h3>{active ? 'Reader interpretations' : 'Reader annotations'}</h3><span>{result.total} {result.total === 1 ? 'note' : 'notes'} · Top voted</span></div>
          {!result.available && <p className="panel-empty">Reader annotations are temporarily unavailable.</p>}
          <div aria-busy={loading}>{result.annotations.map(note => <article key={note.id} className="reader-note">
            <div className="reader-note-byline"><span className="reader-avatar" aria-hidden="true">{note.author.slice(0, 1).toUpperCase()}</span><strong><ReaderProfileCard note={note}/>{note.own ? ' · You' : ''}</strong>{!note.editorial&&<time dateTime={note.createdAt}>{date(note.createdAt)}{note.updatedAt !== note.createdAt ? ' · edited' : ''}</time>}</div>
            {(!active || note.block !== active.block || note.start !== active.start || note.end !== active.end) && <button className="reader-note-quote" onClick={() => { document.dispatchEvent(new CustomEvent('margin:reveal', { detail: note })); document.dispatchEvent(new CustomEvent('margin:read-passage', { detail: note })); }}><span className="passage-relationship">{!active ? 'Explains this passage' : note.start < active.start || note.end > active.end ? 'Includes surrounding lines' : note.start === active.start && note.end === active.end ? 'These lines' : 'Part of these lines'}</span>{note.quote}</button>}
            {note.body&&<p className="community-body">{note.body}</p>}<CommentGif gif={note.gif}/>
            <div className="reader-note-footer"><VoteCounts upvotes={note.upvotes} downvotes={note.downvotes} vote={note.vote} author={note.author} disabled={busy||note.own} onVote={value=>result.signedIn?mutate(()=>api('/api/community/'+note.id+'/vote','PUT',{value}),'Vote saved.'):setNotice('Sign in to vote.')}/><div className="community-actions">{note.editLocked && <span className="edit-lock">Editing locked · Upvoted</span>}<details className="note-actions-menu"><summary aria-label={`Actions for annotation by ${note.author}`}>⋯</summary><div className="note-actions-items"><button onClick={()=>copyPassage(note)}>Copy link</button>{note.own ? <>{!note.editLocked && <button disabled={busy} onClick={() => edit(note)}>Edit</button>}<button disabled={busy} onClick={() => { setTarget(note); setMode('delete'); setNotice(''); }}>Delete</button></> : <button disabled={busy} onClick={() => { setTarget(note); setReason('spam'); setDetails(''); setMode('report'); setNotice(''); }}>Report</button>}{result.canModerate && <button disabled={busy} onClick={() => moderate(note.id, 'hide')}><ModeratorBadge/> Hide</button>}</div></details></div></div>
          </article>)}</div>
          {loading && <p role="status" className="panel-loading">Loading annotations…</p>}
          {!loading && result.available && !result.total && !editorials.length && <div className="panel-empty"><p>{active ? 'Another way to read these lines? Add your interpretation.' : 'Use the ＋ beside a line to start its first annotation.'}</p></div>}
          {result.annotations.length < result.total && <button className="community-button" disabled={loading} onClick={() => load(scene.id, active, true, result.annotations.length)}>More notes ↓</button>}
          {active && result.available && <button className="community-button add-reading" disabled={busy} onClick={() => document.dispatchEvent(new CustomEvent('margin:begin-lines', { detail: active }))}>＋ Add an annotation</button>}
          {!result.signedIn && <p className="panel-signin"><a href="/login" onClick={rememberDraft}>Sign in</a> to contribute, vote, or report.</p>}
        </>}
      </div>
      {writing && <div className="annotation-submit"><button form="annotation-form" className="community-button primary" disabled={busy || (!gif && body.trim().length < 5)}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish annotation'}</button><span>{body.length} / 3,000</span></div>}
    </aside>, mounts.panel)}
  </div>;
}

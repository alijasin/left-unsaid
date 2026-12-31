const mobileSheet = () => matchMedia('(max-width:800px)').matches;

function keyboardInset(viewport) {
 return viewport?.scale === 1 ? Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop) : 0;
}

export function trackSheetViewport(sheet) {
 const viewport = window.visualViewport;
 if (!viewport || !sheet) return;
 let previousHeight;

 function sync() {
  const keyboardOpen = mobileSheet() && viewport.scale === 1 && innerHeight-viewport.height > 80;
  sheet.toggleAttribute('data-keyboard',keyboardOpen);
  if (keyboardOpen) {
   sheet.style.setProperty('--sheet-keyboard-inset',keyboardInset(viewport)+'px');
   sheet.style.setProperty('--sheet-visible-height',viewport.height+'px');
   const field = document.activeElement;
   if (viewport.height !== previousHeight && field?.id === 'annotation-body' && sheet.contains(field)) {
    const scrollArea = field.closest('.passage-panel-content');
    const area = scrollArea.getBoundingClientRect();
    const input = field.getBoundingClientRect();
    if (input.top < area.top || input.height > area.height) scrollArea.scrollTop += input.top-area.top;
    else if (input.bottom > area.bottom) scrollArea.scrollTop += input.bottom-area.bottom;
   }
  }
  previousHeight = keyboardOpen ? viewport.height : undefined;
 }
 viewport.addEventListener('resize',sync);
 viewport.addEventListener('scroll',sync);
 sync();
 return () => {
  viewport.removeEventListener('resize',sync);
  viewport.removeEventListener('scroll',sync);
  sheet.removeAttribute('data-keyboard');
  sheet.style.removeProperty('--sheet-keyboard-inset');
  sheet.style.removeProperty('--sheet-visible-height');
 };
}

export function restoreReadingSpot(top,keyboardOpen) {
 const restore = () => window.scrollTo({top,behavior:'instant'});
 restore();
 const viewport = window.visualViewport;
 if (!keyboardOpen || !viewport || innerHeight-viewport.height <= 80) return;

 // Safari can move the page again while the keyboard is retracting.
 const timeout = setTimeout(stop,700);
 function stop() {
  clearTimeout(timeout);
  viewport.removeEventListener('resize',onResize);
  document.removeEventListener('pointerdown',stop,true);
 }
 function onResize() {
  if (innerHeight-viewport.height > 80) return;
  stop();
  requestAnimationFrame(restore);
 }
 viewport.addEventListener('resize',onResize);
 document.addEventListener('pointerdown',stop,true);
 return stop;
}

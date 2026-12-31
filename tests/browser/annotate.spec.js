import {expect,test} from '@playwright/test';
import {getPlay} from '../../lib/play-catalogue.js';
import {sourceLines} from '../../public/annotation-anchors.js';

const play = 'pride-and-prejudice';
const scene = 'chapter-1';
const block = 13;
const paragraph = getPlay(play).scenes[0].blocks[block].text;
const [first,second,third] = sourceLines(paragraph,false);
const body = 'The fortune changes the stakes of the conversation.';

async function openReader(page, anchors=[]) {
 let saved;
 await page.route(/\/api\/community(?:\?.*)?$/,async route => {
  const request = route.request();
  if (request.method() === 'POST') {
   const input = request.postDataJSON();
   saved = {...input,quote:paragraph.slice(input.start,input.end),id:'reader-note',author:'Test reader',own:true,createdAt:'2026-11-05'};
   await route.fulfill({status:201,json:{annotation:saved}});
   return;
  }
  await route.fulfill({json:{annotations:saved?[saved]:[],anchors,total:saved?1:0,signedIn:true,available:true}});
 });
 await page.goto('/plays/'+play+'#'+scene);
 const passage = page.locator('#block-'+block);
 await passage.scrollIntoViewIfNeeded();
 return passage;
}

test('annotated lines stay marked without hover and the composer accepts five characters',async ({page}) => {
 const passage=await openReader(page,[{block,start:second.start,end:second.end,count:1}]);
 const marked=passage.locator('.community-highlight.has-community').first();
 await expect(marked).toBeVisible();
 const style=await marked.evaluate(element=>({background:getComputedStyle(element).backgroundColor,shadow:getComputedStyle(element).boxShadow}));
 expect(style.background).not.toBe('rgba(0, 0, 0, 0)');
 expect(style.shadow).not.toBe('none');
 await page.getByRole('button',{name:'Highlights on'}).click();
 await expect.poll(()=>marked.evaluate(element=>getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');

 await passage.locator('.prose-unit[data-line="2"]').hover();
 await passage.getByRole('button',{name:'Annotate passage 2',exact:true}).click();
 const panel=page.locator('#community-panel');
 await panel.getByRole('button',{name:'Write annotation →'}).click();
 const field=panel.getByLabel('Your interpretation');
 await expect(field).toHaveAttribute('minlength','5');
 await field.fill('Alas');
 await expect(panel.getByRole('button',{name:'Publish annotation'})).toBeDisabled();
 await field.fill('Alas!');
 await expect(panel.getByRole('button',{name:'Publish annotation'})).toBeEnabled();
});

test('moving the mouse from a sentence to the gutter keeps its annotation button clickable',async ({page}) => {
 const passage = await openReader(page);
 const unit = passage.locator('.prose-unit[data-line="2"]');
 const add = passage.getByRole('button',{name:'Annotate passage 2',exact:true});
 await unit.hover();
 await expect(add).toHaveClass(/is-near/);
 const position = await add.boundingBox();
 const x = position.x+position.width/2;
 const y = position.y+position.height/2;
 // Walk across the gap between the text and its gutter instead of teleporting to the button.
 await page.mouse.move(x,y,{steps:80});
 await page.mouse.click(x,y);
 const panel = page.locator('#community-panel');
 await expect(panel.locator('blockquote')).toHaveText(second.text);

 await passage.getByRole('button',{name:'Add passage 3 to annotation',exact:true}).click();
 await expect(panel.locator('blockquote')).toHaveText(paragraph.slice(second.start,third.end));
 await passage.getByRole('button',{name:'Remove passage 3 from annotation',exact:true}).click();
 await expect(panel.locator('blockquote')).toHaveText(second.text);

 await panel.getByRole('button',{name:'Write annotation →'}).click();
 await panel.getByLabel('Your interpretation').fill(body);
 const posted = page.waitForRequest(request => request.method()==='POST' && new URL(request.url()).pathname==='/api/community');
 await panel.getByRole('button',{name:'Publish annotation'}).click();
 expect((await posted).postDataJSON()).toEqual({play,scene,block,start:second.start,end:second.end,body});
 await expect(panel.getByText('Your annotation is published.')).toBeVisible();
});

test.describe('phone',() => {
 test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 test('tapping a later sentence keeps its gutter button available for the next tap',async ({page}) => {
  const passage = await openReader(page);
  await passage.locator('.prose-unit[data-line="2"]').tap();
  const add = passage.getByRole('button',{name:'Annotate passage 2',exact:true});
  await expect(add).toHaveClass(/is-near/);
  await add.tap();
  const panel = page.locator('#community-panel');
  await expect(panel.locator('blockquote')).toHaveText(second.text);
  await panel.getByRole('button',{name:'Write annotation →'}).tap();
  await expect(panel.getByLabel('Your interpretation')).toBeVisible();
 });
 test('the first gutter button also works without tapping the text first',async ({page}) => {
  const passage = await openReader(page);
  await passage.getByRole('button',{name:'Annotate passage 1',exact:true}).tap();
  await expect(page.locator('#community-panel blockquote')).toHaveText(first.text);
 });
 test('the composer fits above the keyboard and returns to the selected passage on close',async ({page}) => {
  const passage = await openReader(page);
  const panel = page.locator('#community-panel');
  await page.locator('#passage .highlight').first().tap();
  await expect(panel.locator('.editorial-reading').first()).toBeVisible();
  await panel.getByRole('button',{name:'Close passage annotations'}).tap();
  await expect(panel).toBeHidden();

  const add = passage.getByRole('button',{name:'Annotate passage 1',exact:true});
  await add.evaluate(button => button.scrollIntoView({block:'center',behavior:'instant'}));
  const readingY = await page.evaluate(() => scrollY);
  await add.tap();
  await panel.getByRole('button',{name:'Write annotation →'}).tap();
  const field = panel.getByLabel('Your interpretation');
  await expect(field).toBeFocused();

  // Headless browsers have no on-screen keyboard. Change only the visual
  // viewport, as a phone does when its keyboard covers the layout viewport.
  await page.evaluate(() => {
   Object.defineProperties(visualViewport,{
    height:{configurable:true,value:320},
    offsetTop:{configurable:true,value:42},
   });
   visualViewport.dispatchEvent(new Event('resize'));
  });
  await field.fill(body);
  const publish = panel.getByRole('button',{name:'Publish annotation'});
  await expect(publish).toBeEnabled();
  const visible = await page.evaluate(() => {
   const sheet = document.getElementById('community-panel');
   const button = sheet.querySelector('button[form="annotation-form"]');
   const {top,bottom} = sheet.getBoundingClientRect();
   const area = sheet.querySelector('.passage-panel-content').getBoundingClientRect();
   const input = document.getElementById('annotation-body').getBoundingClientRect();
   return top >= visualViewport.offsetTop-1 &&
    bottom <= visualViewport.offsetTop+visualViewport.height+1 &&
    button.getBoundingClientRect().bottom <= bottom &&
    input.top >= area.top-1 && input.bottom <= area.bottom+1;
  });
  expect(visible).toBe(true);
  await expect(panel.locator('blockquote')).toHaveText(first.text);

  await page.evaluate(() => window.scrollBy({top:180,behavior:'instant'}));
  await panel.getByRole('button',{name:'Close passage annotations'}).tap();
  await expect(panel).toBeHidden();
  await page.evaluate(() => {
   delete visualViewport.height;
   delete visualViewport.offsetTop;
   visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(() => page.evaluate(y => Math.abs(scrollY-y),readingY)).toBeLessThan(12);
 });
});

test('the compact composer scrolls inside the panel on a short desktop window',async ({page}) => {
 await page.setViewportSize({width:1024,height:460});
 await openReader(page);
 const passage = page.locator('#block-9');
 await passage.getByRole('button',{name:'Annotate passage 1',exact:true}).press('Enter');
 await passage.getByRole('button',{name:'Add passage 2 to annotation',exact:true}).click();
 await passage.getByRole('button',{name:'Add passage 3 to annotation',exact:true}).click();

 const panel = page.locator('#community-panel');
 await panel.getByRole('button',{name:'Write annotation →'}).click();
 await expect(panel.getByLabel('Your interpretation')).toHaveAttribute('rows','3');
 await expect(panel.getByRole('button',{name:/Copy link|Change lines|Back to annotations/})).toHaveCount(0);

 const quote = panel.locator('blockquote');
 await quote.hover({position:{x:20,y:20}});
 const scrollY = await page.evaluate(() => window.scrollY);
 const panelTop = await panel.evaluate(element => element.scrollTop);
 await page.mouse.wheel(0,700);
 await expect.poll(() => panel.evaluate(element => element.scrollTop)).toBeGreaterThan(panelTop);
 await expect(panel.getByRole('button',{name:'Publish annotation'})).toBeInViewport();
 expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
});

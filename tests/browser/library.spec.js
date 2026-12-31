import {expect,test} from '@playwright/test';

test('the author and works grids share their layout and ignore old timeline preferences',async ({page}) => {
 await page.setViewportSize({width:1280,height:900});
 await page.addInitScript(() => {
  localStorage.setItem('margin-library-order','author-timeline');
  localStorage.setItem('margin-author-work-order','timeline');
 });
 await page.goto('/');
 const authors = page.locator('.author-grid');
 const authorColumns = authors.evaluate(grid => getComputedStyle(grid).gridTemplateColumns);
 await expect(authors.getByRole('link',{name:/Jane Austen/})).toBeVisible();
 expect((await authorColumns).split(' ')).toHaveLength(3);
 await expect(page.getByRole('button',{name:/timeline/i})).toHaveCount(0);

 await authors.getByRole('link',{name:/Jane Austen/}).click();
 const works = page.locator('.author-work-grid');
 await expect(works.getByRole('link',{name:/Pride and Prejudice/})).toBeVisible();
 expect((await works.evaluate(grid => getComputedStyle(grid).gridTemplateColumns)).split(' ')).toHaveLength(3);
 await expect(page.getByRole('button',{name:/timeline/i})).toHaveCount(0);
 await expect(works.getByRole('heading').first()).toHaveText('Sense and Sensibility');

 await page.getByRole('button',{name:'A–Z',exact:true}).click();
 await expect(works.getByRole('heading').first()).toHaveText('Emma');
 await page.setViewportSize({width:390,height:844});
 expect((await works.evaluate(grid => getComputedStyle(grid).gridTemplateColumns)).split(' ')).toHaveLength(2);
 expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
 await page.setViewportSize({width:360,height:800});
 expect((await works.evaluate(grid => getComputedStyle(grid).gridTemplateColumns)).split(' ')).toHaveLength(1);

 await page.goto('/?view=author-timeline&author=jane-austen');
 await expect(page).toHaveURL(/\/authors\/jane-austen$/);
 await expect(works).toBeVisible();
});

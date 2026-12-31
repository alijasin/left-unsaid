import {expect,test} from '@playwright/test';

test('shop is gone and support appears in the shared site chrome',async ({page,request})=>{
 await page.goto('/');
 await expect(page.locator('.site-navigation').getByRole('link',{name:'Shop'})).toHaveCount(0);
 const supportUrl='https://ko-fi.com/leftunsaiddono';
 await expect(page.locator('header .support-link')).toHaveAttribute('href',supportUrl);
 await expect(page.locator('footer .support-link')).toHaveAttribute('href',supportUrl);
 expect((await request.get('/shop')).status()).toBe(404);
});

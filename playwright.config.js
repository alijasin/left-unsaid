import {defineConfig} from '@playwright/test';

const port = 3187;
export default defineConfig({
 testDir:'./tests/browser',
 use:{
  baseURL:'http://127.0.0.1:'+port,
  channel:process.env.PLAYWRIGHT_CHANNEL || undefined,
 },
 webServer:{
  command:'npm run start -- --port '+port,
  env:{MARGIN_SUPPORT_URL:''},
  url:'http://127.0.0.1:'+port,
 },
});

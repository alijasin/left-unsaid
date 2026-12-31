import test from 'node:test';
import assert from 'node:assert/strict';
import {supportUrl} from '../lib/support-settings.js';

test('reader support stays hidden until a valid Ko-fi page is configured',()=>{
 assert.equal(supportUrl({}),null);
 assert.equal(supportUrl({MARGIN_SUPPORT_URL:' '}),null);
 assert.equal(supportUrl({MARGIN_SUPPORT_URL:'https://ko-fi.com/marginnotes'}),'https://ko-fi.com/marginnotes');
 assert.equal(supportUrl({MARGIN_SUPPORT_URL:'https://www.ko-fi.com/marginnotes'}),'https://www.ko-fi.com/marginnotes');
 for(const value of [
  'http://ko-fi.com/marginnotes',
  'https://ko-fi.com',
  'https://ko-fi.com/marginnotes/shop',
  'https://ko-fi.com.evil.example/marginnotes',
  'https://user@ko-fi.com/marginnotes',
  'not a URL',
 ]) assert.equal(supportUrl({MARGIN_SUPPORT_URL:value}),null,value);
});

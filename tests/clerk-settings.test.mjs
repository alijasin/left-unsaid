import test from 'node:test';
import assert from 'node:assert/strict';
import { getClerkSettings, getAuthorizedParties } from '../lib/clerk-settings.js';

test('unconfigured and mismatched Clerk instances leave the public reader available', () => {
  assert.equal(getClerkSettings({}).enabled, false);
  assert.equal(getClerkSettings({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_test_example' }).enabled, false);
  assert.equal(getClerkSettings({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_example', CLERK_SECRET_KEY: 'sk_test_example' }).enabled, false);
  assert.equal(getClerkSettings({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'placeholder', CLERK_SECRET_KEY: 'sk_live_example' }).enabled, false);
});

test('Clerk configuration exposes only the publishable key and supports matching test/live instances', () => {
  for (const mode of ['test', 'live']) {
    const settings = getClerkSettings({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_${mode}_example`, CLERK_SECRET_KEY: `sk_${mode}_privatevalue` });
    assert.equal(settings.enabled, true);
    assert.equal(settings.mode, mode);
    assert.equal(JSON.stringify(settings).includes('privatevalue'), false);
  }
});

test('authorized origins reject paths, credentials, invalid schemes, and non-local HTTP', () => {
  assert.deepEqual(getAuthorizedParties({ NEXT_PUBLIC_APP_URL: 'https://marginnotes-five.vercel.app' }), ['https://marginnotes-five.vercel.app']);
  assert.deepEqual(getAuthorizedParties({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }), ['http://localhost:3000']);
  for (const origin of ['javascript:alert(1)', 'https://user:password@example.com', 'https://example.com/path', 'https://example.com?query=1', 'https://example.com#hash', 'http://example.com', 'invalid']) {
    assert.deepEqual(getAuthorizedParties({ NEXT_PUBLIC_APP_URL: origin }), []);
  }
  assert.equal(getAuthorizedParties({}), undefined);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storeFor } from './qr';
import { toE164 } from './notify';

test('QR redirect picks the right store', () => {
  assert.equal(storeFor('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), 'ios');
  assert.equal(storeFor('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'android');
  assert.equal(storeFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'web');
});

test('NZ mobile numbers convert to E.164 for Twilio', () => {
  assert.equal(toE164('021 555 0198'), '+64215550198');
  assert.equal(toE164('+64 21 555 0198'), '+64215550198');
});

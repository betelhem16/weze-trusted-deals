const test = require('node:test');
const assert = require('node:assert/strict');

const { applyTransition, canOpenDispute, generateOtp, verifyOtp } = require('../src/escrow');

test('held payment can transition to hub passed and then released', () => {
  const tx = { status: 'held' };
  const afterInspection = applyTransition(tx, 'hub_passed', { evidence: ['photo-1.jpg'] });
  assert.equal(afterInspection.status, 'hub_passed');

  const otp = generateOtp();
  const releaseReady = applyTransition({ status: 'hub_passed', otpHash: otp.hash }, 'released', { otp: otp.code });
  assert.equal(releaseReady.status, 'released');
});

test('hub failed path requires an explicit refund transition', () => {
  const tx = { status: 'held' };
  const failed = applyTransition(tx, 'hub_failed', { evidence: ['fail-1.jpg'] });
  assert.equal(failed.status, 'hub_failed');

  const refunded = applyTransition(failed, 'refunded');
  assert.equal(refunded.status, 'refunded');
});

test('disputes are only allowed within holdback window', () => {
  const now = Date.now();
  const recentRelease = { status: 'released', releasedAt: now - 10 * 60 * 1000 };
  assert.equal(canOpenDispute(recentRelease, now), true);

  const expiredRelease = { status: 'released', releasedAt: now - 3 * 24 * 60 * 60 * 1000 };
  assert.equal(canOpenDispute(expiredRelease, now), false);
});

test('otp verification must match the stored hash', () => {
  const { code, hash } = generateOtp();
  assert.equal(verifyOtp(code, hash), true);
  assert.equal(verifyOtp('999999', hash), false);
});

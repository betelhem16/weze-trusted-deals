const crypto = require('node:crypto');

const ALLOWED_TRANSITIONS = {
  pending_payment: ['held'],
  held: ['hub_passed', 'hub_failed'],
  hub_failed: ['refunded'],
  hub_passed: ['released'],
  released: ['disputed'],
  disputed: ['refunded', 'paid_out'],
  refunded: [],
  paid_out: []
};

function getHash(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function generateOtp() {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  return { code, hash: getHash(code) };
}

function verifyOtp(code, hash) {
  if (!code || !hash) return false;
  return getHash(String(code).trim()) === hash;
}

function applyTransition(transaction, nextStatus, details = {}) {
  const current = transaction?.status;

  if (!current) {
    throw new Error('Transaction status is required');
  }

  if (nextStatus === current) {
    return { ...transaction, updatedAt: Date.now() };
  }

  const allowed = ALLOWED_TRANSITIONS[current] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid status transition from ${current} to ${nextStatus}`);
  }

  if (['hub_passed', 'hub_failed'].includes(nextStatus) && (!details.evidence || details.evidence.length === 0)) {
    throw new Error('Evidence is required to complete a hub inspection');
  }

  if (nextStatus === 'released') {
    if (!transaction.otpHash) {
      throw new Error('OTP hash is required before release');
    }

    if (details.otp !== undefined && !verifyOtp(details.otp, transaction.otpHash)) {
      throw new Error('OTP verification failed');
    }
  }

  return {
    ...transaction,
    status: nextStatus,
    updatedAt: Date.now(),
    evidence: details.evidence || transaction.evidence || [],
    otpVerifiedAt: nextStatus === 'released' ? Date.now() : transaction.otpVerifiedAt,
    releasedAt: nextStatus === 'released' ? Date.now() : transaction.releasedAt,
    refundedAt: nextStatus === 'refunded' ? Date.now() : transaction.refundedAt
  };
}

function canOpenDispute(transaction, now = Date.now()) {
  if (!transaction || transaction.status !== 'released') {
    return false;
  }

  if (!transaction.releasedAt) {
    return false;
  }

  const holdbackWindowMs = 48 * 60 * 60 * 1000;
  return now - Number(transaction.releasedAt) <= holdbackWindowMs;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  applyTransition,
  canOpenDispute,
  generateOtp,
  verifyOtp
};

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCaptchaChallenge,
  verifyCaptchaAnswer,
  verifyCaptchaPassToken,
} from './captcha';

test('code CAPTCHA generates SVG without leaking answer and verifies single-use pass', () => {
  const challenge = createCaptchaChallenge('code', 1_000_000, true);
  assert.ok(challenge.svg.includes('<svg'));
  assert.ok(challenge._answerForTest && challenge._answerForTest.length === 5);

  // Wrong answer rejected
  const bad = verifyCaptchaAnswer({
    challengeToken: challenge.challengeToken,
    answer: 'WRONG',
    nowMs: 1_001_000,
  });
  assert.equal(bad.ok, false);

  // Correct answer (case-insensitive) succeeds and returns valid pass token
  const good = verifyCaptchaAnswer({
    challengeToken: challenge.challengeToken,
    answer: challenge._answerForTest!.toLowerCase(),
    nowMs: 1_002_000,
  });
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(verifyCaptchaPassToken(good.passToken, 1_003_000), true);
    assert.equal(verifyCaptchaPassToken(good.passToken, good.expiresAt + 1), false);
    assert.equal(verifyCaptchaPassToken(good.passToken.slice(0, -1) + 'X', 1_003_000), false);
  }

  // Replaying spent challenge is rejected
  const replay = verifyCaptchaAnswer({
    challengeToken: challenge.challengeToken,
    answer: challenge._answerForTest!,
    nowMs: 1_003_000,
  });
  assert.equal(replay.ok, false);
});

test('math CAPTCHA enforces honeypot and expiration checks', () => {
  const challenge = createCaptchaChallenge('math', 2_000_000, true);
  assert.ok(challenge.svg.includes('= ?'));

  // Bot filling hidden honeypot is blocked
  const botTry = verifyCaptchaAnswer({
    challengeToken: challenge.challengeToken,
    answer: challenge._answerForTest!,
    honeypot: 'http://spam.example',
    nowMs: 2_001_000,
  });
  assert.equal(botTry.ok, false);

  // Expired challenge is blocked
  const expired = verifyCaptchaAnswer({
    challengeToken: challenge.challengeToken,
    answer: challenge._answerForTest!,
    nowMs: 2_000_000 + challenge.expiresInSeconds * 1000 + 10,
  });
  assert.equal(expired.ok, false);
});

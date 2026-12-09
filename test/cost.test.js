import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateTokens, tokensToUsd, margin } from '../src/cost.js';

test('5 s of 720p is about 108,000 tokens', () => {
  assert.equal(estimateTokens('720p', 5), 108000);
});

test('5 s of 720p costs about $1.16 at $10.70 per million tokens', () => {
  const usd = tokensToUsd(estimateTokens('720p', 5), 10.7);
  assert.ok(Math.abs(usd - 1.156) < 0.001);
});

test('5 s of 480p costs about $0.51 at $10.70 per million tokens', () => {
  const usd = tokensToUsd(estimateTokens('480p', 5), 10.7);
  assert.ok(Math.abs(usd - 0.514) < 0.001);
});

test('a 30% markup gives about 23% margin', () => {
  const m = margin(1, 1.3);
  assert.ok(Math.abs(m.marginPct - 23.08) < 0.01);
});

test('rejects unknown resolutions and bad durations', () => {
  assert.throws(() => estimateTokens('360p', 5));
  assert.throws(() => estimateTokens('720p', 0));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../dashboard-model.js');
const NOW = Date.parse('2026-12-03T19:00:00Z');
const at = minutes => new Date(NOW - minutes * 60000).toISOString();

test('a newly generated export cannot hide an old or failed network source', () => {
  const rows = D.networks({ generatedAt: at(0), coverage: { networks: [
    { id: 'eth', status: 'ok', lastSuccessAt: at(5) },
    { id: 'solana', status: 'ok', lastSuccessAt: at(90) },
    { id: 'base', status: 'degraded', lastSuccessAt: at(4) }
  ] } }, NOW);
  assert.deepEqual(rows.map(row => row.state), ['ok', 'stale', 'limited', 'unavailable']);
  assert.equal(D.age('2026-12-03T19:10:00Z', NOW), null);
});

test('positions and account performance have independent source ages and scopes', () => {
  const row = { id: 'a', address: '0xabc', pnlScope: 'global_account_unfiltered', pnlMonthUsd: 0 };
  const snapshot = { positionsSourceAt: at(20), leaderboardAsOf: at(60), coverage: { pnlScope: 'global_account_unfiltered', positionsTotal: 0 }, wallets: [row] };
  const view = D.traders(snapshot, NOW);
  assert.equal(view.positionsCurrent, false);
  assert.equal(view.performanceCurrent, true);
  assert.equal(view.positions, 0);
  assert.equal(view.leaders[0].pnlMonthUsd, 0);
  assert.equal(D.traders({ ...snapshot, leaderboardAsOf: at(130) }, NOW).leaders.length, 0);
  assert.equal(D.traders({ ...snapshot, coverage: {} }, NOW).leaders.length, 0);
  assert.equal(D.traders({ ...snapshot, coverage: {} }, NOW).positions, null);
});

test('crypto overview uses eligible independent scores and never revives an expired score', () => {
  const accounts = { accounts: [
    { username: 'realzero', category: 'independent' },
    { username: 'pending', category: 'independent' },
    { username: 'company', category: 'institution' }
  ] };
  const scores = { generatedAt: at(25), accounts: {
    realzero: { day: { ranked: true, score: 0 } },
    pending: { day: { ranked: false, score: 99 } },
    company: { day: { ranked: true, score: 50 } }
  } };
  assert.deepEqual(D.crypto(accounts, scores, NOW).leaders.map(row => row.username), ['realzero']);
  assert.equal(D.crypto(accounts, { ...scores, generatedAt: at(80) }, NOW).leaders.length, 0);
});

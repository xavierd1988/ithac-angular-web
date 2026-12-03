const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../market-movers-model.js');
const person = (id, tweetCount, googleIndex, extra = {}) => ({ id, name: id, xHandle: id, xStatus: 'verified', tweetCount, tweetStatus: 'complete', googleIndex, googleStatus: 'ok', ...extra });
test('both descending sorts keep unavailable values after real zero and do not mutate input', () => {
  const people = [person('Zero', 0, 0), person('Active', 27, 17), person('Google', 4, 100), person('Missing', null, null, { tweetStatus: 'unavailable', googleStatus: 'unavailable' })];
  assert.deepEqual(M.ranked(people).map(p => p.id), ['Active', 'Google', 'Zero', 'Missing']);
  assert.deepEqual(M.ranked(people, 'google').map(p => p.id), ['Google', 'Active', 'Zero', 'Missing']);
  assert.deepEqual(M.ranked(people).map(p => p.rank), [1, 2, 3, null]);
  assert.deepEqual(M.ranked(people, 'google').map(p => p.rank), [1, 2, 3, null]);
  assert.equal(people[0].id, 'Zero');
});
test('zero, incomplete collection, stale data and unavailable are distinct', () => {
  assert.deepEqual(M.tweetMetric(person('Zero', 0, 0)), { value: '0', label: '0 tweet · 7 jours' });
  assert.equal(M.tweetMetric(person('Partial', 4, 0, { tweetStatus: 'partial' })).value, '≥ 4');
  assert.equal(M.tweetMetric(person('Missing', null, null)).value, '—');
  assert.equal(M.tweetMetric(person('Old', 9, 0, { tweetStatus: 'stale' })).label, 'Collecte à actualiser');
  assert.equal(M.googleMetric(person('Missing', 0, null)).value, '—');
  assert.equal(M.googleMetric(person('Zero', 0, 0)).value, '0');
  assert.equal(M.googleMetric(person('Tiny', 0, 0.01)).value, '< 0,1');
  assert.equal(M.metric(person('Old', 0, 90, { googleStatus: 'stale' }), 'google'), null);
});
test('unverified account remains in Google ranking without attributing tweets', () => {
  const p = person('Unknown', null, 34, { xHandle: null, xStatus: 'unverified', tweetStatus: 'unverified' });
  assert.equal(M.tweetMetric(p).label, 'Compte X non vérifié');
  assert.equal(M.metric(p, 'google'), 34);
});
test('canonical roster retains all 101 entries when an export is partial', () => {
  const roster = Array.from({ length: 101 }, (_, i) => ({ id: `person-${i}`, name: `Person ${i}`, xHandle: null }));
  const merged = M.mergeRoster(roster, [{ id: 'person-1', tweetCount: 100, googleIndex: 82, googleStatus: 'ok' }]);
  assert.equal(merged.length, 101);
  assert.equal(merged[1].googleIndex, 82);
  assert.equal(merged[0].tweetCount, null);
  assert.equal(merged[0].googleIndex, null);
});
test('safe original URLs and escaped tweet text prevent script injection', () => {
  assert.equal(M.tweetUrl({ id: '123', url: 'javascript:alert(1)' }, { xHandle: 'realDonaldTrump' }), 'https://x.com/realDonaldTrump/status/123');
  assert.equal(M.tweetUrl({ id: '123', url: 'https://evil.example/status/123' }, { xHandle: null }), null);
  assert.equal(M.esc('<script>"&'), '&lt;script&gt;&quot;&amp;');
});

test('expired data is visibly stale and removed from current rankings if the exporter stops', () => {
  const now = Date.parse('2026-12-03T18:00:00Z');
  const fresh = person('Fresh', 22, 80, { tweetUpdatedAt: '2026-12-03T17:00:00Z', googleUpdatedAt: '2026-12-03T12:00:00Z' });
  assert.equal(M.applyFreshness([fresh], { generatedAt: '2026-12-03T17:00:00Z' }, now)[0].tweetStatus, 'complete');
  const oldTweets = M.applyFreshness([{ ...fresh, tweetUpdatedAt: '2026-12-03T10:00:00Z' }], { generatedAt: '2026-12-03T17:00:00Z' }, now)[0];
  assert.equal(oldTweets.tweetStatus, 'stale');
  assert.equal(M.tweetMetric(oldTweets).value, '≥ 22');
  assert.equal(M.metric(oldTweets, 'tweets'), null);
  const oldExport = M.applyFreshness([fresh], { generatedAt: '2026-12-01T17:00:00Z' }, now)[0];
  assert.equal(M.metric(oldExport, 'google'), null);
  assert.equal(M.metric(oldExport, 'tweets'), null);
  assert.equal(fresh.tweetStatus, 'complete');
});
test('no available Google score is unavailable rather than a partial valid comparison', () => {
  assert.deepEqual(M.googleCoverage([person('Unavailable', 0, null, { googleStatus: 'unavailable' })], { completeComparison: false, status: 'unavailable' }), { measured: 0, unavailable: true, partial: false });
  assert.deepEqual(M.googleCoverage([person('One', 0, 100), person('Missing', 0, null, { googleStatus: 'unavailable' })], { completeComparison: false }), { measured: 1, unavailable: false, partial: true });
});
test('dated free SerpAPI readings survive the four-day refresh cadence and then expire', () => {
  const now = Date.parse('2026-12-03T18:00:00Z');
  const p = person('Measured', 2, 42, { tweetUpdatedAt: '2026-12-03T17:00:00Z', googleUpdatedAt: '2026-11-30T18:00:00Z' });
  const snapshot = { generatedAt: '2026-12-03T17:00:00Z', google: { provider: 'serpapi', maxAgeHours: 120 } };
  assert.equal(M.applyFreshness([p], snapshot, now)[0].googleStatus, 'ok');
  assert.equal(M.applyFreshness([p], snapshot, now)[0].googleUpdatedAt, p.googleUpdatedAt);
  assert.equal(M.applyFreshness([p], { ...snapshot, google: { provider: 'google-explore' } }, now)[0].googleStatus, 'stale');
  assert.equal(M.applyFreshness([{ ...p, googleUpdatedAt: '2026-11-28T17:00:00Z' }], snapshot, now)[0].googleStatus, 'stale');
});
test('the shipped catalogue has the 100 Worth people plus Donald Trump exactly once', () => {
  const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../market-movers-people.js'), 'utf8'), context);
  const roster = context.window.ITHAC_MARKET_PEOPLE;
  assert.equal(roster.length, 101);
  assert.equal(new Set(roster.map(p => p.id)).size, 101);
  assert.equal(new Set(roster.map(p => p.name)).size, 101);
  assert.equal(roster.filter(p => p.id === 'donald-trump').length, 1);
  const handles = roster.filter(p => p.xStatus === 'verified').map(p => p.xHandle.toLowerCase());
  assert.equal(new Set(handles).size, handles.length);
  assert.ok(roster.every(p => p.id && p.name && (p.xStatus !== 'verified' || /^[A-Za-z0-9_]{1,15}$/.test(p.xHandle))));
});


test('Google freshness follows the bounded provider contract without extending missing or invalid ages', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  const person = { googleStatus: 'ok', googleIndex: 25, googleUpdatedAt: '2026-12-06T12:00:00Z' };
  const snapshot = { generatedAt: '2026-12-08T12:00:00Z', google: { maxAgeHours: 120 } };
  assert.equal(M.applyFreshness([person], snapshot, now)[0].googleStatus, 'ok');
  for (const invalid of [undefined, null, '120', Infinity, 10000]) {
    assert.equal(M.applyFreshness([person], { ...snapshot, google: { maxAgeHours: invalid } }, now)[0].googleStatus, 'stale');
  }
  assert.equal(M.applyFreshness([{ ...person, googleUpdatedAt: '2026-12-02T12:00:00Z' }], snapshot, now)[0].googleStatus, 'stale');
});

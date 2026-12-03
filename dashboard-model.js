/* Pure source semantics for the overview. Missing and stale are never zero. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ITHACDashboard = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  function age(value, now = Date.now()) {
    const parsed = Date.parse(value || '');
    return Number.isFinite(parsed) && parsed <= now + 300000 ? Math.max(0, now - parsed) : null;
  }
  const fresh = (value, limit, now) => age(value, now) !== null && age(value, now) <= limit;
  function networks(snapshot, now = Date.now()) {
    const rows = Array.isArray(snapshot?.coverage?.networks) ? snapshot.coverage.networks : [];
    return ['eth', 'solana', 'base', 'arbitrum'].map(id => {
      const row = rows.find(value => value.id === id);
      const current = fresh(row?.lastSuccessAt, 25 * 60000, now);
      return { id, label: { eth: 'Ethereum', solana: 'Solana', base: 'Base', arbitrum: 'Arbitrum' }[id],
        state: !row ? 'unavailable' : !current ? 'stale' : row.status === 'ok' ? 'ok' : 'limited',
        sourceAt: row?.lastSuccessAt || null, gapPossible: row?.gapPossible === true, error: row?.error || null };
    });
  }
  function crypto(accounts, scores, now = Date.now()) {
    const current = fresh(scores?.generatedAt, 75 * 60000, now);
    const people = Array.isArray(accounts?.accounts) ? accounts.accounts : [];
    return { current, sourceAt: scores?.generatedAt || null, count: people.length,
      leaders: current ? people.filter(person => person?.category === 'independent' && typeof person.username === 'string')
        .map(person => ({ ...person, result: scores.accounts?.[person.username?.toLowerCase()]?.day }))
        .filter(person => person.result?.ranked === true && finite(person.result.score))
        .sort((a, b) => b.result.score - a.result.score || (b.tweets?.day ?? -1) - (a.tweets?.day ?? -1)
          || (Date.parse(b.lastTweetAt) || 0) - (Date.parse(a.lastTweetAt) || 0) || (b.followers || 0) - (a.followers || 0)).slice(0, 5) : [] };
  }
  function traders(snapshot, now = Date.now()) {
    const positionsCurrent = fresh(snapshot?.positionsSourceAt, 15 * 60000, now);
    const performanceCurrent = fresh(snapshot?.leaderboardAsOf, 2 * 3600000, now);
    const rows = Array.isArray(snapshot?.wallets) ? snapshot.wallets : [];
    return { positionsCurrent, performanceCurrent, sourceAt: snapshot?.positionsSourceAt || null,
      leaderboardAt: snapshot?.leaderboardAsOf || null,
      positions: finite(snapshot?.coverage?.positionsTotal) ? snapshot.coverage.positionsTotal : null,
      count: rows.length,
      leaders: performanceCurrent && snapshot?.coverage?.pnlScope === 'global_account_unfiltered'
        ? rows.filter(row => row?.pnlScope === 'global_account_unfiltered' && finite(row.pnlMonthUsd) && typeof row.id === 'string' && typeof row.address === 'string')
          .sort((a, b) => b.pnlMonthUsd - a.pnlMonthUsd || a.id.localeCompare(b.id)).slice(0, 3) : [] };
  }
  return { age, fresh, finite, networks, crypto, traders };
}));

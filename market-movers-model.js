/* Shared, deterministic formatting and ranking for the Market Movers view. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ITHACMarketMovers = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const markets = Object.freeze({
    equities: { icon: '📈', label: 'Actions' },
    bonds: { icon: '🏦', label: 'Taux et obligations' },
    fx: { icon: '💱', label: 'Devises' },
    energy: { icon: '🛢️', label: 'Énergie' },
    commodities: { icon: '⛏️', label: 'Matières premières' },
    crypto: { icon: '₿', label: 'Crypto' }
  });
  const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function metric(person, sort) {
    if (sort === 'google') return person.googleStatus === 'ok' && finite(person.googleIndex) ? person.googleIndex : null;
    return ['complete', 'partial'].includes(person.tweetStatus) && finite(person.tweetCount) ? person.tweetCount : null;
  }
  function ranked(people, sort = 'tweets') {
    return [...people].sort((a, b) => {
      const x = metric(a, sort), y = metric(b, sort);
      if (x === null || y === null) return x === y ? a.name.localeCompare(b.name, 'fr') : x === null ? 1 : -1;
      return y - x || a.name.localeCompare(b.name, 'fr');
    }).map((person, index) => ({ ...person, rank: metric(person, sort) === null ? null : index + 1 }));
  }
  function tweetMetric(person) {
    const status = person.tweetStatus;
    if (status === 'unverified' || person.xStatus !== 'verified') return { value: '—', label: 'Compte X non vérifié' };
    if (!finite(person.tweetCount)) return { value: '—', label: status === 'partial' ? 'Collecte incomplète' : 'Collecte indisponible' };
    if (status === 'stale') return { value: `≥ ${person.tweetCount.toLocaleString('fr-FR')}`, label: 'Collecte à actualiser' };
    if (status === 'partial') return { value: `≥ ${person.tweetCount.toLocaleString('fr-FR')}`, label: 'Collecte incomplète' };
    if (status !== 'complete') return { value: '—', label: 'Collecte indisponible' };
    return { value: person.tweetCount.toLocaleString('fr-FR'), label: person.tweetCount === 0 ? '0 tweet · 7 jours' : 'Tweets · 7 jours' };
  }
  function googleMetric(person) {
    if (person.googleStatus === 'stale') return { value: '—', label: 'Google · à actualiser' };
    if (person.googleStatus !== 'ok' || !finite(person.googleIndex)) return { value: '—', label: 'Google · indisponible' };
    return { value: person.googleIndex > 0 && person.googleIndex < 0.1 ? '< 0,1'
      : Number(person.googleIndex.toFixed(1)).toLocaleString('fr-FR'), label: 'Google · /100' };
  }
  function fallbackPerson(person) {
    return { ...person, xStatus: person.xStatus || (person.xHandle ? 'verified' : 'unverified'), tweetCount: null,
      tweetStatus: person.xHandle ? 'unavailable' : 'unverified', googleIndex: null, googleStatus: 'unavailable',
      markets: [], analysisPending: 0, tweets: [] };
  }
  function mergeRoster(roster, data) {
    const observed = new Map((Array.isArray(data) ? data : []).map(person => [person.id, person]));
    return roster.map(person => ({ ...fallbackPerson(person), ...observed.get(person.id), id: person.id,
      name: person.name, xHandle: person.xHandle || null, xStatus: person.xStatus || (person.xHandle ? 'verified' : 'unverified') }));
  }
  function applyFreshness(people, snapshot, now = Date.now()) {
    const configuredGoogleHours = snapshot.google?.maxAgeHours;
    const googleMaxAgeHours = typeof configuredGoogleHours === 'number' && Number.isFinite(configuredGoogleHours) && configuredGoogleHours >= 1 && configuredGoogleHours <= 168 ? configuredGoogleHours : 24;
    const exportTime = Date.parse(snapshot.generatedAt || '');
    const exportOld = !Number.isFinite(exportTime) || now - exportTime > 24 * 3600000;
    return people.map(person => {
      const p = { ...person };
      const tweetTime = Date.parse(person.tweetUpdatedAt || '');
      const googleTime = Date.parse(person.googleUpdatedAt || snapshot.google?.updatedAt || '');
      if (['complete', 'partial'].includes(p.tweetStatus) &&
          (exportOld || !Number.isFinite(tweetTime) || now - tweetTime > 4 * 3600000)) p.tweetStatus = 'stale';
      if (p.googleStatus === 'ok' &&
          (exportOld || !Number.isFinite(googleTime) || now - googleTime > googleMaxAgeHours * 3600000)) p.googleStatus = 'stale';
      return p;
    });
  }
  function googleCoverage(people, google = {}) {
    const measured = people.filter(person => metric(person, 'google') !== null).length;
    return { measured, unavailable: measured === 0,
      partial: measured > 0 && (google.completeComparison !== true || google.status === 'partial' || measured < people.length) };
  }
  function tweetUrl(tweet, person) {
    const candidate = String(tweet.url || '');
    try {
      const url = new URL(candidate);
      if (url.protocol === 'https:' && ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname)
          && /\/status\/\d+/.test(url.pathname)) return url.href;
    } catch (_) { /* Construct the original X link only when its components are valid. */ }
    return /^\d+$/.test(String(tweet.id)) && /^[A-Za-z0-9_]{1,15}$/.test(person.xHandle || '')
      ? `https://x.com/${person.xHandle}/status/${tweet.id}` : null;
  }
  return { markets, esc, ranked, metric, tweetMetric, googleMetric, fallbackPerson, mergeRoster, applyFreshness, googleCoverage, tweetUrl };
}));

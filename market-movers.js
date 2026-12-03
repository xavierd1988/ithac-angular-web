/* Public JSON comes from ITHAC's existing Hetzner export, never from browser API keys. */
(() => {
  'use strict';
  const M = window.ITHACMarketMovers;
  const roster = Array.isArray(window.ITHAC_MARKET_PEOPLE) ? window.ITHAC_MARKET_PEOPLE : [];
  const list = document.getElementById('mmList');
  const status = document.getElementById('mmStatus');
  const results = document.getElementById('mmResults');
  const search = document.getElementById('mmSearch');
  const state = { people: roster.map(M.fallbackPerson), sort: 'google', query: '', generatedAt: null, open: new Set() };
  const e = M.esc;
  const date = value => {
    if (!value || !Number.isFinite(Date.parse(value))) return 'unavailable';
    return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  };
  function chips(values, pending = 0, empty = true) {
    const seen = new Set();
    const selected = (Array.isArray(values) ? values : []).filter(value => {
      if (!value || !M.markets[value.category]) return false;
      const key = `${value.category}:${value.asset || ''}`;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    return selected.map(value => {
      const meta = M.markets[value.category];
      return `<span class="mm-chip"><span aria-hidden="true">${meta.icon}</span><span>${meta.label}${value.asset ? ` · ${e(value.asset)}` : ''}</span></span>`;
    }).join('') + (pending > 0 ? '<span class="mm-pending">Analysis pending</span>' : '')
      + (!selected.length && !pending && empty ? '<span class="mm-market-empty">No market theme identified</span>' : '');
  }
  function personMarkets(person) {
    if (!['complete', 'partial'].includes(person.tweetStatus) || !Number.isFinite(person.tweetCount)) {
      return '<span class="mm-market-empty">Market themes unavailable</span>';
    }
    if (person.tweetCount === 0) return `<span class="mm-market-empty">${person.tweetStatus === 'complete' ? 'No posts' : 'No posts observed'}</span>`;
    return chips(person.markets, person.analysisPending);
  }
  function tweetMarkup(tweet, person) {
    const original = M.tweetUrl(tweet, person);
    const validDate = Number.isFinite(Date.parse(tweet.at));
    return `<li class="mm-tweet"><div class="mm-tweet-head">${validDate ? `<time datetime="${e(new Date(tweet.at).toISOString())}">${e(date(tweet.at))}</time>` : '<span>Date unavailable</span>'}
      ${original ? `<a href="${e(original)}" target="_blank" rel="noopener noreferrer">View on X</a>` : '<span>Link unavailable</span>'}</div>
      <p class="mm-tweet-text">${e(tweet.text)}</p><div class="mm-markets">${chips(tweet.markets, tweet.analysisStatus === 'ok' ? 0 : 1)}</div></li>`;
  }
  function detailMarkup(person) {
    const tweets = Array.isArray(person.tweets) ? person.tweets : [];
    const verified = person.xStatus === 'verified' && /^[A-Za-z0-9_]{1,15}$/.test(person.xHandle || '');
    const truthNote = person.id === 'donald-trump' || person.xHandle?.toLowerCase() === 'realdonaldtrump'
      ? '<p class="mm-detail-note">Donald Trump: X only. Truth Social is excluded.</p>' : '';
    const coverage = person.tweetStatus === 'partial' ? 'Incomplete collection: this count is a minimum.'
      : person.tweetStatus === 'stale' ? 'Collection overdue; this count is excluded from ranking.'
      : person.tweetStatus === 'complete' ? 'Counts include all stored posts in this period.'
      : person.xStatus !== 'verified' ? 'Unverified X account. Google ranking is still available.'
      : 'Collection unavailable for this account.';
    return `<div class="mm-detail"><div class="mm-detail-meta">${verified ? `<a href="https://x.com/${e(person.xHandle)}" target="_blank" rel="noopener noreferrer">@${e(person.xHandle)} on X</a>` : ''}<p>X: ${e(date(person.tweetUpdatedAt))}</p><p>Google: ${e(date(person.googleUpdatedAt))}</p></div>
      ${truthNote}<p class="mm-detail-note">${coverage}${tweets.length ? ` Latest ${tweets.length} available posts below.` : ''}</p>
      ${tweets.length ? `<ol class="mm-tweets">${tweets.map(tweet => tweetMarkup(tweet, person)).join('')}</ol>` : `<p class="mm-detail-note">${person.tweetStatus === 'complete' && person.tweetCount === 0 ? 'No X posts in these 7 days.' : 'No posts available.'}</p>`}</div>`;
  }
  function render() {
    const ranked = M.ranked(state.people, state.sort);
    const query = state.query.trim().toLocaleLowerCase('fr').replace(/^@/, '');
    const visible = ranked.filter(person => `${person.name} ${person.xHandle || ''}`.toLocaleLowerCase('fr').includes(query));
    list.innerHTML = visible.length ? visible.map(person => {
      const tweets = M.tweetMetric(person), google = M.googleMetric(person);
      const xLabel = person.xStatus === 'verified' && person.xHandle ? `@${person.xHandle}` : 'Unverified X account';
      return `<details class="mm-person" data-person="${e(person.id)}"${state.open.has(person.id) ? ' open' : ''}><summary class="mm-summary">
        <span class="mm-rank">${person.rank === null ? '<span aria-hidden="true">—</span><span class="visually-hidden">Rank unavailable</span>' : person.rank}</span><span class="mm-name"><strong>${e(person.name)}</strong><small>${e(xLabel)}${person.xHandle?.toLowerCase() === 'realdonaldtrump' ? ' · X only' : ''}</small></span>
        <span class="mm-metric"><b>${e(tweets.value)}</b><small>${e(tweets.label)}</small></span>
        <span class="mm-metric mm-google"><b>${e(google.value)}</b><small>${e(google.label)}</small></span>
        <span class="mm-markets">${personMarkets(person)}</span></summary>${detailMarkup(person)}</details>`;
    }).join('') : '<p class="mm-empty">No people match this search.</p>';
    for (const detail of list.querySelectorAll('details')) detail.addEventListener('toggle', () => {
      if (detail.open) state.open.add(detail.dataset.person); else state.open.delete(detail.dataset.person);
    });
    const measured = ranked.filter(person => M.metric(person, state.sort) !== null).length;
    results.textContent = `${visible.length} of ${state.people.length} people · ${measured} measured for ${state.sort === 'tweets' ? 'Tweets' : 'Google Trends'}. Unavailable values last.`;
  }
  for (const button of document.querySelectorAll('[data-mm-sort]')) button.addEventListener('click', () => {
    state.sort = button.dataset.mmSort;
    document.querySelectorAll('[data-mm-sort]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    render();
  });
  search.addEventListener('input', () => { state.query = search.value; render(); });
  async function load() {
    render();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('https://api.ithacapp.com/new/market-movers.json', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('export-unavailable');
      const body = await response.json();
      if (body.version !== 1 || !Array.isArray(body.people) || !body.people.length || !body.generatedAt) throw new Error('invalid-export');
      state.people = M.applyFreshness(roster.length ? M.mergeRoster(roster, body.people) : body.people, body);
      state.generatedAt = body.generatedAt;
      const updated = date(body.generatedAt);
      const google = body.google || {};
      const coverage = M.googleCoverage(state.people, google);
      const measured = coverage.measured;
      const comparison = coverage.unavailable ? ' Google Trends unavailable.'
        : coverage.partial ? ` Google: partial comparison, ${measured}/${state.people.length} measured.`
        : ` Google: ${measured}/${state.people.length} measured.`;
      const method = document.getElementById('mmGoogleMethod');
      if (coverage.unavailable) method.textContent = 'Google Trends unavailable: no valid comparison. Dashes are not zeroes. Comparable indices require a measurable common reference across groups.';
      else if (coverage.partial) method.textContent = `Google Trends: partial comparison (${measured}/${state.people.length} people), linked by a measurable common reference. The most searched measured name scores 100; it may not lead all 101. “—” means unavailable. Zero does not necessarily mean no searches.`;
      else method.textContent = 'Google Trends: worldwide name searches over 7 days. The most searched name in this universe scores 100. Groups share a measurable reference. Zero means interest below this scale’s measurable level, not necessarily no searches.';
      const period = body.window?.start && body.window?.end ? ` · X: ${date(body.window.start)}–${date(body.window.end)}` : '';
      const googleDate = google.updatedAt ? ` Google source: ${date(google.updatedAt)}.` : '';
      const cadence = google.provider === 'serpapi' ? ' Google refresh: every 4 days on the free plan.' : '';
      const refreshNote = google.servingCached && google.refreshStatus === 'unavailable' ? ' Google refresh unavailable; last reading retained.' : '';
      status.textContent = `Export: ${updated}${period}.${comparison}${googleDate}${cadence}${refreshNote}`;
      const stale = Date.now() - Date.parse(body.generatedAt) > 24 * 3600000;
      if (stale) { status.textContent += ' Export older than 24 hours.'; status.classList.add('mm-unavailable'); }
      document.getElementById('mmDates').textContent = `Export: ${updated}. Google Trends: ${date(google.updatedAt)}.${google.periodStart && google.periodEnd ? ` Google period: ${date(google.periodStart)}–${date(google.periodEnd)}.` : ''} Source periods may differ. Per-person dates appear in each detail.`;
      render();
    } catch (_) {
      status.textContent = 'Data unavailable. All 101 people remain listed; dashes are not zeroes.';
      status.classList.add('mm-unavailable');
      if (!state.people.length) list.innerHTML = '<p class="mm-empty">People catalogue unavailable.</p>';
    } finally { clearTimeout(timer); list.setAttribute('aria-busy', 'false'); }
  }
  load();
})();

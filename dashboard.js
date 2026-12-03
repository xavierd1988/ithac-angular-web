(() => {
  'use strict';
  const D = window.ITHACDashboard, M = window.ITHACMarketMovers;
  const e = M.esc, node = id => document.getElementById(id);
  const state = { data: {}, failures: new Set(), loading: false };
  const sources = { movers: 'market-movers', activity: 'wallets', traders: 'wallet-traders', accounts: 'accounts', scores: 'wolf_simple' };
  const number = value => D.finite(value) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value) : '—';
  const usd = value => D.finite(value) ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(value) : '—';
  const date = value => D.age(value) === null ? 'date unavailable' : new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const empty = text => `<p class="overview-empty">${e(text)}</p>`;
  function source(id, key, text, warning = false) {
    const failed = state.failures.has(key);
    node(id).textContent = (failed && state.data[key] ? 'Refresh unavailable · Previous snapshot retained. ' : '') + text;
    node(id).dataset.state = failed || warning ? 'warning' : 'ok';
  }
  function render() {
    const { movers, activity, traders, accounts, scores } = state.data;
    let warnings = state.failures.size;
    if (movers) {
      const people = M.applyFreshness(movers.people, movers);
      const coverage = M.googleCoverage(people, movers.google);
      const leaders = M.ranked(people, 'google').filter(person => M.metric(person, 'google') !== null).slice(0, 5);
      node('overview-movers').innerHTML = leaders.length ? leaders.map(person => `<a class="overview-list-row" href="./market-movers.html"><span class="overview-rank">${person.rank}</span><span class="overview-person"><strong>${e(person.name)}</strong><span class="overview-person-meter" aria-hidden="true"><span style="width:${Math.min(100, Math.max(0, person.googleIndex))}%"></span></span></span><span class="overview-value">${person.googleIndex > 0 && person.googleIndex < .1 ? '< 0.1' : person.googleIndex.toFixed(1)}<small>/ 100</small></span></a>`).join('') : empty('Search interest is unavailable or needs a new source observation.');
      const partial = coverage.partial || coverage.unavailable;
      source('movers-source', 'movers', `Google · ${date(movers.google?.updatedAt)} · ${coverage.measured}/${people.length} measured${partial ? ' · Partial comparison' : ''}`, partial);
      if (partial) warnings++;
    } else { node('overview-movers').innerHTML = empty('Market Movers could not be reached. Open the full view to see its last published coverage.'); source('movers-source', 'movers', 'Source unavailable', true); }
    if (activity) {
      node('overview-wallet-count').textContent = number(activity.coverage?.walletsTotal);
      node('overview-trade-count').textContent = number(activity.coverage?.tradesTotal);
      const networks = D.networks(activity);
      node('overview-networks').innerHTML = networks.map(row => `<a class="network-overview" href="./wallets.html" data-state="${row.state}" title="${e(`Last complete success: ${date(row.sourceAt)}${row.gapPossible ? ' · Gaps possible' : ''}`)}"><i aria-hidden="true"></i><span>${row.label}</span><small>${{ ok: 'Available', stale: 'Stale', limited: 'Limited', unavailable: 'Unavailable' }[row.state]}</small></a>`).join('');
      const limited = networks.filter(row => row.state !== 'ok');
      const policyOk = activity.policy?.status === 'ok' && D.fresh(activity.policy?.marketCapsAsOf, 3600000);
      source('wallet-source', 'activity', `Snapshot · ${date(activity.generatedAt)}${limited.length ? ` · ${limited.map(row => row.label).join(', ')} coverage degraded` : ' · Partial pool sample'}${policyOk ? '' : ' · Asset policy needs verification'}`, limited.length > 0 || !policyOk);
      if (limited.length || !policyOk) warnings++;
    } else { node('overview-networks').innerHTML = empty('Network observations are unavailable.'); source('wallet-source', 'activity', 'Source unavailable', true); }
    if (accounts && scores) {
      const crypto = D.crypto(accounts, scores);
      node('overview-crypto').innerHTML = crypto.leaders.length ? crypto.leaders.map((person, index) => `<a class="overview-list-row" href="./crypto.html"><span class="overview-rank">${index + 1}</span><span class="overview-person"><strong>${e(person.name || person.username)}</strong><small>@${e(person.username)} · ${number(person.result.n)} scored calls</small></span><span class="overview-value ${D.finite(person.result.avg) ? person.result.avg >= 0 ? 'positive' : 'negative' : ''}">${D.finite(person.result.avg) ? (person.result.avg > 0 ? '+' : '') + person.result.avg.toFixed(1) : '—'}<small>pts / call</small></span></a>`).join('') : empty(crypto.current ? 'No eligible call score is available for this window.' : 'The call scores need a new source observation.');
      source('crypto-source', state.failures.has('accounts') ? 'accounts' : 'scores', `Call scores · ${date(crypto.sourceAt)} · ${number(crypto.count)} tracked accounts${crypto.current ? '' : ' · Stale'}`, !crypto.current);
      if (!crypto.current) warnings++;
    } else { node('overview-crypto').innerHTML = empty('The crypto ranking could not be reached.'); source('crypto-source', 'scores', 'Source unavailable', true); }
    if (traders) {
      const view = D.traders(traders);
      node('overview-traders-count').textContent = number(view.count);
      node('overview-positions-count').textContent = number(view.positions);
      node('overview-traders').innerHTML = view.leaders.length ? view.leaders.map((row, index) => `<a class="overview-list-row" href="./wallets.html?view=traders"><span class="overview-rank">${index + 1}</span><span class="overview-person"><strong>${e(row.displayName || `${row.address.slice(0, 6)}…${row.address.slice(-4)}`)}</strong><small>Whole account · Monthly reported PnL</small></span><span class="overview-value ${row.pnlMonthUsd >= 0 ? 'positive' : 'negative'}">${e(usd(row.pnlMonthUsd))}</span></a>`).join('') : empty('Current account performance is unavailable.');
      const limited = !view.positionsCurrent || !view.performanceCurrent || traders.coverage?.status !== 'ok';
      source('traders-source', 'traders', `Positions · ${date(view.sourceAt)} · PnL · ${date(view.leaderboardAt)}${limited ? ' · Coverage notes in tracker' : ''}`, limited);
      if (limited) warnings++;
    } else { node('overview-traders').innerHTML = empty('Trader observations are unavailable.'); source('traders-source', 'traders', 'Source unavailable', true); }
    node('overview-health-text').textContent = warnings ? 'Some sources have coverage or freshness limits. Their dates and limits are shown in each section.' : 'Public snapshots received. Each section keeps its own source date and coverage.';
  }
  async function load() {
    if (state.loading) return;
    state.loading = true; node('overview-refresh').disabled = true;
    await Promise.allSettled(Object.entries(sources).map(async ([key, name]) => {
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch(`https://api.ithacapp.com/new/${name}.json`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('source-unavailable');
        const body = await response.json();
        if (!body || typeof body !== 'object' || !body.generatedAt ||
            (key === 'movers' && (!Array.isArray(body.people) || body.version !== 1 || body.people.some(person => !person || typeof person.name !== 'string'))) ||
            (key === 'activity' && (!Array.isArray(body.coverage?.networks) || body.version !== 1)) ||
            (key === 'traders' && (!Array.isArray(body.wallets) || body.version !== 1)) ||
            (key === 'accounts' && !Array.isArray(body.accounts)) ||
            (key === 'scores' && (!body.accounts || Array.isArray(body.accounts) || typeof body.accounts !== 'object'))) throw new Error('invalid-source');
        state.data[key] = body; state.failures.delete(key);
      } catch (_) { state.failures.add(key); }
      finally { clearTimeout(timeout); }
    }));
    try { render(); } finally { state.loading = false; node('overview-refresh').disabled = false; }
  }
  node('overview-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase();
  node('overview-refresh').addEventListener('click', load);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  setInterval(() => { if (!document.hidden) load(); }, 5 * 60000);
  load();
})();

(function () {
  'use strict';
  const M = window.IthacWallets, $ = id => document.getElementById(id);
  if (!M) return;
  const PAGE = 50, POLL = 5 * 60000;
  const filters = { network: 'all', asset: 'all', query: '', sort: 'recent' };
  const traderFilters = { period: 'month', asset: 'all', query: '', observedOnly: new URLSearchParams(location.search).get('observed') === '1' };
  let activeView = 'activity', visibleRows = PAGE, pollTimer = null, rendered = null, renderedTraders = null;
  const openWallets = new Set(), openTraders = new Set();
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
  const fullUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 });
  const absoluteTime = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const count = n => new Intl.NumberFormat('en-US').format(n);
  const el = (tag, content, className) => { const node = document.createElement(tag); if (content !== undefined && content !== null) node.textContent = content; if (className) node.className = className; return node; };
  const replace = (node, children) => node.replaceChildren(...children);
  const shortAddress = address => address.slice(0, 7) + '…' + address.slice(-5);
  const stamp = value => value ? absoluteTime.format(new Date(value)) : 'Not yet received';
  function money(value, signed = false) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
    const prefix = value < 0 ? '−' : signed && value > 0 ? '+' : '';
    return prefix + (Math.abs(value) > 0 && Math.abs(value) < 0.01 ? '<$0.01' : usd.format(Math.abs(value)));
  }
  function ago(value) {
    if (!value) return 'Not in feed';
    const minutes = Math.max(0, (Date.now() - Date.parse(value)) / 60000);
    return minutes < 1 ? 'Just now' : minutes < 60 ? Math.floor(minutes) + 'm ago' : minutes < 1440 ? Math.floor(minutes / 60) + 'h ago' : new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function link(label, url) { const node = el('a', label); if (url) { node.href = url; node.target = '_blank'; node.rel = 'noopener noreferrer'; } return node; }
  function amount(value, label, className = '', signed = false) {
    const node = el('span', undefined, 'wallet-number ' + className);
    node.append(el('span', label, 'metric-label'), el('span', label === 'Trades' ? count(value) : money(value, signed)));
    if (label !== 'Trades') node.title = fullUsd.format(value);
    return node;
  }
  function flowDetails(wallet) {
    const list = el('div', undefined, 'flow-list');
    for (const asset of wallet.assets) {
      const row = el('div', undefined, 'flow-row'), name = el('div'), values = el('div', undefined, 'flow-values');
      name.append(el('strong', asset.symbol), el('span', asset.name, 'flow-name'));
      values.append(el('strong', money(asset.netUsd, true), asset.netUsd >= 0 ? 'net-positive' : 'net-negative'), el('small', 'Buys ' + money(asset.buyUsd) + ' · sells ' + money(asset.sellUsd) + ' · ' + count(asset.tradeCount) + ' trades'));
      row.append(name, values); list.append(row);
    }
    return list;
  }
  function walletRow(wallet, snapshot) {
    const details = el('details', undefined, 'wallet-row'), summary = el('summary', undefined, 'wallet-summary');
    details.open = openWallets.has(wallet.id);
    details.addEventListener('toggle', () => { if (details.open) openWallets.add(wallet.id); else openWallets.delete(wallet.id); });
    const identity = el('span', undefined, 'wallet-identity'), address = el('span', shortAddress(wallet.address), 'address');
    address.title = wallet.address; identity.append(address, el('span', M.NETWORKS[wallet.network].label, 'network-label'));
    const chips = el('span', undefined, 'asset-chips');
    wallet.assets.slice(0, 3).forEach(a => chips.append(el('span', a.symbol, 'asset-chip')));
    if (wallet.assets.length > 3) chips.append(el('span', '+' + (wallet.assets.length - 3), 'asset-chip'));
    const last = el('span', undefined, 'wallet-number last-seen'); last.append(el('span', 'Last seen', 'metric-label'), el('span', ago(wallet.lastTradeAt)));
    last.title = wallet.lastTradeAt ? stamp(wallet.lastTradeAt) : 'No matching transaction is in the returned transaction list.';
    summary.append(identity, chips, amount(wallet.tradeCount, 'Trades', 'trades'), amount(wallet.buyUsd, 'Buys'), amount(wallet.sellUsd, 'Sells'), amount(wallet.netUsd, 'Net buy', wallet.netUsd >= 0 ? 'net-positive' : 'net-negative', true), last, el('span', '', 'disclosure-mark'));
    const body = el('div', undefined, 'wallet-detail'), addressRow = el('div', undefined, 'detail-address');
    addressRow.append(el('code', wallet.address), link('Open wallet ↗', M.explorer(wallet.network, wallet.address)));
    const grid = el('div', undefined, 'detail-grid'), flows = el('section'), transactions = el('section');
    flows.append(el('h3', 'Captured asset flows'), flowDetails(wallet));
    const trades = M.walletTrades(snapshot, wallet, filters.asset), heading = el('h3', 'Latest captured transactions '); heading.append(el('small', trades.length ? '· ' + Math.min(10, trades.length) + ' shown' : ''));
    transactions.append(heading);
    const tradeList = el('div', undefined, 'trade-list');
    for (const trade of trades.slice(0, 10)) {
      const row = el('div', undefined, 'trade-row'), name = el('div'), price = el('div', undefined, 'trade-price');
      name.append(link((trade.side === 'buy' ? 'Buy ' : 'Sell ') + trade.symbol + ' ↗', M.explorer(trade.network, trade.txHash, 'tx')), el('time', stamp(trade.at), 'trade-meta'));
      name.lastChild.dateTime = trade.at;
      price.append(el('strong', money(trade.usd)), el('span', shortAddress(trade.txHash), 'trade-meta')); price.title = fullUsd.format(trade.usd);
      row.append(name, price); tradeList.append(row);
    }
    if (!trades.length) tradeList.append(el('p', 'No matching recent transaction returned. Totals may include other captured trades.', 'detail-note'));
    transactions.append(tradeList, el('p', 'Chain-explorer links · captured transaction initiators only.', 'detail-note'));
    grid.append(flows, transactions); body.append(addressRow, grid); details.append(summary, body); return details;
  }
  function updateAssetFilter(snapshot) {
    const select = $('asset-filter'), options = M.assetOptions(snapshot).filter(a => filters.network === 'all' || a.network === filters.network);
    if (filters.asset !== 'all' && !options.some(a => a.id === filters.asset)) filters.asset = 'all';
    const all = el('option', 'All assets'); all.value = 'all'; const nodes = [all];
    for (const a of options) { const option = el('option', a.symbol + ' · ' + M.NETWORKS[a.network].label); option.value = a.id; nodes.push(option); }
    replace(select, nodes); select.value = filters.asset;
  }
  function renderWallets(snapshot) {
    const rows = M.selectWallets(snapshot, filters), allUnavailable = snapshot.coverage.networks.every(n => n.status === 'unavailable');
    $('result-count').textContent = allUnavailable && !snapshot.wallets.length ? 'No wallet data available' : count(rows.length) + ' matching wallets';
    $('window-label').textContent = stamp(snapshot.windowStart) + ' → ' + stamp(snapshot.windowEnd) + (filters.asset === 'all' ? ' · captured flows' : ' · selected-asset flows; last seen uses returned transactions');
    const list = $('wallet-list');
    if (!rows.length) {
      const message = !snapshot.wallets.length && allUnavailable ? 'Source unavailable; activity totals unknown.' : !snapshot.wallets.length ? 'No trades captured in the selected pools yet.' : 'No displayed wallets match these filters.';
      replace(list, [el('p', message, 'empty-state')]);
    } else replace(list, rows.slice(0, visibleRows).map(wallet => walletRow(wallet, snapshot)));
    $('show-more').hidden = rows.length <= visibleRows;
    const c = snapshot.coverage;
    $('list-note').textContent = (rows.length ? 'Showing ' + count(Math.min(rows.length, visibleRows)) + ' of ' + count(rows.length) + ' matches. ' : '') + 'Snapshot: ' + count(c.walletsReturned) + ' of ' + count(c.walletsTotal) + ' captured wallets. Net buy = buys − sells, not profit or holdings.';
  }
  function renderCoverage(snapshot) {
    $('asset-rules-text').textContent = 'Curated CoinGecko assets, including established memecoins · market cap ≥ ' + money(snapshot.coverage.minMarketCapUsd) + ' · Pump.fun-origin tokens excluded · both trade legs approved · pool age ≥ 30 days · liquidity ≥ $1m · 24-hour volume ≥ $100k.';
    replace($('coverage-networks'), snapshot.coverage.networks.map(n => {
      const row = el('div', undefined, 'coverage-network');
      row.append(el('strong', n.label), el('p', n.status === 'unavailable' ? 'Source unavailable' : n.status === 'degraded' ? 'Some requests unavailable' : 'Pool requests received', n.status === 'ok' ? '' : 'network-warning'));
      row.append(el('p', n.expectedPools ? n.pools + ' / ' + n.expectedPools + ' pool feeds returned' : 'No pools selected'), el('p', 'Last success: ' + stamp(n.lastSuccessAt)));
      if (n.capReached) row.append(el('p', 'Recent-trade cap reached', 'network-warning'));
      if (n.gapPossible) row.append(el('p', 'Possible observation gap' + (n.gapDetectedAt ? ' · ' + stamp(n.gapDetectedAt) : ''), 'network-warning'));
      if (n.error) row.append(el('p', n.error, 'network-warning'));
      return row;
    }));
    const assets = snapshot.selectedPools.map(a => {
      const row = el('div', undefined, 'included-asset'), name = el('div'), values = el('div', undefined, 'asset-pool-meta');
      name.append(el('strong', a.symbol + ' · ' + M.NETWORKS[a.network].label), el('p', a.name + ' · ' + a.dex), link('Pool ' + shortAddress(a.pool) + ' ↗', M.poolLink(a.network, a.pool)));
      values.append(el('span', 'Liquidity ' + money(a.liquidityUsd)), el('p', '24h volume ' + money(a.volume24hUsd)), el('p', 'Market cap ' + money(a.marketCapUsd)));
      if (a.marketCapAsOf) name.append(el('p', 'Cap checked ' + stamp(a.marketCapAsOf) + (a.assetCategory === 'meme' ? ' · established memecoin' : '')));
      if (a.selectedAt) name.append(el('p', 'Pool selected ' + stamp(a.selectedAt)));
      row.append(name, values); return row;
    });
    replace($('included-assets'), assets.length ? assets : [el('p', 'No pools returned; network activity unknown.', 'muted')]);
    const c = snapshot.coverage, notes = [el('p', 'Collector started: ' + stamp(snapshot.startedAt) + '. Snapshot generated: ' + stamp(snapshot.generatedAt) + '.'), el('p', 'Market-cap policy checked: ' + stamp(snapshot.policy.marketCapsAsOf) + (c.assetPolicyStatus ? ' · ' + c.assetPolicyStatus : '') + '.'), el('p', 'Recent transaction feed: ' + count(c.tradesReturned) + ' of ' + count(c.tradesTotal) + ' captured trades returned. Each selected pool request is limited to ' + count(c.tradeLimitPerPool) + ' recent trades; trades between requests can be missed.')];
    for (const note of c.limitations) notes.push(el('p', note));
    replace($('coverage-notes'), notes);
  }
  function sourceHeader(state) {
    $('refresh').disabled = state.busy; $('refresh').textContent = state.busy ? 'Refreshing…' : 'Refresh ↻'; $('refresh').setAttribute('aria-label', 'Refresh ' + (activeView === 'activity' ? 'wallet activity' : 'top traders'));
    const message = $('request-message'); message.hidden = !state.error; message.textContent = state.error || '';
    if (!state.snapshot) { $('snapshot-status').textContent = state.error ? 'Source unavailable' : 'Loading snapshot'; $('last-success').textContent = 'No successful snapshot received'; return; }
    const fresh = activeView === 'activity' ? M.freshness(state.snapshot) : M.traderFreshness(state.snapshot);
    $('snapshot-status').textContent = fresh.stale ? 'Delayed observations' : 'Partial coverage'; $('snapshot-status').classList.toggle('delayed', fresh.stale);
    $('last-success').textContent = fresh.at ? 'Last successful fetch · ' + stamp(fresh.at) : 'No successful source fetch recorded';
  }
  const activityReader = M.createReader({ fetchImpl: (...args) => fetch(...args), onChange(state) {
    if (activeView === 'activity') sourceHeader(state);
    if (state.snapshot && state.snapshot !== rendered) { rendered = state.snapshot; updateAssetFilter(rendered); renderWallets(rendered); renderCoverage(rendered); }
    if (!state.snapshot && state.error) { replace($('wallet-list'), [el('p', 'Wallet observations are unavailable. Use Refresh to try again.', 'empty-state')]); $('result-count').textContent = 'No snapshot received'; }
  } });
  let traderReader;
  function currentReader() { return activeView === 'activity' ? activityReader : traderReader; }
  function linkedView() {
    if (location.hash === '#traders') return 'traders';
    if (location.hash === '#activity') return 'activity';
    return new URLSearchParams(location.search).get('view') === 'traders' ? 'traders' : 'activity';
  }
  function selectView(view, updateLocation = false) {
    if (!['activity', 'traders'].includes(view)) return;
    if (updateLocation) {
      const url = new URL(location.href); url.searchParams.delete('view'); url.hash = view;
      history.replaceState(null, '', url);
    }
    if (activeView === view) return;
    currentReader().cancel(); activeView = view;
    document.querySelectorAll('button[data-view]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.view === view)));
    $('activity-view').hidden = view !== 'activity'; $('traders-view').hidden = view !== 'traders';
    sourceHeader(currentReader().state()); refreshCurrent();
  }
  function schedule() { clearTimeout(pollTimer); if (!document.hidden) pollTimer = setTimeout(refreshCurrent, POLL); }
  async function refreshCurrent() { clearTimeout(pollTimer); const reader = currentReader(); if (!document.hidden) { await reader.refresh(); if (!document.hidden && reader === currentReader() && reader.state().canceled) await reader.refresh(); } schedule(); }
  function renderFilters() { visibleRows = PAGE; if (rendered) renderWallets(rendered); }
  $('networks').addEventListener('click', event => {
    const button = event.target.closest('button[data-network]'); if (!button) return;
    filters.network = button.dataset.network;
    $('networks').querySelectorAll('button').forEach(node => node.setAttribute('aria-pressed', String(node === button)));
    if (rendered) updateAssetFilter(rendered); renderFilters();
  });
  $('asset-filter').addEventListener('change', event => { filters.asset = event.target.value; renderFilters(); });
  $('sort').addEventListener('change', event => { filters.sort = event.target.value; renderFilters(); });
  $('wallet-search').addEventListener('input', event => { filters.query = event.target.value; renderFilters(); });
  $('show-more').addEventListener('click', () => { visibleRows += PAGE; if (rendered) renderWallets(rendered); });
  $('refresh').addEventListener('click', refreshCurrent);
  document.addEventListener('visibilitychange', () => { clearTimeout(pollTimer); if (document.hidden) currentReader().cancel(); else refreshCurrent(); });
  window.addEventListener('pagehide', () => { clearTimeout(pollTimer); activityReader.cancel(); traderReader?.cancel(); });

  function omissionText(reasons) {
    const labels = { outside_curated_assets: 'outside the curated assets', market_cap_or_origin_unverified: 'market cap or origin unverified', invalid_position: 'invalid source rows' };
    const entries = Object.entries(reasons).filter(([, n]) => n > 0).map(([key, n]) => count(n) + ' ' + (labels[key] || key.replaceAll('_', ' ')));
    return entries.length ? 'Positions omitted from this view: ' + entries.join(' · ') + '.' : 'No source positions omitted.';
  }
  function observationIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.classList.add('observation-icon');
    const lens = document.createElementNS(svg.namespaceURI, 'circle');
    lens.setAttribute('cx', '9.8'); lens.setAttribute('cy', '9.8'); lens.setAttribute('r', '6.5');
    lens.setAttribute('fill', 'currentColor'); lens.setAttribute('fill-opacity', '.08');
    lens.setAttribute('stroke', 'currentColor'); lens.setAttribute('stroke-width', '2.2');
    const handle = document.createElementNS(svg.namespaceURI, 'path');
    handle.setAttribute('d', 'M14.6 14.6 21 21M6.7 8.4a3.5 3.5 0 0 1 2.7-2');
    handle.setAttribute('fill', 'none'); handle.setAttribute('stroke', 'currentColor');
    handle.setAttribute('stroke-width', '2.5'); handle.setAttribute('stroke-linecap', 'round');
    svg.append(lens, handle); return svg;
  }
  function observationBadge() {
    const badge = el('span', undefined, 'observation-badge');
    badge.append(observationIcon(), el('span', 'Under observation')); return badge;
  }
  function observedEmptyState(message) {
    const node = el('div', undefined, 'empty-state observed-empty'), title = el('p', undefined, 'observed-empty-title');
    title.append(observationIcon(), el('strong', 'Under observation'));
    node.append(title, el('p', message));
    const accounts = el('div', undefined, 'observed-accounts');
    for (const address of M.OBSERVED_TRADER_ADDRESSES) {
      const account = el('div', undefined, 'observed-account');
      account.append(el('code', address), link('Open Hyperliquid account ↗', M.traderLink(address))); accounts.append(account);
    }
    node.append(accounts); return node;
  }
  function updateObservationControls() {
    $('trader-observed-filter').setAttribute('aria-pressed', String(traderFilters.observedOnly));
    $('trader-all-filter').setAttribute('aria-pressed', String(!traderFilters.observedOnly));
  }
  function syncObservationLocation() {
    traderFilters.observedOnly = new URLSearchParams(location.search).get('observed') === '1';
    updateObservationControls(); if (renderedTraders) renderTraderRows(renderedTraders);
  }
  function traderRow(wallet) {
    const details = el('details', undefined, 'wallet-row trader-row'), summary = el('summary', undefined, 'wallet-summary trader-summary');
    const observed = M.isObservedTrader(wallet);
    details.classList.toggle('is-observed', observed);
    details.open = openTraders.has(wallet.id);
    details.addEventListener('toggle', () => { if (details.open) openTraders.add(wallet.id); else openTraders.delete(wallet.id); });
    const identity = el('span', undefined, 'wallet-identity');
    identity.append(el('span', wallet.displayName || shortAddress(wallet.address), 'address trader-name'), el('span', wallet.displayName ? shortAddress(wallet.address) : 'Hyperliquid', 'network-label'));
    identity.title = wallet.address;
    if (observed) identity.append(observationBadge());
    const monthly = traderFilters.period === 'month', pnl = monthly ? wallet.pnlMonthUsd : wallet.pnlAllTimeUsd, roi = monthly ? wallet.roiMonthPct : wallet.roiAllTimePct;
    const performance = amount(pnl, 'Account PnL', pnl >= 0 ? 'net-positive' : 'net-negative', true);
    const ratio = el('span', undefined, 'wallet-number'); ratio.append(el('span', 'Account ROI', 'metric-label'), el('span', (roi > 0 ? '+' : '') + roi.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%'));
    const positions = el('span', undefined, 'wallet-number trader-position-count'); positions.append(el('span', 'Permitted shown', 'metric-label'), el('span', wallet.positionCount === null ? (wallet.positions.length ? wallet.positions.length + '+ shown' : 'Unavailable') : count(wallet.positions.length)));
    const last = el('span', undefined, 'wallet-number last-seen'); last.append(el('span', 'Positions checked', 'metric-label'), el('span', wallet.observedAt ? ago(wallet.observedAt) : 'Unavailable')); last.title = stamp(wallet.observedAt);
    summary.append(identity, performance, ratio, amount(wallet.accountValueUsd, 'Account value'), positions, last, el('span', '', 'disclosure-mark'));
    const body = el('div', undefined, 'wallet-detail'), address = el('div', undefined, 'detail-address'); address.append(el('code', wallet.address), link('Open Hyperliquid account ↗', M.traderLink(wallet.address)));
    const meta = el('p', 'Account volume · month ' + money(wallet.volumeMonthUsd) + ' · all time ' + money(wallet.volumeAllTimeUsd) + '. Position source time: ' + stamp(wallet.sourceAt) + '.', 'detail-note');
    body.append(address, meta);
    if (wallet.status !== 'ok') body.append(el('p', wallet.status === 'unavailable' ? 'Positions unavailable. Account metrics use the separately dated leaderboard.' : 'Partial positions; eligible total unknown.', 'detail-note'));
    if (wallet.excludedPositions) body.append(el('p', omissionText(wallet.excludedPositions), 'detail-note'));
    const list = el('div', undefined, 'position-list');
    for (const position of wallet.positions) {
      const row = el('div', undefined, 'position-row'), name = el('div'), value = el('div'), pnlNode = el('div');
      name.append(el('strong', position.coin + ' · ' + (position.side === 'long' ? 'Long' : 'Short')), el('span', position.size + ' ' + position.coin + ' · ' + position.leverage.toLocaleString('en-US', { maximumFractionDigits: 2 }) + '× leverage', 'trade-meta'));
      value.append(el('span', 'Position value', 'position-label'), el('strong', money(position.positionValueUsd)), el('span', 'Entry ' + money(position.entryPriceUsd), 'trade-meta'));
      pnlNode.append(el('span', 'Position unrealized PnL', 'position-label'), el('strong', money(position.unrealizedPnlUsd, true), position.unrealizedPnlUsd >= 0 ? 'net-positive' : 'net-negative'), el('span', 'Liquidation ' + (position.liquidationPriceUsd === null ? '—' : money(position.liquidationPriceUsd)), 'trade-meta'));
      row.append(name, value, pnlNode); list.append(row);
    }
    if (!wallet.positions.length && wallet.status === 'ok') list.append(el('p', 'No eligible open positions returned for this selection.', 'detail-note'));
    body.append(list); details.append(summary, body); return details;
  }
  function renderTraderRows(snapshot) {
    const rows = M.selectTraders(snapshot, traderFilters), monthly = traderFilters.period === 'month';
    $('trader-window').textContent = (monthly ? 'Month' : 'All-time') + ' account PnL · ' + count(rows.length) + ' matches · monthly-selected sample. Leaderboard: ' + stamp(snapshot.leaderboardAsOf) + '. Positions source: ' + stamp(snapshot.positionsSourceAt) + ' · received ' + stamp(snapshot.positionsObservedAt) + '. ' + (snapshot.coverage.tradersUnavailable ? count(snapshot.coverage.tradersUnavailable) + ' position requests unavailable.' : '');
    $('trader-pnl-heading').textContent = monthly ? 'Account PnL · month' : 'Account PnL · all time';
    const observedInSnapshot = snapshot.wallets.some(M.isObservedTrader);
    const empty = traderFilters.observedOnly
      ? observedEmptyState(observedInSnapshot ? 'No observed accounts match these filters.' : 'No observed position data available in this snapshot. The marked account remains saved; this source covers a monthly-selected sample.')
      : el('p', snapshot.wallets.length ? 'No sampled traders match these filters.' : 'No trader observations; positions and profit unknown.', 'empty-state');
    replace($('trader-list'), rows.length ? rows.map(traderRow) : [empty]);
    updateObservationControls();
    const c = snapshot.coverage, notes = [el('p', 'Hyperliquid PnL and ROI cover the whole account, including other assets. They are not realized returns for the displayed positions.'), el('p', 'Account value comes from the leaderboard, not live margin. Positions: curated assets, market cap ≥ ' + money(c.minMarketCapUsd) + ', with Pump.fun-origin tokens excluded.'), el('p', 'Accounts requested: ' + count(c.tradersRequested) + ' · position requests unavailable: ' + count(c.tradersUnavailable) + '. Up to 30 accounts selected by monthly PnL. All-time sorting reorders this sample, not all Hyperliquid traders.'), el('p', 'Leaderboard fetched: ' + stamp(snapshot.leaderboardFetchedAt) + '. Positions received: ' + stamp(snapshot.positionsObservedAt) + '. Asset policy checked: ' + stamp(c.assetPolicyAsOf) + '.')];
    for (const limitation of c.limitations) notes.push(el('p', limitation));
    if (c.excludedPositions) notes.push(el('p', omissionText(c.excludedPositions)));
    if (c.assetPolicyStatus) notes.push(el('p', 'Asset policy status: ' + c.assetPolicyStatus + '.'));
    notes.push(el('p', 'Position source time (oldest received): ' + stamp(snapshot.positionsSourceAt) + '. Snapshot generated: ' + stamp(snapshot.generatedAt) + '. Source: Hyperliquid leaderboard and account clearinghouse state. No transaction or fill history is inferred.'));
    replace($('trader-coverage'), notes);
  }
  function setupTraders() {
    const controls = $('trader-controls'); controls.className = 'filter-fields trader-controls';
    const inputLabel = el('label'), input = el('input'); input.id = 'trader-search'; input.type = 'search'; input.placeholder = 'Search sampled accounts'; input.autocomplete = 'off'; input.spellcheck = false; input.maxLength = 180;
    inputLabel.append(el('span', 'Wallet or name'), input);
    const assetLabel = el('label'), assetSelect = el('select'); assetSelect.id = 'trader-asset'; assetLabel.append(el('span', 'Open-position asset'), assetSelect);
    const periodLabel = el('label'), periodSelect = el('select'); periodLabel.append(el('span', 'Account PnL period'), periodSelect);
    for (const [value, label] of [['month', 'Month'], ['all', 'All time']]) { const option = el('option', label); option.value = value; periodSelect.append(option); }
    controls.append(inputLabel, assetLabel, periodLabel);
    $('trader-observed-filter').prepend(observationIcon());
    $('trader-observed-count').textContent = count(M.OBSERVED_TRADER_ADDRESSES.length);
    $('trader-observed-filter').setAttribute('aria-label', 'Under observation, ' + count(M.OBSERVED_TRADER_ADDRESSES.length) + ' marked account' + (M.OBSERVED_TRADER_ADDRESSES.length === 1 ? '' : 's'));
    updateObservationControls();
    function setObservedOnly(value) {
      traderFilters.observedOnly = value;
      if (value) { traderFilters.query = ''; traderFilters.asset = 'all'; input.value = ''; assetSelect.value = 'all'; }
      const url = new URL(location.href); url.searchParams.set('view', 'traders'); url.hash = '';
      if (value) url.searchParams.set('observed', '1'); else url.searchParams.delete('observed');
      history.replaceState(null, '', url); updateObservationControls();
      if (renderedTraders) renderTraderRows(renderedTraders);
      else if (traderReader.state().error) replace($('trader-list'), [value ? observedEmptyState('No observed position data available. The trader snapshot could not be received. Use Refresh to try again.') : el('p', 'Trader observations are unavailable. Use Refresh to try again.', 'empty-state')]);
    }
    $('trader-all-filter').addEventListener('click', () => setObservedOnly(false));
    $('trader-observed-filter').addEventListener('click', () => setObservedOnly(true));
    const scope = el('p', 'Account-wide PnL and ROI. Open positions are filtered separately.', 'trader-scope'); controls.after(scope);
    const heading = el('div', undefined, 'list-heading trader-heading'); heading.setAttribute('aria-hidden', 'true');
    for (const title of ['Account', 'Account PnL · month', 'Account ROI', 'Account value', 'Permitted shown', 'Positions checked', '']) heading.append(el('span', title));
    heading.children[1].id = 'trader-pnl-heading'; $('trader-list').before(heading);
    input.addEventListener('input', () => { traderFilters.query = input.value; if (renderedTraders) renderTraderRows(renderedTraders); });
    assetSelect.addEventListener('change', () => { traderFilters.asset = assetSelect.value; if (renderedTraders) renderTraderRows(renderedTraders); });
    periodSelect.addEventListener('change', () => { traderFilters.period = periodSelect.value; if (renderedTraders) renderTraderRows(renderedTraders); });
    traderReader = M.createReader({ source: M.TRADERS_SOURCE, parse: M.parseTraders, fetchImpl: (...args) => fetch(...args), onChange(state) {
      if (activeView === 'traders') sourceHeader(state);
      if (state.snapshot && state.snapshot !== renderedTraders) {
        renderedTraders = state.snapshot;
        const coins = [...new Set(renderedTraders.wallets.flatMap(w => w.positions.map(p => p.coin)))].sort();
        if (!coins.includes(traderFilters.asset)) traderFilters.asset = 'all';
        const all = el('option', 'All eligible assets'); all.value = 'all'; const nodes = [all];
        for (const coin of coins) { const option = el('option', coin); option.value = coin; nodes.push(option); }
        replace(assetSelect, nodes); assetSelect.value = traderFilters.asset; renderTraderRows(renderedTraders);
      }
      if (!state.snapshot && state.error) replace($('trader-list'), [traderFilters.observedOnly ? observedEmptyState('No observed position data available. The trader snapshot could not be received. Use Refresh to try again.') : el('p', 'Trader observations are unavailable. Use Refresh to try again.', 'empty-state')]);
    } });
    document.querySelectorAll('button[data-view]').forEach(button => button.addEventListener('click', () => selectView(button.dataset.view, true)));
  }
  setupTraders();
  window.addEventListener('hashchange', () => { syncObservationLocation(); selectView(linkedView()); });
  window.addEventListener('popstate', () => { syncObservationLocation(); selectView(linkedView()); });
  if (linkedView() === 'traders') selectView('traders'); else refreshCurrent();
})();

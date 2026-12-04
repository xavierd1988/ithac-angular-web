(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IthacWallets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SOURCE = 'https://api.ithacapp.com/new/wallets.json';
  const TRADERS_SOURCE = 'https://api.ithacapp.com/new/wallet-traders.json';
  const OBSERVED_TRADER_ADDRESSES = Object.freeze(['0x45d26f28196d226497130c4bac709d808fed4029']);
  const NETWORKS = Object.freeze({ eth: { label: 'Ethereum', explorer: 'https://etherscan.io' }, solana: { label: 'Solana', explorer: 'https://solscan.io' }, base: { label: 'Base', explorer: 'https://basescan.org' }, arbitrum: { label: 'Arbitrum', explorer: 'https://arbiscan.io' } });
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const invalid = () => { throw new Error('The wallet snapshot has an unsupported or incomplete format.'); };
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const text = (x, limit = 250) => typeof x === 'string' && x.trim().length > 0 && x.length <= limit;
  const number = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const integer = x => number(x) && Number.isSafeInteger(x);
  const time = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(x) && Number.isFinite(Date.parse(x));
  function base58Length(value) {
    if (typeof value !== 'string' || value.length > 90 || !value.length) return -1;
    let n = 0n, leading = 0;
    for (const char of value) { const digit = alphabet.indexOf(char); if (digit < 0) return -1; n = n * 58n + BigInt(digit); }
    for (const char of value) { if (char !== '1') break; leading++; }
    let bytes = 0; while (n > 0n) { bytes++; n >>= 8n; }
    return leading + bytes;
  }
  function validIdentifier(network, value, kind = 'address') {
    if (!Object.hasOwn(NETWORKS, network) || typeof value !== 'string') return false;
    if (network === 'solana') return base58Length(value) === (kind === 'tx' ? 64 : 32);
    return (kind === 'tx' ? /^0x[0-9a-f]{64}$/i : kind === 'pool' ? /^0x(?:[0-9a-f]{40}|[0-9a-f]{64})$/i : /^0x[0-9a-f]{40}$/i).test(value);
  }
  const canonical = (network, address) => network === 'solana' ? address : address.toLowerCase();
  const identity = (network, address) => network + ':' + canonical(network, address);
  function validAssetId(network, id) { return typeof id === 'string' && id.startsWith(network + ':') && validIdentifier(network, id.slice(network.length + 1)); }
  function explorer(network, value, kind = 'address') {
    if (kind === 'pool' && network !== 'solana' && !validIdentifier(network, value, 'address')) return null;
    if (!validIdentifier(network, value, kind === 'token' ? 'address' : kind)) return null;
    const route = kind === 'tx' ? 'tx' : kind === 'token' ? 'token' : network === 'solana' ? 'account' : 'address';
    return NETWORKS[network].explorer + '/' + route + '/' + encodeURIComponent(value);
  }
  function poolLink(network, pool) { return validIdentifier(network, pool, 'pool') ? 'https://www.geckoterminal.com/' + network + '/pools/' + encodeURIComponent(pool) : null; }
  function flow(row) {
    if (!object(row) || !number(row.buyUsd) || !number(row.sellUsd) || typeof row.netUsd !== 'number' || !Number.isFinite(row.netUsd) || !integer(row.tradeCount)) invalid();
    const expected = row.buyUsd - row.sellUsd;
    if (Math.abs(expected - row.netUsd) > Math.max(0.011, Math.abs(expected) * 1e-10)) invalid();
    return { buyUsd: row.buyUsd, sellUsd: row.sellUsd, netUsd: row.netUsd, tradeCount: row.tradeCount };
  }
  function parseSnapshot(raw) {
    if (!object(raw) || raw.version !== 1 || ![raw.generatedAt, raw.startedAt, raw.windowStart, raw.windowEnd].every(time) || Date.parse(raw.windowStart) > Date.parse(raw.windowEnd) || !object(raw.coverage)) invalid();
    const c = raw.coverage;
    if (c.mode !== 'observed_pool_trades' || c.partial !== true || c.windowHours !== 24 || !Array.isArray(c.networks) || c.networks.length !== 4 || !Array.isArray(raw.assets) || !Array.isArray(raw.wallets) || !Array.isArray(raw.trades) || raw.assets.length > 500 || raw.wallets.length > 500 || raw.trades.length > 500) invalid();
    if (!integer(c.tradeLimitPerPool) || c.tradeLimitPerPool < 1 || c.tradeLimitPerPool > 1000 || !integer(c.retentionDays) || c.retentionDays < 1) invalid();
    const seenNetworks = new Set();
    const networks = c.networks.map(n => {
      if (!object(n) || !Object.hasOwn(NETWORKS, n.id) || seenNetworks.has(n.id) || !['ok', 'degraded', 'unavailable'].includes(n.status) || !integer(n.pools) || !integer(n.expectedPools) || n.pools > n.expectedPools || n.expectedPools > 3 || (n.lastSuccessAt !== null && !time(n.lastSuccessAt)) || typeof n.capReached !== 'boolean') invalid();
      seenNetworks.add(n.id);
      if (n.gapPossible !== undefined && typeof n.gapPossible !== 'boolean') invalid();
      if (n.gapDetectedAt !== undefined && n.gapDetectedAt !== null && !time(n.gapDetectedAt)) invalid();
      return { id: n.id, label: NETWORKS[n.id].label, status: n.status, pools: n.pools, expectedPools: n.expectedPools, lastSuccessAt: n.lastSuccessAt, capReached: n.capReached, gapPossible: n.gapPossible === true, gapDetectedAt: n.gapDetectedAt || null, error: text(n.error, 1000) ? n.error : null };
    });
    if (c.lastSuccessAt !== undefined && c.lastSuccessAt !== null && !time(c.lastSuccessAt)) invalid();
    const parseAsset = a => {
      if (!object(a) || !validIdentifier(a.network, a.address) || !validAssetId(a.network, a.id) || identity(a.network, a.address) !== identity(a.network, a.id.slice(a.network.length + 1)) || !text(a.symbol, 80) || !text(a.name) || !text(a.coingeckoId, 180) || !validIdentifier(a.network, a.pool, 'pool') || !text(a.dex) || !number(a.liquidityUsd) || !number(a.volume24hUsd)) invalid();
      if (a.marketCapUsd !== undefined && !number(a.marketCapUsd)) invalid();
      if (a.marketCapAsOf !== undefined && a.marketCapAsOf !== null && !time(a.marketCapAsOf)) invalid();
      return { id: a.id, network: a.network, address: a.address, symbol: a.symbol, name: a.name, coingeckoId: a.coingeckoId, pool: a.pool, dex: a.dex, liquidityUsd: a.liquidityUsd, volume24hUsd: a.volume24hUsd, marketCapUsd: a.marketCapUsd ?? null, marketCapAsOf: a.marketCapAsOf || null, marketCapSourceCoinId: text(a.marketCapSourceCoinId, 180) ? a.marketCapSourceCoinId : null, assetCategory: text(a.assetCategory, 50) ? a.assetCategory : null, originVerified: a.originVerified === true, poolCreatedAt: time(a.poolCreatedAt) ? a.poolCreatedAt : null, selectedAt: time(a.selectedAt) ? a.selectedAt : null };
    };
    const assets = raw.assets.map(parseAsset);
    if (raw.selectedPools !== undefined && (!Array.isArray(raw.selectedPools) || raw.selectedPools.length > 100)) invalid();
    const selectedPools = (raw.selectedPools || []).map(parseAsset);
    const walletKeys = new Set();
    const wallets = raw.wallets.map(w => {
      if (!object(w) || !validIdentifier(w.network, w.address) || !text(w.id, 180) || w.id !== identity(w.network, w.address) || walletKeys.has(w.id) || !integer(w.assetCount) || !time(w.lastTradeAt) || !Array.isArray(w.assets) || w.assets.length > 500) invalid();
      walletKeys.add(w.id);
      const ids = new Set();
      const assetFlows = w.assets.map(a => {
        if (!object(a) || !validAssetId(w.network, a.id) || ids.has(a.id) || !text(a.symbol, 80) || !text(a.name)) invalid();
        ids.add(a.id); return { id: a.id, symbol: a.symbol, name: a.name, ...flow(a) };
      });
      if (w.assetCount !== assetFlows.length) invalid();
      return { id: w.id, network: w.network, address: w.address, ...flow(w), assetCount: w.assetCount, lastTradeAt: w.lastTradeAt, assets: assetFlows };
    });
    const tradeIds = new Set();
    const trades = raw.trades.map(t => {
      if (!object(t) || !validIdentifier(t.network, t.address) || !validIdentifier(t.network, t.txHash, 'tx') || !validIdentifier(t.network, t.pool, 'pool') || !text(t.id, 500) || !t.id.startsWith(t.network + ':') || tradeIds.has(t.id) || !validAssetId(t.network, t.assetId) || !text(t.symbol, 80) || !['buy', 'sell'].includes(t.side) || !number(t.usd) || t.usd === 0 || !time(t.at)) invalid();
      tradeIds.add(t.id);
      return { id: t.id, network: t.network, address: t.address, assetId: t.assetId, symbol: t.symbol, side: t.side, usd: t.usd, at: t.at, txHash: t.txHash, pool: t.pool };
    });
    const boundedCount = (value, fallback) => value === undefined ? fallback : integer(value) ? value : invalid();
    const policyRaw = object(raw.policy) ? raw.policy : object(c.policy) ? c.policy : {};
    if ((policyRaw.minMarketCapUsd !== undefined && !number(policyRaw.minMarketCapUsd)) || (c.minMarketCapUsd !== undefined && !number(c.minMarketCapUsd))) invalid();
    const policy = { minMarketCapUsd: policyRaw.minMarketCapUsd ?? c.minMarketCapUsd ?? 10000000, marketCapsAsOf: time(policyRaw.marketCapsAsOf) ? policyRaw.marketCapsAsOf : null, status: text(policyRaw.status, 80) ? policyRaw.status : null, memecoins: text(policyRaw.memecoins, 100) ? policyRaw.memecoins : null, knownOriginSources: Array.isArray(policyRaw.knownOriginSources) ? policyRaw.knownOriginSources.filter(x => object(x) && text(x.coingeckoId, 180)).slice(0, 100).map(x => ({ ...x })) : [] };
    const coverage = { networks, policy, partial: true, mode: c.mode, lastSuccessAt: raw.lastSuccessAt || c.lastSuccessAt || null, minMarketCapUsd: policy.minMarketCapUsd, assetPolicyStatus: text(raw.assetPolicyStatus || c.assetPolicyStatus, 80) ? raw.assetPolicyStatus || c.assetPolicyStatus : null, windowHours: 24, retentionDays: c.retentionDays, tradeLimitPerPool: c.tradeLimitPerPool, walletsTotal: boundedCount(c.walletsTotal, wallets.length), walletsReturned: boundedCount(c.walletsReturned, wallets.length), tradesTotal: boundedCount(c.tradesTotal, trades.length), tradesReturned: boundedCount(c.tradesReturned, trades.length), limitations: Array.isArray(c.limitations) ? c.limitations.filter(x => text(x, 1500)).slice(0, 10) : [] };
    if (coverage.lastSuccessAt !== null && !time(coverage.lastSuccessAt)) invalid();
    if (coverage.walletsReturned !== wallets.length || coverage.tradesReturned !== trades.length || coverage.walletsTotal < wallets.length || coverage.tradesTotal < trades.length) invalid();
    return { version: 1, generatedAt: raw.generatedAt, startedAt: raw.startedAt, windowStart: raw.windowStart, windowEnd: raw.windowEnd, coverage, policy, assets, selectedPools, wallets, trades };
  }
  function assetOptions(snapshot) {
    const options = new Map(snapshot.assets.map(a => [a.id, { id: a.id, network: a.network, symbol: a.symbol, name: a.name }]));
    for (const wallet of snapshot.wallets) for (const a of wallet.assets) if (!options.has(a.id)) options.set(a.id, { id: a.id, network: wallet.network, symbol: a.symbol, name: a.name });
    return [...options.values()].sort((a, b) => a.symbol.localeCompare(b.symbol) || a.network.localeCompare(b.network));
  }
  function selectWallets(snapshot, { network = 'all', asset = 'all', query = '', sort = 'recent' } = {}) {
    const q = String(query).trim().toLowerCase();
    const rows = snapshot.wallets.filter(w => (network === 'all' || w.network === network) && (!q || w.address.toLowerCase().includes(q)) && (asset === 'all' || w.assets.some(a => a.id === asset))).map(w => {
      if (asset === 'all') return { ...w, volumeUsd: w.buyUsd + w.sellUsd };
      const a = w.assets.find(row => row.id === asset);
      const latest = snapshot.trades.filter(t => t.network === w.network && canonical(t.network, t.address) === canonical(w.network, w.address) && t.assetId === asset).sort((x, y) => Date.parse(y.at) - Date.parse(x.at))[0];
      return { ...w, ...flow(a), assets: [a], assetCount: 1, lastTradeAt: latest?.at || null, volumeUsd: a.buyUsd + a.sellUsd };
    });
    return rows.sort((a, b) => (sort === 'net' ? b.netUsd - a.netUsd : sort === 'volume' ? b.volumeUsd - a.volumeUsd : (Date.parse(b.lastTradeAt) || 0) - (Date.parse(a.lastTradeAt) || 0)) || a.id.localeCompare(b.id));
  }
  function walletTrades(snapshot, wallet, asset = 'all') { return snapshot.trades.filter(t => t.network === wallet.network && canonical(t.network, t.address) === canonical(wallet.network, wallet.address) && (asset === 'all' || t.assetId === asset)).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)); }
  function freshness(snapshot, now = Date.now()) {
    const values = [snapshot.coverage.lastSuccessAt, ...snapshot.coverage.networks.map(n => n.lastSuccessAt)].filter(time).sort((a, b) => Date.parse(b) - Date.parse(a));
    const at = values[0] || null, age = at ? now - Date.parse(at) : null;
    return { at, stale: age === null || age > 25 * 60000 || age < -5 * 60000 };
  }
  function parseTraders(raw) {
    const nullableTime = value => value === null || time(value);
    const signed = value => typeof value === 'number' && Number.isFinite(value);
    const exclusions = value => { if (value === null || value === undefined) return null; if (!object(value) || Object.values(value).some(n => !integer(n))) invalid(); return { ...value }; };
    if (!object(raw) || raw.version !== 1 || !time(raw.generatedAt) || ![raw.leaderboardAsOf, raw.leaderboardFetchedAt, raw.positionsObservedAt, raw.lastSuccessAt].every(nullableTime) || !object(raw.coverage) || !Array.isArray(raw.wallets) || raw.wallets.length > 30) invalid();
    const c = raw.coverage;
    if (c.mode !== 'hyperliquid_observed_positions' || c.partial !== true || !['ok', 'degraded', 'unavailable'].includes(c.status) || !number(c.minMarketCapUsd) || !integer(c.candidatesTotal) || !integer(c.tradersRequested) || !integer(c.tradersReturned) || !integer(c.tradersUnavailable) || !integer(c.positionsTotal) || !nullableTime(c.assetPolicyAsOf)) invalid();
    const ids = new Set();
    const wallets = raw.wallets.map(w => {
      if (!object(w) || !validIdentifier('eth', w.address) || w.id !== 'hyperliquid:' + w.address.toLowerCase() || ids.has(w.id) || !['ok', 'degraded', 'unavailable'].includes(w.status) || !nullableTime(w.sourceAt) || !nullableTime(w.observedAt) || !number(w.accountValueUsd) || !number(w.volumeMonthUsd) || !number(w.volumeAllTimeUsd) || ![w.pnlMonthUsd, w.pnlAllTimeUsd, w.roiMonthPct, w.roiAllTimePct].every(signed) || !Array.isArray(w.positions) || w.positions.length > 500 || (w.status === 'ok' ? !integer(w.positionCount) || w.positionCount !== w.positions.length : w.positionCount !== null)) invalid();
      ids.add(w.id); const positions = w.positions.map(p => {
        if (!object(p) || !validIdentifier('eth', p.address) || p.address.toLowerCase() !== w.address.toLowerCase() || !text(p.id, 300) || !text(p.coin, 80) || p.symbol !== p.coin || !text(p.coingeckoId, 180) || !['long', 'short'].includes(p.side) || typeof p.size !== 'string' || !/^[+-]?\d+(?:\.\d+)?$/.test(p.size) || p.size.length > 100 || !number(p.positionValueUsd) || !number(p.entryPriceUsd) || !signed(p.unrealizedPnlUsd) || !number(p.leverage) || (p.liquidationPriceUsd !== null && !number(p.liquidationPriceUsd)) || !nullableTime(p.sourceAt) || !nullableTime(p.observedAt)) invalid();
        return { id: p.id, coin: p.coin, symbol: p.symbol, coingeckoId: p.coingeckoId, side: p.side, size: p.size, positionValueUsd: p.positionValueUsd, entryPriceUsd: p.entryPriceUsd, unrealizedPnlUsd: p.unrealizedPnlUsd, leverage: p.leverage, liquidationPriceUsd: p.liquidationPriceUsd, sourceAt: p.sourceAt, observedAt: p.observedAt };
      });
      return { id: w.id, address: w.address, displayName: text(w.displayName, 120) ? w.displayName : null, accountValueUsd: w.accountValueUsd, pnlMonthUsd: w.pnlMonthUsd, pnlAllTimeUsd: w.pnlAllTimeUsd, roiMonthPct: w.roiMonthPct, roiAllTimePct: w.roiAllTimePct, volumeMonthUsd: w.volumeMonthUsd, volumeAllTimeUsd: w.volumeAllTimeUsd, status: w.status, observedAt: w.observedAt, sourceAt: w.sourceAt, positionCount: w.positionCount, excludedPositions: exclusions(w.excludedPositions), sourcePositionCount: integer(w.sourcePositionCount) ? w.sourcePositionCount : null, positions };
    });
    if (c.positionsOmitted !== undefined && !integer(c.positionsOmitted)) invalid();
    if (raw.positionsSourceAt !== undefined && !nullableTime(raw.positionsSourceAt)) invalid();
    return { version: 1, generatedAt: raw.generatedAt, leaderboardAsOf: raw.leaderboardAsOf, leaderboardFetchedAt: raw.leaderboardFetchedAt, positionsObservedAt: raw.positionsObservedAt, positionsSourceAt: raw.positionsSourceAt || null, lastSuccessAt: raw.lastSuccessAt, coverage: { ...c, excludedPositions: exclusions(c.excludedPositions), limitations: Array.isArray(c.limitations) ? c.limitations.filter(x => text(x, 1500)).slice(0, 10) : [] }, wallets };
  }
  function isObservedTrader(walletOrAddress) {
    const address = typeof walletOrAddress === 'string' ? walletOrAddress : walletOrAddress?.address;
    return validIdentifier('eth', address) && OBSERVED_TRADER_ADDRESSES.includes(address.toLowerCase());
  }
  function selectTraders(snapshot, { period = 'month', asset = 'all', query = '', observedOnly = false } = {}) {
    const q = String(query).trim().toLowerCase(), pnl = period === 'all' ? 'pnlAllTimeUsd' : 'pnlMonthUsd';
    return snapshot.wallets.filter(w => (!observedOnly || isObservedTrader(w)) && (!q || w.address.toLowerCase().includes(q) || w.displayName?.toLowerCase().includes(q)) && (asset === 'all' || w.positions.some(p => p.coin === asset))).map(w => ({ ...w, positions: asset === 'all' ? w.positions : w.positions.filter(p => p.coin === asset) })).sort((a, b) => b[pnl] - a[pnl] || a.id.localeCompare(b.id));
  }
  function traderFreshness(snapshot, now = Date.now()) {
    const at = [snapshot.lastSuccessAt, snapshot.positionsObservedAt, snapshot.leaderboardFetchedAt].filter(time).sort((a, b) => Date.parse(b) - Date.parse(a))[0] || null, age = at ? now - Date.parse(at) : null;
    return { at, stale: age === null || age > 25 * 60000 || age < -5 * 60000 };
  }
  function traderLink(address) { return validIdentifier('eth', address) ? 'https://app.hyperliquid.xyz/explorer/address/' + address : null; }
  function createReader({ fetchImpl, onChange = () => {}, source = SOURCE, parse = parseSnapshot, timeoutMs = 12000, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
    let snapshot = null, pending = null, controller = null, busy = false, error = null, canceled = false;
    const state = () => ({ snapshot, busy, error, canceled });
    function refresh() {
      if (pending) return pending;
      busy = true; error = null; canceled = false; controller = new AbortController();
      const requestController = controller, signal = requestController.signal; let timer, timeout = false;
      onChange(state());
      pending = Promise.resolve().then(async () => {
        try {
          if (signal.aborted) throw new Error('aborted');
          const expired = new Promise((_, reject) => { timer = setTimer(() => { timeout = true; requestController.abort(); reject(new Error('timeout')); }, timeoutMs); signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }); });
          const load = async () => { const response = await fetchImpl(source, { method: 'GET', credentials: 'omit', cache: 'no-store', signal, headers: { Accept: 'application/json' } }); if (!response.ok) throw new Error('http'); return parse(await response.json()); };
          const parsed = await Promise.race([load(), expired]);
          if (signal.aborted) throw new Error('aborted');
          if (snapshot && (parsed.coverage.status === 'unavailable' || parsed.coverage.networks?.every(n => n.status === 'unavailable'))) error = 'All source requests are unavailable. Keeping the previous snapshot.';
          else snapshot = parsed;
        } catch (_) { if (!canceled) error = timeout ? 'The request timed out. Please try again.' : 'The snapshot could not be updated. Please try again.'; }
        finally { clearTimer(timer); busy = false; pending = null; controller = null; onChange(state()); }
        return state();
      });
      return pending;
    }
    return { refresh, cancel() { canceled = true; controller?.abort(); }, state };
  }
  return { SOURCE, TRADERS_SOURCE, OBSERVED_TRADER_ADDRESSES, NETWORKS, validIdentifier, identity, explorer, poolLink, parseSnapshot, parseTraders, isObservedTrader, selectTraders, traderFreshness, traderLink, assetOptions, selectWallets, walletTrades, freshness, createReader };
});

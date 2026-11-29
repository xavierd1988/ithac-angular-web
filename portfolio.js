// Paper portfolio: reads portfolio.json (rebuilt on the server every 30 seconds).
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/portfolio.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (a) => a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '';
  const num = (n) => Number(n).toLocaleString('en-US');
  let SU = null;
  const usd = (x) => SU ? `$${num(Math.round(x * SU))}` : '';
  const solv = (x, sign) => `${sign && x > 0 ? '+' : ''}${Number(x).toFixed(2)} SOL`;
  const pct = (x) => x == null ? '—' : `${x > 0 ? '+' : ''}${Number(x).toFixed(1)}%`;
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const ago = (t) => { if (!t) return '—'; const s = Date.now() / 1000 - t; return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`; };
  const date = (t) => new Date(t * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const tok = (p) => `<a href="https://gmgn.ai/sol/token/${esc(p.mint)}" target="_blank" rel="noopener noreferrer">${esc(p.name || short(p.mint))}</a>${p.dex ? ` <span class="w-dex">${esc(p.dex)}</span>` : ''}`;
  const wal = (w) => `<a class="mono" href="https://solscan.io/account/${esc(w)}" target="_blank" rel="noopener noreferrer">${esc(short(w))}</a>`;
  const fold = (title, value, inner, o = {}) => `<details data-k="${esc(o.k || '')}"><summary><span class="t">${title}</span>${value != null ? `<span class="v ${o.vc || ''}">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (p) => `<dl class="w-kv">${p.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  function top(d) {
    const ga = d.equity.alert - d.start, gt = d.equity.their - d.start;
    $('top').innerHTML = `
      <div class="w-big"><b class="${cls(ga)}">${solv(d.equity.alert)}</b><span>value if we buy when the alert comes (${usd(d.equity.alert)}) · started with ${d.start} SOL</span></div>
      <div class="w-big"><b class="${cls(ga)}">${pct(ga / d.start * 100)}</b><span>${solv(ga, true)} (${usd(ga)}) since ${esc(date(d.started))}</span></div>
      <div class="w-big"><b>${d.open.length}</b><span>bets in progress · ${d.closed_stats.n} closed, ${d.closed_stats.won} won</span></div>`;
  }
  function curve(d) {
    const c = d.curve; if (c.length < 2) { $('curve').innerHTML = '<p class="lab-empty">The line starts after a few minutes.</p>'; return; }
    const W = 900, H = 220, P = 30;
    const xs = c.map((p) => p[0]), ys = c.flatMap((p) => [p[1], p[2]]).concat([d.start]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), dy = (y1 - y0) || 0.01;
    const X = (t) => P + (t - x0) / ((x1 - x0) || 1) * (W - 2 * P), Y = (v) => H - P - (v - y0) / dy * (H - 2 * P);
    const line = (i) => c.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[i]).toFixed(1)}`).join('');
    $('curve').innerHTML = `<svg class="p-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Portfolio value over time">
      <line x1="${P}" x2="${W - P}" y1="${Y(d.start)}" y2="${Y(d.start)}" stroke="#dde2ea" stroke-dasharray="4 4"/>
      <text x="${P}" y="${Y(d.start) - 6}" font-size="11" fill="#4f5e72">start ${d.start} SOL</text>
      <path d="${line(2)}" fill="none" stroke="#9db0d6" stroke-width="2"/>
      <path d="${line(1)}" fill="none" stroke="#294882" stroke-width="2.5"/>
      <text x="${W - P}" y="${Y(c[c.length - 1][1]) - 6}" font-size="12" font-weight="600" fill="#294882" text-anchor="end">${Number(c[c.length - 1][1]).toFixed(2)} SOL</text></svg>
      <p class="p-legend"><span><span class="p-key a"></span>buying when the alert comes</span><span><span class="p-key t"></span>buying at the same price as them</span></p>`;
  }
  function open(d) {
    $('open').innerHTML = d.open.length ? d.open.map((p) => fold(`${tok(p)} <span class="w-row-meta">${p.late ? (p.since_known ? 'in 5 min after them' : 'entry time unknown, in at start') : `in ${ago(p.t_in)} ago`}</span>`, pct(p.ret_alert),
      kv([['Wallet copied', wal(p.wallet)], ['We bought', `${esc(date(p.t_in))}${p.late ? (p.since_known ? ` (5 minutes after their buy, ${esc(date(p.t_buy))})` : ' (their buy time is unknown)') : ''}`], ['If bought at their price', pct(p.ret_their)], ['Price checked', `${ago(p.t_last || p.t_in)} ago`]]), { vc: cls(p.ret_alert), k: `o${p.wallet}${p.mint}` })).join('')
      : '<p class="lab-empty">No bet in progress.</p>';
  }
  function more(d) {
    const cl = d.closed.map((x) => fold(`${tok(x)} <span class="w-row-meta">${esc(short(x.wallet))}</span>`, pct(x.ret_alert),
      kv([['In', esc(date(x.t_in))], ['Out', esc(date(x.t_out))], ['If bought at their price', pct(x.ret_their)], ['Result', `${solv(x.pnl_alert, true)} (${usd(x.pnl_alert)})`]]), { vc: cls(x.ret_alert), k: `c${x.wallet}${x.mint}${x.t_in}` })).join('');
    const rules = `<p>Start: ${d.start} SOL. Each bet: ${d.stake} SOL. When a watched wallet with winning long bets buys a Pump.fun token, we buy on paper at the market price of the moment we see it, within about 10 seconds. When it sells, we sell. ${d.fee_pct}% costs are taken off on each buy and each sell. Every open bet is valued every 30 seconds with Jupiter's price for the token.</p>
      <p>The lighter line shows the same bets bought and sold at exactly their price, as if we had been next to them.</p>`;
    $('more').innerHTML = fold('Closed bets', `${d.closed_stats.n}`, cl || '<p>None yet.</p>', { k: 'closed' }) +
      fold('Skipped', `${d.skipped}`, '<p>Bets they sold before we could get in.</p>', { k: 'skip' }) +
      fold('How it works', null, rules, { k: 'how' });
  }
  async function strict(src = 'portfolio_strict', box = 'strict') {
    try {
      const d = await (await fetch(`https://api.ithacapp.com/new/${src}.json?t=${Date.now()}`, { cache: 'no-store' })).json();
      const g = d.equity - d.start;
      const op = d.open.map((p) => fold(`${tok(p)} <span class="w-row-meta">token ${p.age_h} h old · in ${ago(p.t_in)} ago</span>`, pct(p.ret), kv([['Wallet copied', wal(p.wallet)], ['We bought', esc(date(p.t_in))]]), { vc: cls(p.ret), k: `${box}o${p.wallet}${p.mint}` })).join('');
      const cl = d.closed.map((x) => fold(`${tok(x)} <span class="w-row-meta">${esc(short(x.wallet))}</span>`, pct(x.ret), kv([['In', esc(date(x.t_in))], ['Out', `${esc(date(x.t_out))} (${esc(x.why_out)})`], ['Result', `${solv(x.pnl, true)} (${usd(x.pnl)})`]]), { vc: cls(x.ret), k: `${box}c${x.wallet}${x.mint}${x.t_in}` })).join('');
      const rj = d.rejected.map((x) => `<li><span>${esc(date(x.t))}</span><span></span><span>${tok(x)} <span class="w-row-meta">${esc(x.why)}</span></span></li>`).join('');
      $(box).innerHTML = `<p><b class="${cls(g)}">${solv(d.equity)}</b> (${solv(g, true)}, ${usd(g)}) · ${d.open.length} in progress · ${d.closed_stats.n} closed, ${d.closed_stats.won} won · since ${esc(date(d.started))}</p>` +
        fold('Bets in progress', `${d.open.length}`, op || '<p>None yet.</p>', { k: box + 'sop' }) + fold('Closed bets', `${d.closed_stats.n}`, cl || '<p>None yet.</p>', { k: box + 'scl' }) +
        fold('Buys we skipped, and why', `${d.n_rejected}`, rj ? `<ul class="w-feed">${rj}</ul>` : '<p>None yet.</p>', { k: box + 'srj' });
    } catch (e) { $(box).innerHTML = '<p class="lab-empty">Not available right now.</p>'; }
  }
  const money = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}$${num(Math.abs(Math.round(x)))}`;
  const dlink = (p, mode) => mode === 'mexc'
    ? `<a href="https://www.mexc.com/exchange/${esc(p.name)}_USDT" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a> <span class="w-dex">MEXC</span>`
    : `<a href="https://gmgn.ai/sol/token/${esc(p.id)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a> <span class="w-dex">${esc(p.venue)}</span>`;
  const sigName = (p) => ({ 'volume': 'volume breakout', 'appel': 'influencer call', 'volume + appel': 'breakout + call' }[p.signal || 'volume'] || p.signal);
  const why = (p) => { const c = p.callers && p.callers.length ? `called by ${p.callers.map((u) => `<a href="https://x.com/${esc(u)}" target="_blank" rel="noopener noreferrer">@${esc(u)}</a>`).join(', ')}` : '';
    const v = p.signal === 'appel' ? '' : `volume ${p.ratio}× normal, price +${p.ch15}% in 15 min`; return [v, c].filter(Boolean).join(' · '); };
  async function dexmex(mode) {
    try {
      const d = await (await fetch(`https://api.ithacapp.com/new/portfolio_${mode}.json?t=${Date.now()}`, { cache: 'no-store' })).json();
      const op = d.open.map((p) => { const r = (p.last || p.entry) / p.entry * 100 - 100; return fold(`${dlink(p, mode)} <span class="w-row-meta">${esc(sigName(p))} · in ${ago(p.t)} ago</span>`, pct(r), kv([['We bought', esc(date(p.t))], ['Why', why(p)], ['Value now', money(1000 * r / 100)]]), { vc: cls(r), k: `${mode}o${p.id}${p.t}` }); }).join('');
      const cl = d.closed.slice().reverse().map((x) => { const r = x.pnl / d.stake * 100; return fold(`${dlink(x, mode)} <span class="w-row-meta">${esc(x.why)}</span>`, pct(r), kv([['Why we bought', why(x)], ['In', esc(date(x.t))], ['Out', esc(date(x.exit_t))], ['Result after costs', money(x.pnl)], ['BTC over the same time', money(x.btc_pnl)]]), { vc: cls(r), k: `${mode}c${x.id}${x.t}` }); }).join('');
      const wr = d.win_rate == null ? '—' : `${Math.round(d.win_rate * 100)}%`;
      $(mode).innerHTML = `<p><b class="${cls(d.pnl_usd)}">${money(d.pnl_usd)}</b> on closed bets · BTC at the same moments ${money(d.btc_same_times_usd)} · <b class="${cls(d.vs_btc_usd)}">${money(d.vs_btc_usd)} vs BTC</b></p>
        <p class="w-row-meta">${d.n_open} in progress · ${d.n_closed} closed · ${wr} won · without the best bet ${money(d.pnl_without_best)}${mode === 'dex' ? ` · ${d.n_rejected || 0} refused as traps` : ''} · since ${esc(date(d.start))} · checked ${ago(d.updated) === 'just now' ? 'just now' : ago(d.updated) + ' ago'}</p>` +
        (mode === 'mexc' ? fold('Result by signal', null, kv(['volume', 'appel', 'volume + appel'].map((k) => { const g = (d.by_signal || {})[k]; return [esc(sigName({ signal: k })), g ? `${money(g.pnl)} on ${g.n} bets, ${g.won} won · BTC ${money(g.btc)}` : 'no closed bet yet']; })), { k: mode + 'sig' }) : '') +
        fold('Bets in progress', `${d.n_open}`, op || '<p>None yet. A bet opens only when a signal fires.</p>', { k: mode + 'op' }) +
        fold('Closed bets', `${d.n_closed}`, cl || '<p>None yet.</p>', { k: mode + 'cl' });
    } catch (e) { $(mode).innerHTML = '<p class="lab-empty">Not available right now.</p>'; }
  }
  async function load() {
    dexmex('dex'); dexmex('mexc');
    strict(); strict('portfolio_filtered', 'filtered');
    const keep = new Set([...document.querySelectorAll('details[open]')].map((x) => x.dataset.k));
    try {
      const d = await (await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' })).json();
      SU = d.sol_usd; top(d); curve(d); open(d); more(d);
      document.querySelectorAll('details').forEach((x) => { if (keep.has(x.dataset.k)) x.open = true; });
      $('liveLine').textContent = `Live · valued every 30 seconds · updated ${ago(d.generated) === "just now" ? "just now" : ago(d.generated) + " ago"} · no real money`;
    } catch (e) { $('liveLine').textContent = 'Live data unavailable right now'; }
  }
  load(); setInterval(load, 30000);
})();

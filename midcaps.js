// Mid-cap lab: reads midcaps.json (rebuilt on the server every 10 minutes). Learning only.
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/midcaps.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const big = (x) => { const a = Math.abs(x); return a >= 1e9 ? `$${(x / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(x / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M` : a >= 1e3 ? `$${Math.round(x / 1e3)}k` : `$${Math.round(x)}`; };
  const signed = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${big(Math.abs(x))}`;
  const pct = (x) => x == null ? '—' : `${x > 0 ? '+' : ''}${Number(x).toFixed(1)}%`;
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const ago = (t) => { const s = Date.now() / 1000 - t; return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
  const held = (t) => { const s = Date.now() / 1000 - t; return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`; };
  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const fold = (title, value, inner, o = {}) => `<details data-k="${esc(o.k || '')}"><summary><span class="t">${title}</span>${value != null ? `<span class="v ${o.vc || ''}">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const bar = (l, s) => { const n = l + s || 1; return `<span class="bar" aria-label="${l} long, ${s} short"><i class="l" style="width:${l / n * 100}%"></i><i class="s" style="width:${s / n * 100}%"></i></span>`; };
  const tag = (side) => `<span class="tag ${side}">${side === 'long' ? 'long ↑' : 'short ↓'}</span>`;
  const coinLink = (c) => `<a href="https://app.hyperliquid.xyz/trade/${esc(c.coin)}" target="_blank" rel="noopener noreferrer">${esc(c.symbol)}</a> <span class="meta">${esc(c.name)}</span>`;
  const acct = (a) => `<a class="mono" href="https://hypurrscan.io/address/${esc(a)}" target="_blank" rel="noopener noreferrer">${esc(short(a))}</a>`;
  const funding = (f) => f == null ? '—' : f > 0 ? `${pct(f)} a year · buyers pay sellers` : f < 0 ? `${pct(f)} a year · sellers pay buyers` : '0%';

  function render(d) {
    const s = d.summary;
    $('big').innerHTML = `
      <div><b>${s.n_zone}</b><span>projects of $20M to $500M traded on Hyperliquid · ${d.n_memes_left_out || 0} memecoins left out</span></div>
      <div><b>${s.n_traders_in_zone} of ${s.n_traders}</b><span>best traders hold something in our zone · ${big(s.usd_zone)} of their ${big(s.usd_all)} in positions</span></div>
      <div><b><span class="up">${s.zone_long} ↑</span> · <span class="down">${s.zone_short} ↓</span></b><span>their bets in our zone: up (long) vs down (short) · ${bar(s.zone_long, s.zone_short)}</span></div>`;

    const who = {};
    d.traders.forEach((t) => (t.positions || []).forEach((p) => { if (p.in_zone) (who[p.coin] = who[p.coin] || []).push({ ...p, addr: t.addr }); }));
    const hot = d.coins.filter((c) => c.top_long + c.top_short > 0).sort((a, b) => (b.top_long + b.top_short) - (a.top_long + a.top_short) || (b.top_long_usd + b.top_short_usd) - (a.top_long_usd + a.top_short_usd));
    $('hot').innerHTML = hot.length ? hot.map((c) => {
      const rows = (who[c.coin] || []).sort((a, b) => b.usd - a.usd).map((p) => `<tr><td>${acct(p.addr)}</td><td>${tag(p.side)}</td><td>${big(p.usd)}</td><td>×${esc(p.lev)}</td><td class="${cls(p.upnl)}">${signed(p.upnl)}</td><td>${held(p.since)}+</td></tr>`).join('');
      return fold(`${coinLink(c)} <span class="meta">${big(c.mcap)}</span>`, `${bar(c.top_long, c.top_short)} <span class="up">${c.top_long}</span> · <span class="down">${c.top_short}</span>`,
        kv([['Market size', big(c.mcap)], ['Last 24 h', `<span class="${cls(c.ch24)}">${pct(c.ch24)}</span>`], ['Traded in 24 h', big(c.vol24)], ['Open bets, all traders', big(c.oi_usd)], ['Funding', funding(c.funding_apr)],
          ['Best traders', `${c.top_long} up (${big(c.top_long_usd)}) · ${c.top_short} down (${big(c.top_short_usd)})`]]) +
        `<table class="pos"><thead><tr><th>Trader</th><th>Bet</th><th>Size</th><th>Leverage</th><th>Result now</th><th>Seen for</th></tr></thead><tbody>${rows}</tbody></table>`,
        { k: `h${c.coin}` });
    }).join('') : '<p class="m-empty">None of the best traders holds a project in our zone right now.</p>';

    $('traders').innerHTML = d.traders.map((t, i) => {
      const z = (t.positions || []).filter((p) => p.in_zone);
      const rows = z.map((p) => `<tr><td>${esc(p.coin)}</td><td>${tag(p.side)}</td><td>${big(p.usd)}</td><td>×${esc(p.lev)}</td><td class="${cls(p.upnl)}">${signed(p.upnl)}</td><td>${held(p.since)}+</td></tr>`).join('');
      return fold(`<span class="meta">#${i + 1}</span> ${acct(t.addr)}${t.name ? ` <span class="meta">${esc(t.name)}</span>` : ''} <span class="meta">${t.n_zone} in our zone · ${t.n_pos} in all</span>`, `<span class="up">${signed(t.pnl_month)}</span>`,
        kv([['Account', big(t.acct)], ['This month', `<span class="up">${signed(t.pnl_month)} (${pct(t.roi_month)})</span>`], ['All time', `<span class="${cls(t.pnl_all)}">${signed(t.pnl_all)}</span>`], ['Traded this month', `${t.turnover_month}× its account`]]) +
        (rows ? `<table class="pos"><thead><tr><th>Project</th><th>Bet</th><th>Size</th><th>Leverage</th><th>Result now</th><th>Seen for</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="m-empty">Nothing in our zone right now.</p>'),
        { k: `t${t.addr}` });
    }).join('');

    const all = d.coins.map((c) => `<tr><td>${coinLink(c)}</td><td>${big(c.mcap)}</td><td class="${cls(c.ch24)}">${pct(c.ch24)}</td><td>${big(c.vol24)}</td><td class="${cls(-c.funding_apr)}">${pct(c.funding_apr)}</td></tr>`).join('');
    $('more').innerHTML = fold('All projects in our zone', `${d.coins.length}`, `<table class="pos"><thead><tr><th>Project</th><th>Market size</th><th>24 h</th><th>Traded 24 h</th><th>Funding a year</th></tr></thead><tbody>${all}</tbody></table>`, { k: 'all' }) +
      fold('How this works', null, `<p>Every 10 minutes we list the projects traded on Hyperliquid whose market size, from CoinGecko, is between $20M and $500M. Coins CoinGecko classes as memecoins are left out. Then we read the public positions of the 60 accounts that made the most this month, leaving out market makers and high-speed robots (accounts that traded more than 50 times their size in a month).</p>
        <p>Long means betting the price goes up, short means betting it goes down. Funding is what one side pays the other to hold a bet: when it is high, the crowd is leaning one way. "Seen for" counts from the first time we saw the position, so it is a minimum.</p>
        <p>This page is for learning only. Nothing is bought or sold, with real or paper money.</p>`, { k: 'how' });
  }

  async function load() {
    const keep = new Set([...document.querySelectorAll('details[open]')].map((x) => x.dataset.k));
    try {
      const d = await (await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' })).json();
      render(d);
      document.querySelectorAll('details').forEach((x) => { if (keep.has(x.dataset.k)) x.open = true; });
      $('live').textContent = `Live · refreshed every 10 minutes · updated ${ago(d.generated)} · learning only`;
    } catch (e) { $('live').textContent = 'Live data unavailable right now'; }
  }
  load(); setInterval(load, 60000);
})();

// DeFi lab: reads defi.json (rebuilt on the server every 30 minutes). Learning only.
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/defi.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const big = (x) => { if (x == null) return '—'; const a = Math.abs(x); return a >= 1e9 ? `$${(x / 1e9).toFixed(1)}B` : a >= 1e6 ? `$${(x / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M` : a >= 1e3 ? `$${Math.round(x / 1e3)}k` : `$${Math.round(x)}`; };
  const signed = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${big(Math.abs(x))}`;
  const pct = (x, d = 1) => x == null ? '—' : `${x > 0 ? '+' : ''}${Number(x).toFixed(d)}%`;
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const ago = (t) => { const s = Date.now() / 1000 - t; return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
  const held = (t) => { const s = Date.now() / 1000 - t; return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`; };
  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const fold = (title, value, inner, o = {}) => `<details data-k="${esc(o.k || '')}"><summary><span class="t">${title}</span>${value != null ? `<span class="v ${o.vc || ''}">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const LT = { pays: 'Pays holders', grows: 'Growing', dilution: 'Dilution' };
  const lights = (l) => `<span class="lights" aria-label="${Object.keys(LT).map((k) => `${LT[k]}: ${({ g: 'good', y: 'medium', r: 'weak', n: 'unknown' })[l[k]]}`).join(', ')}">${Object.keys(LT).map((k) => `<i class="lt-${l[k]}" title="${LT[k]}"></i>`).join('')}</span>`;
  const bar = (l, s) => { const n = l + s || 1; return `<span class="bar"><i class="l" style="width:${l / n * 100}%"></i><i class="s" style="width:${s / n * 100}%"></i></span>`; };
  const tag = (side) => `<span class="tag ${side}">${side === 'long' ? 'long ↑' : 'short ↓'}</span>`;
  let D = null, CAT = 'All';

  function reading(p) {
    const out = [];
    if (p.hold_y > 0) out.push(`About ${big(p.hold_y)} a year reaches token holders, ${p.hold_yield.toFixed(1)}% of the token's size.`);
    else if (p.rev_y > 0) out.push(`The protocol earns about ${big(p.rev_y)} a year, but nothing is counted as reaching token holders.`);
    else out.push('No revenue recorded for the protocol itself.');
    if (p.rev_growth != null) out.push(p.rev_growth >= 10 ? `Revenue is up ${p.rev_growth.toFixed(0)}% on the month before.` : p.rev_growth <= -10 ? `Revenue is down ${Math.abs(p.rev_growth).toFixed(0)}% on the month before.` : 'Revenue is stable on the month before.');
    if (p.circ_pct != null) out.push(p.circ_pct >= 80 ? 'Almost all tokens are already out.' : `Only ${p.circ_pct.toFixed(0)}% of tokens are out: ${(100 - p.circ_pct).toFixed(0)}% are still to come.`);
    if (p.positions.length) out.push(`${p.top_long} of the best traders bet it goes up, ${p.top_short} bet it goes down.`);
    return `<p class="read">${out.join(' ')}</p>`;
  }
  function project(p) {
    const links = [p.llama ? `<a href="https://defillama.com/protocol/${esc(p.llama)}" target="_blank" rel="noopener noreferrer">DefiLlama</a>` : '', `<a href="https://www.coingecko.com/en/coins/${esc(p.gecko)}" target="_blank" rel="noopener noreferrer">CoinGecko</a>`, p.hl ? `<a href="https://app.hyperliquid.xyz/trade/${esc(p.hl)}" target="_blank" rel="noopener noreferrer">Hyperliquid</a>` : ''].filter(Boolean).join(' · ');
    const rows = p.positions.map((x) => `<tr><td><a class="mono" href="https://hypurrscan.io/address/${esc(x.addr)}" target="_blank" rel="noopener noreferrer">${esc(short(x.addr))}</a> <span class="meta">#${x.rank}</span></td><td>${tag(x.side)}</td><td>${big(x.usd)}</td><td>×${esc(x.lev)}</td><td class="${cls(x.upnl)}">${signed(x.upnl)}</td><td>${held(x.since)}+</td></tr>`).join('');
    return fold(`${lights(p.lights)} <b>${esc(p.symbol)}</b> <span class="meta">${esc(p.name)} · ${esc(p.category)} · ${big(p.mcap)}</span>`,
      p.hold_y > 0 ? `<span class="up">${p.hold_yield.toFixed(1)}%</span>` : '<span class="meta">0%</span>',
      reading(p) + kv([
        ['Token size', `${big(p.mcap)} now · ${big(p.fdv)} once all tokens are out`],
        ['Price', `<span class="${cls(p.ch7)}">${pct(p.ch7)}</span> in 7 days · <span class="${cls(p.ch30)}">${pct(p.ch30)}</span> in 30 days`],
        ['Fees paid by users', `${big(p.fees_y)} a year`],
        ['Kept by the protocol', `${big(p.rev_y)} a year${p.ps ? ` · token worth ${p.ps}× this` : ''}`],
        ['Reaching holders', `${big(p.hold_y)} a year (${p.hold_yield.toFixed(1)}% of size)`],
        ['Revenue trend', `<span class="${cls(p.rev_growth)}">${pct(p.rev_growth, 0)}</span> vs the month before`],
        ['Value locked', `${big(p.tvl)} · <span class="${cls(p.tvl_ch30)}">${pct(p.tvl_ch30)}</span> in 30 days`],
        ['Chains', `${esc(p.chains.join(', '))}${p.n_chains > p.chains.length ? ` and ${p.n_chains - p.chains.length} more` : ''}`],
        ['Best traders', p.hl ? (p.positions.length ? `${bar(p.top_long, p.top_short)} <span class="up">${p.top_long} up</span> · <span class="down">${p.top_short} down</span>${p.funding_apr != null ? ` · funding ${pct(p.funding_apr)} a year` : ''}` : 'traded on Hyperliquid, no position from the best 60') : 'not traded on Hyperliquid'],
        ['Sources', links]]) +
      (rows ? `<table class="pos"><thead><tr><th>Trader</th><th>Bet</th><th>Size</th><th>Leverage</th><th>Result now</th><th>Seen for</th></tr></thead><tbody>${rows}</tbody></table>` : ''),
      { k: `p${p.gecko}` });
  }
  function list() {
    const s = $('sort').value;
    const key = { hold: (p) => -p.hold_yield * 1e12 - p.rev_y, grow: (p) => -(p.rev_growth ?? -1e9), traders: (p) => -(p.top_long + p.top_short) * 1e12 - p.mcap, size: (p) => -p.mcap }[s];
    const ps = D.projects.filter((p) => CAT === 'All' || p.category === CAT).sort((a, b) => key(a) - key(b));
    const keep = new Set([...document.querySelectorAll('#list details[open]')].map((x) => x.dataset.k));
    $('list').innerHTML = ps.map(project).join('') || '<p class="m-empty">No project in this group.</p>';
    document.querySelectorAll('#list details').forEach((x) => { if (keep.has(x.dataset.k)) x.open = true; });
  }
  function render(d) {
    D = d; const s = d.summary;
    $('big').innerHTML = `
      <div><b>${s.n}</b><span>DeFi projects of $20M to $500M, every chain · memecoins left out</span></div>
      <div><b>${s.paying} <span class="meta">· ${s.paying5} over 5%</span></b><span>send part of their revenue to token holders</span></div>
      <div><b>${s.with_traders}</b><span>have bets from the ${d.n_traders} best Hyperliquid traders · ${s.on_hl} are traded there</span></div>`;
    const cats = [['All', s.n], ...d.categories.filter(([, n]) => n >= 2)];
    $('cats').innerHTML = cats.map(([c, n]) => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === CAT}">${esc(c)} ${n}</button>`).join('');
    list();
    $('more').innerHTML = fold('How this works', null, `<p>Every 30 minutes we take every DeFi project on DefiLlama, group its products under one token, and keep those whose token is worth $20M to $500M on CoinGecko. Memecoins, exchanges, chains and bridges are left out.</p>
      <p>Fees are what users pay. Revenue is the part the protocol keeps. Holders revenue is the part that reaches token holders, through buybacks, burns or staking rewards. Yearly figures are the last 30 days times 12.2.</p>
      <p>"Token worth N× this" compares the token's size with what the protocol keeps in a year: lower means cheaper for what it earns. Dilution compares the tokens already out with all the tokens that will ever exist.</p>
      <p>Best traders are the 60 Hyperliquid accounts that made the most this month, with at least $100k, a profit over all time, and no high-speed robot trading. Their positions are public. "Seen for" counts from the first time we saw the position.</p>
      <p>This page is for learning only. Nothing is bought or sold.</p>`, { k: 'how' });
  }
  async function load() {
    try {
      const d = await (await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' })).json();
      const keepMore = [...document.querySelectorAll('#more details[open]')].map((x) => x.dataset.k);
      render(d);
      document.querySelectorAll('#more details').forEach((x) => { if (keepMore.includes(x.dataset.k)) x.open = true; });
      $('live').textContent = `Live · refreshed every 30 minutes · updated ${ago(d.generated)} · learning only`;
    } catch (e) { $('live').textContent = 'Live data unavailable right now'; }
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'sort' && D) list(); });
  document.addEventListener('click', (e) => { const b = e.target.closest('#cats button'); if (b && D) { CAT = b.dataset.c; document.querySelectorAll('#cats button').forEach((x) => x.setAttribute('aria-pressed', x === b)); list(); } });
  load(); setInterval(load, 120000);
})();

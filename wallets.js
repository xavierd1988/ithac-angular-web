// Wallet investigation v2: wallets whose long bets win, on top; everything else in one folding tree.
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/wallets.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (a) => a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '';
  let META = {};
  const tname = (m) => { const e = META[m]; if (!e || !e.name) return ''; return ` <span class="w-tok">${esc(e.name)}${e.symbol && e.symbol !== e.name ? ` (${esc(e.symbol)})` : ''}</span>${e.dex ? ` <span class="w-dex">${esc(e.dex)}</span>` : ''}`; };
  const nm = (m) => { const e = META[m]; return e && (e.symbol || e.name) ? esc(e.symbol || e.name) : esc(short(m)); };
  const tok = (m) => `<a class="mono" href="https://gmgn.ai/sol/token/${esc(m)}" target="_blank" rel="noopener noreferrer">${esc(short(m))}</a>${tname(m)}`;
  const wal = (w) => `<a class="mono" href="https://solscan.io/account/${esc(w)}" target="_blank" rel="noopener noreferrer">${esc(w)}</a>`;
  const who = (l) => (l || []).map((u) => `<a href="https://x.com/${encodeURIComponent(u)}" target="_blank" rel="noopener noreferrer">@${esc(u)}</a>`).join(', ');
  const num = (n) => Number(n).toLocaleString('en-US');
  let SOLUSD = null;
  const usd = (x) => SOLUSD ? ` <span class="w-usd">(${x < 0 ? '−' : ''}$${num(Math.round(Math.abs(x) * SOLUSD))})</span>` : '';
  const sol = (x) => `${x > 0 ? '+' : ''}${Number(x).toFixed(2)} SOL${usd(x)}`;
  const solAbs = (x) => `${Number(x).toFixed(2)} SOL${usd(x)}`;
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const ago = (t) => { if (!t) return '—'; const s = Date.now() / 1000 - t; return s < 90 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
  const date = (t) => new Date(t * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const fold = (title, value, inner, o = {}) => `<details data-k="${esc(o.k || '')}"><summary>${o.dot || ''}<span class="t">${title}</span>${value != null ? `<span class="v ${o.vc || ''}">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (p) => `<dl class="w-kv">${p.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const dot = (t) => `<span class="w-dot ${t && t > Date.now() / 1000 - 86400 ? 'on' : ''}"></span>`;

  function follow(d) {
    const L = d.long_bettors || [];
    if (!L.length) { $('follow').innerHTML = '<p class="lab-empty">None yet.</p>'; return; }
    $('follow').innerHTML = L.map((x) => {
      const bets = x.bets.map((b) => fold(`${tok(b.token)} <span class="w-row-meta">held ${b.hours} h</span>`, sol(b.sol),
        kv([['Bought', esc(date(b.bought))], ['Sold', esc(date(b.bought + b.hours * 3600))], ['Named on X by', b.cited_by && b.cited_by.length ? who(b.cited_by) : 'nobody we follow']]), { vc: cls(b.sol), k: `b${x.wallet}${b.token}` })).join('');
      const op = x.open || [];
      const opHtml = op.map((p) => fold(`${tok(p.token)} <span class="w-row-meta">${p.since ? `since ${ago(p.since)}` : ''}</span>`, `$${num(Math.round(p.usd))}`,
        kv([['Bought', p.since ? esc(date(p.since)) : 'unknown']]), { k: `o${x.wallet}${p.token}` })).join('');
      return fold(`${esc(short(x.wallet))} <span class="w-row-meta">${x.won} of ${x.long} long bets won · last long bet ${ago(x.last_long)} · active ${ago(x.last_move)}</span>${op.length ? ` <span class="w-open">${op.length} in progress: ${op.map((p) => nm(p.token)).join(', ')}</span>` : ''}`, sol(x.sol),
        kv([['Wallet', wal(x.wallet)], ['Last long bet', x.last_long ? esc(date(x.last_long)) : '—'], ['Last activity', x.last_move ? esc(date(x.last_move)) : '—'], ['All its closed bets', x.all_bets != null ? `${x.all_bets}, ${x.all_won} won, ${sol(x.all_sol)}` : '—'], ['Bought and not sold yet (cost)', x.bags != null ? solAbs(x.bags) : '—'], ['Watched live', x.watched ? 'yes, every 10 seconds' : 'not yet']]) +
        (op.length ? fold('Bets in progress', `${op.length}`, '<p>Pump.fun tokens it holds right now, worth at least $1. Checked every 10 minutes.</p>' + opHtml, { k: `p${x.wallet}` }) : '') +
        fold('Its long bets', `${x.bets.length}`, bets, { k: `l${x.wallet}` }),
        { vc: cls(x.sol), dot: dot(x.last_move), k: `w${x.wallet}` });
    }).join('');
  }

  function more(d) {
    const byW = {}; d.feed.forEach((f) => { (byW[f.wallet] = byW[f.wallet] || []).push(f); });
    const line = (f) => `<li><span>${esc(date(f.t))}</span><span class="${f.side === 'achat' ? 'buy' : 'sell'}">${f.side === 'achat' ? 'buy' : 'sell'}</span><span>${tok(f.mint)} <span class="w-row-meta">${esc(short(f.wallet))}</span></span>${f.cited_by && f.cited_by.length ? `<span class="cited">Named on X by ${who(f.cited_by)}</span>` : ''}</li>`;
    const feed = (arr) => (arr && arr.length ? `<ul class="w-feed">${arr.map(line).join('')}</ul>` : '<p>No Pump.fun move yet.</p>');
    const watched = d.watch.map((w) => fold(`${esc(short(w.wallet))} <span class="w-row-meta">${esc(w.why)}</span>`, ago(w.last_move), kv([['Wallet', wal(w.wallet)]]) + feed(byW[w.wallet]), { dot: dot(w.last_move), k: `v${w.wallet}` })).join('');
    const pc = d.paper.closed; const avg = pc.length ? pc.reduce((a, x) => a + (x.gain_copie_pct || 0), 0) / pc.length : null;
    const paper = '<p>When a watched wallet buys, we buy on paper at the price of the moment we see it and sell when it sells. Bets it sells within a minute are skipped: too fast to follow.</p>' +
      kv([['Open', String(d.paper.open.length)], ['Closed', String(pc.length)], ['Skipped (too fast)', String(d.paper.too_fast || 0)], ['Average', avg == null ? 'no closed bet yet' : `${avg.toFixed(1)}%`]]);
    const live = fold('Watched wallets', `${d.watch.length}`, watched, { k: 'lw' }) + fold('Latest moves', `${d.feed.length}`, feed(d.feed), { k: 'lm' }) + fold('Copying them on paper', avg == null ? 'waiting' : `${avg.toFixed(1)}%`, paper, { k: 'lp', vc: avg == null ? '' : cls(avg) });

    const steps = `<ol class="w-steps">${d.pipeline.map((p) => `<li>${fold(`${esc(p.label)}`, `${num(p.n)}${p.of ? ` / ${p.of}` : ''}`, `<p>${esc(p.detail)}</p>`, { k: `s${p.key}` })}</li>`).join('')}</ol>`;

    const funded = d.funded.map((f) => fold(`${tok(f.token)} <span class="w-row-meta">named by ${who(f.influencers)}</span>`, solAbs(f.sol),
      kv([['Creator', wal(f.creator)], ['Sent to', `${f.wallets} wallet${f.wallets > 1 ? 's' : ''} that bought before the tweet`]]), { k: `f${f.token}` })).join('');
    const serial = d.serial.map((c) => fold(`${esc(short(c.creator))}`, `${c.tokens.length} tokens`, `<ul class="w-feed">${c.tokens.map((t) => `<li><span>${tok(t.token)}</span><span></span><span>${who(t.influencers)}</span></li>`).join('')}</ul>`, { k: `c${c.creator}` })).join('');
    const lp = d.lp;
    const lpFold = lp ? fold('The "22 of 22" wallet is a liquidity provider, not a bettor', sol(lp.real_gain),
      '<p>It lends SOL to a trading pool (Meteora), earns a fee each time someone trades against it, then takes its SOL back and sells the tokens it received. Our first count took those withdrawals for winning bets. That was wrong.</p>' +
      kv([['Wallet', wal(lp.wallet)], ['Positions opened', `${lp.positions} in ${lp.days} days`], ['Won / lost', `${lp.won} / ${lp.lost}`], ['Best and worst position', `${sol(lp.best)} · ${sol(lp.worst)}`], ['SOL put in', solAbs(lp.funded)], ['Real gain', sol(lp.real_gain)]]), { k: 'lp', vc: cls(lp.real_gain) }) : '';
    const found = lpFold + fold('Creators who paid wallets that bought before the tweet', `${d.funded.length} tokens`, '<p>The wallet that created the token sent SOL to wallets that then bought it before an account followed on ITHAC named it.</p>' + funded, { k: 'ff' }) +
      fold('Creators behind several named tokens', `${d.serial.length}`, serial, { k: 'fs' });

    const know = [
      ['Influencer calls do worse than Bitcoin', `${d.pre_tweet_avg.week_gap} points at 7 days`, `<p>Over ${num(d.pre_tweet_avg.calls)} "buy" calls, the coin lost ${Math.abs(d.pre_tweet_avg.week)}% on average in 7 days. Bitcoin lost ${Math.abs(d.pre_tweet_avg.week_btc)}% over the same days, so the calls did ${Math.abs(d.pre_tweet_avg.week_gap)} points worse than Bitcoin. After 24 hours: ${d.pre_tweet_avg.day}% against ${d.pre_tweet_avg.day_btc}% for Bitcoin.</p>`],
      ['Most wallets that buy before a tweet are robots', null, '<p>They buy almost everything that moves. We set them aside first.</p>'],
      ['No proven skill among the wallets we kept', d.clean ? `${d.clean.won} of ${d.clean.bets} bets won` : null, d.clean ? `<p>Counting only tokens really bought and fully sold, the ${d.clean.wallets} wallets we kept closed ${d.clean.bets} bets and won ${d.clean.won}. Together they made ${sol(d.clean.sol)}, but their 3 best bets alone made ${sol(d.clean.top3)}: without them the total is negative. Another ${solAbs(d.clean.bags)} is still held in tokens they have not sold.</p>` : ''],
      ['Fast bets cannot be copied', null, '<p>A bet sold within a minute is over before a copier can react. Only bets held for hours can be followed.</p>'],
      ['Public leaderboards are crowded', null, '<p>Wallets ranked on GMGN or Kolscan are copied by thousands of bots. The aim is to find good wallets before they get there.</p>'],
    ].map(([t, v, i], n) => fold(esc(t), v, i, { k: `k${n}` })).join('');

    $('more').innerHTML = fold('Live', `${d.watch.length} wallets`, '<p>The wallets our robot checks every 10 seconds: the ones on top, plus wallets that kept buying tokens just before an influencer named them. Each buy or sell shows here, then is copied on paper.</p>' + live, { k: 'live' }) +
      fold('How the wallets are found', `${d.pipeline.length} steps`, steps, { k: 'how' }) +
      fold('What we found', null, found, { k: 'found' }) +
      fold('What we know', null, know, { k: 'know' });
  }

  function spark(a) {
    const P = a.path; if (!P || P.length < 2) return '';
    const W = 640, H = 120, pad = 8, t0 = P[0][0], t1 = P[P.length - 1][0];
    const ys = P.map((p) => Math.log(Math.max(p[1], 1e-6))), y0 = Math.min(...ys, 0), y1 = Math.max(...ys, 0), dy = (y1 - y0) || 1;
    const X = (t) => pad + (t - t0) / ((t1 - t0) || 1) * (W - 2 * pad), Y = (v) => H - pad - (Math.log(Math.max(v, 1e-6)) - y0) / dy * (H - 2 * pad);
    const line = P.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    const near = (t) => { let b = P[0]; for (const p of P) { if (p[0] <= t) b = p; } return b[1]; };
    const dots = [`<circle cx="${X(a.buy_t)}" cy="${Y(1)}" r="5" fill="#12804f"/>`].concat(a.sells.map((s) => `<circle cx="${X(s.t)}" cy="${Y(s.x_buy || near(s.t))}" r="5" fill="#c2373c"/>`)).join('');
    return `<svg class="p-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price path with buys and sells"><line x1="${pad}" x2="${W - pad}" y1="${Y(1)}" y2="${Y(1)}" stroke="#dde2ea" stroke-dasharray="4 4"/><path d="${line}" fill="none" stroke="#294882" stroke-width="2"/>${dots}</svg><p class="w-row-meta"><span style="color:#12804f">●</span> their buy · <span style="color:#c2373c">●</span> their sells · dashed line = their buy price</p>`;
  }
  async function exits() {
    try {
      const d = await (await fetch(`https://api.ithacapp.com/new/exits.json?t=${Date.now()}`, { cache: 'no-store' })).json();
      const s = d.summary;
      const head = `<p>${s.closed} long bets closed by ${s.wallets} wallets in ${s.days} days: <b>${s.winners} won</b>, ${s.losers} lost. During the bet the price peaked at <b>×${s.median_peak_x}</b> their buy (median). They sold at <b>${s.median_sell_pct_of_peak}%</b> of that peak (median): ${s.sells_before_peak} sales came before the peak, ${s.sells_after_peak} after. ${s.partial_exits} bets were sold in several steps. Six hours after their last sale the price had moved <b>${s.median_after_exit_6h}%</b> (median). ${s.open} bets are still open. Price check: our prices are within ${s.qc_median_pct}% of what the wallets really got (median).</p>`;
      const rows = d.trades.map((a) => fold(`${tok(a.mint)} <span class="w-row-meta">${esc(short(a.wallet))} · held ${a.hold_h} h · peak ×${a.peak_x}${a.open ? ' · still holding' : ''}</span>`, sol(a.sol),
        spark(a) + `<ul class="w-feed">${a.sells.map((x) => `<li><span>${esc(date(x.t))}</span><span class="sell">sell</span><span>${x.share}% of the bag · ×${x.x_buy} their buy · ${x.pct_of_peak}% of the peak · ${x.min_from_peak >= 0 ? `${x.min_from_peak} min after` : `${-x.min_from_peak} min before`} the peak${x.tweet_near && x.tweet_near.length ? ` · named on X by ${who(x.tweet_near)} within 30 min` : ''}</span></li>`).join('')}</ul>`,
        { vc: cls(a.sol), k: `x${a.wallet}${a.mint}` })).join('');
      $('exits').innerHTML = head + rows;
    } catch (e) { $('exits').innerHTML = '<p class="lab-empty">Being recomputed with verified prices.</p>'; }
  }
  async function load() {
    exits();
    const open = new Set([...document.querySelectorAll('details[open]')].map((x) => x.dataset.k));
    try {
      const d = await (await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' })).json();
      META = d.meta || {}; SOLUSD = d.sol_usd || null;
      follow(d); more(d);
      document.querySelectorAll('details').forEach((x) => { if (open.has(x.dataset.k)) x.open = true; });
      $('liveLine').textContent = `Live · ${d.watch.length} wallets watched every 10 seconds · updated ${ago(d.generated)} · no real money`;
    } catch (e) { $('liveLine').textContent = 'Live data unavailable right now'; }
  }
  load(); setInterval(load, 60000);
})();

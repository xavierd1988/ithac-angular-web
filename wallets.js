// Wallet investigation: reads wallets.json (rebuilt on the server every 2 minutes) and draws the page.
// Top: three numbers and the map. Everything else folds (details/summary), nested.
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/wallets.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const short = (a) => a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '';
  const tok = (m) => `<a class="mono" href="https://solscan.io/token/${esc(m)}" target="_blank" rel="noopener noreferrer">${esc(short(m))}</a>`;
  const wal = (w) => `<a class="mono" href="https://solscan.io/account/${esc(w)}" target="_blank" rel="noopener noreferrer">${esc(short(w))}</a>`;
  const who = (list) => (list || []).map((u) => `<a href="https://x.com/${encodeURIComponent(u)}" target="_blank" rel="noopener noreferrer">@${esc(u)}</a>`).join(', ');
  const num = (n) => Number(n).toLocaleString('en-US');
  const sol = (x) => `${x > 0 ? '+' : ''}${Number(x).toFixed(2)} SOL`;
  const cls = (x) => x > 0 ? 'up' : x < 0 ? 'down' : '';
  const ago = (t) => {
    if (!t) return 'not seen yet';
    const s = Date.now() / 1000 - t;
    if (s < 90) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return `${Math.round(s / 86400)} d ago`;
  };
  const date = (t) => new Date(t * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const fold = (title, value, inner, opts = {}) =>
    `<details${opts.open ? ' open' : ''}><summary>${opts.dot ?? ''}<span class="t">${title}</span>${value != null ? `<span class="v ${opts.vc || ''}">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (pairs) => `<dl class="w-kv">${pairs.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;

  function headline(d) {
    const p = d.pipeline.find((x) => x.key === 'profit');
    const s = d.star;
    $('headline').innerHTML = `
      <div class="w-big"><b class="down">${d.pre_tweet_avg.week}%</b><span>average 7 days after an influencer's "buy" call (${num(d.pre_tweet_avg.calls)} calls)</span></div>
      <div class="w-big"><b>${p.n} of ${p.of}</b><span>wallets that keep buying before the calls actually made money</span></div>
      <div class="w-big"><b class="up">${s ? `${s.wins} / ${s.closed}` : '—'}</b><span>bets won by the best wallet found${s ? ` (${sol(s.sol)})` : ''}</span></div>`;
  }

  function map(d) {
    $('map').innerHTML = d.pipeline.map((p) => `
      <li class="w-step"><details><summary><b>${num(p.n)}${p.of ? `<small> / ${p.of}</small>` : ''}</b><span>${esc(p.label)}</span></summary><p>${esc(p.detail)}</p></details></li>`).join('');
  }

  function watch(d) {
    const day = Date.now() / 1000 - 86400;
    const active = d.watch.filter((w) => w.last_move && w.last_move > day).length;
    const byW = {};
    d.feed.forEach((f) => { (byW[f.wallet] = byW[f.wallet] || []).push(f); });
    const line = (f) => `<li><span>${esc(date(f.t))}</span><span class="${f.side === 'achat' ? 'buy' : 'sell'}">${f.side === 'achat' ? 'buy' : 'sell'}</span><span>${tok(f.mint)} <span class="w-who">${esc(f.tag || '')}</span></span>${f.cited_by && f.cited_by.length ? `<span class="cited">Named on X by ${who(f.cited_by)}</span>` : ''}</li>`;
    const wallets = d.watch.map((w) => fold(
      `${esc(w.why)} <span class="w-who mono">${esc(short(w.wallet))}</span>`, ago(w.last_move),
      kv([['Wallet', wal(w.wallet)], ['Last move', w.last_move ? esc(date(w.last_move)) : '—'], ['Pump.fun moves seen', String(w.buys)]]) +
        ((byW[w.wallet] || []).length ? `<ul class="w-feed">${byW[w.wallet].map(line).join('')}</ul>` : '<p>No Pump.fun move since we started watching.</p>'),
      { dot: `<span class="w-dot ${w.last_move && w.last_move > day ? 'on' : ''}"></span>` })).join('');
    const pc = d.paper.closed;
    const pcGain = pc.length ? pc.reduce((a, x) => a + (x.gain_copie_pct || 0), 0) / pc.length : null;
    const paper = `<p>Each time a watched wallet buys a Pump.fun token, we buy it on paper at the price of the moment we see it (one to two minutes later), and sell when it sells. Bets it sells within a minute are skipped: too fast to follow.</p>` +
      kv([['Open', String(d.paper.open.length)], ['Closed', String(pc.length)], ['Skipped, sold within a minute', String(d.paper.too_fast || 0)], ['Average result', pcGain == null ? 'no closed bet yet' : `${pcGain.toFixed(1)}%`]]) +
      (pc.length ? `<ul class="w-feed">${pc.slice().reverse().map((x) => `<li><span>${esc(date(x.t_out))}</span><span class="${x.gain_copie_pct >= 0 ? 'buy' : 'sell'}">${x.gain_copie_pct}%</span><span>${tok(x.mint)} <span class="w-who">${esc(x.tag)}</span></span></li>`).join('')}</ul>` : '');
    $('watch').innerHTML = `<p class="lab-note">${d.watch.length} wallets, checked every minute · ${active} moved in the last 24 hours</p>
      <div class="w-tree">
        ${fold('The wallets', `${d.watch.length}`, wallets)}
        ${fold('Latest Pump.fun moves', `${d.feed.length}`, d.feed.length ? `<ul class="w-feed">${d.feed.map(line).join('')}</ul>` : '<p>Nothing yet. Every buy and sell of the watched wallets shows here within a minute, with the accounts that named the token on X.</p>')}
        ${fold('Copying them on paper', pcGain == null ? 'waiting' : `${pcGain.toFixed(1)}%`, paper, { vc: pcGain == null ? '' : cls(pcGain) })}
      </div>`;
  }

  function findings(d) {
    const s = d.star; let out = '';
    if (s) {
      const longs = s.long.map((b) => fold(`${tok(b.token)} <span class="w-who">held ${b.hours} h</span>`, sol(b.sol),
        kv([['Bought', esc(date(b.bought))], ['Held', `${b.hours} hours`], ['Result', sol(b.sol)], ['Named on X by', b.cited_by.length ? who(b.cited_by) : '—']]), { vc: cls(b.sol) })).join('');
      const longSol = s.long.reduce((a, b) => a + b.sol, 0);
      out += fold('The best wallet: every closed bet won', sol(s.sol),
        kv([['Wallet', wal(s.wallet)], ['Bets closed', `${s.closed}, all won`]]) +
        `<p>It was found because it kept buying tokens before the accounts followed on ITHAC named them. It is now watched live.</p>` +
        fold(`${s.long.length} long bets, held 12 hours to 4 days`, sol(longSol), `<p>These can be followed: arriving a minute or two after it still leaves most of the move.</p>${longs}`, { vc: 'up' }) +
        fold(`${s.quick} quick bets, sold within a minute`, sol(s.quick_sol), '<p>Bought and sold in seconds, the work of a bot. Too fast to copy: by the time we see the buy, it has already sold.</p>', { vc: cls(s.quick_sol) }),
        { vc: 'up' });
    }
    const funded = d.funded.map((f) => fold(`${tok(f.token)} <span class="w-who">named by ${who(f.influencers.slice(0, 4))}</span>`, `${f.sol} SOL`,
      kv([['Creator', wal(f.creator)], ['Sent to', `${f.wallets} wallet${f.wallets > 1 ? 's' : ''} that bought before the tweet`], ['Amount', `${f.sol} SOL`], ['Named on X by', who(f.influencers)]]))).join('');
    out += fold('Token creators who sent SOL to wallets that bought before the tweet', `${d.funded.length} tokens`,
      '<p>For each Pump.fun token named in a tweet, we find the wallet that created it and look at whom it sent SOL to. Here, some of those wallets then bought the token before the tweet.</p>' + funded);
    const serial = d.serial.map((c) => fold(`${wal(c.creator)}`, `${c.tokens.length} tokens`,
      `<ul class="w-feed">${c.tokens.map((t) => `<li><span>${tok(t.token)}</span><span></span><span>${who(t.influencers)}</span></li>`).join('')}</ul>`)).join('');
    out += fold('Creators behind several named tokens', `${d.serial.length} creators`, '<p>The same wallet created more than one of the tokens named by the accounts we follow.</p>' + serial);
    $('findings').innerHTML = out;
  }

  function know(d) {
    const items = [
      ['Copying influencer calls loses money', `${d.pre_tweet_avg.week}% at 7 days`, `<p>Over ${num(d.pre_tweet_avg.calls)} "buy" calls, the coin was ${d.pre_tweet_avg.day}% on average 24 hours later and ${d.pre_tweet_avg.week}% 7 days later. When the tweet comes out, the move has mostly happened.</p>`],
      ['Most wallets that buy before a tweet are robots', null, '<p>They buy almost everything that moves, thousands of times a day, and have nothing to do with the influencer. We set them aside before looking any further.</p>'],
      ['Buying early is not enough', '8 of 80', '<p>Of the 80 wallets that most often bought before a call, only 8 made money once their tokens were sold. Being early does not mean knowing when to sell.</p>'],
      ['Fast bets cannot be copied', null, '<p>A bet bought and sold within a minute is over before a copier can react. Only bets held for hours can be followed.</p>'],
      ['Public leaderboards are crowded', null, '<p>Sites such as GMGN or Kolscan rank winning wallets for everyone. Those wallets are copied by thousands of bots, so the edge is gone. The aim here is to find good wallets before they reach those lists.</p>'],
    ];
    $('know').innerHTML = items.map(([t, v, i]) => fold(esc(t), v, i)).join('');
  }

  async function load() {
    try {
      const r = await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' });
      const d = await r.json();
      headline(d); map(d); watch(d); findings(d); know(d);
      $('liveLine').textContent = `Live · ${d.watch.length} wallets watched · checked ${ago(d.heartbeat)} · no real money`;
    } catch (e) {
      $('liveLine').textContent = 'Live data unavailable right now';
    }
  }
  load();
  setInterval(() => {
    const opened = document.querySelectorAll('details[open]').length;
    if (!opened) load();
  }, 120000);
})();

(() => {
  'use strict';
  const SRC = new URLSearchParams(location.search).get('src') ||
    'https://raw.githubusercontent.com/xavierd1988/ithac-angular-web/stockpick-data/stockpick.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = (n, d = 0) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) + ' $';
  const sgnUsd = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' $';
  const pct = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
  const cls = (n) => (n > 0.0001 ? 'up' : n < -0.0001 ? 'down' : 'flat');
  const ago = (iso) => {
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    if (m < 1) return "à l'instant";
    if (m < 60) return `il y a ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `il y a ${h} h ${String(m % 60).padStart(2, '0')}`;
    return `il y a ${Math.floor(h / 24)} j`;
  };
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' });
  const COLORS = ['#294882', '#1f8a5b', '#8e44ad', '#d35400', '#16a085', '#c0392b', '#2c3e50', '#b7950b', '#2e86c1', '#a04000'];
  const color = (s) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const short = (sym) => sym.replace(/-USD$/, '').split('.')[0].slice(0, 4);
  const WHY = { gone: "n'est plus dans les tendances", falling: 'a baissé depuis le dernier tour', rising: 'monte', flat: 'ne bouge pas', still_falling: 'pas racheté : toujours en baisse', no_cash: 'pas racheté : plus de cash' };

  let data = null;
  let seen = new Set();

  function mood(d) {
    const p = (d.total / d.start_cash - 1) * 100;
    if (p > 2) return '🤑'; if (p > 0.2) return '😄'; if (p > -0.2) return '🐷'; if (p > -2) return '😬'; return '😱';
  }

  function hero(d) {
    const delta = d.total - d.start_cash;
    const n = d.wins + d.losses;
    $('hero').innerHTML = `
      <div class="sp-pig" aria-hidden="true">${mood(d)}</div>
      <div class="sp-total"><small>Valeur du portefeuille</small><b>${usd(d.total)}</b>
        <span class="sp-delta ${cls(delta)}">${delta > 0 ? '▲' : delta < 0 ? '▼' : '●'} ${sgnUsd(delta)} · ${pct(delta / d.start_cash * 100)} depuis le départ</span></div>
      <div class="sp-clock"><small>Prochain tour dans</small><b id="countdown">–:––</b><div class="sp-ring"><i id="ring"></i></div><small>Tour n° ${d.cycles}</small></div>
      <div class="sp-stats">
        <div class="sp-stat"><b>${usd(d.cash)}</b><span>💵 Cash disponible</span></div>
        <div class="sp-stat"><b>${d.holdings.length}</b><span>🧺 Actions dans le panier</span></div>
        <div class="sp-stat"><b class="${cls(d.realized)}">${sgnUsd(d.realized)}</b><span>💰 Déjà encaissé (ventes)</span></div>
        <div class="sp-stat"><b>${n ? Math.round(d.wins / n * 100) + ' %' : '–'}</b><span>🎯 Ventes gagnantes (${d.wins} sur ${n})</span></div>
      </div>`;
    tick();
  }

  function tick() {
    if (!data || !data.updated) return;
    const next = Date.parse(data.updated) + 10 * 60000;
    const left = Math.max(0, next - Date.now());
    const el = $('countdown'), ring = $('ring');
    if (!el) return;
    el.textContent = left > 0 ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : 'en cours…';
    ring.style.width = `${100 - left / 6000}%`;
  }

  function curve(d) {
    const pts = d.curve || [];
    $('curveSub').textContent = pts.length ? `depuis le ${new Date(d.started).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} · départ ${usd(d.start_cash)}` : '';
    if (pts.length < 2) return;
    const W = 900, H = 190, P = 6;
    const vals = pts.map((p) => p[1]).concat([d.start_cash]);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 50) { lo -= 25; hi += 25; }
    const x = (i) => P + (i / (pts.length - 1)) * (W - 2 * P);
    const y = (v) => H - 18 - ((v - lo) / (hi - lo)) * (H - 36);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    const last = pts[pts.length - 1][1];
    const c = last >= d.start_cash ? 'var(--up)' : 'var(--down)';
    const area = `${line}L${x(pts.length - 1)},${H - 18}L${x(0)},${H - 18}Z`;
    $('curve').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Valeur du portefeuille au fil des tours">
      <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${last >= d.start_cash ? '#1f8a5b' : '#c0392b'}" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <line class="base" x1="0" x2="${W}" y1="${y(d.start_cash)}" y2="${y(d.start_cash)}"/>
      <path d="${area}" fill="url(#g)"/>
      <path d="${line}" fill="none" stroke="${c}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      <circle cx="${x(pts.length - 1)}" cy="${y(last)}" r="5" fill="${c}"/>
      <text class="lbl" x="${W - 4}" y="${Math.max(12, y(d.start_cash) - 5)}" text-anchor="end">départ ${usd(d.start_cash)}</text>
    </svg>`;
  }

  function basket(d) {
    const h = d.holdings;
    $('basketSub').textContent = h.length ? `${h.length} lignes de ${usd(d.stake)} · ${d.mentions} titres repérés dans ${d.titles} tendances au dernier tour` : '';
    if (!h.length) { $('basket').innerHTML = '<p class="sp-empty">Panier vide pour l\'instant : aucune action dans les tendances.</p>'; return; }
    const now = new Set(h.map((x) => x.symbol));
    $('basket').innerHTML = h.map((x) => {
      const hit = x.hits[0] || {};
      const more = x.hits.length > 1 ? ` (+${x.hits.length - 1} autre${x.hits.length > 2 ? 's' : ''} liste${x.hits.length > 2 ? 's' : ''})` : '';
      const badges = [
        x.hits.length >= 3 ? '<span class="sp-badge hot">🔥 partout</span>' : '',
        x.market_open ? '' : '<span class="sp-badge">🌙 bourse fermée</span>',
        x.type === 'CRYPTOCURRENCY' ? '<span class="sp-badge">🪙 crypto</span>' : x.type === 'ETF' ? '<span class="sp-badge">📦 ETF</span>' : '',
        x.rounds ? `<span class="sp-badge">🔁 gardée ${x.rounds} tour${x.rounds > 1 ? 's' : ''}</span>` : '<span class="sp-badge">🆕 nouvelle</span>',
      ].join('');
      return `<article class="sp-item${seen.size && !seen.has(x.symbol) ? ' new' : ''}">
        <div class="sp-row"><span class="sp-bubble" style="background:${color(x.symbol)}">${esc(short(x.symbol))}</span>
          <span class="sp-name"><b title="${esc(x.name)}">${esc(x.name)}</b><span>${esc(x.symbol)} · ${esc(x.exchange)} · acheté ${ago(x.bought_at)}</span></span>
          <span class="sp-pct ${cls(x.pct)}">${x.pct > 0 ? '▲' : x.pct < 0 ? '▼' : ''} ${pct(x.pct)}</span></div>
        <p class="sp-why">Pourquoi ? <q>${esc(hit.title)}</q><span>${esc(hit.section)} · ${esc(hit.area)}${more}</span></p>
        <div class="sp-badges">${badges}</div>
      </article>`;
    }).join('');
    seen = now;
  }

  function feed(d) {
    const rows = (d.moves || []).filter((e) => e.kind !== 'wait').slice(0, 80).map((e) => {
      let ico, txt, v = '';
      if (e.kind === 'buy') { ico = '🛒'; txt = `<b>Achat</b> ${esc(e.name)} <span>« ${esc(e.why)} » · ${esc(e.where)}</span>`; }
      else if (e.kind === 'sell') {
        ico = e.pnl >= 0 ? '💰' : '💸';
        txt = `<b>Vendu</b> ${esc(e.name)} <span>${esc(WHY[e.why] || e.why)} · gardé ${e.held_min} min</span>`;
        v = `<span class="v ${cls(e.pnl)}">${sgnUsd(e.pnl)}</span>`;
      } else { ico = '⏸️'; txt = `${esc(e.name)} <span>${esc(WHY[e.why] || e.why)}</span>`; }
      return `<li><span class="e" aria-hidden="true">${ico}</span><span class="t">${txt}<span>${hhmm(e.t)} (New York)</span></span>${v}</li>`;
    });
    $('feed').innerHTML = rows.join('') || '<li class="sp-empty">Rien encore.</li>';
  }

  function podium(d) {
    const r = d.rubrics || [];
    if (!r.length) return;
    const medal = ['🥇', '🥈', '🥉'];
    $('podium').innerHTML = `<ol>${r.map((x, i) => `<li><span class="m">${medal[i] || '·'}</span><span class="r">${esc(x.rubric)}<span>${x.trades} vente${x.trades > 1 ? 's' : ''}, ${x.wins} gagnante${x.wins > 1 ? 's' : ''}</span></span><span class="v ${cls(x.pnl)}">${sgnUsd(x.pnl)}</span></li>`).join('')}</ol>`;
  }

  async function load() {
    try {
      const res = await fetch(`${SRC}${SRC.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
      hero(data); curve(data); basket(data); feed(data); podium(data);
    } catch (e) {
      if (!data) $('hero').innerHTML = '<p class="sp-empty">Le robot prépare son premier tour. Reviens dans quelques minutes ☕</p>';
    }
  }

  load();
  setInterval(load, 60000);
  setInterval(tick, 1000);
})();

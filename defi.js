// Labo DeFi : lit defi.json (reconstruit sur le serveur toutes les 30 minutes). Pour apprendre seulement.
(() => {
  'use strict';
  const SRC = 'https://api.ithacapp.com/new/defi.json';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const big = (x) => { if (x == null) return '—'; const a = Math.abs(x); return a >= 1e9 ? `${(x / 1e9).toFixed(1).replace('.', ',')} Md$` : a >= 1e6 ? `${(x / 1e6).toFixed(a >= 1e8 ? 0 : 1).replace('.', ',')} M$` : a >= 1e3 ? `${Math.round(x / 1e3)} k$` : `${Math.round(x)} $`; };
  const signed = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${big(Math.abs(x))}`;
  const pct = (x, d = 1) => x == null ? '—' : `${x > 0 ? '+' : ''}${Number(x).toFixed(d).replace('.', ',')} %`;
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'down' : '');
  const ago = (t) => { const s = Date.now() / 1000 - t; return s < 90 ? "à l'instant" : s < 3600 ? `il y a ${Math.round(s / 60)} min` : `il y a ${Math.round(s / 3600)} h`; };
  const held = (t) => { const s = Date.now() / 1000 - t; return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} j`; };
  const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const fold = (title, value, inner, o = {}) => `<details data-k="${esc(o.k || '')}"><summary><span class="t">${title}</span>${value != null ? `<span class="v">${value}</span>` : ''}</summary><div class="in">${inner}</div></details>`;
  const kv = (rows) => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const CAT = { 'Dexs': 'Échange', 'Lending': 'Prêt', 'Liquid Staking': 'Staking', 'Staking Pool': 'Staking', 'Restaking': 'Staking', 'Derivatives': 'Produits dérivés', 'Yield': 'Rendement', 'Yield Aggregator': 'Rendement', 'RWA': 'Actifs réels', 'Basis Trading': 'Rendement', 'Oracle': 'Données', 'Privacy': 'Confidentialité', 'Developer Tools': 'Outils', 'Indexes': 'Paniers', 'DEX Aggregator': 'Échange', 'Decentralized AI': 'IA', 'Cross Chain Bridge': 'Ponts' };
  const cat = (c) => CAT[c] || c;
  const WORDS = { pays: { g: 'Reverse : oui', y: 'Reverse : un peu', r: 'Reverse : non', n: 'Reverse : ?' },
    grows: { g: 'Ventes en hausse', y: 'Ventes stables', r: 'Ventes en baisse', n: 'Ventes : ?' },
    dilution: { g: 'Peu de nouveaux tokens', y: 'Nouveaux tokens : moyen', r: 'Beaucoup de nouveaux tokens', n: 'Nouveaux tokens : ?' } };
  const pills = (l) => `<span class="pills">${['pays', 'grows', 'dilution'].map((k) => `<span class="pill p-${l[k]}">${WORDS[k][l[k]]}</span>`).join('')}</span>`;
  const tag = (side) => `<span class="tag ${side}">${side === 'long' ? 'hausse ↑' : 'baisse ↓'}</span>`;
  let D = null, FILTER = 'Tous', FR = {};

  function reading(p) {
    const out = [];
    if (p.hold_y > 0) out.push(`Chaque année, environ ${big(p.hold_y)} reviennent à ceux qui ont le token : ${p.hold_yield.toFixed(1).replace('.', ',')} % de sa valeur.`);
    else if (p.rev_y > 0) out.push(`Le projet gagne environ ${big(p.rev_y)} par an, mais ne reverse rien à ceux qui ont le token.`);
    else out.push("Le projet n'a pas de revenu enregistré.");
    if (p.rev_growth != null) out.push(p.rev_growth >= 10 ? `Ses ventes ont monté de ${Math.round(p.rev_growth)} % ce mois-ci.` : p.rev_growth <= -10 ? `Ses ventes ont baissé de ${Math.round(Math.abs(p.rev_growth))} % ce mois-ci.` : 'Ses ventes sont stables ce mois-ci.');
    if (p.circ_pct != null) out.push(p.circ_pct >= 80 ? 'Presque tous ses tokens existent déjà.' : `${Math.round(100 - p.circ_pct)} % de ses tokens n'existent pas encore et arriveront plus tard.`);
    if (p.positions.length) out.push(`Parmi les meilleurs traders, ${p.top_long} parient sur la hausse et ${p.top_short} sur la baisse.`);
    return `<p class="read">${out.join(' ')}</p>`;
  }
  function project(p) {
    const links = [p.llama ? `<a href="https://defillama.com/protocol/${esc(p.llama)}" target="_blank" rel="noopener noreferrer">DefiLlama</a>` : '', `<a href="https://www.coingecko.com/fr/pi%C3%A8ces/${esc(p.gecko)}" target="_blank" rel="noopener noreferrer">CoinGecko</a>`, p.hl ? `<a href="https://app.hyperliquid.xyz/trade/${esc(p.hl)}" target="_blank" rel="noopener noreferrer">Hyperliquid</a>` : ''].filter(Boolean).join(' · ');
    const rows = p.positions.map((x) => `<tr><td><a class="mono" href="https://hypurrscan.io/address/${esc(x.addr)}" target="_blank" rel="noopener noreferrer">${esc(short(x.addr))}</a></td><td>${tag(x.side)}</td><td>${big(x.usd)}</td><td>×${esc(x.lev)}</td><td class="${cls(x.upnl)}">${signed(x.upnl)}</td><td>${held(x.since)}+</td></tr>`).join('');
    const nums = kv([
      ['Valeur du token', `${big(p.mcap)} aujourd'hui · ${big(p.fdv)} quand tous les tokens existeront`],
      ['Prix', `<span class="${cls(p.ch7)}">${pct(p.ch7)}</span> en 7 jours · <span class="${cls(p.ch30)}">${pct(p.ch30)}</span> en 30 jours`],
      ['Frais payés par les clients', `${big(p.fees_y)} par an`],
      ['Gardé par le projet', `${big(p.rev_y)} par an`],
      ['Reversé aux détenteurs', `${big(p.hold_y)} par an`],
      ['Argent déposé dans le projet', `${big(p.tvl)} · <span class="${cls(p.tvl_ch30)}">${pct(p.tvl_ch30)}</span> en 30 jours`],
      ['Blockchains', esc(p.chains.join(', ')) + (p.n_chains > p.chains.length ? ` et ${p.n_chains - p.chains.length} autres` : '')],
      ['Sources', links]]);
    const tr = rows ? fold('Les paris des meilleurs traders', `${p.top_long} hausse · ${p.top_short} baisse`, `<table class="pos"><thead><tr><th>Trader</th><th>Pari</th><th>Montant</th><th>Levier</th><th>Gain actuel</th><th>Vu depuis</th></tr></thead><tbody>${rows}</tbody></table>`, { k: `t${p.gecko}` }) : '';
    return fold(`<b>${esc(p.symbol)}</b> <span class="meta">${esc(p.name)} · ${esc(cat(p.category))} · ${big(p.mcap)}</span>`, pills(p.lights),
      `<p class="what"><b>Le projet :</b> ${esc(FR[p.gecko] || 'description à venir.')}</p>` + reading(p) + tr + fold('Voir les chiffres', null, nums, { k: `n${p.gecko}` }), { k: `p${p.gecko}` });
  }
  function list() {
    const s = $('sort').value;
    const key = { hold: (p) => -p.hold_yield * 1e12 - p.rev_y, grow: (p) => -(p.rev_growth ?? -1e9), traders: (p) => -(p.top_long + p.top_short) * 1e12 - p.mcap, size: (p) => -p.mcap }[s];
    const ps = D.projects.filter((p) => FILTER === 'Tous' || cat(p.category) === FILTER).sort((a, b) => key(a) - key(b));
    const keep = new Set([...document.querySelectorAll('#list details[open]')].map((x) => x.dataset.k));
    $('list').innerHTML = ps.map(project).join('') || '<p class="m-empty">Aucun projet dans ce groupe.</p>';
    document.querySelectorAll('#list details').forEach((x) => { if (keep.has(x.dataset.k)) x.open = true; });
  }
  function render(d) {
    D = d; const s = d.summary;
    $('big').innerHTML = `
      <div><b>${s.n}</b><span>projets DeFi suivis, de 20 à 500 M$, sur toutes les blockchains</span></div>
      <div><b>${s.paying5}</b><span>reversent beaucoup (vert) · ${s.paying - s.paying5} un peu · ${s.n - s.paying} rien</span></div>
      <div><b>${s.growing}</b><span>ont des ventes en hausse ce mois-ci</span></div>`;
    const c = {}; d.projects.forEach((p) => { const k = cat(p.category); c[k] = (c[k] || 0) + 1; });
    const cats = [['Tous', s.n], ...Object.entries(c).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])];
    $('cats').innerHTML = cats.map(([k, n]) => `<button type="button" data-c="${esc(k)}" aria-pressed="${k === FILTER}">${esc(k)} ${n}</button>`).join('');
    list();
    $('more').innerHTML = fold("Comment c'est calculé", null, `<p>Toutes les 30 minutes, on prend les projets DeFi de DefiLlama dont le token vaut entre 20 et 500 millions de dollars sur CoinGecko. Les memecoins, les bourses, les blockchains et les ponts sont exclus.</p>
      <p><b>Reverse :</b> vert si ce qui revient aux détenteurs (rachats de tokens, récompenses) dépasse 5 % de la valeur du token par an, jaune entre 0 et 5 %, rouge si rien.</p>
      <p><b>Ventes :</b> les revenus des 30 derniers jours comparés aux 30 d'avant. Vert au-dessus de +10 %, rouge en dessous de −10 %.</p>
      <p><b>Nouveaux tokens :</b> la part des tokens qui existent déjà. Vert à partir de 80 %, rouge en dessous de 50 %.</p>
      <p><b>Meilleurs traders :</b> les 60 comptes d'Hyperliquid qui ont le plus gagné ce mois-ci, sans les robots ultra-rapides. Leurs paris sont publics.</p>`, { k: 'how' });
  }
  async function load() {
    try {
      if (!Object.keys(FR).length) { try { FR = await (await fetch('./defi_fr.json?v=20261129-d3')).json(); } catch (e) { FR = {}; } }
      const d = await (await fetch(`${SRC}?t=${Date.now()}`, { cache: 'no-store' })).json();
      const keepMore = [...document.querySelectorAll('#more details[open]')].map((x) => x.dataset.k);
      render(d);
      document.querySelectorAll('#more details').forEach((x) => { if (keepMore.includes(x.dataset.k)) x.open = true; });
      $('live').textContent = `En direct · mis à jour ${ago(d.generated)} · pour apprendre seulement`;
    } catch (e) { $('live').textContent = 'Données indisponibles pour le moment'; }
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'sort' && D) list(); });
  document.addEventListener('click', (e) => { const b = e.target.closest('#cats button'); if (b && D) { FILTER = b.dataset.c; document.querySelectorAll('#cats button').forEach((x) => x.setAttribute('aria-pressed', x === b)); list(); } });
  load(); setInterval(load, 120000);
})();

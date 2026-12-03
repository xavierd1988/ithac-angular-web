/* Public JSON comes from ITHAC's existing Hetzner export, never from browser API keys. */
(() => {
  'use strict';
  const M = window.ITHACMarketMovers;
  const roster = Array.isArray(window.ITHAC_MARKET_PEOPLE) ? window.ITHAC_MARKET_PEOPLE : [];
  const list = document.getElementById('mmList');
  const status = document.getElementById('mmStatus');
  const results = document.getElementById('mmResults');
  const search = document.getElementById('mmSearch');
  const state = { people: roster.map(M.fallbackPerson), sort: 'google', query: '', generatedAt: null, open: new Set() };
  const e = M.esc;
  const date = value => {
    if (!value || !Number.isFinite(Date.parse(value))) return 'indisponible';
    return new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  };
  function chips(values, pending = 0, empty = true) {
    const seen = new Set();
    const selected = (Array.isArray(values) ? values : []).filter(value => {
      if (!value || !M.markets[value.category]) return false;
      const key = `${value.category}:${value.asset || ''}`;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    return selected.map(value => {
      const meta = M.markets[value.category];
      return `<span class="mm-chip"><span aria-hidden="true">${meta.icon}</span><span>${meta.label}${value.asset ? ` · ${e(value.asset)}` : ''}</span></span>`;
    }).join('') + (pending > 0 ? '<span class="mm-pending">Analyse en attente</span>' : '')
      + (!selected.length && !pending && empty ? '<span class="mm-market-empty">Aucun marché identifié</span>' : '');
  }
  function personMarkets(person) {
    if (!['complete', 'partial'].includes(person.tweetStatus) || !Number.isFinite(person.tweetCount)) {
      return '<span class="mm-market-empty">Marchés indisponibles</span>';
    }
    if (person.tweetCount === 0) return `<span class="mm-market-empty">${person.tweetStatus === 'complete' ? 'Aucune publication' : 'Aucune publication observée'}</span>`;
    return chips(person.markets, person.analysisPending);
  }
  function tweetMarkup(tweet, person) {
    const original = M.tweetUrl(tweet, person);
    const validDate = Number.isFinite(Date.parse(tweet.at));
    return `<li class="mm-tweet"><div class="mm-tweet-head">${validDate ? `<time datetime="${e(new Date(tweet.at).toISOString())}">${e(date(tweet.at))}</time>` : '<span>Date indisponible</span>'}
      ${original ? `<a href="${e(original)}" target="_blank" rel="noopener noreferrer">Voir sur X</a>` : '<span>Lien indisponible</span>'}</div>
      <p class="mm-tweet-text">${e(tweet.text)}</p><div class="mm-markets">${chips(tweet.markets, tweet.analysisStatus === 'ok' ? 0 : 1)}</div></li>`;
  }
  function detailMarkup(person) {
    const tweets = Array.isArray(person.tweets) ? person.tweets : [];
    const verified = person.xStatus === 'verified' && /^[A-Za-z0-9_]{1,15}$/.test(person.xHandle || '');
    const truthNote = person.id === 'donald-trump' || person.xHandle?.toLowerCase() === 'realdonaldtrump'
      ? '<p class="mm-detail-note">Donald Trump : ce compteur couvre X uniquement. Truth Social n’est pas inclus.</p>' : '';
    const coverage = person.tweetStatus === 'partial' ? 'Collecte incomplète : le nombre affiché est un minimum.'
      : person.tweetStatus === 'stale' ? 'La collecte doit être actualisée avant de comparer ce compte.'
      : person.tweetStatus === 'complete' ? 'Le compteur inclut toutes les publications de la période en base.'
      : person.xStatus !== 'verified' ? 'Compte X non vérifié. Cette personnalité reste dans le classement Google.'
      : 'La collecte de ce compte est indisponible.';
    return `<div class="mm-detail"><div class="mm-detail-meta">${verified ? `<a href="https://x.com/${e(person.xHandle)}" target="_blank" rel="noopener noreferrer">@${e(person.xHandle)} sur X</a>` : ''}<p>X : ${e(date(person.tweetUpdatedAt))}</p><p>Google : ${e(date(person.googleUpdatedAt))}</p></div>
      ${truthNote}<p class="mm-detail-note">${coverage}${tweets.length ? ` Les ${tweets.length} derniers tweets disponibles sont affichés ci-dessous.` : ''}</p>
      ${tweets.length ? `<ol class="mm-tweets">${tweets.map(tweet => tweetMarkup(tweet, person)).join('')}</ol>` : `<p class="mm-detail-note">${person.tweetStatus === 'complete' && person.tweetCount === 0 ? 'Aucun tweet sur X pendant ces 7 jours.' : 'Aucun tweet disponible à afficher.'}</p>`}</div>`;
  }
  function render() {
    const ranked = M.ranked(state.people, state.sort);
    const query = state.query.trim().toLocaleLowerCase('fr').replace(/^@/, '');
    const visible = ranked.filter(person => `${person.name} ${person.xHandle || ''}`.toLocaleLowerCase('fr').includes(query));
    list.innerHTML = visible.length ? visible.map(person => {
      const tweets = M.tweetMetric(person), google = M.googleMetric(person);
      const xLabel = person.xStatus === 'verified' && person.xHandle ? `@${person.xHandle}` : 'Compte X non vérifié';
      return `<details class="mm-person" data-person="${e(person.id)}"${state.open.has(person.id) ? ' open' : ''}><summary class="mm-summary">
        <span class="mm-rank">${person.rank === null ? '<span aria-hidden="true">—</span><span class="visually-hidden">Rang indisponible</span>' : person.rank}</span><span class="mm-name"><strong>${e(person.name)}</strong><small>${e(xLabel)}${person.xHandle?.toLowerCase() === 'realdonaldtrump' ? ' · X uniquement' : ''}</small></span>
        <span class="mm-metric"><b>${e(tweets.value)}</b><small>${e(tweets.label)}</small></span>
        <span class="mm-metric mm-google"><b>${e(google.value)}</b><small>${e(google.label)}</small></span>
        <span class="mm-markets">${personMarkets(person)}</span></summary>${detailMarkup(person)}</details>`;
    }).join('') : '<p class="mm-empty">Aucune personnalité ne correspond à cette recherche.</p>';
    for (const detail of list.querySelectorAll('details')) detail.addEventListener('toggle', () => {
      if (detail.open) state.open.add(detail.dataset.person); else state.open.delete(detail.dataset.person);
    });
    const measured = ranked.filter(person => M.metric(person, state.sort) !== null).length;
    results.textContent = `${visible.length} personnalité${visible.length > 1 ? 's' : ''} sur ${state.people.length} · ${measured} mesure${measured > 1 ? 's' : ''} disponible${measured > 1 ? 's' : ''} pour le tri ${state.sort === 'tweets' ? 'Tweets' : 'Google Trends'}. Valeurs indisponibles en fin de classement.`;
  }
  for (const button of document.querySelectorAll('[data-mm-sort]')) button.addEventListener('click', () => {
    state.sort = button.dataset.mmSort;
    document.querySelectorAll('[data-mm-sort]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    render();
  });
  search.addEventListener('input', () => { state.query = search.value; render(); });
  async function load() {
    render();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch('https://api.ithacapp.com/new/market-movers.json', { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('export-unavailable');
      const body = await response.json();
      if (body.version !== 1 || !Array.isArray(body.people) || !body.people.length || !body.generatedAt) throw new Error('invalid-export');
      state.people = M.applyFreshness(roster.length ? M.mergeRoster(roster, body.people) : body.people, body);
      state.generatedAt = body.generatedAt;
      const updated = date(body.generatedAt);
      const google = body.google || {};
      const coverage = M.googleCoverage(state.people, google);
      const measured = coverage.measured;
      const comparison = coverage.unavailable ? ' Google Trends indisponible.'
        : coverage.partial ? ` Google : comparaison partielle, ${measured}/${state.people.length} personnalités mesurées.`
        : ` Google : ${measured}/${state.people.length} personnalités mesurées.`;
      const method = document.getElementById('mmGoogleMethod');
      if (coverage.unavailable) method.textContent = 'Google Trends est actuellement indisponible : aucune comparaison valide n’est publiée. Les tirets ne sont pas des zéros. Le classement nécessite une référence commune mesurable pour relier les groupes et rendre les indices comparables.';
      else if (coverage.partial) method.textContent = `Google Trends : comparaison partielle (${measured}/${state.people.length} personnalités). Les indices sont comparables entre les personnes mesurées grâce à une référence commune mesurable. L’indice 100 correspond au nom le plus recherché parmi les personnes mesurées, et ne prouve pas qu’il arrive en tête des 101. « — » indique une donnée indisponible. Un indice nul ne signifie pas nécessairement aucune recherche.`;
      else method.textContent = 'Google Trends : intérêt des recherches sur les noms, dans le monde sur 7 jours. L’indice relatif atteint 100 pour la personnalité la plus recherchée de cet univers. Les groupes sont reliés par une référence commune mesurable. Un indice nul signifie un intérêt non mesurable à cette échelle, pas nécessairement aucune recherche.';
      const period = body.window?.start && body.window?.end ? ` · X : du ${date(body.window.start)} au ${date(body.window.end)}` : '';
      const googleDate = google.updatedAt ? ` Relevé Google du ${date(google.updatedAt)}.` : '';
      const cadence = google.provider === 'serpapi' ? ' Actualisation Google tous les quatre jours avec l’offre gratuite.' : '';
      const refreshNote = google.servingCached && google.refreshStatus === 'unavailable' ? ' Actualisation Google en attente ; dernier relevé conservé.' : '';
      status.textContent = `Données actualisées le ${updated}${period}. Les collectes incomplètes et données indisponibles sont signalées.${comparison}${googleDate}${cadence}${refreshNote}`;
      const stale = Date.now() - Date.parse(body.generatedAt) > 24 * 3600000;
      if (stale) { status.textContent += ' Cet export date de plus de 24 heures.'; status.classList.add('mm-unavailable'); }
      document.getElementById('mmDates').textContent = `Export : ${updated}. Google Trends : ${date(google.updatedAt)}.${google.periodStart && google.periodEnd ? ` Période Google : du ${date(google.periodStart)} au ${date(google.periodEnd)}.` : ''} Les périodes peuvent être décalées selon la mise à jour de chaque source. Les dates de chaque mesure figurent dans le détail de la personnalité.`;
      render();
    } catch (_) {
      status.textContent = 'Les données sont momentanément indisponibles. Les 101 personnalités restent consultables ; les tirets ne sont pas des zéros.';
      status.classList.add('mm-unavailable');
      if (!state.people.length) list.innerHTML = '<p class="mm-empty">Le catalogue des personnalités est momentanément indisponible.</p>';
    } finally { clearTimeout(timer); list.setAttribute('aria-busy', 'false'); }
  }
  load();
})();

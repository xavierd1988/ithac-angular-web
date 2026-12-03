/* Shared navigation only. Data collectors and page readers retain their own contracts. */
(() => {
  'use strict';
  const body = document.body;
  if (!body || document.getElementById('suite-navigation')) return;
  body.classList.add('suite-page');
  const file = location.pathname.split('/').pop() || 'index.html';
  const inferred = { 'index.html': 'overview', 'crypto.html': 'crypto', 'market-movers.html': 'market-movers', 'wallets.html': 'wallets', 'status.html': 'system', 'garage.html': 'system' };
  const current = body.dataset.page || inferred[file] || 'overview';
  body.dataset.page = current;
  const icons = {
    overview: '<path d="M13.5 2.5 4.5 13h6l-1 8.5L19.5 10h-6l.5-7.5Z"/>',
    'market-movers': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
    wallets: '<path d="M4 7V5a2 2 0 012-2h12M4 7h15a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2z"/><path d="M17 12h4v5h-4a2.5 2.5 0 010-5z"/>',
    crypto: '<circle cx="12" cy="12" r="9"/><path d="M9 6.8v10.4m2-12v1.6m2-1.6v1.6m-2 10.4v1.6m2-1.6v1.6M9 7.5h4a2.3 2.3 0 0 1 0 4.5H9m0 0h4.5a2.5 2.5 0 0 1 0 5H9"/>',
    system: '<path d="m9.5 3-.6 2.1-2 .9L5 5.1 3.1 8.4l1.6 1.5-.2 2.2L3 13.6 5 17l2-.8 1.9 1 .6 2.1h4l.6-2.1 2-1 2 .8 1.9-3.4-1.6-1.5.2-2.2 1.5-1.5L18 5.1 16 6l-1.9-.9L13.5 3Z"/><circle cx="11.5" cy="11.2" r="3"/>'
  };
  const svg = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
  const links = [
    ['overview', 'Overview', './index.html'], ['market-movers', 'Market Movers', './market-movers.html'],
    ['wallets', 'Wallets', './wallets.html'], ['crypto', 'Crypto', './crypto.html'], ['system', 'System', './status.html']
  ];
  const linkMarkup = links.map(([key, label, href]) => `<a class="suite-nav-link${current === key ? ' is-current' : ''}" href="${href}" aria-label="${label}" title="${label}"${current === key ? ' aria-current="page"' : ''}>${svg(key)}<span>${label}</span></a>`).join('');
  const fragment = document.createDocumentFragment();
  const skip = document.createElement('a');
  skip.className = 'suite-skip';
  skip.textContent = 'Skip to content';
  function updateSkip() {
    const main = location.hash.startsWith('#garage') ? document.getElementById('garageView') : document.querySelector('main');
    if (main) {
      if (!main.id) main.id = 'suite-content-root';
      if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
      skip.href = '#' + main.id;
    }
  }
  updateSkip();
  fragment.append(skip);
  const rail = document.createElement('aside');
  rail.className = 'suite-rail';
  rail.innerHTML = `<a class="suite-brand" href="./index.html" aria-label="ITHAC overview"><img src="./ithac-app-icon.svg?v=20261203-mark3" alt="" width="48" height="48"><span>ITHAC</span></a><p class="suite-nav-caption">Workspace</p><nav id="suite-navigation" class="suite-primary-nav" aria-label="Main navigation">${linkMarkup}</nav><div class="suite-rail-bottom"><a class="suite-garage-link" href="./garage.html#garage">Garage</a></div>`;
  fragment.append(rail);
  const mobile = document.createElement('header');
  mobile.className = 'suite-mobile-header';
  mobile.innerHTML = '<a class="suite-brand" href="./index.html" aria-label="ITHAC overview"><img src="./ithac-app-icon.svg?v=20261203-mark3" alt="" width="34" height="34"><span>ITHAC</span></a><a class="suite-mobile-garage" href="./garage.html#garage">Garage</a>';
  fragment.append(mobile);
  body.prepend(fragment);
  window.addEventListener('hashchange', updateSkip);
})();

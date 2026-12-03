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
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    'market-movers': '<path d="M3 17l5-6 4 3 8-10M15 4h5v5M4 21h16"/>',
    wallets: '<path d="M4 7V5a2 2 0 012-2h12M4 7h15a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V9a2 2 0 012-2z"/><path d="M17 12h4v5h-4a2.5 2.5 0 010-5z"/>',
    crypto: '<path d="M4 19V9m5 10V5m5 14v-7m5 7V3M2 21h20"/>',
    system: '<path d="M3 12h4l3-7 4 14 3-7h4"/>'
  };
  const svg = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
  const links = [
    ['overview', 'Overview', './index.html'], ['market-movers', 'Market Movers', './market-movers.html'],
    ['wallets', 'Wallets', './wallets.html'], ['crypto', 'Crypto', './crypto.html'], ['system', 'System', './status.html']
  ];
  const linkMarkup = links.map(([key, label, href]) => `<a class="suite-nav-link${current === key ? ' is-current' : ''}" href="${href}"${current === key ? ' aria-current="page"' : ''}>${svg(key)}<span>${label}</span></a>`).join('');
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
  rail.innerHTML = `<a class="suite-brand" href="./index.html" aria-label="ITHAC overview"><img src="./ithac-cross.svg" alt="" width="38" height="38"><span>ITHAC<small>Independent perspective</small></span></a><p class="suite-nav-caption">Workspace</p><nav id="suite-navigation" class="suite-primary-nav" aria-label="Main navigation">${linkMarkup}</nav><div class="suite-rail-bottom"><a class="suite-garage-link" href="./garage.html#garage">Open Garage</a><span class="suite-rail-note">Signals. Context. Evidence.</span></div>`;
  fragment.append(rail);
  const mobile = document.createElement('header');
  mobile.className = 'suite-mobile-header';
  mobile.innerHTML = '<a class="suite-brand" href="./index.html" aria-label="ITHAC overview"><img src="./ithac-cross.svg" alt="" width="27" height="27"><span>ITHAC</span></a><a class="suite-mobile-garage" href="./garage.html#garage">Garage</a>';
  fragment.append(mobile);
  body.prepend(fragment);
  window.addEventListener('hashchange', updateSkip);
})();

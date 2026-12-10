/* m0xplaylitz v2.3.7 — page-scoped Home stats and playlist editorial typography. */
(() => {
  'use strict';
  const body = document.body;
  const nav = [...document.querySelectorAll('.app-nav-item')];
  let activePage = 'home';
  const setPage = page => {
    activePage = page;
    body.dataset.page = page;
    nav.forEach(button => {
      const active = button.dataset.page === page;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const toolbar = document.querySelector('.toolbar');
    const feature = document.querySelector('.feature');
    const heading = document.querySelector('.section-heading');
    const list = document.getElementById('trackList');
    const stats = document.getElementById('mostPlayed236');
    if (toolbar) toolbar.hidden = page === 'home' || page === 'settings';
    if (feature) feature.hidden = page !== 'home';
    if (heading) heading.hidden = page === 'home' || page === 'settings';
    if (list) list.hidden = page === 'home' || page === 'settings';
    if (stats) stats.hidden = page !== 'home';
    if (page === 'search') {
      const input = document.getElementById('searchInput');
      if (input) { input.placeholder = 'Search songs, artists, albums…'; input.focus({ preventScroll: true }); }
      if (typeof view !== 'undefined') { view = 'all'; if (typeof selectedPlaylist !== 'undefined') selectedPlaylist = null; if (typeof render === 'function') render(); }
    }
    if (page === 'library') {
      const input = document.getElementById('searchInput');
      if (input) input.value = '';
      if (typeof view !== 'undefined') { view = 'all'; if (typeof selectedPlaylist !== 'undefined') selectedPlaylist = null; if (typeof render === 'function') render(); }
    }
    if (page === 'settings') {
      const target = document.querySelector('.crossfade-card') || document.querySelector('.side-column');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (page === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  nav.forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
  const search = document.getElementById('searchInput');
  if (search) search.addEventListener('input', () => {
    if (activePage !== 'search' && search.value.trim()) setPage('search');
  });
  // The Most Played module is a Home-only feature; re-assert after each legacy render.
  const originalRender = window.render;
  if (typeof originalRender === 'function') {
    window.render = function (...args) {
      const result = originalRender.apply(this, args);
      const stats = document.getElementById('mostPlayed236');
      if (stats) stats.hidden = activePage !== 'home';
      return result;
    };
  }
  setPage('home');
})();

/* m0xplaylitz v2.3.8 — strict page separation, local search filters, editorial playlist titles. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body;

  // Home is the only page allowed to display the listening charts.
  const syncPageVisibility = () => {
    const tab = window.M21?.tab || window.M0X?.state?.tab || 'home';
    body.dataset.page = tab === 'playlists' ? 'library' : tab;
    const charts = $('mostPlayed236');
    if (charts) charts.hidden = tab !== 'home';
    body.classList.toggle('m238-home', tab === 'home');
    body.classList.toggle('m238-search', tab === 'search');
    body.classList.toggle('m238-library', tab === 'playlists');
    body.classList.toggle('m238-settings', tab === 'settings');
  };

  // Remove the old Home search shortcut and any legacy Most Played tile in Library.
  document.querySelectorAll('.hs21,[data-open="most"]').forEach(node => node.remove());
  const lib = $('lib21');
  if (lib) {
    const cleanLibrary = () => {
      lib.querySelectorAll('[data-open="most"],.lh [data-a="search"]').forEach(node => node.remove());
    };
    cleanLibrary();
    new MutationObserver(cleanLibrary).observe(lib, { childList: true, subtree: true });
  }

  // Search page gets its own local-library scopes; nothing is placed on Home or Library.
  const toolbar = document.querySelector('.toolbar');
  if (toolbar && !$('searchScopes238')) {
    const scopes = document.createElement('div');
    scopes.id = 'searchScopes238';
    scopes.className = 'search-scopes238';
    scopes.innerHTML = '<button class="on" data-scope="all">All</button><button data-scope="songs">Songs</button><button data-scope="artists">Artists</button><button data-scope="albums">Albums</button><button data-scope="folders">Folders</button>';
    toolbar.insertAdjacentElement('afterend', scopes);
    scopes.addEventListener('click', e => {
      const b = e.target.closest('[data-scope]'); if (!b) return;
      body.dataset.searchScope = b.dataset.scope;
      scopes.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const input = $('searchInput');
      if (input) {
        const names = {all:'songs, artists, albums, folders',songs:'song titles',artists:'artists',albums:'albums',folders:'folders'};
        input.placeholder = `Search local ${names[b.dataset.scope]}…`;
        if (typeof render === 'function') render();
      }
    });
  }
  // The core renderer uses searchKey(); scope it to local metadata without network search.
  const originalSearchKey = window.searchKey;
  if (typeof originalSearchKey === 'function') {
    window.searchKey = track => {
      const scope = body.dataset.searchScope || 'all';
      if (scope === 'songs') return String(track.title || '').toLowerCase();
      if (scope === 'artists') return String(track.artist || '').toLowerCase();
      if (scope === 'albums') return String(track.album || '').toLowerCase();
      if (scope === 'folders') return String(track.folder || '').toLowerCase();
      return `${originalSearchKey(track)}|${track.album || ''}|${track.folder || ''}`.toLowerCase();
    };
  }

  // Apply an editorial font treatment to playlist names, stable per playlist name.
  const stylePlaylistTitle = () => {
    const titles = [...document.querySelectorAll('#plDetail21 .dname, #lib21 .pl21 b')];
    titles.forEach(title => {
      const name = title.textContent || ''; let hash = 17;
      for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
      title.dataset.fontStyle = String(Math.abs(hash) % 5);
    });
  };
  const detail = $('plDetail21');
  if (detail) new MutationObserver(stylePlaylistTitle).observe(detail, { childList:true, subtree:true, characterData:true });
  if (lib) new MutationObserver(stylePlaylistTitle).observe(lib, { childList:true, subtree:true });

  // Keep chart visibility correct after every render and after the existing M21 navigation changes tabs.
  const oldRender = window.render;
  if (typeof oldRender === 'function') {
    window.render = function (...args) {
      const result = oldRender.apply(this, args);
      syncPageVisibility();
      stylePlaylistTitle();
      return result;
    };
  }
  document.querySelectorAll('.bar21 [data-t]').forEach(b => b.addEventListener('click', () => setTimeout(syncPageVisibility, 0)));
  document.querySelectorAll('.app-nav-item').forEach(b => b.addEventListener('click', () => setTimeout(syncPageVisibility, 0)));
  if (window.M21) {
    const go = window.M21.go;
    window.M21.go = (...args) => { const result = go(...args); setTimeout(syncPageVisibility, 0); return result; };
  }
  const input = $('searchInput');
  if (input) input.placeholder = 'Search local songs, artists, albums, folders…';
  syncPageVisibility();
  setTimeout(syncPageVisibility, 0);
})();

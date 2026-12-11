/* m0xplaylitz v2.3.9 — make Search usable and apply the requested editorial playlist detail design. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const scopes = $('searchScopes238');
  const toolbar = document.querySelector('.toolbar');
  const searchLabel = toolbar && toolbar.querySelector('label.search');

  // Search controls belong together on the Search tab. The old build showed filters
  // but left the actual input in a toolbar that was visually suppressed on mobile.
  if (scopes && searchLabel) {
    searchLabel.classList.add('search-field239');
    searchLabel.setAttribute('aria-label', 'Search your local music library');
    scopes.appendChild(searchLabel);
  }
  const input = $('searchInput');
  if (input) {
    input.placeholder = 'Search songs, artists, albums or folders';
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('enterkeyhint', 'search');
    input.setAttribute('aria-label', 'Search local music');
  }

  // Persistent playlist cover photos share the existing IndexedDB store introduced in v2.3.6.
  let dbPromise;
  function coverDB() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('m0xplaylitz-playlist-covers', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('covers')) req.result.createObjectStore('covers', { keyPath: 'name' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function readCover(name) {
    const db = await coverDB();
    return new Promise((resolve, reject) => {
      const req = db.transaction('covers').objectStore('covers').get(name);
      req.onsuccess = () => resolve(req.result && req.result.blob || null);
      req.onerror = () => reject(req.error);
    });
  }
  async function writeCover(name, blob) {
    const db = await coverDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('covers', 'readwrite');
      tx.objectStore('covers').put({ name, blob });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }

  const activeUrls = new Map();
  async function enhancePlaylistDetail() {
    const detail = $('plDetail21');
    if (!detail || detail.hidden) return;
    const title = detail.querySelector('.dname');
    const cover = detail.querySelector('.dcov');
    if (!title || !cover || !detail.querySelector('.tools21 [data-a="rename"]')) return; // only user playlists
    const name = title.textContent.trim();
    if (!name) return;

    // Add an explicit, working cover-photo control to the hero artwork.
    if (!cover.querySelector('.cover-photo-control239')) {
      const label = document.createElement('label');
      label.className = 'cover-photo-control239';
      label.title = 'Change playlist cover photo';
      label.innerHTML = '▧ <span>Change cover</span><input type="file" accept="image/*">';
      cover.appendChild(label);
      label.querySelector('input').addEventListener('change', async event => {
        const file = event.target.files && event.target.files[0];
        if (!file || !file.type.startsWith('image/')) return;
        try {
          await writeCover(name, file);
          applyCover(cover, name, file);
          if (window.M21 && typeof window.M21.redraw === 'function') window.M21.redraw();
        } catch (error) {
          console.error('Playlist cover save failed:', error);
          alert('Could not save this playlist cover. Please try a smaller image.');
        }
      });
    }

    if (cover.dataset.coverLoaded === name) return;
    cover.dataset.coverLoaded = name;
    try {
      const blob = await readCover(name);
      if (blob && detail.isConnected && title.textContent.trim() === name) applyCover(cover, name, blob);
    } catch (error) { console.warn('Playlist cover load failed:', error); }
  }
  function applyCover(host, name, blob) {
    const old = activeUrls.get(name);
    if (old) URL.revokeObjectURL(old);
    const url = URL.createObjectURL(blob);
    activeUrls.set(name, url);
    let img = host.querySelector('.custom-playlist-cover239');
    if (!img) {
      img = document.createElement('img');
      img.className = 'custom-playlist-cover239';
      img.alt = `${name} playlist cover`;
      host.insertBefore(img, host.firstChild);
    }
    img.src = url;
  }

  // v2.3.8 assigned data-font-style but had no matching CSS, so titles never changed.
  function styleTitles() {
    document.querySelectorAll('#plDetail21 .dname, #lib21 .pl21 b').forEach(el => {
      const name = (el.textContent || '').trim();
      let hash = 23;
      for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
      el.dataset.fontStyle = String(Math.abs(hash) % 5);
    });
  }
  const detail = $('plDetail21');
  const library = $('lib21');
  if (detail) new MutationObserver(() => { styleTitles(); enhancePlaylistDetail(); }).observe(detail, { childList: true, subtree: true, characterData: true });
  if (library) new MutationObserver(styleTitles).observe(library, { childList: true, subtree: true, characterData: true });
  styleTitles();
  enhancePlaylistDetail();
})();

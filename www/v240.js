/* m0xplaylitz v2.3.9 — editorial artist-inspired playlist detail layout.
   Uses the user's real local playlist artwork and track rows; no remote/demo assets. */
(() => {
  'use strict';
  const detail = document.getElementById('plDetail21');
  if (!detail) return;
  let busy = false;
  const enhance = () => {
    if (busy || detail.hidden || detail.dataset.editorialApplied === '1') return;
    const back = detail.querySelector(':scope > .back21');
    const cover = detail.querySelector(':scope > .dcov');
    const name = detail.querySelector(':scope > .dname');
    const owner = detail.querySelector(':scope > .down');
    const meta = detail.querySelector(':scope > .dmeta');
    const actions = detail.querySelector(':scope > .dact');
    const tools = detail.querySelector(':scope > .tools21');
    const songs = detail.querySelector(':scope > .dsongs');
    if (!back || !cover || !name || !owner || !meta || !actions || !songs) return;
    // Apply only to user-created playlists. Artist/album/folder detail pages retain their own layout.
    if (!tools || !tools.querySelector('[data-a="rename"]')) return;
    busy = true;
    detail.dataset.editorialApplied = '1';
    detail.classList.add('editorial-playlist239');

    const hero = document.createElement('section'); hero.className = 'plHero239';
    const top = document.createElement('div'); top.className = 'plTop239';
    const right = document.createElement('div'); right.className = 'plTopRight239';
    const share = document.createElement('button'); share.type = 'button'; share.className = 'plTopBtn239'; share.textContent = '↗'; share.setAttribute('aria-label','Share playlist');
    const more = document.createElement('button'); more.type = 'button'; more.className = 'plTopBtn239'; more.textContent = '•••'; more.setAttribute('aria-label','Playlist options');
    // Existing More control remains the actual functional menu.
    more.addEventListener('click', () => { const b = tools.querySelector('[data-a="more"]'); if (b) b.click(); });
    share.addEventListener('click', async () => { const payload = {title: name.textContent.trim(), text: `Playlist: ${name.textContent.trim()}`}; try { if (navigator.share) await navigator.share(payload); else if (navigator.clipboard) { await navigator.clipboard.writeText(payload.text); if (window.toast) toast('Playlist name copied'); } } catch (_) {} });
    right.append(share, more); top.append(back, right);
    const heroInfo = document.createElement('div'); heroInfo.className = 'plHeroInfo239';
    const eyebrow = document.createElement('div'); eyebrow.className = 'plEyebrow239'; eyebrow.textContent = 'YOUR PLAYLIST';
    heroInfo.append(eyebrow, name, owner, meta, actions);
    hero.append(cover, top, heroInfo);

    const card = document.createElement('section'); card.className = 'plFeature239';
    const cardHead = document.createElement('div'); cardHead.className = 'plFeatureHead239';
    const first = songs.querySelector('.srow');
    if (first) {
      const art = first.querySelector('.cv');
      const info = first.querySelector('.i');
      if (art) { const artCopy = art.cloneNode(true); artCopy.classList.add('plFeatureArt239'); cardHead.append(artCopy); }
      if (info) { const infoCopy = info.cloneNode(true); infoCopy.classList.add('plFeatureInfo239'); cardHead.append(infoCopy); }
      const add = document.createElement('button'); add.type='button'; add.className='plFeatureAdd239'; add.textContent='+'; add.setAttribute('aria-label','Add music');
      add.addEventListener('click', () => { const b = tools.querySelector('[data-a="add"]'); if (b) b.click(); });
      cardHead.append(add);
    } else {
      const empty = document.createElement('span'); empty.className='plFeatureEmpty239'; empty.textContent='Add your first song to this playlist'; cardHead.append(empty);
    }
    card.append(cardHead);

    const songSection = document.createElement('section'); songSection.className='plTopSongs239';
    const heading = document.createElement('h2'); heading.textContent='Top Songs';
    songSection.append(heading, songs);
    detail.replaceChildren(hero, card, ...(tools ? [tools] : []), songSection);
    detail.dataset.editorialApplied='1';
    busy = false;
  };
  const observer = new MutationObserver(() => {
    if (detail.dataset.editorialApplied === '1') {
      // A rerender replaces the detail contents; clear the marker only when the original structure returns.
      if (detail.querySelector(':scope > .dcov')) delete detail.dataset.editorialApplied;
    }
    enhance();
  });
  observer.observe(detail, {childList:true, subtree:false});
  enhance();
  // M21 renders synchronously when opening a playlist; catch the completed DOM without polling.
  document.addEventListener('click', e => {
    if (e.target.closest('#lib21 .pl21')) requestAnimationFrame(enhance);
  });
})();

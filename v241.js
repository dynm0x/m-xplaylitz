/* m0xplaylitz v2.3.9 refresh — Spotify-like Local Files page + reliable playlist cover controls. */
(() => {
  'use strict';
  const detail = document.getElementById('plDetail21');
  if (!detail) return;
  const isLocal = () => {
    const title = detail.querySelector('.dname');
    return !!title && title.textContent.trim().toLowerCase() === 'local files';
  };
  const sync = () => {
    const local = isLocal();
    detail.classList.toggle('local-files239', local);
    document.body.classList.toggle('local-files-open239', local && !detail.hidden);
    if (local) {
      const title = detail.querySelector('.dname');
      if (title) title.textContent = 'Local Files';
      const eyebrow = detail.querySelector('.plEyebrow239');
      if (eyebrow) eyebrow.remove();
    }
    // Keep the last track clear of both fixed controls on short and long screens.
    detail.style.setProperty('--detail-bottom-clearance239', 'calc(var(--sab, 0px) + 224px)');
  };
  new MutationObserver(sync).observe(detail, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  sync();
  document.addEventListener('click', e => {
    if (e.target.closest('#lib21 .pl21')) requestAnimationFrame(sync);
    if (e.target.closest('.cover-photo-control239')) e.stopPropagation();
  }, true);
  // If the cover image is changed, make the full image visible rather than cropping its edges.
  new MutationObserver(() => {
    detail.querySelectorAll('.custom-playlist-cover239').forEach(img => {
      img.style.objectFit = 'contain';
      img.style.objectPosition = 'center center';
    });
  }).observe(detail, { childList: true, subtree: true });
})();

/* m0xplaylitz v2.4.2 — Local Files refresh, safe bottom layout and playlist cover sizing. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const style = document.createElement('style');
  style.id = 'm0x-v240-layout';
  style.textContent = `
    /* Exact 1080x2436 bottom placement; scales safely on other viewports. */
    .app-shell{padding-bottom:210px!important}
    #homePage,#libraryPage,#searchPage,.homeContent,#plDetail21,#lib21{padding-bottom:210px!important}
    .bottom-player{position:fixed!important;left:12px!important;right:12px!important;bottom:calc(env(safe-area-inset-bottom,0px) + 96px)!important;transform:none!important;width:auto!important;height:64px!important;min-height:64px!important;z-index:90!important;border-radius:18px!important;padding:8px 12px!important;grid-template-columns:minmax(0,1fr) auto!important;gap:10px!important}
    .bottom-player .mini-progress,.bottom-player>#openLibrary{display:none!important}
    .bottom-player .mini-cover{width:46px!important;height:46px!important}
    .bar21{position:fixed!important;left:calc(env(safe-area-inset-left,0px) + 10px)!important;right:calc(env(safe-area-inset-right,0px) + 10px)!important;bottom:calc(env(safe-area-inset-bottom,0px) + 14px)!important;transform:none!important;width:auto!important;height:72px!important;border-radius:999px!important;z-index:100!important;padding:8px 10px!important}
    .bar21 button span{font-size:10px!important}
    #plDetail21.local-files239{padding:0 0 210px!important;min-height:100dvh!important;background:linear-gradient(to bottom,#1a3a2a 0%,#0a0a0a 28%,#0a0a0a 100%)!important;}
    #plDetail21.local-files239>.dcov,#plDetail21.local-files239>.down{display:none!important}
    #plDetail21.local-files239>.back21{position:absolute!important;top:calc(env(safe-area-inset-top,0px) + 12px)!important;left:16px!important;width:40px!important;height:40px!important;border-radius:50%!important;background:rgba(0,0,0,.38)!important;color:#fff!important;border:1px solid rgba(255,255,255,.14)!important;z-index:8!important}
    #plDetail21.local-files239>.dname{font-size:28px!important;font-weight:850!important;letter-spacing:-.6px!important;margin:18px 20px 0!important;padding-top:calc(env(safe-area-inset-top,0px) + 48px)!important;line-height:1.1!important}
    #plDetail21.local-files239>.dmeta{font-size:14px!important;color:#aaa!important;margin:4px 20px 0!important;padding:0!important}
    #plDetail21.local-files239>.dact{display:flex!important;justify-content:flex-end!important;padding:18px 20px 10px!important;margin:0!important}
    #plDetail21.local-files239 .dact>.pills21,#plDetail21.local-files239 .dact>.local-tabs21,#plDetail21.local-files239 .dact>[data-local-tabs]{display:none!important}
    #plDetail21.local-files239 .dplay{display:flex!important;align-items:center!important;gap:16px!important}
    #plDetail21.local-files239 .shuf21{background:transparent!important;color:#1db954!important;font-size:30px!important;padding:4px!important}
    #plDetail21.local-files239 .play21{width:62px!important;height:62px!important;border-radius:50%!important;background:#1db954!important;color:#050505!important;font-size:23px!important}
    #plDetail21.local-files239>.tools21{display:none!important}
    #plDetail21.local-files239>.dsongs{border:0!important;padding:0 16px!important;margin:0!important}
    #plDetail21.local-files239 .srow{display:flex!important;gap:12px!important;align-items:center!important;min-height:80px!important;padding:10px 0!important;border:0!important;background:transparent!important}
    #plDetail21.local-files239 .srow .cv{width:56px!important;height:56px!important;flex:0 0 56px!important;aspect-ratio:1!important;border-radius:6px!important;overflow:hidden!important;background:#2a2a2a!important}
    #plDetail21.local-files239 .srow .cv img{width:100%!important;height:100%!important;object-fit:cover!important}
    #plDetail21.local-files239 .srow .i{flex:1!important;min-width:0!important;display:flex!important;flex-direction:column!important;gap:3px!important}
    #plDetail21.local-files239 .srow .i b{font-size:16px!important;font-weight:700!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    #plDetail21.local-files239 .srow .i span{font-size:13px!important;color:#aaa!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
    #plDetail21.local-files239 .srow>button[data-s="menu"]{background:transparent!important;color:#aaa!important;font-size:22px!important;padding:8px!important}
    #plDetail21.local-files239 .lfNoArt242{width:56px;height:56px;display:grid;place-items:center;background:#2a2a2a;color:#888;font-size:24px;border-radius:6px}
    /* Playlist detail hero: fixed 340px cover, gradient overlays, content stays on cover. */
    #plDetail21.editorial-playlist239 .plHero239{height:340px!important;min-height:340px!important;max-height:340px!important;border-radius:0 0 20px 20px!important}
    #plDetail21.editorial-playlist239 .plHero239:after{height:210px!important;inset:auto 0 0!important;background:linear-gradient(to bottom,transparent 0%,rgba(10,10,10,.25) 25%,rgba(10,10,10,.65) 60%,#0a0a0a 100%)!important}
    #plDetail21.editorial-playlist239 .plHero239:before{content:"";position:absolute;z-index:2;top:0;left:0;right:0;height:90px;background:linear-gradient(to bottom,rgba(0,0,0,.65),transparent);pointer-events:none}
    #plDetail21.editorial-playlist239 .plHero239>.dcov{object-fit:cover!important}
    #plDetail21.editorial-playlist239 .plHero239 .plHeroInfo239{bottom:14px!important;gap:6px!important}
    @media(max-width:560px){.bottom-player{grid-template-columns:minmax(0,1fr) auto!important}.bottom-player .mini-info strong{max-width:45vw!important}.bar21{left:calc(env(safe-area-inset-left,0px) + 10px)!important;right:calc(env(safe-area-inset-right,0px) + 10px)!important}}
  `;
  document.head.appendChild(style);

  // Correct the existing navigation label without replacing its working routing.
  const fixNav = () => { const b = $('.bar21 [data-t="playlists"] span'); if (b && b.textContent.trim() !== 'Playlists') b.textContent = 'Playlists'; };

  const formatDuration = seconds => {
    const mins = Math.floor((Number(seconds) || 0) / 60);
    return `${Math.floor(mins / 60)}h ${mins % 60}min`;
  };
  function syncLocalFiles() {
    const detail = $('#plDetail21');
    if (!detail) return;
    const title = $('.dname', detail);
    const local = !!title && title.textContent.trim().toLowerCase() === 'local files';
    detail.classList.toggle('local-files239', local && !detail.hidden);
    document.body.classList.toggle('local-files-open239', local && !detail.hidden);
    if (!local) { fixNav(); return; }

    const rows = $$('.srow', detail);
    rows.forEach(row => {
      const art = $('.cv', row);
      if (art && !art.querySelector('img') && !art.querySelector('.cov1,.cov4,.cov3,.cov2') && !art.querySelector('.lfNoArt242')) {
        art.innerHTML = '<div class="lfNoArt242">♪</div>';
      }
    });
    const meta = $('.dmeta', detail);
    if (meta) {
      const durationOnly = meta.textContent.split(' • ')[0].trim();
      if (meta.textContent !== durationOnly) meta.textContent = durationOnly;
    }
    // Hide legacy avatar and filter/save controls; retain existing shuffle/play handlers.
    $$('.tools21,.pills21,.filterPillBar', detail).forEach(el => { el.style.display = 'none'; });
    fixNav();
  }
  const detail = $('#plDetail21');
  // Observe only direct detail replacement/open-close. Chunked song rows are appended
  // inside .dsongs and must not trigger a full scan of every previously rendered row.
  if (detail) new MutationObserver(syncLocalFiles).observe(detail, {childList:true,attributes:true,attributeFilter:['hidden']});
  // The nav label is static in the v2.1 bar; fix it once instead of watching the whole DOM.
  document.addEventListener('click', e => {
    if (e.target.closest('#lib21 .pl21[data-open="local"]')) requestAnimationFrame(syncLocalFiles);
  });
  syncLocalFiles(); fixNav();
})();

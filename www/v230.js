/* m0xplaylitz v2.3.0 — last layer: render batching, keyboard handling, audio keep-alive, cleanup. */
(() => {
const $q = s => document.querySelector(s);

/* Rendering: the first render() in a frame runs at once, any extra calls in the same frame are merged into one trailing render. */
{
  const _render = render; let pending = false, dirty = false;
  render = function () {
    if (pending) { dirty = true; return; }
    pending = true; _render();
    requestAnimationFrame(() => { pending = false; if (dirty) { dirty = false; render(); } });
  };
}

/* Keyboard: Enter hides it; scrolling or tapping a result hides it; leaving Search hides it (see go() in v21.js). */
{
  const input = $('searchInput');
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  const list = $('trackList');
  list.addEventListener('touchstart', () => { if (document.activeElement === input) input.blur(); }, { passive: true });
  list.addEventListener('scroll', () => { if (document.activeElement === input) input.blur(); }, { passive: true });
  // the keyboard going away on its own (Android hides it with Back) must not leave a stale "keyboard open" layout
  window.addEventListener('resize', () => { if (!M0X.ui.isTyping()) document.body.classList.remove('kb21'); }, { passive: true });
}

/* Audio: navigation never touches playback. Only make sure the audio context is awake when the app comes back to the front. */
document.addEventListener('visibilitychange', () => { if (!document.hidden) M0X.audio.resumeContext(); });
document.addEventListener('pointerdown', () => M0X.audio.resumeContext(), { passive: true, once: true });

/* Cover edits release the previous artwork address (memory). */
if (window.editInfo21) { const _e = window.editInfo21; window.editInfo21 = id => { const t = tracks.find(x => x.id === id); if (t) { const prev = t.artwork; const h = setInterval(() => { if (t.artwork !== prev) { clearInterval(h); if (prev instanceof Blob && artworkURLs.has(prev)) { URL.revokeObjectURL(artworkURLs.get(prev)); artworkURLs.delete(prev); } } }, 500); setTimeout(() => clearInterval(h), 120000); } return _e(id); }; }

/* Page hide: stop observers/timers we own so a reload never keeps them alive. */
window.addEventListener('pagehide', () => { try { document.querySelectorAll('.bs21').forEach(n => n.remove()); } catch { } });
})();

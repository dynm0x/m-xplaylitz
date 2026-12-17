/* m0xplaylitz v1.8 — full player, lyrics, A-B loop, visualizer, stats, skins, Vault backup. Loads after app.js. */
(() => {
const LS = localStorage, P = 'm0xplaylitz-';
const cur = () => tracks[currentIndex];
const aud = () => audios[activeDeck];
const jget = (k, d) => { try { return JSON.parse(LS.getItem(P + k)) ?? d; } catch { return d; } };
const jset = (k, v) => LS.setItem(P + k, JSON.stringify(v));

/* ---------- Skins + glass blur ---------- */
const applySkin = () => { document.body.dataset.skin = LS.getItem(P + 'skin') || 'pearl'; document.documentElement.style.setProperty('--blur', (LS.getItem(P + 'blur') || 28) + 'px'); };
applySkin();

/* ---------- Dynamic colour from artwork ---------- */
function artColor(url) {
  return new Promise(res => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 16);
      const d = x.getImageData(0, 0, 16, 16).data; let best = null, score = -1;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), s = (mx - mn) * (mx > 60 ? 1 : .2);
        if (s > score) { score = s; best = [d[i], d[i + 1], d[i + 2]]; }
      }
      res(best);
    }; img.onerror = () => res(null); img.src = url;
  });
}
async function onTrack() {
  const t = cur(); if (!t) return;
  const url = getArtworkURL(t);
  const root = document.documentElement.style;
  if (url) {
    root.setProperty('--art-bg', `url("${url}")`);
    const c = (LS.getItem(P + 'skin') || 'pearl') === 'pearl' ? await artColor(url) : null;
    if (c) root.setProperty('--accent', `rgb(${Math.min(c[0], 200)},${Math.min(c[1], 200)},${Math.min(c[2], 200)})`); else root.removeProperty('--accent');
  } else { root.removeProperty('--art-bg'); root.removeProperty('--accent'); }
  fillNP(); loadLyrics();
}
const _updateNow = updateNow; updateNow = function () { _updateNow(); onTrack(); };

/* ---------- Stats (play counts + listening time) ---------- */
let stats = jget('stats', { plays: {}, seconds: 0 });
const _pushRecent = pushRecent; pushRecent = function (id) { _pushRecent(id); stats.plays[id] = (stats.plays[id] || 0) + 1; jset('stats', stats); };
setInterval(() => { if (audios.some(a => !a.paused)) { stats.seconds++; if (stats.seconds % 15 === 0) jset('stats', stats); } }, 1000);

/* ---------- Visualizer (analyser tapped after the EQ) ---------- */
let analyser = null;
const _initAudio = initAudio;
initAudio = async function () { await _initAudio(); if (!analyser && eqMaster) { analyser = audioCtx.createAnalyser(); analyser.fftSize = 128; eqMaster.connect(analyser); } };
function drawViz() {
  const cv = document.getElementById('viz'); if (!cv || !analyser || !np.classList.contains('open')) return requestAnimationFrame(drawViz);
  const g = cv.getContext('2d'), w = cv.width = cv.clientWidth * 2, h = cv.height = 140, d = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(d); g.clearRect(0, 0, w, h);
  const n = 40, bw = w / n; g.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < n; i++) { const v = d[i] / 255 * h; g.beginPath(); g.roundRect(i * bw + 2, h - v, bw - 4, Math.max(v, 3), 4); g.fill(); }
  requestAnimationFrame(drawViz);
}

/* ---------- Full Now Playing sheet ---------- */
const np = document.createElement('div'); np.className = 'np';
np.innerHTML = `<div class="np-bg"></div><div class="np-in">
<div class="np-top"><button id="npClose" aria-label="Close">⌄</button><button id="npFav">♡</button></div>
<div class="np-art" id="npArt">♫</div>
<div class="np-pill"><div><strong id="npTitle">Nothing playing</strong><span id="npArtist"></span></div></div>
<div><input id="npSeek" type="range" min="0" max="1000" value="0"><div class="np-times"><span id="npCur">0:00</span><span id="npRem">-0:00</span></div></div>
<div class="np-ctl"><button id="npPrev">⏮</button><button class="np-play" id="npPlay">▶</button><button id="npNext">⏭</button></div>
<div class="np-tabs"><button data-t="lyrics" class="on">Lyrics</button><button data-t="queue">Queue</button><button data-t="tools">Tools</button></div>
<div class="np-panel" id="npPanel"></div></div>`;
document.body.appendChild(np);
let tab = 'lyrics';
const $$ = id => document.getElementById(id);
function fillNP() {
  const t = cur(); if (!t) return;
  const u = getArtworkURL(t);
  $$('npArt').innerHTML = u ? `<img src="${u}" alt="">` : '♫';
  $$('npTitle').textContent = t.title; $$('npArtist').textContent = t.artist || 'Unknown artist';
  $$('npFav').textContent = favorites.has(t.id) ? '♥' : '♡';
  renderPanel();
}
function renderPanel() {
  const p = $$('npPanel');
  np.querySelectorAll('.np-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  if (tab === 'lyrics') {
    p.innerHTML = lines.length ? lines.map((l, i) => `<div class="ly" data-i="${i}">${esc(l.text) || '♪'}</div>`).join('')
      : `<p style="opacity:.8">No lyrics for this track.</p><div class="np-row"><button class="np-chip" id="lyLoad">Import .lrc file</button><button class="np-chip" id="lyFetch">Fetch from LRCLIB (online)</button></div>`;
  } else if (tab === 'queue') {
    p.innerHTML = queue.length ? queue.map((idx, i) => { const t = tracks[idx]; return t ? `<div class="np-q"><b>${esc(t.title)}</b><button data-q="up" data-i="${i}">↑</button><button data-q="dn" data-i="${i}">↓</button><button data-q="rm" data-i="${i}">✕</button></div>` : ''; }).join('') : '<p style="opacity:.8">Queue is empty. Add songs from the library.</p>';
  } else {
    const a = aud();
    p.innerHTML = `<canvas id="viz"></canvas><div class="np-row"><button class="np-chip ${abA != null && abB == null ? 'on' : ''}" data-a="a">A${abA != null ? ' ' + fmt(abA) : ''}</button><button class="np-chip ${abB != null ? 'on' : ''}" data-a="b">B${abB != null ? ' ' + fmt(abB) : ''}</button><button class="np-chip" data-a="clr">Clear A-B</button><button class="np-chip ${a.preservesPitch === false ? 'on' : ''}" data-a="pitch">Vinyl pitch</button></div>`;
  }
}
np.querySelector('.np-tabs').onclick = e => { if (e.target.dataset.t) { tab = e.target.dataset.t; renderPanel(); } };
$$('npPanel').onclick = e => {
  const t = e.target, q = t.dataset.q, i = +t.dataset.i;
  if (t.classList.contains('ly')) { aud().currentTime = lines[+t.dataset.i].t; }
  if (t.id === 'lyLoad') pickLrc(); if (t.id === 'lyFetch') fetchLrc();
  if (q === 'up' && i > 0) [queue[i - 1], queue[i]] = [queue[i], queue[i - 1]];
  if (q === 'dn' && i < queue.length - 1) [queue[i + 1], queue[i]] = [queue[i], queue[i + 1]];
  if (q === 'rm') queue.splice(i, 1);
  if (q) { renderQueue(); renderPanel(); }
  const a = t.dataset.a, au = aud();
  if (a === 'a') { abA = au.currentTime; abB = null; } if (a === 'b' && abA != null) abB = au.currentTime;
  if (a === 'clr') abA = abB = null; if (a === 'pitch') { const v = au.preservesPitch === false; audios.forEach(x => x.preservesPitch = v); }
  if (a) renderPanel();
};
const open = () => { if (!cur()) return; fillNP(); np.classList.add('open'); };
document.querySelector('.mini-track').onclick = open;
$$('npClose').onclick = () => np.classList.remove('open');
$$('npPlay').onclick = togglePlay; $$('npPrev').onclick = previous; $$('npNext').onclick = next;
$$('npFav').onclick = () => { const t = cur(); if (t) { toggleFavorite(t.id); $$('npFav').textContent = favorites.has(t.id) ? '♥' : '♡'; } };
$$('npSeek').oninput = e => { const a = aud(); if (a.duration) a.currentTime = a.duration * e.target.value / 1000; };

/* ---------- Lyrics (LRC) ---------- */
let lines = [], abA = null, abB = null;
function parseLrc(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const m = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)], text = raw.replace(/\[[^\]]*\]/g, '').trim();
    m.forEach(x => out.push({ t: +x[1] * 60 + parseFloat(x[2]), text }));
  }
  return out.sort((a, b) => a.t - b.t);
}
function loadLyrics() { const t = cur(); const s = t && LS.getItem(P + 'lrc-' + t.id); lines = s ? parseLrc(s) : []; abA = abB = null; renderPanel(); }
function pickLrc() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.lrc,.txt';
  i.onchange = async () => { const f = i.files[0]; if (!f || !cur()) return; LS.setItem(P + 'lrc-' + cur().id, await f.text()); loadLyrics(); }; i.click();
}
async function fetchLrc() {
  const t = cur(); if (!t) return;
  try {
    const q = new URLSearchParams({ track_name: t.title, artist_name: t.artist && !/^(unknown artist|local file)$/i.test(t.artist) ? t.artist : '' });
    const r = await fetch('https://lrclib.net/api/get?' + q); if (!r.ok) throw 0;
    const j = await r.json(); if (!j.syncedLyrics) throw 0;
    LS.setItem(P + 'lrc-' + t.id, j.syncedLyrics); loadLyrics();
  } catch { alert('No synced lyrics found online (or you are offline). Try importing a .lrc file.'); }
}
let lastLy = -1;
audios.forEach((a, k) => a.addEventListener('timeupdate', () => {
  if (k !== activeDeck) return;
  if (abB != null && abA != null && a.currentTime >= abB) a.currentTime = abA;
  const p = a.duration ? a.currentTime / a.duration : 0;
  $$('npSeek').value = p * 1000; $$('npCur').textContent = fmt(a.currentTime); $$('npRem').textContent = '-' + fmt(a.duration - a.currentTime);
  $$('npPlay').textContent = a.paused ? '▶' : 'Ⅱ';
  if (tab === 'lyrics' && lines.length) {
    let i = lines.findLastIndex(l => l.t <= a.currentTime + .2);
    if (i !== lastLy) { lastLy = i; const els = $$('npPanel').querySelectorAll('.ly'); els.forEach((e, n) => e.classList.toggle('on', n === i)); els[i]?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}));
['play', 'pause'].forEach(ev => audios.forEach(a => a.addEventListener(ev, () => $$('npPlay').textContent = aud().paused ? '▶' : 'Ⅱ')));
drawViz();

/* ---------- Settings sheet: skins, blur, stats, Vault ---------- */
const sheet = document.createElement('div'); sheet.className = 'sheet';
sheet.innerHTML = `<div class="sheet-card glass"><h3>Settings · v2.1</h3><p class="subtle small">Liquid Glass options, listening stats and Vault backups.</p>
<label class="tool-label">Skin</label><select id="skinSel" class="tool-select"><option value="pearl">Pearl (art colour)</option><option value="aurora">Aurora</option><option value="rose">Rose</option><option value="graphite">Graphite</option><option value="sunset">Sunset</option><option value="ocean">Ocean</option><option value="forest">Forest</option><option value="mint">Mint</option><option value="gold">Gold</option><option value="crimson">Crimson</option><option value="violet">Violet</option><option value="sakura">Sakura</option><option value="ice">Ice</option><option value="lime">Lime</option><option value="mono">Mono</option></select>
<label class="tool-label">Glass blur</label><input id="blurRange" type="range" min="6" max="48" style="width:100%">
<label class="tool-label">Your stats</label><div id="statBox"></div>
<div class="row"><button class="quiet-btn" id="vaultOut">Vault backup</button><button class="quiet-btn" id="vaultIn">Restore</button><button class="primary-btn" id="setClose">Done</button></div></div>`;
document.body.appendChild(sheet);
const gear = document.createElement('button'); gear.className = 'icon-btn'; gear.textContent = '⚙'; gear.title = 'Settings';
document.querySelector('.top-actions').prepend(gear);
gear.onclick = () => {
  $$('skinSel').value = LS.getItem(P + 'skin') || 'pearl'; $$('blurRange').value = LS.getItem(P + 'blur') || 28;
  const top = Object.entries(stats.plays).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => { const t = tracks.find(x => x.id === id); return t ? `<div class="stat"><span>${esc(t.title)}</span><b>${n}×</b></div>` : ''; }).join('');
  $$('statBox').innerHTML = `<div class="stat"><span>Listening time</span><b>${Math.round(stats.seconds / 60)} min</b></div>${top || '<p class="subtle small">Play some songs to build your Rewind.</p>'}`;
  sheet.classList.add('open');
};
$$('setClose').onclick = () => sheet.classList.remove('open');
sheet.onclick = e => { if (e.target === sheet) sheet.classList.remove('open'); };
$$('skinSel').onchange = e => { LS.setItem(P + 'skin', e.target.value); applySkin(); onTrack(); };
$$('blurRange').oninput = e => { LS.setItem(P + 'blur', e.target.value); applySkin(); };
$$('vaultOut').onclick = () => {
  const data = {}; for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k.startsWith(P)) data[k] = LS.getItem(k); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'm0xplaylitz', version: '2.1', data }, null, 1)], { type: 'application/json' }));
  a.download = 'm0xplaylitz-vault.json'; a.click();
};
$$('vaultIn').onclick = () => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json';
  i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); if (j.app !== 'm0xplaylitz') throw 0; Object.entries(j.data).forEach(([k, v]) => k.startsWith(P) && LS.setItem(k, v)); location.reload(); } catch { alert('That is not a valid m0xplaylitz Vault file.'); } }; i.click();
};
})();

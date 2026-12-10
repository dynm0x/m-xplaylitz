/* m0xplaylitz cover-art reader (v2.3.5)
 * Reads the picture embedded in a song: MP3 / WAV / AIFF-style ID3v2.2-2.4, M4A / MP4 / M4B ("covr"), FLAC, Ogg Vorbis / Opus
 * (METADATA_BLOCK_PICTURE), and FLAC with an ID3 prefix. Only the tag area is read, never the whole file.
 * window.extractCover(blob) -> Blob (image) or null. */
(() => {
const MAX_TAG = 40 * 1024 * 1024;
const rd = async (blob, start, len) => new Uint8Array(await blob.slice(start, start + len).arrayBuffer());
const u32be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u32le = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const synch = (b, o) => ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127);
const ascii = (b, s, e) => { let r = ''; for (let i = s; i < e && i < b.length; i++) r += String.fromCharCode(b[i]); return r; };

function imageMime(u) {
  if (u[0] === 0xFF && u[1] === 0xD8) return 'image/jpeg';
  if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47) return 'image/png';
  if (u[0] === 0x47 && u[1] === 0x49 && u[2] === 0x46) return 'image/gif';
  if (u[0] === 0x52 && u[1] === 0x49 && u[2] === 0x46 && u[3] === 0x46 && u[8] === 0x57 && u[9] === 0x45 && u[10] === 0x42 && u[11] === 0x50) return 'image/webp';
  if (u[0] === 0x42 && u[1] === 0x4D) return 'image/bmp';
  return null;
}
const toImage = u => { const m = u && u.length > 200 ? imageMime(u) : null; return m ? new Blob([u], { type: m }) : null; };   // the real type comes from the bytes, not the tag
const best = list => {                                           // front cover first, then "other", then anything that is not an icon
  const ok = list.filter(p => toImage(p.data));
  return (ok.find(p => p.type === 3) || ok.find(p => p.type === 0) || ok.find(p => p.type !== 1 && p.type !== 2) || ok[0] || {}).data || null;
};
function unsync(b) {                                             // 0xFF 0x00 -> 0xFF
  const out = new Uint8Array(b.length); let n = 0;
  for (let i = 0; i < b.length; i++) { out[n++] = b[i]; if (b[i] === 0xFF && b[i + 1] === 0x00) i++; }
  return out.subarray(0, n);
}
function skipText(b, i, enc) {                                   // end of a NUL-terminated string (UTF-16 uses a double NUL)
  if (enc === 1 || enc === 2) { while (i + 1 < b.length && !(b[i] === 0 && b[i + 1] === 0)) i += 2; return i + 2; }
  while (i < b.length && b[i] !== 0) i++; return i + 1;
}

/* ---- ID3v2 ---- */
async function id3(blob, base = 0) {
  const h = await rd(blob, base, 10); if (ascii(h, 0, 3) !== 'ID3') return { img: null, end: base };
  const ver = h[3], flags = h[5], size = synch(h, 6), end = base + 10 + size + (flags & 0x10 ? 10 : 0);
  if (![2, 3, 4].includes(ver) || size > MAX_TAG) return { img: null, end };
  let b = await rd(blob, base + 10, size);                       // just the tag
  if ((flags & 0x80) && ver < 4) b = unsync(b);
  let pos = 0;
  if (flags & 0x40) pos = ver === 4 ? synch(b, 0) : 4 + u32be(b, 0);   // extended header
  const hdr = ver === 2 ? 6 : 10, idLen = ver === 2 ? 3 : 4, pics = [];
  const validId = (o) => o + idLen <= b.length && /^[A-Z0-9]+$/.test(ascii(b, o, o + idLen));
  while (pos + hdr <= b.length && validId(pos)) {
    const id = ascii(b, pos, pos + idLen);
    let fs = ver === 2 ? ((b[pos + 3] << 16) | (b[pos + 4] << 8) | b[pos + 5]) : ver === 4 ? synch(b, pos + 4) : u32be(b, pos + 4);
    if (ver === 4) {                                             // some taggers wrote plain (not synch-safe) sizes in 2.4: use whichever lands on a real next frame
      const plain = u32be(b, pos + 4), nextOk = n => n === b.length || n >= b.length - 1 || b[n] === 0 || validId(n);
      if (!nextOk(pos + hdr + fs) && nextOk(pos + hdr + plain)) fs = plain;
    }
    const fl = ver > 2 ? (b[pos + 8] << 8) | b[pos + 9] : 0;
    let s = pos + hdr; const e = s + fs;
    if (fs <= 0 || e > b.length) break;
    if (id === 'APIC' || id === 'PIC') {
      let body = b.subarray(s, e), skip = false;
      if (ver === 4) { if (fl & 0x000C) skip = true; if (fl & 0x0001) body = body.subarray(4); if (fl & 0x0002) body = unsync(body); }   // compressed/encrypted: skip; length indicator; per-frame unsync
      else if (ver === 3) { if (fl & 0x00C0) skip = true; if (fl & 0x0020) body = body.subarray(1); }                                       // compressed/encrypted: skip; grouping byte
      if (!skip && body.length > 8) {
        const enc = body[0]; let i = 1;
        if (ver === 2) i += 3; else { while (i < body.length && body[i] !== 0) i++; i++; }        // image format / MIME type
        const type = body[i++]; i = skipText(body, i, enc);
        if (i < body.length) pics.push({ type, data: body.subarray(i) });
      }
    }
    pos = e;
  }
  return { img: best(pics), end };
}

/* ---- FLAC / Vorbis picture block ---- */
function pictureBlock(b) {
  try { let o = 0; const type = u32be(b, o); o += 4; o += 4 + u32be(b, o); o += 4 + u32be(b, o); o += 16; const n = u32be(b, o); o += 4; return o + n <= b.length ? { type, data: b.subarray(o, o + n) } : null; } catch { return null; }
}
async function flac(blob, base = 0) {
  if (ascii(await rd(blob, base, 4), 0, 4) !== 'fLaC') return null;
  let pos = base + 4; const pics = [];
  for (let n = 0; n < 128; n++) {
    const bh = await rd(blob, pos, 4); if (bh.length < 4) break;
    const last = bh[0] & 0x80, type = bh[0] & 0x7f, len = (bh[1] << 16) | (bh[2] << 8) | bh[3]; pos += 4;
    if (type === 6 && len < MAX_TAG) { const p = pictureBlock(await rd(blob, pos, len)); if (p) pics.push(p); }
    pos += len; if (last) break;
  }
  return best(pics);
}

/* ---- MP4 / M4A ---- */
function atom(b, start, end, path) {
  let pos = start;
  while (pos + 8 <= end) {
    const len = u32be(b, pos), type = ascii(b, pos + 4, pos + 8); if (len < 8) break;
    const e = Math.min(end, pos + len);
    if (type === path[0]) { if (path.length === 1) return { s: pos + 8, e }; const r = atom(b, pos + 8 + (type === 'meta' ? 4 : 0), e, path.slice(1)); if (r) return r; }
    pos += len;
  }
  return null;
}
async function mp4(blob) {
  let pos = 0; const size = blob.size;
  while (pos + 8 <= size) {                                      // moov may sit before OR after the audio data
    const h = await rd(blob, pos, 16); let len = u32be(h, 0), hdr = 8; const type = ascii(h, 4, 8);
    if (len === 1) { len = u32be(h, 8) * 4294967296 + u32be(h, 12); hdr = 16; } else if (len === 0) len = size - pos;
    if (len < hdr) break;
    if (type === 'moov') {
      if (len > MAX_TAG) return null; const moov = await rd(blob, pos + hdr, len - hdr);
      const covr = atom(moov, 0, moov.length, ['udta', 'meta', 'ilst', 'covr']); if (!covr) return null;
      let p = covr.s; const pics = [];
      while (p + 16 <= covr.e) { const l = u32be(moov, p); if (l < 16) break; if (ascii(moov, p + 4, p + 8) === 'data') pics.push({ type: 3, data: moov.subarray(p + 16, Math.min(covr.e, p + l)) }); p += l; }
      return best(pics);
    }
    pos += len;
  }
  return null;
}

/* ---- Ogg Vorbis / Opus ---- */
async function ogg(blob) {
  const buf = await rd(blob, 0, Math.min(blob.size, 12 * 1024 * 1024)); if (ascii(buf, 0, 4) !== 'OggS') return null;
  let pos = 0, cur = [], packets = [];
  const join = parts => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let k = 0; parts.forEach(p => { o.set(p, k); k += p.length; }); return o; };
  while (pos + 27 <= buf.length && packets.length < 3 && ascii(buf, pos, pos + 4) === 'OggS') {   // rebuild packets (a picture can span many pages)
    const nseg = buf[pos + 26]; let off = pos + 27 + nseg;
    for (let i = 0; i < nseg; i++) { const l = buf[pos + 27 + i]; cur.push(buf.subarray(off, off + l)); off += l; if (l < 255) { packets.push(join(cur)); cur = []; } }
    pos = off;
  }
  const tags = packets.find(p => (p[0] === 3 && ascii(p, 1, 7) === 'vorbis') || ascii(p, 0, 8) === 'OpusTags'); if (!tags) return null;
  let o = tags[0] === 3 ? 7 : 8; o += 4 + u32le(tags, o); const count = u32le(tags, o); o += 4; const pics = [];
  for (let i = 0; i < count && o + 4 <= tags.length; i++) {
    const l = u32le(tags, o); o += 4; const s = ascii(tags, o, Math.min(tags.length, o + l)); o += l;
    const eq = s.indexOf('=');
    if (eq > 0 && s.slice(0, eq).toUpperCase() === 'METADATA_BLOCK_PICTURE') { try { const bin = atob(s.slice(eq + 1)), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); const p = pictureBlock(u); if (p) pics.push(p); } catch { } }
  }
  return best(pics);
}

/* ---- WAV (ID3 chunk) ---- */
async function wav(blob) {
  let pos = 12; const size = blob.size;
  for (let n = 0; n < 64 && pos + 8 <= size; n++) {
    const h = await rd(blob, pos, 8), id = ascii(h, 0, 4), len = u32le(h, 4);
    if (id.toLowerCase() === 'id3 ') return (await id3(blob, pos + 8)).img;
    pos += 8 + len + (len & 1);
  }
  return null;
}

async function extractCover(blob) {
  try {
    if (!blob || blob.size < 64) return null;
    const head = await rd(blob, 0, 12), s4 = ascii(head, 0, 4); let img = null;
    if (s4.startsWith('ID3')) { const r = await id3(blob, 0); img = r.img; if (!img) { const after = await rd(blob, r.end, 4); if (ascii(after, 0, 4) === 'fLaC') img = await flac(blob, r.end); } }
    else if (s4 === 'fLaC') img = await flac(blob);
    else if (ascii(head, 4, 8) === 'ftyp') img = await mp4(blob);
    else if (s4 === 'OggS') img = await ogg(blob);
    else if (s4 === 'RIFF') img = await wav(blob);
    return toImage(img);
  } catch (e) { console.warn('Cover art not readable:', e); return null; }
}
window.extractCover = extractCover;
})();

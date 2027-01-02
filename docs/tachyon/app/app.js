import { Computer, NotPaired, inbox, readInvite } from './wire.js';
import { Stage } from './stage.js';
import { Globe } from './globe.js';
import { Hum } from './hum.js';
import { guide, steps } from './guide.js';

const $ = s => document.querySelector(s), make = (tag, name, words) => { const e = document.createElement(tag); if (name) e.className = name; if (words !== undefined) e.textContent = words; return e; };
const stage = new Stage(), hum = new Hum(), space = $('#space');
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const solo = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)');
stage.calm = still.matches; still.addEventListener('change', () => { stage.calm = still.matches; });

const size = n => n < 1000 ? `${n} bytes` : n < 1e6 ? `${Math.round(n / 1000)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB` : `${(n / 1e9).toFixed(1)} GB`;
const date = ms => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const phone = apple ? (/iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad') : /Android/.test(navigator.userAgent) ? 'Android phone' : 'Browser';
// Every browser on an iPhone keeps its buttons somewhere else. Empty means a page inside another app.
const agent = navigator.userAgent, version = +(/Version\/(\d+)/.exec(agent)?.[1] ?? 0);
const browser = Object.entries({ CriOS: 'Chrome', FxiOS: 'Firefox', EdgiOS: 'Edge', 'Ddg/': 'DuckDuckGo', 'OPT/': 'Opera', 'OPiOS': 'Opera', 'GSA/': '' }).find(([k]) => agent.includes(k))?.[1] ?? (navigator.brave ? 'Brave' : version ? 'Safari' : '');

// Android offers a button that adds the app in one tap.
let prompt = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });

// What is paired

const spent = () => JSON.parse(localStorage.getItem('used') ?? '[]');
/** A code that did its work, so the page doesn't ask about it again. */
const spend = invite => localStorage.setItem('used', JSON.stringify([...spent().slice(-9), invite.token]));
/** The code for this computer's party that the page was opened with. */
const party = c => { const i = readInvite(location.hash); return i?.party && !pairing && c.saved.certs.includes(i.certs[0]) && !spent().includes(i.token) ? i : null; };

/** Computers whose party this phone has been to. Their next one doesn't ask for a name again. */
const been = () => JSON.parse(localStorage.getItem('been') ?? '[]');

let computers = [], chosen = new Set(), job = null, lastWord = null, coming = null, parcel = null, parked = null, offers = [], awakeLock = null;
const targets = () => computers.filter(c => chosen.has(c));
const called = list => list.length === 1 ? list[0].name : list.length === computers.length && list.length > 2 ? `all ${list.length} computers` : `${list.length} computers`;
/** What the computers call this phone. Empty until someone writes a name. */
const myName = () => localStorage.getItem('name') ?? '';
/** What this phone tells a computer about itself. It keeps its color on the next computer if it can. */
const me = () => ({ name: myName(), kind: phone, color: computers.find(c => c.saved.color)?.saved.color ?? localStorage.getItem('color') ?? undefined });
const keep = () => localStorage.setItem('computers', JSON.stringify(computers.map(c => c.saved)));
const showing = () => document.hidden ? new Promise(go => document.addEventListener('visibilitychange', function seen() { if (!document.hidden) { document.removeEventListener('visibilitychange', seen); go(); } })) : Promise.resolve();

function remember(saved) {
  const same = computers.find(c => c.saved.certs.some(x => saved.certs.includes(x)));
  if (same) { same.leave(); computers = computers.filter(c => c !== same); }
  const c = new Computer(saved, told); computers.push(c); chosen = new Set([c]); keep(); c.run(showing, me); show();
  return c;
}
function forget(c) { c.leave(); computers = computers.filter(x => x !== c); chosen.delete(c); if (!chosen.size && computers.length) chosen.add(computers[0]); keep(); show(); }

/** What a computer reports. An offer's answer goes back as a promise. */
function told(what, a, b) {
  if (what === 'changed') { keep(); show(); }
  else if (what === 'forgotten' && a.saved.guest && b) { const back = party(a); forget(a); if (back) pair(back); if (pairing) return; if ($('#party').open) $('#party').close(); panel(`You left ${a.name}'s party`, `Scan the party's code again to come back.${a.saved.color ? ` You'll still be ${a.saved.color}.` : ''}`, [], [['Scan', scan, true], later]); }
  else if (what === 'forgotten' && a.saved.guest) told('party over', a);
  else if (what === 'forgotten') { forget(a); say(`${a.name} no longer has this ${phone} paired`, 'Scan a new code on it to pair again.'); }
  else if (what === 'party over') { const i = readInvite(location.hash); if (i?.party) spend(i); forget(a); if ($('#party').open) $('#party').close(); if (!computers.length) goodbye(a.name); else say(`${a.name}'s party is over`); }
  else if (what === 'offer') return new Promise(answer => { offers.push({ t: a, answer }); stage.calling = true; hum.play('offer'); ask(); });
  else if (what === 'withdrawn') { offers = offers.filter(o => o.t !== a); ask(); say(`${a.from} took it back`); }
  else if (what === 'no_room') say('Not enough space', `${a.from} wanted to send ${size(a.plan.bytes)}.`);
  else if (what === 'receiving') { coming = a; coming.pace ||= pace(); stage.lost = false; stage.calling = true; stage.progress = a.plan.bytes ? a.got / a.plan.bytes : 1; coming.pace.moved(a.got, a.plan.bytes); stay(true); show(); }
  else if (what === 'interrupted') {
    if (coming === a && b === 'lost') { stage.lost = true; hum.play('back'); show(); return; }
    coming = null; rest(); hum.play('back');
    say(b === 'full' ? 'This device ran out of space' : 'The files changed while they were being sent', 'Nothing was kept.');
  } else if (what === 'received') {
    coming = null; rest(); hum.play('done'); took(a, b);
  }
}
function rest() { stage.calling = offers.length > 0; stage.lost = false; stage.progress = -1; stay(false); show(); }

/** Keeps the screen on, because a phone that sleeps drops the connection. */
async function stay(on) {
  if (on && !awakeLock && !document.hidden) { awakeLock = 'asking'; try { awakeLock = await navigator.wakeLock.request('screen'); awakeLock.addEventListener('release', () => { awakeLock = null; }); } catch { awakeLock = null; } }
  else if (!on && awakeLock?.release) awakeLock.release().catch(() => {});
}

// How fast it goes, and how the sound builds towards the end, as in the other versions

function pace() {
  let start, from, last, total = 0, done = 0, rate = 0;
  return {
    moved(d, t) { done = d; total = t; last = performance.now(); start ??= last; from ??= [last, d]; },
    beat() {
      const now = performance.now(); if (start === undefined) return {};
      const span = (now - from[0]) / 1000;
      if (span >= 0.25) { rate += ((done - from[1]) / span - rate) * (rate > 0 ? 1 - Math.exp(-span / 1.5) : 1); from = [now, done]; }
      if (rate < 1) return {};
      const left = Math.max(0, total - done) / rate, whole = (now - start) / 1000 + left, clip = v => Math.min(1, Math.max(0, v));
      const room = clip((whole - 2.5) / 3), near = clip(1 - left / 6), rise = near * near * (3 - 2 * near);
      return { rate, left, level: room * (0.2 + 0.12 * done / Math.max(1, total) + 0.68 * rise), rise };
    },
    stalled: () => last !== undefined && done < total && performance.now() - last > 4000,
    reset() { start = from = last = undefined; rate = 0; },
  };
}
const clock = s => s < 60 ? `${Math.max(1, Math.round(s))} s left` : `${Math.round(s / 60)} min left`;

// Adding things

const PHOTO = /\.(jpe?g|png|gif|webp|heic|heif|avif|tiff?|bmp|svg)$/i, VIDEO = /\.(mp4|mov|m4v|webm|mkv|avi)$/i;
function item(file, words) {
  const ext = (file.name.match(/\.([^.]{1,8})$/)?.[1] ?? 'file').toUpperCase();
  const group = words !== undefined ? 'text' : file.type.startsWith('image/') || PHOTO.test(file.name) ? 'photo' : file.type.startsWith('video/') || VIDEO.test(file.name) ? 'video' : ext === 'FILE' ? 'other' : ext;
  return { file, name: file.name, group, ext, words, url: group === 'photo' ? URL.createObjectURL(file) : null };
}
const loose = i => { if (i.url) URL.revokeObjectURL(i.url); };
function take(items) {
  if (!items.length) return;
  const have = new Set(stage.tiles.map(t => `${t.item.name}|${t.item.file.size}|${t.item.file.lastModified}`));
  items = items.filter(i => i.words !== undefined || !have.has(`${i.name}|${i.file.size}|${i.file.lastModified}`));
  if (parcel) tidy();
  lastWord = null; stage.add(items); show();
}
const note = words => item(new File([words], 'Note.txt', { type: 'text/plain', lastModified: Date.now() }), words);
$('#files').addEventListener('change', e => { take([...e.target.files].map(f => item(f))); e.target.value = ''; });
$('#add').onclick = () => $('#files').click();
async function fromClipboard(data) {
  const out = [...data.files].map(f => item(f));
  if (!out.length) { const words = data.getData('text/plain'); if (words.trim()) out.push(note(words)); }
  return out;
}
addEventListener('paste', async e => { if (e.target.matches?.('input')) return; e.preventDefault(); take(await fromClipboard(e.clipboardData)); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); take(await fromClipboard(e.dataTransfer)); });
$('#paste').onclick = async () => {
  try {
    const out = [];
    for (const c of await navigator.clipboard.read()) {
      const picture = c.types.find(t => t.startsWith('image/'));
      if (picture) out.push(item(new File([await c.getType(picture)], `Pasted picture.${picture.split('/')[1].replace('jpeg', 'jpg')}`, { type: picture, lastModified: Date.now() })));
      else if (c.types.includes('text/plain')) { const words = await (await c.getType('text/plain')).text(); if (words.trim()) out.push(note(words)); }
    }
    if (out.length) take(out); else say('There is nothing to paste', 'Copy a photo or some text first.');
  } catch { say("Couldn't paste", 'Copy a photo or some text, then tap Paste again and allow it.'); }
};

// Sending

// One or several computers at once. Each one accepts for itself, and together they are one transfer.
$('#send').onclick = async () => {
  const to = targets();
  if (!to.length) return welcome();
  if (!stage.count || job) return;
  const files = stage.tiles.map(t => ({ name: t.item.name, file: t.item.file })), my = pace(), one = to.length === 1;
  hum.play('send'); stage.send(); stay(true);
  const parts = to.map(c => ({ c, state: 'starting', done: 0, total: 0 }));
  const moved = () => {
    // Who hasn't accepted yet doesn't count as standing still, and who dropped out keeps what it got.
    let done = 0, moving = 0, waiting = 0, most = 0;
    for (const p of parts) { most = Math.max(most, p.total); if (p.end && p.end !== 'sent') { done += p.done; moving += p.done; } else if (p.total || p.state === 'sending') { done += p.done; moving += p.total; } else waiting++; }
    stage.progress = most ? done / (moving + waiting * most) : 1; my.moved(done, moving);
  };
  job = { to, parts, pace: my, get what() { return ['sending', 'reconnecting', 'waiting'].find(s => parts.some(p => p.state === s)) ?? 'starting'; }, stop() { for (const p of parts) p.job.stop(); } };
  const ends = await Promise.all(parts.map(p => {
    p.job = p.c.send(files, (state, done, total) => {
      p.state = state;
      if (state === 'sending') { if (stage.answer === 'none') stage.reply(true); stage.lost = false; p.done = done; p.total = total; moved(); }
      if (state === 'reconnecting') { my.reset(); if (one && !stage.lost) { stage.lost = true; hum.play('back'); } }
      show();
    });
    show();
    return p.job.end.then(end => { p.state = p.end = end; show(); return end; });
  }));
  job = null; stage.lost = false; stage.progress = -1; stay(false);
  const missed = parts.filter(p => p.end !== 'sent').map(p => p.c), got = to.filter(c => !missed.includes(c));
  if (!missed.length) {
    stage.tiles.forEach(t => loose(t.item));
    stage.clear(); hum.play('done'); say(`It's all on ${called(to)}`);
  } else {
    stage.reply(false); hum.play('back');
    if (ends.includes('cancelled')) say('Cancelled', got.length ? `${names(got)} already got it.` : 'Everything is back.');
    else if (one) say(...{
      declined: [`${to[0].name} declined`, 'Everything is back.'], no_answer: [`${to[0].name} didn't answer`, 'Everything is back.'],
      no_space: [`${to[0].name} doesn't have enough space`, 'Everything is back.'], changed: ["Couldn't read one of the files", 'Remove it, add it again, and try once more.'],
      lost: [`Couldn't get back to ${to[0].name}`, 'Send it again to carry on from there.'],
    }[ends[0]] ?? [`Couldn't reach ${to[0].name}`, 'Check that Tachyon is open there and both are on the same network.']);
    else {
      // The next tap on Send reaches only those who missed it.
      if (got.length) chosen = new Set(missed);
      const why = new Map(); for (const p of parts) if (p.end !== 'sent') why.set(p.end, [...why.get(p.end) ?? [], p.c]);
      say(got.length ? `${names(got)} got it` : 'Nobody got it', [...why].map(([end, who]) => ({ declined: `${names(who)} declined.`, no_answer: `${names(who)} didn't answer.`, no_space: `Not enough space on ${names(who)}.`, changed: "Couldn't read one of the files.", lost: `Lost the connection to ${names(who)}.` })[end] ?? `Couldn't reach ${names(who)}.`).join(' ') + (got.length ? ' Send again to try only them.' : ''));
    }
  }
  show();
};
const names = list => list.map(c => c.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
$('#stop').onclick = () => { if (job) job.stop(); else if (coming) { const t = coming; t.cut?.(); computers.forEach(c => { if (c.transfers.get(t.id) === t) c.drop(t); }); coming = null; rest(); say('Cancelled', 'Nothing was kept.'); } };

// Receiving

function ask() {
  const d = $('#offer'), o = offers[0];
  if (!o) { if (d.open) d.close(); stage.calling = !!coming; show(); return; }
  const tops = [...new Set(o.t.entries.map(e => e.path[0]))], n = o.t.entries.filter(e => !e.folder).length;
  d.querySelector('h2').textContent = `${o.t.from} wants to send you ${n === 1 ? 'a file' : `${n} files`}`;
  d.querySelector('.what').textContent = tops.slice(0, 3).join(', ') + (tops.length > 3 ? ` and ${tops.length - 3} more` : '');
  d.querySelector('.soft').textContent = size(o.t.plan.bytes);
  if (!d.open) d.showModal();
}
const answer = yes => { const o = offers.shift(); if (!o) return; if (yes && parcel) tidy(); o.answer(yes); ask(); };
$('#offer .yes').onclick = () => answer(true);
$('#offer .no').onclick = () => answer(false);
$('#offer').addEventListener('cancel', e => { e.preventDefault(); answer(false); });

const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', pdf: 'application/pdf', txt: 'text/plain', md: 'text/markdown', zip: 'application/zip', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', json: 'application/json', csv: 'text/csv' };
async function took(t, items) {
  const files = [];
  for (const i of items) {
    const raw = await i.handle.getFile(), type = TYPES[i.name.split('.').pop().toLowerCase()] ?? 'application/octet-stream';
    files.push(new File([raw], i.name, { type, lastModified: i.modified * 1000 }));
  }
  if (parked && !parcel) { parcel = parked; parked = null; if (parcel.mine.length) stage.add(parcel.mine); }
  if (parcel) { files.unshift(...parcel.files); items.unshift(...parcel.items); parcel.shown.forEach(loose); }
  const shown = await Promise.all(files.map(async f => f.name === 'Note.txt' && f.size < 20000 ? item(f, await f.text()) : item(f)));
  parcel = { from: t.from, files, items, shown, words: shown.length === 1 && shown[0].words !== undefined ? shown[0].words : null };
  stage.arrive(shown); lastWord = null; show();
}
/** What arrived goes straight back into the globe. The phone's own copy stays until it is saved. */
$('#again').onclick = () => {
  const p = parcel; if (!p || job || !computers.length) return;
  parcel = null; parked = p; p.mine = stage.tiles.map(t => t.item); stage.clear(); stage.forget(); lastWord = null;
  const from = computers.find(c => c.name === p.from); if (from) chosen = new Set([from]);
  stage.add(p.files.map(f => p.words !== null ? item(f, p.words) : item(f))); show();
  if (computers.length === 1 && targets()[0].near) $('#send').onclick();
};
/** Shows it again once it was sent, or taken out. */
function unpark() {
  const p = parked; parked = null; parcel = p;
  if (p.mine.length) stage.add(p.mine); stage.arrive(p.shown);
}
async function tidy() {
  const p = parcel; if (!p) return;
  parcel = null; stage.forget(); p.shown.forEach(loose); show();
  const dir = await inbox(); for (const i of p.items) dir.removeEntry(i.kept).catch(() => {});
}
$('#tidy').onclick = () => { if (!parcel.saved && parcel.words === null && !confirm('These files are only in Tachyon so far. Remove them without saving?')) return; tidy(); };
$('#save').onclick = async () => {
  const p = parcel; if (!p) return;
  if (p.words !== null) { try { await navigator.clipboard.writeText(p.words); p.saved = true; say('Copied'); } catch { say("Couldn't copy it"); } return; }
  if (navigator.canShare?.({ files: p.files })) {
    try { await navigator.share({ files: p.files }); p.saved = true; say('Saved or shared', 'Tap Done to clear them from Tachyon.'); } catch (e) { if (e.name !== 'AbortError') say("Couldn't open the share sheet", 'Try saving fewer files at once.'); }
    return;
  }
  for (const f of p.files) { const a = make('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  p.saved = true;
};

// Looking at one thing

let looking = null;
async function look(i, tile) {
  const d = $('#view'), box = d.querySelector('.picture'); looking = tile; stage.reading = true;
  d.querySelector('h2').textContent = i.words !== undefined ? 'Note' : i.name;
  const facts = [i.ext === 'FILE' ? 'File' : i.ext, size(i.file.size), date(i.file.lastModified)], tell = () => { d.querySelector('.soft').textContent = facts.join(' · '); };
  box.replaceChildren(); d.querySelector('.row').hidden = !tile; tell();
  if (i.group === 'photo') { const m = make('img'); m.alt = ''; m.onload = () => { facts.splice(1, 0, `${m.naturalWidth} × ${m.naturalHeight}`); tell(); }; m.onerror = () => box.replaceChildren(make('b', '', i.ext)); m.src = i.url; box.append(m); }
  else if (i.group === 'video') { const v = make('video'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = URL.createObjectURL(i.file); v.onerror = () => box.replaceChildren(make('b', '', i.ext)); box.append(v); }
  else if (i.words !== undefined || (i.file.size < 2e6 && /^(TXT|MD|JSON|CSV|LOG|XML|HTML|CSS|JS|TS|PY|RS|SH|YAML|YML|TOML|INI)$/.test(i.ext))) box.append(make('pre', '', i.words ?? (await i.file.slice(0, 60000).text())));
  else box.append(make('b', '', i.ext === 'FILE' ? 'File' : i.ext));
  if (!d.open) d.showModal();
}
$('#view').addEventListener('close', () => { stage.reading = false; const v = $('#view video'); if (v) { v.pause(); URL.revokeObjectURL(v.src); } $('#view .picture').replaceChildren(); });
$('#view .away').onclick = () => { if (looking) { stage.remove(looking); loose(looking.item); } $('#view').close(); show(); };
$('#view .swap').onclick = () => { const one = $('#one'); one.accept = looking?.item.group === 'photo' ? 'image/*' : ''; one.click(); };
$('#one').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !looking) return; const old = looking.item, now = item(f); if (stage.swap(looking, now)) { loose(old); look(now, looking); show(); } });
for (const b of document.querySelectorAll('dialog .close')) b.onclick = () => b.closest('dialog').close();
for (const d of document.querySelectorAll('#view,#devices')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

// Computers

function list() {
  const box = $('#devices .list'); box.replaceChildren(); $('#several').hidden = computers.length < 2;
  for (const c of computers) {
    const on = chosen.has(c), row = make('div', on ? 'chosen' : ''), pick = make('button', 'pick', c.name), drop = make('button', 'drop', 'Forget'), tick = make('button', 'tick'); pick.append(make('small', '', c.near ? 'Ready' : 'Not in reach'));
    tick.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    tick.setAttribute('role', 'checkbox'); tick.setAttribute('aria-checked', on); tick.setAttribute('aria-label', `Send to ${c.name}`);
    tick.onclick = () => { if (!on) chosen.add(c); else if (chosen.size > 1) chosen.delete(c); list(); show(); };
    pick.onclick = () => { chosen = new Set([c]); $('#devices').close(); show(); };
    drop.onclick = () => { if (confirm(`Forget ${c.name}? You would need to scan a new code to use it again.`)) { forget(c); if (computers.length) list(); else { $('#devices').close(); welcome(); } } };
    if (computers.length > 1) row.append(tick);
    row.append(pick, drop); box.append(row);
  }
}
$('#who').onclick = () => { list(); $('#mine').value = myName(); $('#mine').placeholder = targets()[0]?.saved.you ?? phone; $('#app').hidden = solo || !(apple || prompt); $('#devices').showModal(); };
$('#mine').addEventListener('change', e => { const name = e.target.value.trim(); if (name === myName()) return; localStorage.setItem('name', name); computers.forEach(c => c.again()); });
$('#me').onclick = () => $('#who').onclick();
$('#app').onclick = () => { $('#devices').close(); if (apple) home(); else { prompt.prompt(); prompt = null; } };
$('#join').onclick = () => { $('#devices').close(); scan(); };

/** Reads a computer's code with the camera, so one app can pair with any number of computers. */
async function scan() {
  const d = $('#scan'), video = d.querySelector('video'); let film;
  if ($('#welcome').open) $('#welcome').close();
  d.showModal();
  try {
    if (!window.jsQR) await new Promise((yes, no) => { const s = make('script'); s.src = 'jsqr.js'; s.onload = yes; s.onerror = no; document.head.append(s); });
    film = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } } });
    video.srcObject = film; await video.play();
    const view = document.createElement('canvas'), pen = view.getContext('2d', { willReadFrequently: true });
    while (d.open) {
      const side = Math.min(video.videoWidth, video.videoHeight), size = Math.min(720, side);
      if (size) {
        view.width = view.height = size;
        pen.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size);
        const hit = jsQR(pen.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' }), invite = hit && readInvite(hit.data);
        if (invite) { d.close(); return await pair(invite); }
      }
      await new Promise(go => setTimeout(go, 120));
    }
  } catch {
    if (!d.open) return;
    d.close();
    panel("Tachyon can't use the camera", `Close Tachyon, open it again and tap Allow. If it doesn't ask, turn the camera on in Settings, Apps, ${browser || 'Safari'}.`, [], [['Try again', scan, true], later]);
  } finally { film?.getTracks().forEach(t => t.stop()); video.srcObject = null; }
}

function panel(title, words, steps, buttons) {
  const d = $('#welcome'); d.querySelectorAll('.guide,.arrow').forEach(e => e.remove()); d.classList.remove('wide'); d.querySelector('h2').textContent = title; d.querySelector('.say').textContent = words;
  d.querySelector('ol').replaceChildren(...steps.map(s => make('li', '', s)));
  d.querySelector('.column').replaceChildren(...buttons.map(([name, go, main]) => { const b = make('button', main ? 'main' : '', name); b.onclick = go; return b; }));
  if (!d.open) d.showModal(); d.querySelector('h2').focus();
}
$('#welcome').addEventListener('cancel', e => { if (pairing) e.preventDefault(); });

// A party: everyone who joins connects straight to the computer that gives it, whoever invited them.

const goodbye = name => panel('The party is over', [parcel, parked].some(p => p && !p.saved) ? 'What you got is still here. Save it before you close this page.' : `${name} no longer has this ${phone} connected.`, [], [['OK', () => $('#welcome').close(), true]]);
function joinParty(invite) {
  panel('Join the party', 'Add your name if you like.', [], [['Join', go, true]]);
  const field = make('input'); field.type = 'text'; field.maxLength = 40; field.value = myName(); field.placeholder = 'Your name'; field.autocomplete = 'given-name'; field.setAttribute('aria-label', 'Your name');
  field.onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#welcome .column').prepend(field);
  function go() { localStorage.setItem('name', field.value.trim()); field.blur(); pair(invite); }
}
let inviting = 0;
$('#invite').onclick = async () => {
  const host = computers.find(c => c.party), d = $('#party'), mine = ++inviting; if (!host) return;
  const words = d.querySelector('.soft'), pen = d.querySelector('canvas'); pen.hidden = true;
  words.textContent = 'One moment.'; d.showModal();
  // The computer changes the code now and then, so this asks again while it is on screen.
  while (d.open && mine === inviting) {
    const code = await host.code().catch(() => null);
    if (!d.open || mine !== inviting) return;
    pen.hidden = !code; if (code) drawCode(pen, code.rows);
    words.textContent = code ? `They point their camera at this to join ${host.name}'s party. They need to be on the same Wi-Fi.` : `${host.name} isn't letting guests invite right now.`;
    await new Promise(go => setTimeout(go, code ? 60000 : 5000));
  }
};
/** The same code around a black hole as on the computer. Squares that touch are read more reliably than round dots. */
function drawCode(canvas, rows) {
  const c = canvas.getContext('2d'), n = rows.length, side = canvas.width, d = side / (n + 7), edge = d * 3.5, mid = side / 2, hole = d * 5.6, full = 2 * Math.PI;
  c.fillStyle = '#f4effd'; c.fillRect(0, 0, side, side);
  const ink = c.createRadialGradient(mid, mid, hole, mid, mid, side * 0.62);
  ink.addColorStop(0, '#6a35cf'); ink.addColorStop(0.45, '#43208c'); ink.addColorStop(1, '#1d0d45'); c.fillStyle = ink;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (rows[y][x] !== '1' || (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)) continue;
    const px = edge + (x + 0.5) * d, py = edge + (y + 0.5) * d;
    if (Math.hypot(px - mid, py - mid) >= hole) { c.beginPath(); c.roundRect(px - d * 0.51, py - d * 0.51, d * 1.02, d * 1.02, d * 0.2); c.fill(); }
  }
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    const px = edge + x * d, py = edge + y * d;
    c.strokeStyle = '#34176f'; c.lineWidth = d; c.beginPath(); c.roundRect(px + d / 2, py + d / 2, d * 6, d * 6, d * 1.5); c.stroke();
    c.fillStyle = '#12072e'; c.beginPath(); c.roundRect(px + d * 2, py + d * 2, d * 3, d * 3, d * 1.2); c.fill();
  }
  const r = d * 3.2, ring = (wide, line, shade, from, to) => { c.strokeStyle = shade; c.lineWidth = d * line; c.beginPath(); c.ellipse(0, 0, r * wide, r * wide * 0.36, 0, from, to); c.stroke(); };
  c.save(); c.translate(mid, mid); c.rotate(-0.18);
  ring(1.62, 0.5, '#c9b3f6', 0, full); ring(1.5, 0.34, '#9468e6', 0, full); ring(1.36, 0.3, '#6a35cf', 0, full);
  c.fillStyle = '#07030f'; c.strokeStyle = '#8a58e6'; c.lineWidth = d * 0.55; c.beginPath(); c.arc(0, 0, r, 0, full); c.fill(); c.stroke();
  ring(1.62, 0.5, '#c9b3f6', 0, Math.PI); ring(1.5, 0.34, '#a57df0', 0, Math.PI); ring(1.36, 0.3, '#7a45dd', 0, Math.PI);
  c.restore();
}

// Safari zooms in on a field and then stays that way. This stops it, and two fingers still zoom.
if (apple) $('meta[name=viewport]').content += ',maximum-scale=1';

// Every way of arriving here gets only its own next step.
const later = ['Not now', () => $('#welcome').close()];
const camera = ['Scan', scan, true];
/** How to add this page to the Home Screen. iOS lets only the person do it, so this plays every tap. */
function home(invite) {
  const how = steps(browser, version, phone === 'iPad'), here = invite ? [[`Skip this and use it ${browser ? `in ${browser}` : 'here'}`, () => pair(invite)]] : [['Not now', () => $('#welcome').close()]];
  if (!how) return elsewhere(here);
  panel('Put Tachyon on your Home Screen', '', [], here);
  const d = $('#welcome'); d.classList.add('wide'); d.querySelector('ol').before(guide(how));
  if (how.point) { const arrow = make('div', `arrow ${how.point}`); arrow.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v17M5 13l7 7 7-7"/></svg>'; d.append(arrow); }
}
/** For the small browsers inside other apps, which have no Home Screen button. */
function elsewhere(others = []) {
  const link = location.href.replace(/^https:/, 'x-safari-https:');
  panel('Open this in Safari', `${browser === '' ? 'The app you are in' : browser} can't do this, but Safari can.`, [], [['Open Safari', () => { location.href = link; }, true], ['Copy the link', async e => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Copied. Paste it in Safari'; } catch { e.target.textContent = "Couldn't copy it"; } }], ...others]);
}
function welcome() {
  if (!window.WebTransport || !navigator.storage?.getDirectory) return apple && browser !== 'Safari' ? elsewhere() : panel('This browser is too old', apple ? 'Tachyon needs iOS 26.4 or newer. You can update in Settings, General, Software Update.' : 'Tachyon needs a newer browser.', [], []);
  const invite = readInvite(location.hash), used = spent();
  const fresh = invite && !used.includes(invite.token) ? invite : null;
  // A party is for one evening, so it needs nothing on the Home Screen and works right here.
  if (invite?.party) {
    const host = computers.find(c => c.saved.certs.includes(invite.certs[0]));
    // Another code than the one this phone came in with is most likely for the computer's next party.
    if (host?.saved.guest && fresh && host.saved.token !== fresh.token && !pairing) return void pair(fresh, host);
    if (host) return;
    return fresh ? been().includes(invite.certs[0]) ? void pair(fresh) : joinParty(fresh) : computers.length ? undefined : panel('This party is over', "To join another one, point your camera at its code.", [], [['OK', () => $('#welcome').close(), true]]);
  }
  // In a browser on an iPhone: the app is the better way, and the browser works too.
  if (fresh && apple && !solo && !computers.length) {
    // A second code here usually means the app is already on the phone.
    const before = localStorage.getItem('shown'); localStorage.setItem('shown', fresh.token);
    if (before && before !== fresh.token) return panel('Is Tachyon on your Home Screen?', 'Then open it there, tap ▾ and Add a computer, and scan this code.', [], [["No, it isn't", () => home(fresh), true]]);
    return home(fresh);
  }
  // Opened from the Home Screen for the first time: the scanned code came along, so there is nothing left to ask.
  // It comes along every time after that too, so it no longer counts once there is a computer.
  if (fresh && apple && !computers.length) return void pair(fresh);
  if (fresh && apple && solo) return;
  if (fresh) return panel(computers.length ? 'Pair with another computer?' : 'Pair with your computer?', `This lets this ${phone} and the computer at ${fresh.at} send things to each other. Each time, the other side still has to accept.`, [], [['Pair', () => pair(fresh), true], later]);
  if (computers.length) return;
  if (location.hash.length > 1 && !invite) return panel("This code can't be read", 'Scan it again from the computer.', [], [camera, later]);
  panel('Scan the code on your computer', 'In Tachyon there, choose Devices, then Pair an iPhone.', [], [camera, later]);
}
let pairing = false;
/** `before` is this phone's place at a party, which it keeps if the code turns out to be an old one. */
async function pair(invite, before = null) {
  pairing = true; before?.leave();
  panel(invite.party ? 'Joining the party' : 'Pairing with your computer', 'If a question about your local network comes up, tap Allow.', [], []);
  try {
    // The first try can fail while that question is still open, so it gets a little time.
    let saved; const until = Date.now() + 25000;
    while (!saved) {
      try { saved = await Computer.pair(invite, { ...me(), name: myName() || phone }); } catch (e) { if (e instanceof NotPaired || Date.now() > until) throw e; await new Promise(go => setTimeout(go, 1500)); }
    }
    if (saved.guest) { saved.token = invite.token; localStorage.setItem('been', JSON.stringify([...been().filter(c => !saved.certs.includes(c)).slice(-19), ...saved.certs])); }
    if (!invite.party) spend(invite); // The one for a party brings someone back who was away, until it is over.
    // The code this app was added with is done too, even if another one was scanned.
    const first = readInvite(location.hash); if (first && !first.party) spend(first);
    remember(saved); $('#welcome').close(); const where = saved.guest ? `You're at ${saved.name}'s party.` : `Paired with ${saved.name}.`, next = saved.known ? 'Your Tachyon app works there too.' : saved.guest ? 'Photos show up here when they are sent.' : 'Add something and send it.';
    say(saved.color ? `You're ${saved.known ? 'still ' : ''}${saved.color}` : where.slice(0, -1), saved.color ? `${where} ${next}` : next);
  } catch (e) {
    if (before && e instanceof NotPaired) { spend(invite); pairing = false; $('#welcome').close(); remember(before.saved); }
    else if (e instanceof NotPaired && invite.party) panel("This code doesn't work any more", 'Ask for the code again and point your camera at it.', [], [['OK', () => $('#welcome').close(), true]]);
    else if (e instanceof NotPaired) panel('This code has run out', 'Show a new one on your computer. In Tachyon there, choose Devices, then Pair an iPhone.', [], [...solo || !apple ? [['Scan the new code', scan, true]] : [], later]);
    else panel("Couldn't reach your computer", `Check that it's on the same network and Tachyon is open there. In Settings, Privacy & Security, Local Network, Tachyon or ${browser || 'Safari'} has to be on.`, [], [['Try again', () => pair(invite, before), true], later]);
  } finally {
    pairing = false;
  }
}

/** The whole page takes on the color this phone has on the computer it sends to. */
let worn;
function wear() {
  const c = targets().find(c => c.saved.tint) ?? computers.find(c => c.saved.tint), tint = c?.saved.tint ?? null, chip = $('#me');
  chip.hidden = !tint; if (tint && chip.textContent !== c.saved.color) { chip.textContent = c.saved.color; chip.setAttribute('aria-label', `You are ${c.saved.color}. Your computers and your name`); }
  if (tint && localStorage.getItem('color') !== c.saved.color) localStorage.setItem('color', c.saved.color);
  if (worn === tint) return; worn = tint;
  tint ? document.documentElement.style.setProperty('--you', tint) : document.documentElement.style.removeProperty('--you');
  globe?.color(tint);
}

// What the words say

function say(title, detail = '') { lastWord = { title, detail, until: Date.now() + 6000 }; show(); }
function show() {
  if (parked && !parcel && !stage.count && !job && !coming && !$('#view').open) unpark();
  const busy = !!(job || coming), got = !busy && !!parcel, to = targets(), target = to.length > 0, near = to.some(c => c.near);
  let title = '', detail = '';
  if (job) {
    const b = job.pace.beat();
    const who = called(job.to);
    title = stage.lost ? `Lost the connection to ${who}` : job.what === 'waiting' ? `Waiting for ${who}` : job.what === 'sending' ? `Sending to ${who}` : `Reaching ${who}`;
    detail = stage.lost ? 'It carries on by itself when it is back.' : job.what === 'waiting' ? job.to.length > 1 ? 'Each one accepts for itself.' : 'Accept it there.' : b.rate ? `${size(b.rate)} per second, ${clock(b.left)}` : '';
  } else if (coming) {
    const b = coming.pace.beat();
    title = stage.lost ? `Lost the connection to ${coming.from}` : `Receiving from ${coming.from}`; detail = stage.lost ? 'It carries on by itself when it is back.' : b.rate ? `${size(b.rate)} per second, ${clock(b.left)}` : '';
  } else if (lastWord && lastWord.until > Date.now()) ({ title, detail } = lastWord);
  else if (got) title = `From ${parcel.from}`;
  else if (!stage.count) title = target ? 'Ready when you are' : '';
  const put = (e, words) => { if (e.textContent !== words) e.textContent = words; };
  wear(); put($('#title'), title); put($('#detail'), detail);
  lines();
  $('#ready').hidden = busy || got; $('#busy').hidden = !busy; $('#got').hidden = !got;
  put($('#line'), busy ? 'Keep Tachyon open until it is done' : got ? (parcel.words !== null ? 'A note' : `${parcel.files.length === 1 ? parcel.files[0].name : parcel.files.length + ' files'}, ${size(parcel.files.reduce((n, f) => n + f.size, 0))}`) : target && !near ? `Looking for ${called(to)}. Is Tachyon open there?` : stage.count ? stage.summary : 'Add or paste something to send');
  put($('#send'), target ? `Send to ${to.length > 1 ? to.length : to[0].name}` : 'Pair a computer'); $('#send').setAttribute('aria-label', target ? `Send to ${names(to)}` : 'Pair a computer'); $('#send').disabled = target && (!stage.count || !near || stage.phase !== 'hold');
  put($('#again'), computers.length > 1 ? 'Send on' : 'Send back'); $('#again').hidden = !computers.length || (computers.length === 1 && !near);
  put($('#save'), parcel?.words !== null && parcel ? 'Copy' : 'Save'); $('#who').hidden = !computers.length; $('#invite').hidden = !computers.some(c => c.party);
}

/** One line for each computer, when there are several. */
function lines() {
  const box = $('#parts'), parts = job && job.parts.length > 1 ? job.parts : []; box.hidden = !parts.length;
  while (box.children.length > parts.length) box.lastChild.remove();
  parts.forEach((p, i) => {
    let row = box.children[i]; if (!row) { row = make('li'); row.append(make('span'), make('b')); box.append(row); }
    const words = { starting: 'Reaching', waiting: 'Waiting', sending: `${p.total ? Math.floor(p.done / p.total * 100) : 100}%`, reconnecting: 'Reconnecting', sent: 'Done', declined: 'Declined', no_answer: 'No answer', no_space: 'No space', lost: 'Lost', cancelled: 'Cancelled' }[p.state] ?? "Couldn't send";
    row.className = p.end && p.end !== 'sent' ? 'bad' : '';
    if (row.firstChild.textContent !== p.c.name) row.firstChild.textContent = p.c.name; if (row.lastChild.textContent !== words) row.lastChild.textContent = words;
  });
}

const SPEAKER = '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>', speaker = () => { const s = $('#sound'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${SPEAKER}${hum.on ? '<path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`; s.setAttribute('aria-pressed', hum.on); s.setAttribute('aria-label', hum.on ? 'Turn sound off' : 'Turn sound on'); };
$('#sound').onclick = () => { hum.toggle(); speaker(); };
for (const kind of ['pointerup', 'keydown']) addEventListener(kind, () => hum.wake());

// Touch

let down = null;
space.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; space.setPointerCapture(e.pointerId); });
space.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !down) { if (stage.open !== null) stage.slide(e.clientX, e.clientY); return; } if (down && (down.moved ||= Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8)) stage.slide(e.clientX, e.clientY); });
space.addEventListener('pointerup', e => { const d = down; down = null; stage.finger = null; if (!d || d.moved) return; const a = stage.arrivalAt(e.clientX, e.clientY); if (a) return look(a.item, null); const t = stage.tap(e.clientX, e.clientY); if (t) look(t.item, t); });
for (const kind of ['pointercancel', 'pointerleave']) space.addEventListener(kind, () => { down = null; stage.finger = null; });

// Drawing

const cards = new Map(), tags = new Map(), sparks = stage.lights.map(() => space.appendChild(make('div', 'spark')));
function card(t) {
  let c = cards.get(t);
  if (c?.item === t.item) return c;
  c?.e.remove();
  const i = t.item, e = make('div', `card${i.words !== undefined ? ' text' : ''}`); c = { e, item: i, w: 94, h: 114 };
  const fit = (w, h) => { c.w = w; c.h = h; e.style.width = `${w}px`; e.style.height = `${h}px`; };
  const plain = () => { fit(94, 114); e.replaceChildren(make('b', i.ext.length > 4 ? 'long' : '', i.ext), make('span', '', i.name)); };
  if (i.words !== undefined) { fit(132, 92); e.append(make('span', '', i.words.slice(0, 200))); }
  else { plain(); if (i.url) { const m = make('img'); m.alt = ''; m.decoding = 'async'; m.onload = () => { const a = m.naturalWidth / m.naturalHeight || 1; a >= 1 ? fit(128, Math.max(56, 128 / a)) : fit(Math.max(56, 128 * a), 128); e.replaceChildren(m); }; m.src = i.url; } }
  space.append(e); cards.set(t, c);
  return c;
}
function place(e, p, w, h) { e.style.transform = `translate3d(${(p.x - w / 2).toFixed(2)}px,${(p.y - h / 2).toFixed(2)}px,0) rotate(${p.turn.toFixed(2)}deg) scale(${(p.size * p.stretch).toFixed(4)},${(p.size / p.stretch).toFixed(4)})`; e.style.opacity = p.opacity.toFixed(3); e.style.zIndex = Math.round(p.depth); }
function paint() {
  const seen = new Set();
  for (const t of [...stage.tiles, ...stage.landed]) { if (!t.shown || t.pose.opacity < 0.01) continue; seen.add(t); const c = card(t); c.e.style.display = ''; c.e.classList.toggle('chosen', t === stage.focused); place(c.e, t.pose, c.w, c.h); }
  const all = new Set([...stage.tiles, ...stage.landed]);
  for (const [t, c] of cards) if (!all.has(t)) { c.e.remove(); cards.delete(t); } else if (!seen.has(t)) c.e.style.display = 'none';
  const now = new Set([...stage.piles, ...stage.arrivals].map(p => p.tag && p));
  for (const [p, e] of tags) if (!now.has(p)) { e.remove(); tags.delete(p); }
  for (const p of now) { let e = tags.get(p); if (!e) { e = space.appendChild(make('div', 'tag', p.label)); tags.set(p, e); } place(e, p.tag, e.offsetWidth, e.offsetHeight); }
  stage.lights.forEach((l, i) => { sparks[i].style.transform = `translate3d(${l.x}px,${l.y}px,0)`; sparks[i].style.opacity = l.opacity; sparks[i].style.zIndex = 310; });
}

let globe, before = 0, odd = false, words = 0;
function frame(now) {
  requestAnimationFrame(frame);
  odd = !odd; if (odd && stage.resting && before) return; // At rest it turns so slowly that half the frames are enough.
  const gap = now - before; stage.step(before ? Math.min(0.05, Math.max(0.001, gap / 1000)) : 1 / 60); if (before && gap < 200) globe?.pace(stage.resting ? gap / 2 : gap); before = now;
  globe?.draw(stage); paint();
  const p = job?.pace ?? coming?.pace;
  if (now - words > 250) {
    words = now;
    if (p?.stalled() && !stage.lost) { stage.lost = true; p.reset(); hum.play('back'); }
    const b = p && !stage.lost ? p.beat() : {};
    hum.set({ weight: stage.count || stage.arrivals.length ? 1 : 0, level: b.level ?? 0, rise: b.rise ?? 0 });
    show();
  }
}
/** True when iOS left a strip below the app, so the home indicator is already out of the way of the buttons. */
const cutShort = () => { const gone = screen.height - innerHeight, top = parseFloat(getComputedStyle($('.corner')).top) - 12; return solo && apple && innerHeight > innerWidth && top > 20 && gone > 20 && gone <= top + 12; };
function fit() { document.documentElement.classList.toggle('solo', solo); document.documentElement.classList.toggle('cut', cutShort()); stage.width = Math.max(200, innerWidth); stage.height = Math.max(200, innerHeight - ($('footer').offsetHeight || 0)); globe?.fit(innerWidth, innerHeight); }
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { before = 0; hum.hush(document.hidden); if (!document.hidden) { computers.forEach(c => c.check()); if (job || coming) stay(true); } });
// Closing the page leaves the party. Locking the phone doesn't, at least for a while.
addEventListener('pagehide', () => { for (const c of computers) if (c.saved.guest) c.bye(); });
addEventListener('beforeunload', e => { if (job || coming || [parcel, parked].some(p => p && !p.saved && p.words === null)) e.preventDefault(); });
addEventListener('hashchange', welcome);

/** Things left from a time the app was closed before they were saved can't be shown again, so their space is freed. */
async function sweep() { try { const dir = await inbox(); for await (const name of dir.keys()) dir.removeEntry(name).catch(() => {}); } catch { /* Nothing there. */ } }

speaker(); fit(); show();
// A party nobody said goodbye at is over by the next day.
computers = JSON.parse(localStorage.getItem('computers') ?? '[]').filter(s => !s.guest || Date.now() - s.since < 12 * 3600e3).map(s => new Computer(s, told)); chosen = new Set(computers.slice(0, 1));
globe = new Globe($('#globe'), await (await fetch('globe.frag')).text()); globe.color(worn); fit(); requestAnimationFrame(frame);
// A guest who comes with another code tries that one first, before hearing that the last party is over.
const next = readInvite(location.hash), changing = c => c.saved.guest && next?.party && c.saved.certs.includes(next.certs[0]) && c.saved.token !== next.token && !spent().includes(next.token);
if (window.WebTransport) { await sweep(); computers.filter(c => !changing(c)).forEach(c => c.run(showing, me)); }
show();

// The app opens from its own copy. A newer one takes over as soon as nothing would be lost, and
// before any card shows, so nobody follows instructions from an old copy.
let current = Promise.resolve();
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, kept = !!sw.controller; let newer = false, taken = kept;
  const swap = () => { if (newer && !job && !coming && !parcel && !parked && !offers.length && !stage.count && !pairing && !$('#scan').open) { newer = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { newer = taken; taken = true; swap(); });
  setInterval(swap, 2000);
  const check = r => document.hidden ? Promise.resolve() : r.update().catch(() => {});
  const wait = ms => new Promise(go => setTimeout(go, ms));
  const ready = sw.register('sw.js').then(async r => {
    document.addEventListener('visibilitychange', () => check(r));
    await Promise.race([check(r), wait(2500)]);
    if (kept && (r.installing || r.waiting)) await wait(8000); // The page starts again before this is over.
  }).catch(() => {});
  if (kept) current = ready;
}
await current;
welcome();

// Talks to the computer. The messages are the same ones the other versions use.
const CHUNK = 1048576, PATH = '/tachyon/1', END = 0xffffffffffffffffn, LONGEST = 1048576;
const text = new TextEncoder(), untext = new TextDecoder('utf-8', { fatal: true });
export const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
export const unhex = s => new Uint8Array((s.match(/../g) || []).map(x => parseInt(x, 16)));
const pause = ms => new Promise(go => setTimeout(go, ms));
const limit = (work, ms, why) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(Error(why)), ms); })]).finally(() => clearTimeout(t)); };

// Packing and unpacking

export class Packer {
  constructor() { this.parts = []; }
  number(n) { n = BigInt(n); const out = []; do { let b = Number(n & 127n); n >>= 7n; if (n) b |= 128; out.push(b); } while (n); this.parts.push(Uint8Array.from(out)); return this; }
  signed(n) { n = BigInt(n); return this.number(n < 0n ? -2n * n - 1n : 2n * n); }
  raw(bytes) { this.parts.push(bytes); return this; }
  words(s) { const b = text.encode(s); return this.number(b.length).raw(b); }
  frame() {
    const size = this.parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(4 + size);
    new DataView(out.buffer).setUint32(0, size, true);
    let at = 4; for (const p of this.parts) { out.set(p, at); at += p.length; }
    return out;
  }
}

export class Unpacker {
  constructor(bytes) { this.b = bytes; this.at = 0; }
  raw(n) { if (n < 0 || this.at + n > this.b.length) throw Error('garbled message'); return this.b.subarray(this.at, this.at += n); }
  big() { let n = 0n; for (let shift = 0n; shift < 70n; shift += 7n) { const [b] = this.raw(1); n |= BigInt(b & 127) << shift; if (b < 128) return n; } throw Error('garbled message'); }
  number() { const n = this.big(); if (n > 9007199254740991n) throw Error('number out of range'); return Number(n); }
  signed() { const n = this.big(); return Number(n & 1n ? -(n + 1n) / 2n : n / 2n); }
  words() { return untext.decode(this.raw(this.number())); }
  end() { if (this.at !== this.b.length) throw Error('garbled message'); }
}

/** Reads exact amounts from a stream. */
class Tap {
  constructor(readable) { this.r = readable.getReader(); this.have = null; this.at = 0; }
  async piece(most) {
    if (!this.have || this.at === this.have.length) {
      const { done, value } = await limit(this.r.read(), this.patience || 30000, 'the other device stopped responding');
      if (done) throw Error('the connection closed');
      this.have = value; this.at = 0;
      if (!value.length) return this.piece(most);
    }
    const out = this.have.subarray(this.at, Math.min(this.have.length, this.at + most));
    this.at += out.length;
    return out;
  }
  async exactly(n) {
    const out = new Uint8Array(n);
    for (let at = 0; at < n;) { const p = await this.piece(n - at); out.set(p, at); at += p.length; }
    return out;
  }
  async frame(wait) {
    this.patience = wait;
    try {
      const size = new DataView((await this.exactly(4)).buffer).getUint32(0, true);
      if (size > LONGEST) throw Error('message too long');
      return new Unpacker(await this.exactly(size));
    } finally { this.patience = 0; }
  }
  async json() { return JSON.parse(untext.decode((await this.frame(10000)).b)); }
}
const json = value => new Packer().raw(text.encode(JSON.stringify(value))).frame();

// Who this phone is

function database(mode, work) {
  return new Promise((yes, no) => {
    const open = indexedDB.open('tachyon', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keep');
    open.onerror = () => no(open.error);
    open.onsuccess = () => {
      const t = open.result.transaction('keep', mode), r = work(t.objectStore('keep'));
      t.oncomplete = () => { open.result.close(); yes(r.result); };
      t.onerror = t.onabort = () => { open.result.close(); no(t.error); };
    };
  });
}

let mine;
/** A key the page can use but never read, so it can't be copied off the phone. */
export function myKey() {
  return mine ||= (async () => {
    let pair = await database('readonly', s => s.get('key'));
    if (!pair) {
      pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
      await database('readwrite', s => s.put(pair, 'key'));
      navigator.storage?.persist?.().catch(() => {});
    }
    return pair;
  })();
}

/** What a scanned code says: where the computer is, a word that works for a while, and its fingerprint. */
export function readInvite(hash) {
  const p = hash.replace(/^.*#/, '').split('/');
  const party = p[4] === 'party';
  if (p.length !== (party ? 5 : 4) || !/^[\d.]{7,15}$|^\[?[0-9a-fA-F:]+\]?$/.test(p[0]) || !/^\d{1,5}$/.test(p[1])) return null;
  const token = long(p[2], 16), print = long(p[3], 32);
  return token && print ? { at: p[0], port: +p[1], token, certs: [print], party } : null;
}
/** Codes carry bytes in the short base64url form. Everywhere else they are hex. */
function long(short, bytes) {
  if (short.length === bytes * 2 && /^[0-9a-f]+$/.test(short)) return short;
  if (!/^[\w-]+$/.test(short) || short.length !== Math.ceil(bytes * 4 / 3)) return null;
  return Array.from(atob(short.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}

/** What the computer calls this phone, and the color it gave it. Older versions give none. */
const here = w => ({ you: w.you || null, color: w.color || null, tint: /^#[0-9a-f]{6}$/.test(w.tint) ? w.tint : null });

export class NotPaired extends Error { constructor(left) { super('not paired'); this.left = !!left; } }
/** Tells the computer that this page was closed, and didn't just fall asleep. */
const BYE = { closeCode: 7, reason: 'left' };

/** One open connection. */
async function enter(at, port, certs, token, me) {
  const host = at.includes(':') && !at.startsWith('[') ? `[${at}]` : at;
  const wt = new WebTransport(`https://${host}:${port}${PATH}`, { serverCertificateHashes: certs.map(c => ({ algorithm: 'sha-256', value: unhex(c) })) });
  wt.closed.catch(() => {});
  wt.ready.catch(() => {});
  try {
    await limit(wt.ready, 6000, 'no answer');
    const pair = await myKey(), key = hex(await crypto.subtle.exportKey('raw', pair.publicKey));
    const s = await wt.createBidirectionalStream(), w = s.writable.getWriter(), r = new Tap(s.readable);
    await w.write(json({ key, ...me, token }));
    const challenge = unhex((await r.json()).challenge), lead = text.encode('tachyon phone 1');
    if (challenge.length !== 32) throw Error('garbled message');
    const signed = new Uint8Array(lead.length + 32); signed.set(lead); signed.set(challenge, lead.length);
    await w.write(json({ proof: hex(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, signed)) }));
    const welcome = await r.json();
    if (!welcome.ok) throw new NotPaired(welcome.left);
    return { wt, welcome };
  } catch (e) { try { wt.close(); } catch { /* It never opened. */ } throw e; }
}

/** A paired computer. Keeps a connection to it while the app is on screen. */
export class Computer {
  constructor(saved, tell) { this.saved = saved; this.tell = tell; this.wt = null; this.waiting = []; this.transfers = new Map(); this.done = new Set(); }
  get name() { return this.saved.name; }
  get near() { return !!this.wt; }

  static async pair(invite, me) {
    const { wt, welcome } = await enter(invite.at, invite.port, invite.certs, invite.token, me);
    try { wt.close(); } catch { /* Already gone. */ }
    return { name: welcome.name, at: invite.at, port: invite.port, certs: welcome.certs, host: welcome.host || null, guest: !!welcome.guest, known: !!welcome.known, since: Date.now(), ...here(welcome) };
  }

  /** Runs for as long as the computer is paired. */
  async run(awake, me) {
    let rest = 500;
    while (!this.over) {
      await awake();
      for (const at of [this.saved.at, this.saved.host].filter(Boolean)) {
        if (this.over) return;
        try {
          const { wt, welcome } = await enter(at, this.saved.port, this.saved.certs, undefined, me());
          rest = 500;
          Object.assign(this.saved, { name: welcome.name, certs: welcome.certs, host: welcome.host || null, guest: !!welcome.guest, ...here(welcome) });
          this.party = false;
          this.wt = wt;
          this.tell('changed', this);
          for (const go of this.waiting.splice(0)) go(wt);
          this.listen(wt);
          await wt.closed.catch(() => {});
          break;
        } catch (e) {
          if (e instanceof NotPaired) { this.over = true; this.tell('forgotten', this, e.left); return; }
        } finally {
          if (this.wt) { this.wt = null; this.party = false; this.tell('changed', this); }
        }
      }
      await pause(rest);
      rest = Math.min(rest * 1.6, 5000);
    }
  }

  /** iOS freezes pages in the background, and a frozen connection can look alive afterwards. */
  check() { const wt = this.wt; if (wt) limit(wt.createBidirectionalStream().then(s => s.writable.abort()), 2500, '').catch(() => { try { wt.close(); } catch { /* Gone already. */ } }); }
  /** Connects afresh, so the computer hears a new name. */
  again() { if (!this.transfers.size) try { this.wt?.close(); } catch { /* Gone already. */ } }
  leave() { this.over = true; this.bye(); }
  bye() { try { this.wt?.close(BYE); } catch { /* Gone already. */ } }
  ready(ms) { return this.wt ? Promise.resolve(this.wt) : limit(new Promise(go => this.waiting.push(go)), ms, `couldn't reach ${this.name}`); }

  async listen(wt) {
    const streams = wt.incomingBidirectionalStreams.getReader();
    try { for (;;) { const { done, value } = await streams.read(); if (done) return; this.receive(value).catch(() => {}); } } catch { /* The connection ended. */ }
  }

  /** A code to show to a friend, who then connects straight to the computer. */
  async code() {
    const s = await (await this.ready(4000)).createBidirectionalStream(), w = s.writable.getWriter(), r = new Tap(s.readable);
    await w.write(new Packer().number(2).frame());
    const got = await r.json(); w.close().catch(() => {});
    return got.ok ? got : null;
  }

  // Sending

  /** `files` holds {name, file}. `job.stop()` takes it back. Ends with sent, or why it wasn't. */
  send(files, tell, wait = 60000) {
    const job = { stopped: false, stop() { this.stopped = true; this.cut?.(); } };
    job.end = this.carry(files, tell, wait, job);
    return job;
  }

  async carry(files, tell, wait, job) {
    const entries = unique(files), plan = layout(entries.map(e => e.size)), attempt = crypto.getRandomValues(new Uint8Array(16));
    let accepted = false, best = 0, last = Date.now(), rest = 500;
    for (;;) {
      let done = 0;
      try {
        const wt = await this.ready(accepted ? 8000 : 4000);
        const s = await wt.createBidirectionalStream(), w = s.writable.getWriter(), r = new Tap(s.readable);
        job.cut = () => { w.abort().catch(() => {}); r.r.cancel().catch(() => {}); };
        if (job.stopped) { job.cut(); return 'cancelled'; }
        const push = async bytes => { await limit(w.ready, 30000, 'the other device stopped responding'); w.write(bytes).catch(() => {}); };
        await push(new Packer().number(0).raw(attempt).number(entries.length).frame());
        for (let i = 0; i < entries.length; i += 1000) {
          const some = entries.slice(i, i + 1000), p = new Packer().number(some.length);
          for (const e of some) p.number(1).words(e.name).number(1).number(e.size).signed(e.modified);
          await push(p.frame());
        }
        if (!accepted) tell('waiting');
        let reply;
        try { reply = await r.frame(accepted ? 600000 : wait); }
        catch (e) { if (!accepted && !job.stopped && /stopped responding/.test(e.message)) { job.cut(); return 'no_answer'; } throw e; }
        const kind = reply.number();
        if (kind === 0) return 'declined';
        if (kind === 1) return 'no_space';
        if (kind === 3) return 'sent';
        if (kind !== 2) throw Error('garbled message');
        accepted = true;
        const held = [];
        for (let n = reply.number(); n > 0; n--) { const f = await r.frame(); for (let k = f.number(); k > 0; k--) held.push([f.number(), f.number()]); }
        const missing = gaps(held, plan.chunks);
        done = plan.bytes; for (const [a, b] of missing) for (let c = a; c < b; c++) done -= plan.spot(c).size;
        tell('sending', done, plan.bytes);
        const number = c => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(c), true); return b; };
        const queue = []; // Reads a little ahead, so the disk and the network work at once.
        const load = c => { const at = plan.spot(c), f = entries[at.entry].file; return f.slice(at.offset, at.offset + at.size).arrayBuffer().then(b => { if (b.byteLength !== at.size) throw new Gone(); return [c, b]; }, () => { throw new Gone(); }); };
        const order = (function* () { for (const [a, b] of missing) for (let c = a; c < b; c++) yield c; })();
        const fill = () => { while (queue.length < 4) { const n = order.next(); if (n.done) return; const p = load(n.value); p.catch(() => {}); queue.push(p); } };
        for (fill(); queue.length; fill()) {
          const [c, data] = await queue.shift();
          if (job.stopped) throw Error('stopped');
          await push(number(c));
          const all = new Uint8Array(data);
          for (let at = 0; at < all.length; at += 262144) await push(all.subarray(at, at + 262144));
          done += all.length;
          tell('sending', done, plan.bytes);
        }
        const end = new Uint8Array(8); new DataView(end.buffer).setBigUint64(0, END, true);
        await push(end); await push(new Packer().number(0).frame());
        await r.frame(600000);
        w.close().catch(() => {});
        return 'sent';
      } catch (e) {
        job.cut?.();
        if (job.stopped) return 'cancelled';
        if (e instanceof Gone) return 'changed';
        if (!accepted) return 'failed';
        if (done > best) { best = done; last = Date.now(); rest = 500; }
        if (Date.now() - last > 120000) return 'lost';
        tell('reconnecting');
        await pause(rest); rest = Math.min(rest * 2, 5000);
      }
    }
  }

  // Receiving

  async receive(stream) {
    const w = stream.writable.getWriter(), r = new Tap(stream.readable), say = bytes => limit(w.write(bytes), 30000, 'the other device stopped responding');
    const hello = await r.frame(), kind = hello.number();
    if (kind === 3) { // There is a party, or it is over.
      const on = !!hello.number(); this.party = on && !!hello.number();
      w.close().catch(() => {});
      if (!on && this.saved.guest) { this.over = true; this.tell('party over', this); } else this.tell('changed', this);
      return;
    }
    if (kind !== 0) return w.abort();
    const attempt = hex(hello.raw(16)), count = hello.number(), entries = [], lists = [];
    if (count < 1 || count > 200000) return w.abort();
    while (entries.length < count) {
      const f = await r.frame(), n = f.number();
      if (n < 1) return w.abort();
      lists.push(f.b);
      for (let i = 0; i < n; i++) {
        const path = []; for (let k = f.number(); k > 0; k--) path.push(f.words());
        entries.push(f.number() ? { path, size: f.number(), modified: f.signed() } : { path, size: 0, folder: true });
      }
      f.end();
    }
    if (entries.length !== count || !entries.every(e => e.path.length)) return w.abort();
    if (this.done.has(attempt)) { await say(new Packer().number(3).frame()); return w.close(); }
    const id = hex(await crypto.subtle.digest('SHA-256', await new Blob(lists).arrayBuffer()));
    let t = this.transfers.get(id);
    if (t?.cut) { t.cut(); await pause(300); t = this.transfers.get(id); }
    const cut = () => { w.abort().catch(() => {}); r.r.cancel().catch(() => {}); };
    if (!t) {
      t = { id, from: this.name, entries, plan: layout(entries.map(e => e.size)), next: 0, got: 0, files: new Map() };
      const room = await navigator.storage?.estimate?.().catch(() => null);
      if (room?.quota && room.quota - room.usage < t.plan.bytes * 1.02) { await say(new Packer().number(1).number(Math.max(0, Math.floor(room.quota - room.usage))).frame()); w.close(); return this.tell('no_room', t); }
      let over = false;
      const ask = this.tell('offer', t), left = r.r.closed.then(() => 'gone', () => 'gone');
      const yes = await Promise.race([ask, left]).finally(() => { over = true; });
      if (over && yes === 'gone') { this.tell('withdrawn', t); return cut(); }
      if (!yes) { await say(new Packer().number(0).frame()); return w.close(); }
      this.transfers.set(id, t);
    }
    t.cut = cut;
    try {
      const p = new Packer().number(2).number(t.next ? 1 : 0);
      await say(p.frame());
      if (t.next) await say(new Packer().number(1).number(0).number(t.next).frame());
      this.tell('receiving', t);
      for (;;) {
        const n = new DataView((await r.exactly(8)).buffer).getBigUint64(0, true);
        if (n === END) break;
        if (n !== BigInt(t.next)) throw Error('a piece came out of order');
        const at = t.plan.spot(t.next), parts = [];
        for (let left = at.size; left > 0;) { const piece = await r.piece(left); parts.push(piece); left -= piece.length; }
        await r.exactly(32); // A checksum for devices that can use it. This connection checks everything itself.
        const file = await this.open(t, at.entry);
        await file.out.write(new Blob(parts));
        if (at.offset + at.size === entries[at.entry].size) { await file.out.close(); file.out = null; }
        t.next++; t.got += at.size;
        this.tell('receiving', t);
      }
      const finish = (await r.frame()).number();
      if (finish !== 0) { await this.drop(t); this.tell('interrupted', t, 'changed'); return; }
      if (t.next !== t.plan.chunks) throw Error('some data is missing');
      for (let i = 0; i < entries.length; i++) if (!entries[i].folder && !entries[i].size) { const f = await this.open(t, i); await f.out.close(); f.out = null; }
      const items = [];
      for (const [i, f] of t.files) items.push({ name: entries[i].path.at(-1), modified: entries[i].modified, handle: f.handle, kept: f.kept });
      this.done.add(attempt); this.transfers.delete(id); t.cut = null;
      await say(new Packer().frame());
      w.close().catch(() => {});
      this.tell('received', t, items);
    } catch (e) {
      cut(); t.cut = null;
      if (this.transfers.has(id)) {
        this.tell('interrupted', t, e?.name === 'QuotaExceededError' ? 'full' : 'lost');
        // Kept for a while, so the computer can carry on where it stopped.
        clearTimeout(t.timer); t.timer = setTimeout(() => { if (!t.cut && this.transfers.get(id) === t) this.drop(t); }, 180000);
      }
    }
  }

  async open(t, i) {
    let f = t.files.get(i);
    if (!f) {
      const kept = `${t.id.slice(0, 16)}-${hex(crypto.getRandomValues(new Uint8Array(4)))}-${i}`, dir = await inbox();
      const handle = await dir.getFileHandle(kept, { create: true });
      f = { kept, handle, out: await handle.createWritable() };
      t.files.set(i, f);
    }
    return f;
  }

  async drop(t) {
    this.transfers.delete(t.id);
    for (const f of t.files.values()) { await f.out?.abort().catch(() => {}); await (await inbox()).removeEntry(f.kept).catch(() => {}); }
  }
}

class Gone extends Error {}
export const inbox = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('tachyon-inbox', { create: true });

/** Gives every chunk of every file one number, the same way as the computer does. */
export function layout(sizes) {
  const first = [0]; let bytes = 0;
  for (const s of sizes) { first.push(first.at(-1) + Math.ceil(s / CHUNK)); bytes += s; }
  if (!Number.isSafeInteger(bytes)) throw Error('size out of range');
  return {
    bytes, chunks: first.at(-1),
    spot(c) {
      if (c < 0 || c >= first.at(-1)) throw Error('no such chunk');
      let a = 0, b = sizes.length; while (b - a > 1) { const m = (a + b) >> 1; if (first[m] <= c) a = m; else b = m; }
      const offset = (c - first[a]) * CHUNK;
      return { entry: a, offset, size: Math.min(CHUNK, sizes[a] - offset) };
    },
  };
}

export function gaps(held, chunks) {
  const out = []; let next = 0;
  for (const [a, n] of held) { if (a < next || n < 1 || a + n > chunks) throw Error('garbled message'); if (a > next) out.push([next, a]); next = a + n; }
  if (next < chunks) out.push([next, chunks]);
  return out;
}

/** iPhones call every picture from the camera image.jpg, so names get numbers. */
function unique(files) {
  const used = new Set();
  return files.map(({ name, file }) => {
    const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
    let n = 2, now = name; while (used.has(now.toLowerCase())) now = `${stem} ${n++}${ext}`;
    used.add(now.toLowerCase());
    return { name: now, file, size: file.size, modified: Math.floor((file.lastModified || Date.now()) / 1000) };
  });
}

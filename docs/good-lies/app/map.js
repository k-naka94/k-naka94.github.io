// Good Lies map: where you are, marking and undoing, drawing a hole that has no map yet, and fingers on the photo
/* ---------- where you are, and where the numbers come from ---------- */
const buzz = () => { if (navigator.vibrate) navigator.vibrate(8); }, close1 = p => p.map(v => Math.round(v * 10) / 10);
function settle(q) { // a new GPS spot. The numbers follow you, unless you are nowhere near this hole or you are going back to the tee
  const { h, g, L } = H, last = h.shots.at(-1); H.me = q; if (h.hold && h.shots[0] && yds(q, h.shots[0].p) < 25) delete h.hold;
  H.away = !!(g && last && (h.hold || (along(L, q).d > 220 && yds(q, mid(g.green)) > 220))); const to = H.away ? last.p : q;
  if (yds(to, H.pos) >= 1) { H.pos = to.slice(); if (!H.held || yds(to, H.held) > 25) H.aim = H.held = null; }
  if (H.cam || H.rv || H.edit || H.busy || phone.classList.contains('open') || (H.seenAt && yds(H.seenAt, q) < 12)) return drawHole(); fit(); // the map walks with you until you move it yourself
}
const spotNow = () => (!H.couch && H.me ? H.me : H.pos).slice(); // where you are standing, or the spot you picked from the couch or the mat
let awayAt = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { awayAt = Date.now(); return; } if (H && !H.couch && !H.rv && !H.edit && H.cam && Date.now() - awayAt > 2e4) { H.cam = null; hud(); fit(); } }); // back from your pocket: find you again

/* ---------- undo: every change to a hole can be taken back, as far as you like ---------- */
const keepOf = h => JSON.stringify({ shots: h.shots, re: h.re, at: h.at, aim: h.aim, fin: h.fin, hold: h.hold, lost: h.lost, grn: h.grn, map: (S.maps[H.c.id] || {})[h.n] });
function snap(what, h = H.h) { (h.log = h.log || []).push([what, keepOf(h)]); delete h.fwd; }
function putBack(h, j) {
  const o = JSON.parse(j), M = S.maps[H.c.id] = S.maps[H.c.id] || {}; for (const k of ['shots', 're', 'at', 'aim', 'fin', 'hold', 'lost', 'grn']) if (o[k] === undefined) delete h[k]; else h[k] = o[k]; if (o.map) M[h.n] = o.map; else delete M[h.n]; if (!Object.keys(M).length) delete S.maps[H.c.id];
  const cam = H.cam, me = H.me; openHole(); H.me = me; if (me && !H.couch) settle(me); if (cam) { H.cam = cam; row(); fit(); }
}
function undo() { const { h } = H; if (!h.log || !h.log.length) return; const [what, j] = h.log.pop(), now = keepOf(h), was = tally1(h); (h.fwd = h.fwd || []).push([what, now]); putBack(h, j); buzz(); toast(`${what} undone.${h.fin && was && was !== tally1(h) ? ` Back to ${tally1(h)}.` : ''}`, 'Put it back', redo); }
function redo() { if (!H || !H.h.fwd || !H.h.fwd.length) return; const { h } = H, [what, j] = h.fwd.pop(), f = h.fwd; h.log.push([what, keepOf(h)]); putBack(h, j); h.fwd = f; toast(`Put back.${h.fin ? ` That’s ${tally1(h)}.` : ''}`, f.length ? 'Next one too' : '', f.length ? redo : null); }

/* ---------- a hole that already has a score keeps up with its shots ---------- */
function implied(h) { // what the marks alone say: strokes to reach the green, then one putt for every ball that stopped on it. The last putt went in
  const g = geom(course(S.active.cid), h.n), s = h.shots, n = Math.max(0, s.length - 1), pts = s.filter(x => x.pt).length, pen = s.filter(x => costs(x.r)).length, re = counted(h.re), on = !!g && n > 0 && rests(g, s.at(-1).p), f = g && s.find((x, i) => i > 0 && onG(g, x.p));
  return { n: n - pts + pen + 2 * re + (on || !g ? 0 : 1), p: pts + 1, pen: pen + re, on, fp: f ? clamp(Math.round(yds(f.p, mid(g.green)) * 3), 2, 90) : 0 };
}
const shift = (v, b, a) => a > b ? (v > b ? Math.max(v, a) : v + a - b) : a < b && v <= b ? v + a - b : v; // a stroke you had counted but not marked is filled in. Anything past that is a new one
function rescore(h, fn) { // whatever fn does to the shots, the score follows
  const f = h.fin, b = f && implied(h), pen = f && f.pen; fn(); if (!f) return; const a = implied(h), n = Math.max(1, shift(f.score - f.putts, b.n, a.n)); let p = shift(f.putts, b.p, a.p); if (f.putts || (!b.on && a.on)) p = Math.max(1, p);
  f.putts = p; f.score = n + p; f.pen = Math.max(0, shift(pen || 0, b.pen, a.pen)); if (a.fp && a.fp !== b.fp) { f.fp = a.fp; delete f.fs; }
  if (f.thin && H && h === H.h && H.g && a.on && n === a.n && p === a.p) { const { tee, lie, tc, td, ap, fp } = guess(); Object.assign(f, { tee, lie, tc, td, ap, fp }); delete f.thin; delete f.fs; delete f.ts; } // every stroke is on the map now, so the hole counts in full
}
const tally1 = h => h.fin ? `${aN(h.fin.score).toLowerCase()} ${h.fin.score} with ${plural(h.fin.putts, 'putt')}` : '', nowIs = (h, was) => !h.fin ? '' : was === tally1(h) ? ` Still ${tally1(h)}.` : ` Now ${tally1(h)}.`;

/* ---------- marking shots ---------- */
function planned() { // what you meant to do from your last spot: the target you tapped or the one your clubs suggest, and the club that fits it
  const { h, g, c } = H, from = h.shots.at(-1).p, tee = h.shots.length === 1, a = h.aim || autoAim(from) || mid(g.green); return { a, tee, id: pickClub(playsTo(c, from, a), tee).id };
}
const flown = (c, from, to, was) => { const cd = was ? { t: was[0], w: was[1], d: was[2], h: was[3], el: c.el } : condNow(), x = carryX(from, to, cd), u = rise(c, from, to); return { flat: yds(from, to) / x + u, x: Math.round(x * 1000) / 1000, w: [cd.t, cd.w, Math.round(cd.d), Math.round(cd.h)], ...(Math.abs(u) > .5 ? { u: Math.round(u * 10) / 10 } : {}) }; };
function newShot(from, to) { // the club is the one that fit before you swung. Guessing it from where the ball went would hide every shot that came up short
  const { c, g } = H, { flat, ...air } = flown(c, from, to), tee = H.h.shots.length === 1; if (!g) return { p: to.slice(), club: pickClub(flat, tee).id, q: 1, ...air };
  if (onG(g, from)) return { p: to.slice(), club: '58', q: 1, pt: 1 }; // pt: it started on the green, so it was a putt
  const P = planned(), b = club(P.id), off = Math.abs(((bearing(from, to) - bearing(from, P.a) + 540) % 360) - 180), fits = flat > b.mu * .6 && flat < b.mu * 1.25;
  return { p: to.slice(), club: fits ? P.id : pickClub(flat, P.tee).id, q: 1, ...(fits && off < 35 ? { a: close1(P.a) } : {}), ...air }; // q: the club is a good guess until you tap it
}
function refit(h, k) { // a shot whose start or finish moved: its yards change, and so does a club nobody has confirmed
  const s = h.shots[k], f = h.shots[k - 1]; if (!s || !f) return; const { flat, ...air } = flown(H.c, f.p, s.p, s.w); delete s.u; Object.assign(s, air); delete s.pt; if (H.g && onG(H.g, f.p)) s.pt = 1;
  if (s.q && !s.pt) { const b = club(s.club); if (!b || flat < b.mu * .6 || flat > b.mu * 1.25) { s.club = pickClub(flat, k === 1).id; delete s.a; } } agree(h.fin, h.shots, k, s.r);
}
function mark() { // always works. If it was a mistake, Undo is right there
  const { h } = H, t = performance.now(), from = h.shots.at(-1).p, mat = H.a.kind === 'range'; if (H.tapped && t - H.tapped < 600) return; H.tapped = t; let to = spotNow(), say = '', how = H.couch || mat || !H.me ? { h: 1 } : { e: Math.max(1, Math.round((gps.at || {}).e || GPS)) }; // how well this spot is known: what the phone says about its own GPS, or placed by hand
  if (yds(from, to) < 5) {
    if (mat) { to = planned().a.slice(); say = 'Marked at your target. Drag the blue dot to change it.'; }
    else if (H.couch) {
      const aim = planned().a, d = yds(from, aim), n = () => (Math.random() + Math.random() + Math.random() - 1.5), br = bearing(from, aim) + n() * 4 + (d > 180 ? 2.2 : .6), L = d * (1 + n() * .055) / YD; how = { z: 1 }; to = [from[0] + Math.sin(br * RAD) * L, from[1] + Math.cos(br * RAD) * L]; if (!S.told) { S.told = 1; say = 'Couch mode hit that one for you. Drag the blue dot to move it.'; }
    } else say = H.me ? 'Marked right by your last one.' : 'No GPS yet, so this is at your last spot.';
  }
  snap('Mark'); const was = tally1(h); rescore(h, () => h.shots.push({ ...newShot(from, to), ...how })); if (h.fin) say = `Marked.${nowIs(h, was)}`; delete h.aim; delete h.hold; delete h.lost; H.pos = to.slice(); H.away = false; h.at = H.pos; H.aim = H.held = H.cam = null; H.mode = 'auto'; save(); fold(); hud(); fit(); buzz(); if (!h.shots.at(-1).pt) clubPanel(true); if (say) toast(say, ...(H.couch || mat ? [] : ['Undo', undo]));
}
function slotFor(p) { // where a forgotten shot belongs, by how far down the hole it is
  const { h, g, L } = H; if (g && onG(g, p)) return h.shots.length; // on the green the balls say nothing about order, so it's the latest one. The panel can move it back
  const run = q => g && onG(g, q) ? 1e9 : L ? along(L, q).run : yds(h.shots[0].p, q), at = run(p), k = h.shots.findIndex((s, i) => i > 0 && run(s.p) > at); return k < 0 ? h.shots.length : k;
}
function addShot(p, k = slotFor(p)) {
  const { h, g } = H, from = h.shots[k - 1].p, was = tally1(h), putt = g && onG(g, from); let s; snap(putt ? 'Added putt' : 'Added shot');
  rescore(h, () => { const keep = h.shots; h.shots = keep.slice(0, k); s = { ...newShot(from, p), h: 1 }; if (k < keep.length) delete s.a; h.shots = [...h.shots, s, ...keep.slice(k)]; refit(h, k + 1); if (k === 1) agree(h.fin, h.shots, 1, null); });
  if (k === h.shots.length - 1) { delete h.hold; delete h.lost; delete h.aim; h.at = p.slice(); if (H.couch || H.a.kind === 'range') H.pos = p.slice(); else if (H.me) { H.away = false; H.pos = H.me.slice(); } }
  H.pin = null; save(); fold(); hud(); if (!H.cam) fit(); buzz(); toast(h.fin ? `Added.${nowIs(h, was)}` : `Added${s.pt ? '' : ` as ${k === 1 ? 'your tee shot' : 'shot ' + k}`}, ${howFar(h.shots, k, 1)}.`, 'Undo', undo);
}
function holdPanel(p) { // press and hold the map: the spot you forgot
  const { h, g } = H; H.pin = p; buzz(); const off = () => { H.pin = null; fold(); row(); drawHole(); }, ok = (q, f) => { const e = $('#clubs ' + q); if (e) e.onclick = f; };
  if (!g) { panel('hold', `<p><b>What’s here?</b></p><div class="two2"><button class="btn" id="p1">Tee</button>${h.shots.length ? '<button class="btn" id="p2">Ball</button>' : ''}<button class="btn" id="p3">Green</button></div><button class="ln" id="p0">Cancel</button>`); ok('#p1', () => { off(); setTee(p); }); ok('#p2', () => addShot(p)); ok('#p3', () => { off(); setGreen(p); }); }
  else if (onG(g, p) && h.shots.some((s, i) => i > 0 && onG(g, s.p))) { // another ball on the green, so a putt stopped here
    const n = h.shots.length, first = h.shots.findIndex((s, i) => i > 0 && onG(g, s.p)), ORD = ['first', 'second', 'third', 'fourth', 'fifth']; let k = n; const draw = () => {
      const t = h.shots.slice(first, k).filter(s => onG(g, s.p)).length; panel('hold', `<p><b>${t ? 'Did a putt stop here?' : 'Did you first reach the green here?'}</b><span>${Math.max(1, Math.round(yds(h.shots[k - 1].p, p) * (t ? 3 : 1)))} ${t ? 'ft' : 'yards'}</span></p><p class="dim">${t ? `Your ${ORD[t - 1] || 'last'} putt stopped here, and ${k === n ? 'the next one went in' : 'you putted again from here'}.` : 'You putted from here to the next ball you marked.'}</p><div class="two2"><button class="btn go" id="p2">Add it</button><button class="btn" id="p0">Cancel</button></div><button class="ln" id="p4">${k > first ? 'It came before the last one I marked' : 'It came last'}</button>`);
      ok('#p2', () => addShot(p, k)); ok('#p0', off); ok('#p4', () => { k = k > first ? k - 1 : n; draw(); });
    }; draw(); return drawHole();
  } else { const k = slotFor(p), n = h.shots.length - 1; panel('hold', `<p><b>Forgot to mark one here?</b><span>${Math.round(yds(h.shots[k - 1].p, p))} yards</span></p><p class="dim">${k > n ? `It goes in as ${k === 1 ? 'your tee shot' : 'shot ' + k}.` : `It goes in as ${k === 1 ? 'your tee shot' : 'shot ' + k}, before the ${n === k ? 'one' : n - k + 1} you’ve marked past it.`}</p><div class="two2"><button class="btn go" id="p2">Add it</button><button class="btn" id="p0">Cancel</button></div>`); ok('#p2', () => addShot(p)); }
  ok('#p0', off); drawHole();
}

/* ---------- map it as you play: nothing is assumed, you set the tee, the balls and the green ---------- */
const barBtn = (id, t, cls = '', sub = '') => `<button class="m${cls}" id="${id}"><span>${t}</span>${sub}</button>`;
const mapBar = () => !H.h.shots.length ? barBtn('mk', 'Set tee', ' hot') + barBtn('gr', 'Set green') : barBtn('mk', 'Mark ball', ' hot') + barBtn('gr', 'Set green');
function setTee(p) { const { h } = H; snap('Tee'); if (h.shots[0]) { h.shots[0].p = p.slice(); refit(h, 1); } else h.shots = [{ p: p.slice() }]; if (h.shots.length === 1) h.at = p.slice(); save(); buzz(); if (h.grn) return drawIt(); hud(); drawHole(); toast(H.couch ? 'Tee set. Tap the photo where your ball went.' : 'Tee set. Go play.'); }
function setGreen(p) { const { h } = H; snap('Green'); h.grn = p.slice(); save(); buzz(); if (h.shots[0]) return drawIt(); hud(); drawHole(); toast('Green set. Now press and hold the map where the tee is.'); }
function drawIt() { // tee and green are known, so the hole can be drawn. The par comes off the scorecard when there is one
  const { c, h } = H, G = h.grn, s = h.shots.map(x => x.p), len = Math.round(lineYds([...s.filter((p, i) => !i || yds(p, G) > 25), G])), known = (c.pars || [])[h.n - 1] || (c.holes.find(x => x.n === h.n) || {}).par; let par = known || (len < 255 ? 3 : len < 470 ? 4 : 5);
  const done = () => { const M = S.maps[c.id] = S.maps[c.id] || {}; M[h.n] = { tee: s[0].slice(), green: G.slice(), mid: par > 3 ? s.slice(1).filter(p => yds(p, G) > 60 && yds(p, s[0]) > 60).slice(0, par - 3).map(p => p.slice()) : [], par, times: 1 }; delete h.grn; save(); closeSheet(); const me = H.me; openHole(); if (me && !H.couch) { H.me = me; H.pos = me.slice(); } H.mode = 'whole'; hud(); fit(false); toast(`Hole ${h.n} is mapped, par ${par}.`, 'Undo', undo); };
  if (known) return done();
  const body = () => sheet(`<h3>Hole ${h.n}, about ${len} yards</h3><p class="dim">What’s the par?</p><div class="tri" style="margin:18px 0">${[3, 4, 5].map(p => `<button class="chip${p === par ? ' on' : ''}" style="flex:1;font-size:18px" data-p="${p}">Par ${p}</button>`).join('')}</div><button class="btn go" id="ok">Draw this hole</button>`, () => { $$('[data-p]').forEach(b => b.onclick = () => { par = +b.dataset.p; body(); }); $('#ok').onclick = done; }); hud(); body();
}
function wireMap() {
  if ($('#fin')) $('#fin').onclick = () => finishSheet(); if (!$('#mk')) return;
  $('#mk').onclick = () => { const { h } = H, t = performance.now(), p = spotNow(); if (H.tapped && t - H.tapped < 600) return; H.tapped = t; if (!h.shots.length) return setTee(p); snap('Mark'); rescore(h, () => h.shots.push(newShot(h.shots.at(-1).p, p))); h.at = p; save(); hud(); drawHole(); buzz(); const d = gap(h.shots, h.shots.length - 1); toast(d < 5 ? H.couch ? 'Marked in the same spot. Tap the photo first to put it somewhere else.' : 'Marked right by your last one.' : `${d} yards.`, 'Undo', undo); };
  $('#gr').onclick = () => setGreen(spotNow());
}
function selfMap(on) { // the map we have is wrong, or you'd simply rather draw this hole yourself
  const { c, h } = H, k = c.id + ':' + h.n; closeSheet(); h.log = []; delete h.fwd; if (on) { S.redo[k] = 1; delete (S.maps[c.id] || {})[h.n]; } else { delete S.redo[k]; delete (S.maps[c.id] || {})[h.n]; } h.shots = []; for (const q of ['at', 'aim', 'fin', 'hold', 'lost', 'grn']) delete h[q]; h.fin = null; if (S.maps[c.id] && !Object.keys(S.maps[c.id]).length) delete S.maps[c.id]; const me = H.me; save(); openHole(); if (me && !H.couch) settle(me); toast(on ? 'This hole is yours to map. Start on the tee.' : 'Back to the map that came with the app.');
}

/* ---------- which hole ---------- */
function holeSheet() {
  const { a, c } = H; sheet(`<h3>Go to a hole</h3><div class="hpk">${a.holes.map((h, i) => { const p = parOf(c, h.n); return `<button data-i="${i}" class="${i === a.i ? 'on' : ''}" ${i === a.i ? 'aria-current="true"' : ''}><b class="num">${h.n}</b><small>${h.fin ? `made ${h.fin.score}` : p ? 'par ' + p : 'no map'}</small></button>`; }).join('')}</div>`, () => $$('#sheet [data-i]').forEach(b => b.onclick = () => { closeSheet(); if (+b.dataset.i !== a.i) openHole(+b.dataset.i); }));
}

/* ---------- fingers on the hole: one moves the map, two zoom and turn it, a tap picks a spot, and holding adds a shot you forgot ---------- */
{
  const ov = $('#ov'), P = new Map(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = e => { const b = ov.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let g = null, two = null, glide = 0, tiled = 0, frame = 0, held = 0, tap = null;
  const small = () => Math.min(phone.clientWidth / H.c.img.w, phone.clientHeight / H.c.img.h) * .9, turned = a => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (H && view) drawHole(true); }); }; // one drawing a frame, however fast the fingers go
  const moved = () => { // keep the course under your finger, never the empty space around it
    const im = H.c.img, c = toM([phone.clientWidth / 2, phone.clientHeight / 2]); view.fx += clamp(c[0], im.x, im.x + im.w) - c[0]; view.fy += clamp(c[1], im.y - im.h, im.y) - c[1];
    const first = !H.cam, t = performance.now(); H.cam = { ...view }; if (t - tiled > 140) { tiled = t; tiles(view); } paint(); if (first && !H.edit) { if (H.panel !== 'hold') fold(); row(); }
  };
  const about = (q, k, turn = 0) => { const w = toM(q); view.s = clamp(view.s * k, small(), 9); view.ang -= turn; [view.fx, view.fy, view.cx, view.cy] = [w[0], w[1], q[0], q[1]]; moved(); };
  const still = () => { cancelAnimationFrame(glide); cancelAnimationFrame(tween); };
  const zoomTo = (q, k) => { still(); const me = H, s0 = view.s, t0 = performance.now(); if (calm()) { about(q, k); return drawHole(); } const go = t => { if (H !== me) return; const e = clamp((t - t0) / 240, 0, 1), want = s0 * Math.pow(k, 1 - Math.pow(1 - e, 3)); about(q, want / view.s); if (e < 1) glide = requestAnimationFrame(go); else drawHole(); }; glide = requestAnimationFrame(go); };
  const mine = () => H.couch || H.a.kind === 'range' || !!WK, aimAt = p => { H.aim = p; H.held = H.pos.slice(); const s = H.h.shots.at(-1); if (s && yds(s.p, H.pos) < 30) H.h.aim = close1(p); }; // a target chosen while you stand at the ball is remembered with the shot
  const what = (q, e) => { // what is under the finger
    if (H.edit) return far(q, toS(H.edit.p)) < 44 ? 'tee' : 'map'; if (H.rv) { const s = H.h.shots; for (const k of [H.rv, H.rv - 1]) if (far(q, toS(s[k].p)) < 28) return 'ball' + k; return 'map'; }
    const aim = H.g && (H.aim || H.auto), me = mine() && far(q, toS(H.pos)); if (aim && far(q, toS(aim)) < 30 && !(me !== false && me < 18)) return 'aim'; return me !== false && me < 30 ? 'me' : 'map';
  };
  ov.addEventListener('pointerdown', e => {
    if (!H || !view || (e.pointerType === 'mouse' && e.button)) return; still(); clearTimeout(held); const q = at(e), t = performance.now(); P.set(e.pointerId, q); ov.setPointerCapture(e.pointerId); H.busy = true;
    if (P.size === 2) { const [a, b] = [...P.values()]; two = { d: far(a, b) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], sum: 0, on: false }; if (g && g.mv && g.t !== 'map') finish(g); g = null; return; } if (P.size > 2) return;
    const again = tap && t - tap.t < 300 && far(q, tap.q) < 34; g = { q, last: q, t: again ? 'zoom' : what(q, e), mv: false, v: [0, 0], at: t, held: false }; if (again && tap.back) tap.back(); tap = null;
    if (!H.edit && !WK && !again && !(H.rv && g.t !== 'map')) held = setTimeout(() => { if (g && !g.mv && P.size === 1) { g.held = true; const p = toM(g.q); if (H.rv) { H.rv = null; H.cam = { ...view }; hud(); } holdPanel(p); } }, 480); // looking back at a shot counts too
  });
  ov.addEventListener('pointermove', e => {
    if (!H || !P.has(e.pointerId)) return; const q = at(e); P.set(e.pointerId, q);
    if (two) { // both fingers: the spot between them stays between them
      const [a, b] = [...P.values()], d = far(a, b) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], an = Math.atan2(b[1] - a[1], b[0] - a[0]); let turn = turned(an - two.a); two.sum += turn; if (!two.on) { if (Math.abs(two.sum) > .14) two.on = true; turn = 0; }
      view.cx += m[0] - two.m[0]; view.cy += m[1] - two.m[1]; about(m, d / two.d, turn); two.d = d; two.a = an; two.m = m; return;
    }
    if (!g || g.held || (!g.mv && far(q, g.q) < 7)) return; if (!g.mv) { clearTimeout(held); g.mv = true; g.last = q; g.at = performance.now(); if (g.t.startsWith('ball')) snap('Move'); return; }
    if (g.t === 'zoom') about(g.q, Math.exp((q[1] - g.last[1]) * .009));
    else if (g.t === 'aim') { aimAt(toM(q)); paint(); } else if (g.t === 'me') { drop(toM(q)); paint(); } else if (g.t === 'tee') { H.edit.p = toM(q); paint(); H.say && H.say(); } else if (g.t.startsWith('ball')) { H.h.shots[+g.t.slice(4)].p = toM(q); paint(); }
    else { const t = performance.now(), dt = Math.max(8, t - g.at); g.v = [(q[0] - g.last[0]) / dt, (q[1] - g.last[1]) / dt]; g.at = t; view.cx += q[0] - g.last[0]; view.cy += q[1] - g.last[1]; moved(); } g.last = q;
  });
  const drop = p => { // from the couch or the mat you are wherever you put the dot. If it was sitting on a ball you just marked, the ball goes with it
    const s = H.h.shots, k = s.length - 1, l = s[k]; if (!g.with && !WK && k > 0 && yds(l.p, H.pos) < 1) { snap('Move'); g.with = l; } H.pos = p; H.h.at = H.pos; H.aim = null; if (g.with) g.with.p = p.slice();
  };
  const finish = k => { // a drag has ended
    if (k.t === 'aim' || k.t === 'me' || k.t.startsWith('ball')) { const s = H.h.shots, i = k.t === 'me' ? s.length - 1 : +k.t.slice(4); if (WK && k.t === 'me' && s.length > 1) { s.at(-1).p = H.pos.slice(); delete s.at(-1).g; save(); return hud(); }
      if (k.with || k.t.startsWith('ball')) { s[i].p = close1(s[i].p); s[i].h = 1; delete s[i].e; delete s[i].z; refit(H.h, i); refit(H.h, i + 1); if (i === s.length - 1 && (H.couch || H.a.kind === 'range')) { H.pos = s[i].p.slice(); H.h.at = H.pos; } fold(); row(); }
      save(); if (H.g && !H.cam && !H.rv) return fit(); } drawHole();
  };
  const up = e => {
    if (!P.delete(e.pointerId)) return; clearTimeout(held); if (!P.size && H) H.busy = false; if (!H) { g = two = null; return; } if (two) { if (P.size < 2) { two = null; const [q] = [...P.values()]; g = q ? { q, last: q, t: 'map', mv: true, v: [0, 0], at: performance.now() } : null; drawHole(); } return; } if (!g) return; const q = at(e), k = g, t = performance.now(); g = null;
    if (k.held) return; if (e.type === 'pointercancel') return k.mv ? finish(k) : drawHole();
    if (k.t === 'zoom') return k.mv ? drawHole() : zoomTo(k.q, 1.9);
    if (k.mv) {
      if (k.t !== 'map') return finish(k); if (calm() || t - k.at > 60 || Math.hypot(...k.v) < .2) return drawHole();
      const me = H; let v = k.v.map(x => clamp(x, -3.2, 3.2)), t0 = t; const go = n => { if (H !== me || !H.cam) return; const dt = clamp(n - t0, 0, 40); t0 = n; v = v.map(x => x * Math.pow(.9955, dt)); view.cx += v[0] * dt; view.cy += v[1] * dt; moved(); if (Math.hypot(...v) > .025) glide = requestAnimationFrame(go); else drawHole(); }; glide = requestAnimationFrame(go); return;
    }
    { const r = $('.tl').getBoundingClientRect(); if (!H.edit && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) return drawHole(); } // the weather is only there to read
    tap = { q, t }; if (H.panel === 'hold') { H.pin = null; fold(); row(); return drawHole(); } if (H.edit) { H.edit.p = toM(q); H.say && H.say(); return drawHole(); } if (WK) return drawHole();
    const s = H.h.shots, hit = H.g ? s.findIndex((x, i) => i > 0 && (H.rv ? i !== H.rv : yds(x.p, H.pos) > 3) && far(q, toS(x.p)) < 20) : -1; if (hit > 0) { tap = null; return look(hit); } if (H.rv) return drawHole();
    const old = [H.pos, H.aim, H.held, H.h.aim, H.h.at]; tap.back = () => { [H.pos, H.aim, H.held] = old; for (const [i, n] of [[3, 'aim'], [4, 'at']]) if (old[i] === undefined) delete H.h[n]; else H.h[n] = old[i]; }; // a second tap means zoom, so the first one is taken back
    if (!H.g || H.a.kind === 'range') { if (mine()) { H.pos = toM(q); H.h.at = H.pos; H.aim = null; } } else aimAt(toM(q)); save(); drawHole();
  };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  ov.addEventListener('wheel', e => { if (!H || !view) return; e.preventDefault(); still(); about(at(e), Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022))); clearTimeout(ov.wt); ov.wt = setTimeout(() => H && drawHole(), 160); }, { passive: false });
  ov.addEventListener('contextmenu', e => e.preventDefault());
  { // the scorecard: the line above the bottom bar, tapped or pulled up. Nothing on the map opens it
    const b = $('#hud'); let s = null, ate = 0; b.addEventListener('pointerdown', e => { s = H && !H.edit && !WK && e.isPrimary && e.target.closest('.bar') ? [e.clientX, e.clientY] : null; });
    b.addEventListener('pointermove', e => { if (!s) return; const up = s[1] - e.clientY; if (up > 26 && up > 1.2 * Math.abs(e.clientX - s[0])) { s = null; ate = performance.now(); buzz(); scoreSheet(); } });
    ['pointerup', 'pointercancel'].forEach(t => b.addEventListener(t, () => { s = null; })); b.addEventListener('click', e => { if (performance.now() - ate < 700) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  addEventListener('resize', () => { if (H) fit(false); });
}

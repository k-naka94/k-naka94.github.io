// Good Lies play: course list, the hole view, scorecard, finish sheet, map-it-as-you-play
let tab = 'play', playSeg = 'courses', H = null, view = null, tween = 0;

/* ---------- small ui helpers ---------- */
const DROID = /Android/.test(navigator.userAgent);
const phone = $('#phone'), sheetEl = $('#sheet');
// Screens change the way the iPhone Duo opens: the old one softens like frosted glass while the new one comes into focus
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function melt(fn, quick) {
  if (calm() || !document.startViewTransition) { fn(); if (!calm()) { const v = $('#view'); v.classList.remove('soft'); void v.offsetWidth; v.classList.add('soft'); } return; }
  const r = document.documentElement; r.classList.toggle('quick', !!quick); const t = document.startViewTransition(fn); t.ready.catch(() => { }); t.finished.catch(() => { });
}
function paintCap() { // the clock area matches whatever is right under it
  const y = $('#view').scrollTop, mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), A = [20, 58, 43], B = [13, 31, 24], C = [10, 12, 11]; let c = phone.classList.contains('play') ? [10, 19, 15] : y < 230 ? mix(A, B, clamp(y / 230, 0, 1)) : mix(B, C, clamp((y - 230) / 290, 0, 1));
  if (phone.classList.contains('open')) c = mix(c, [3, 8, 6], .5); const v = `rgb(${c})`; if (paintCap.v === v) return; paintCap.v = v; document.documentElement.style.setProperty('--cap', v); $('meta[name=theme-color]').content = v;
}
$('#view').addEventListener('scroll', paintCap, { passive: true });
if (navigator.standalone) { const t = document.createElement('i'); t.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)'; document.body.append(t); const look = () => document.documentElement.classList.toggle('old', t.offsetHeight > 0 && innerHeight > innerWidth); look(); addEventListener('resize', look); setTimeout(look, 600); }
function sheet(html, wire) { mover.stop(); const was = phone.classList.contains('open'); sheetEl.innerHTML = `<div class="${was ? 'swap' : ''}">${html}</div>`; sheetEl.scrollTop = 0; $('#toast').classList.remove('on'); phone.classList.add('open'); paintCap(); sock.stop(); wire && wire(sheetEl); }
function closeSheet() { mover.stop(); phone.classList.remove('open'); paintCap(); if (H) sock.start(); else if (tab === 'play' && S) setTimeout(locate, 450); }
$('#scrim').onclick = closeSheet; sheetEl.addEventListener('click', e => { const b = e.target.closest('[data-shut]'); if (b) { closeSheet(); if (b.dataset.shut) statsTab(); } }); // buttons that only close the sheet
let toastT = 0; function toast(t, act, fn) { // a short note, with one button when there is something to take back
  const e = $('#toast'), off = () => e.classList.remove('on', 'act'); e.textContent = t; e.classList.toggle('act', !!fn); if (fn) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { clearTimeout(toastT); off(); fn(); }; e.append(b); }
  seat(); e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(off, fn ? 6000 : 3200);
}
function seat() { const e = $('#toast'); requestAnimationFrame(() => { const d = H && !phone.classList.contains('open') && $('#dock'); e.style.bottom = d ? phone.clientHeight - d.offsetTop + 14 + 'px' : ''; }); } // on a hole, notes sit just above the buttons and never cover them
{ let y0 = null; sheetEl.addEventListener('touchstart', e => y0 = sheetEl.scrollTop <= 0 ? e.touches[0].clientY : null, { passive: true }); sheetEl.addEventListener('touchend', e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) closeSheet(); }, { passive: true }); }

/* ---------- windsock: seen from above, streams the way the wind blows on this hole ---------- */
function windsock(x, mx, my, to, w, t, z) { // seen from above. to: which way it blows on the screen, w: mph, t: the clock, z: size
  const k = clamp(w / 18, 0, 1), dx = Math.sin(to), dy = -Math.cos(to), L = (26 + 38 * Math.sqrt(k)) * z, N = 30, R0 = 10.5 * z, R1 = 5.2 * z, spd = 2.5 + w * .45, amp = (w < 1 ? 0 : 5 * (1 - k * .62)) * z, ax = mx - dx * L * .5, ay = my - dy * L * .5;
  const P = i => { const s = i / N, f = Math.sin(t * spd - s * 5.5) * amp * s * s + Math.sin(t * .9) * 2.4 * z * s; return [ax + dx * L * s - dy * f, ay + dy * L * s + dx * f]; }, C = [...Array(N + 1)].map((_, i) => P(i)), T = C.map((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }), rad = i => R0 + (R1 - R0) * i / N, side = (i, q) => [C[i][0] - T[i][1] * rad(i) * q, C[i][1] + T[i][0] * rad(i) * q];
  const band = (a, b) => { x.beginPath(); for (let i = a; i <= b; i++) x.lineTo(...side(i, 1)); for (let i = b; i >= a; i--) x.lineTo(...side(i, -1)); x.closePath(); };
  x.save(); x.lineJoin = 'round'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 7 * z; x.shadowOffsetY = 3 * z; band(0, N); x.fillStyle = '#c98d2c'; x.fill(); x.shadowColor = 'transparent';
  for (let b = 0; b < 5; b++) { band(b * 6, b * 6 + 6); x.fillStyle = b % 2 ? '#fbf6e8' : '#eeb13f'; x.fill(); }
  const lit = -T[N >> 1][1] * -.6 + T[N >> 1][0] * -.8 > 0 ? 1 : -1, run = (q, wd, ink) => { x.beginPath(); for (let i = 0; i <= N; i++) x.lineTo(...side(i, q)); x.lineWidth = wd * z; x.strokeStyle = ink; x.stroke(); }; // round in the light: bright along the top left, darker underneath
  band(0, N); x.clip(); run(-lit * .98, 9, 'rgba(70,38,0,.2)'); run(-lit * 1.02, 4.5, 'rgba(60,30,0,.26)'); run(lit * .42, 4.2, 'rgba(255,255,255,.26)'); run(lit * .5, 1.8, 'rgba(255,255,255,.42)'); x.restore();
  x.save(); x.translate(ax, ay); x.rotate(Math.atan2(T[0][1], T[0][0])); x.beginPath(); x.ellipse(0, 0, 3.4 * z, R0, 0, 0, 7); x.fillStyle = '#5b3a0c'; x.fill(); x.lineWidth = 1.8 * z; x.strokeStyle = '#fff'; x.stroke(); x.restore();
  x.beginPath(); x.arc(ax, ay, 3.2 * z, 0, 7); x.fillStyle = '#f4f7f5'; x.fill(); x.lineWidth = 1.2 * z; x.strokeStyle = '#26342d'; x.stroke();
}
const inkOf = (v, S) => { let i = 1; while (i < S.length - 1 && v > S[i][0]) i++; const [a, p] = S[i - 1], [b, q] = S[i], k = clamp((v - a) / (b - a), 0, 1); return `rgb(${p.map((x, j) => Math.round(x + (q[j] - x) * k))})`; };
const tempInk = t => inkOf(t, [[30, [126, 194, 255]], [48, [160, 220, 246]], [64, [190, 236, 206]], [76, [246, 220, 138]], [88, [255, 178, 92]], [100, [255, 132, 84]]]), windInk = w => inkOf(w, [[3, [224, 234, 229]], [6, [147, 219, 172]], [11, [244, 214, 132]], [17, [255, 168, 88]], [25, [255, 122, 92]]]); // cold blue to hot orange, still white to strong orange
const sock = {
  id: 0, t: 0, calmed: matchMedia('(prefers-reduced-motion:reduce)').matches,
  start() { this.stop(); if (!H || document.hidden || phone.classList.contains('open')) return this.draw(); if (this.calmed) return this.draw(); this.id = setInterval(() => this.draw(), 66); }, // 15 frames a second is plenty and easy on the battery
  stop() { clearInterval(this.id); this.id = 0; },
  draw() {
    const cv = $('#sock'); if (!cv || !view) return; const c = condNow(), x = cv.getContext('2d'), D = Math.min(3, Math.ceil(devicePixelRatio || 2)), W = 104, Q = 84; if (cv.width !== W * D) { cv.width = W * D; cv.height = Q * D; }
    this.t += .066; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, Q); windsock(x, W / 2, Q / 2, (c.d + 180) * RAD - view.ang, c.w, this.t, 1);
  }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { sock.stop(); gps.stop(); lockScreen.now(); } else if (H) { sock.start(); gps.start(); lockScreen.show(true); } });

/* ---------- gps: only while a hole is on screen ---------- */
let COUCH = true; // on when you are nowhere near the course; decided for you when a round starts
function whereAmI(c) {
  COUCH = true; if (S.couch === 'on' || !navigator.geolocation || !S.active || S.active.kind === 'range') return;
  navigator.geolocation.getCurrentPosition(p => { const far = Math.hypot((p.coords.latitude - c.ll[0]) * 69, (p.coords.longitude - c.ll[1]) * 50); COUCH = far > 2; if (H && H.c === c) { H.couch = COUCH; if (!COUCH) { toast('GPS is on. Have a good one.'); gps.start(); } drawHole(); } }, () => { }, { maximumAge: 60000, timeout: 12000 });
}
const gps = {
  id: null, lost: false, // a dropped signal is only a pause. It never turns a real round into couch mode
  start() { if (!H || H.couch || this.id !== null || !navigator.geolocation) return; this.id = navigator.geolocation.watchPosition(p => this.got(p), e => { if (e.code === 1) { this.stop(); if (H) { H.couch = COUCH = true; drawHole(); } return toast('Location is off for Good Lies, so couch mode is on.'); } if (!this.lost && Date.now() - ((this.at || {}).t || 0) > 6e4) { this.lost = true; toast('Looking for GPS. These numbers are from your last spot.'); } }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 }); },
  stop() { if (this.id !== null) navigator.geolocation.clearWatch(this.id); this.id = null; },
  got(p) { if (!H) return; this.lost = false; const c = H.c, k = Math.cos(c.ll[0] * RAD), m = la => Math.log(Math.tan(Math.PI / 4 + la * RAD / 2)) * 6378137 * k, q = [(p.coords.longitude - c.ll[1]) * RAD * 6378137 * k, m(p.coords.latitude) - m(c.ll[0])]; if (p.coords.accuracy > 900 && !this.vague) { this.vague = true; toast('Turn on Precise Location for Good Lies to get yardages.'); } if (Math.hypot(...q) > 4000 || p.coords.accuracy > 40) return; this.at = { q, c, t: Date.now(), e: p.coords.accuracy * YD }; settle(q); }
};
const lockScreen = { // only in the iPhone and Android apps: your yardages keep going on the locked screen. The phone does the measuring there, since this page sleeps
  was: '',
  show(again) { // always the hole being played, even while you look back at another one
    if (!window.NATIVE || !NATIVE.lock || !H) return; const { c, a } = H, h = a.holes[a.now ?? a.i], still = H.couch || a.kind === 'range'; if (S.lock === false || h.fin) return this.hide(); // still: no GPS to follow, so it shows the spot you left the ball
    const at = h === H.h ? (!still && H.me) || H.pos : h.at || (h.shots.at(-1) || {}).p || H.pos, cd = condNow(), key = JSON.stringify([c.id, h.n, a.tee, liveScore(), cd.t, cd.w, cd.d, cd.h, still, still ? at.map(Math.round) : 0]); if (key === this.was && !again) return; const g = geom(c, h.n); if (!g) return this.hide();
    const first = !this.was || again; this.was = key; clearTimeout(this.t); this.next = () => { this.next = null; clearTimeout(this.t); NATIVE.lock.show({ ...this.pack(c, g, h.n, a.tee, a.date, toPar(liveScore()), at, cd), still }); };
    if (first || !still) this.next(); else this.t = setTimeout(() => this.next && this.next(), 250); // you may be dragging the ball
  },
  now() { if (this.next) this.next(); }, // the phone is being locked
  pack(c, g, n, tee, date, score, at, cd) { const near = p => p.map(v => Math.round(v * 100) / 100); return { round: c.id + date, course: c.name, hole: n, par: g.par, card: Math.round(holeLen(c, n, tee)), tee: teeName(c, tee) || '', score, ll: c.ll, green: g.green.map(near), mid: near(mid(g.green)), at: near(at), air: airX(cd), tail: tailX(), wind: cd.w, from: cd.d, temp: Math.round(cd.t), hills: height(c, at) === null || height(c, mid(g.green)) === null ? null : nearHills(c, [...g.line, ...g.green, at]) }; },
  example() { // so you can see it from the couch. It clears itself
    const c = COURSES.find(x => x.full && x.area === S.me.area) || COURSES.find(x => x.full), g = geom(c, 1), tee = (c.tees.find(t => t.id === S.me.tee) || c.tees[0] || {}).id, L = playLine(c, 1, tee)[0], G = mid(g.green), k = Math.min(1, 150 / yds(L, G));
    NATIVE.lock.example(this.pack(c, g, 1, tee, 'example', 'E', [G[0] + (L[0] - G[0]) * k, G[1] + (L[1] - G[1]) * k], { ...S.cond, el: c.el || 0 })); toast('Lock your phone to see an example. It goes away in about a minute.');
  },
  hide() { if (this.was) { this.was = ''; this.next = null; clearTimeout(this.t); NATIVE.lock.hide(); } }
};
const SKY = [ // two free forecasts, no sign-up: if the first is busy or down, the National Weather Service answers
  async ([a, o]) => { const j = (await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${o}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&temperature_unit=fahrenheit&wind_speed_unit=mph`)).json()).current; return { t: Math.round(j.temperature_2m), h: j.relative_humidity_2m, w: Math.round(j.wind_speed_10m), d: j.wind_direction_10m, by: 'Open-Meteo' }; },
  async ([a, o]) => { const get = async u => (await (await fetch(u)).json()).properties, p = await get(`https://api.weather.gov/points/${a.toFixed(4)},${o.toFixed(4)}`), now = (await get(p.forecastHourly)).periods.find(x => new Date(x.endTime) > new Date()), w = now.windSpeed.match(/\d+/g).map(Number), d = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'].indexOf(now.windDirection); return { t: now.temperature, h: now.relativeHumidity.value, w: Math.round(avg(w)), d: Math.max(0, d) * 22.5, by: 'the National Weather Service' }; }
];
let asking = false;
async function weather(c) { // where no forecast comes through, the last numbers stay and the sheet says so
  if (!S.cond.live || asking || (S.cond.for === c.id && Date.now() - S.cond.at < 9e5)) return; asking = true;
  for (const ask of SKY) try { const n = await ask(c.ll); if ([n.t, n.w, n.d].every(Number.isFinite)) { Object.assign(S.cond, n, { at: Date.now(), for: c.id }); save(); if (H) drawHole(); break; } } catch (e) { }
  asking = false;
}

/* ---------- your rounds ---------- */
const rounds = { ...SCOPE('course', 'all'), sort: 'new' }, played = () => S.rounds.filter(r => r.kind === 'course');
function roundList() { // years of rounds stay findable: filtered like Stats, then grouped by month, by score or by course
  const every = played(), s = rounds; if (!every.length) return '<div class="card"><p class="say" style="font-size:22px">No rounds yet.</p><p class="dim" style="margin-top:6px">Pick a course and tee off.</p></div>'; const all = every.filter(r => inDates(r.date, s) && fitsRound(r, s));
  const row = r => { const s = saltOf(r), n = r.holes.length; return `<div class="swp rw"><span class="del" aria-hidden="true">${ico.bin}</span><button class="row" data-r="${r.id}">${crest(course(r.cid))}<span><b>${esc(course(r.cid).name)}</b><small>${nice(r.date)}${n < 18 ? `, ${n} holes` : ''}${s ? ', ' + s.why : ''}</small></span><span style="text-align:right"><b class="n" style="font-size:22px">${rScore(r)}</b><small>${toPar(rScore(r) - rPar(r))}</small></span></button></div>`; }, over = r => (rScore(r) - rPar(r)) * 18 / r.holes.length;
  const by = k => { const m = new Map(); all.slice().reverse().forEach(r => { const g = k(r); m.has(g) ? m.get(g).push(r) : m.set(g, [r]); }); return [...m]; };
  const body = !all.length ? '<div class="card" style="margin-top:12px"><p class="dim">No rounds match that. Try a wider stretch of time, or reset the filter.</p></div>' : s.sort === 'best' ? all.slice().sort((a, b) => over(a) - over(b)).map(row).join('') : (s.sort === 'course' ? by(r => course(r.cid).name).sort((a, b) => b[1].length - a[1].length) : by(r => day(r.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))).map(([g, l], i) => `<details class="grp" ${i < 3 ? 'open' : ''}><summary><b>${esc(g)}</b><span class="dim sm">${l.length === 1 ? '1 round' : l.length + ' rounds'}${l.length > 1 ? ', ' + toPar(Math.round(avg(l.map(over)))) + ' average' : ''}</span></summary>${l.map(row).join('')}</details>`).join('');
  return (every.length > 1 ? filterBar(s, { n: all.length, unit: 'round', dates: every.map(r => r.date), courses: tally(every), hard: true, len: true, salt: true, sorts: [['new', 'Newest first'], ['best', 'Best first'], ['course', 'By course']] }) : '') + `<div class="rl">${body}</div>`;
}
/* ---------- swipe a round away: one in progress asks first, a saved one goes at once and can come straight back ---------- */
function swipeAway(el, tap, gone) { // a tap opens it. A swipe left far enough asks first, and anything less springs back
  const card = el.querySelector('.card,.row'); let x0 = null, y0 = 0, t0 = 0, dx = 0, go = false;
  card.onpointerdown = e => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; dx = 0; go = false; };
  card.onpointermove = e => { if (x0 === null) return; const a = e.clientX - x0; if (!go) { if (Math.abs(a) < 8 || Math.abs(a) < Math.abs(e.clientY - y0)) return; go = true; card.setPointerCapture(e.pointerId); el.classList.add('mv'); card.style.transition = 'none'; } dx = Math.min(0, a); const by = dx < -150 ? -150 + (dx + 150) * .3 : dx; card.style.transform = `translateX(${by}px)`; el.style.setProperty('--by', -by + 'px'); el.classList.toggle('far', dx < -90); };
  card.onpointerup = card.onpointercancel = e => { if (x0 === null) return; x0 = null; if (!go) return; const far = e.type === 'pointerup' && (dx < -90 || (dx < -45 && -dx / Math.max(1, e.timeStamp - t0) > .7)); card.style.transition = ''; setTimeout(() => go = false, 60); if (far && !tap) return gone(); card.style.transform = ''; el.style.setProperty('--by', '0px'); setTimeout(() => el.classList.remove('mv', 'far'), 300); if (far) gone(); };
  card.onclick = e => { if (go) e.stopPropagation(); else if (tap) tap(); };
}
function binRound(r) { const i = S.rounds.indexOf(r); S.rounds.splice(i, 1); S.trash.unshift({ r, at: Date.now() }); save(); return () => { const k = S.trash.findIndex(x => x.r === r); if (k < 0) return; S.trash.splice(k, 1); S.rounds.splice(i, 0, r); save(); }; } // hands back the way to undo it
function sameSpot() { // draw the list again without losing your place in it
  const v = $('#view'), y = v.scrollTop, open = new Map($$('.grp').map(g => [g.querySelector('summary b').textContent, g.open])); playTab(); $$('.grp').forEach(g => { const o = open.get(g.querySelector('summary b').textContent); if (o !== undefined) g.open = o; }); $('#view').scrollTop = y;
}
function wireRows() {
  $$('.swp.rw').forEach(el => { const r = S.rounds.find(x => x.id === el.querySelector('.row').dataset.r); swipeAway(el, null, () => {
    const done = () => { const undo = binRound(r); sameSpot(); toast('Round deleted.', 'Undo', () => { undo(); if (tab === 'play' && !H) sameSpot(); else if (!H) show(tab, 1); }); };
    if (calm()) return done(); el.style.height = el.offsetHeight + 'px'; void el.offsetHeight; el.classList.add('out'); setTimeout(done, 260);
  }); });
}
function binActive() { // holes you finished wait with your deleted rounds. Nothing finished, nothing to keep
  const r = packRound(S.active); if (r.holes.length) S.trash.unshift({ r, at: Date.now() }); S.active = null; save(); lockScreen.hide(); return r.holes.length;
}
function dropSheet(then) {
  const a = S.active, n = a.holes.filter(h => h.fin).length, m = a.holes.length, half = a.holes.some(h => !h.fin && h.shots.length > 1);
  sheet(`<div class="warn"><span class="wi">${ico.bin}</span><h3>Delete this round?</h3><p><b>${esc(course(a.cid).name)}</b><br>${nice(a.date)}${a.kind === 'range' ? ', from the mat' : ''}</p><p class="dim sm">${n ? `${n} of ${m} holes ${n === 1 ? 'is' : 'are'} scored. ${n === 1 ? 'It goes' : 'They go'} to Deleted rounds in your profile for ${KEEP} days.${half ? ' Shots on a hole you haven’t finished are gone for good.' : ''}` : `No holes are scored yet${half ? ', and the shots you marked will be gone' : ''}. This can’t be undone.`}</p></div><button class="btn red" id="dy">${ico.bin}Delete round</button><button class="btn" id="dk">Keep it</button>`, () => {
    $('#dk').onclick = closeSheet; $('#dy').onclick = () => { const kept = binActive(); closeSheet(); then(); toast(kept ? 'Round deleted. It’s in your profile if you want it back.' : 'Round deleted.'); };
  });
}
function keepOffline(c) { if (window.claude || window.NATIVE || !navigator.onLine) return; const go = () => c.img.k.forEach((k, i) => setTimeout(() => { new Image().src = `${pic(c)}/${k % 100}-${k / 100 | 0}.webp`; }, i * 120)); (window.requestIdleCallback || setTimeout)(go); } // the whole course is on the phone before the first dead zone
const liveScore = () => sum(S.active.holes.filter(h => h.fin).map(h => h.fin.score - h.fin.par));

/* ---------- hole view ---------- */
function openHole(i, dir) {
  const a = S.active, c = course(a.cid); if (i !== undefined) a.i = i; if (!a.holes[a.i].fin && !(dir < 0)) a.now = a.i; if (H) clearTimeout(H.pt);
  const h = a.holes[a.i], g = geom(c, h.n), L = g && playLine(c, h.n, a.tee);
  if (h.shots.length === 0 && g) h.shots = [{ p: L[0] }];
  const last = h.shots.at(-1);
  const same = H && H.c === c && view && !H.cam, old = view;
  H = { c, a, h, g, L, pos: (h.at || (last && last.p) || [0, 0]).slice(), aim: null, mode: 'auto', panel: null, rv: null, cam: null, edit: null, couch: COUCH };
  const seen = !H.couch && gps.at && gps.at.c === c && Date.now() - gps.at.t < 6e4 ? gps.at.q : null, prev = a.holes[a.i - 1], pm = prev && geom(c, prev.n), was = prev && prev.shots.at(-1);
  if (!g && !last && !h.at) H.pos = (pm ? mid(pm.green) : was ? was.p : [0, 0]).slice(); // no map yet: start from where you are, or the last place you were
  phone.classList.add('play'); paintCap(); const img = $('#photo'); $('#hole').hidden = false;
  if (img.dataset.c !== c.id) { img.dataset.c = c.id; img.innerHTML = wholePic(c); }
  if (seen) { H.busy = true; settle(seen); H.busy = false; } view = same && !calm() ? old : null; hud(same); fit(!!view, 760); save(); sock.start(); gps.start(); weather(c);
}
const wholePic = c => `<img src="${pic(c)}.webp" alt="" style="width:${c.img.w}px;height:${c.img.h}px">`, lay = (v, im) => { const c = Math.cos(v.ang), s = Math.sin(v.ang), dx = im.x - v.fx, dy = im.y - v.fy; return `matrix(${v.s * c},${-v.s * s},${v.s * s},${v.s * c},${v.cx + v.s * (dx * c - dy * s)},${v.cy - v.s * (dx * s + dy * c)})`; }; // the whole-course photo, and where it sits for a view
function tiles(v, c = H.c, box = $('#photo'), W = phone.clientWidth, Ht = phone.clientHeight, m = 60) { // only the sharp photo pieces you can see, added as you need them
  const im = c.img, keep = view; view = v; const at = [[-m, -m], [W + m, -m], [W + m, Ht + m], [-m, Ht + m]].map(toM); view = keep; const xs = at.map(q => q[0]), ys = at.map(q => q[1]), T = im.t;
  const need = im.k.filter(k => { const x = im.x + (k % 100) * T, y = im.y - (k / 100 | 0) * T; return !(x > Math.max(...xs) || x + T < Math.min(...xs) || y < Math.min(...ys) || y - T > Math.max(...ys)); }); if (need.length > 34) return; // far enough out that the whole-course photo is just as sharp
  need.forEach(k => { const i = k % 100, j = k / 100 | 0, id = `t${k}`; if (box.querySelector('.' + id)) return; const e = new Image(); e.className = id; e.alt = ''; e.decoding = 'async'; e.style.cssText = `left:${i * T}px;top:${j * T}px;width:${Math.min(T, im.w - i * T) + .4}px;height:${Math.min(T, im.h - j * T) + .4}px`; e.onload = () => e.classList.add('on'); e.src = `${pic(c)}/${i}-${j}.webp`; box.append(e); });
  if (box.children.length > 60) { const on = new Set(need.map(k => 't' + k)); [...box.children].slice(1).forEach(e => { if (box.children.length > 45 && !on.has(e.className.split(' ')[0])) e.remove(); }); }
}
function goBack() { // Android's back button: close what is on top, then step out one screen at a time. False means there is nothing left to close
  if (phone.classList.contains('open')) { closeSheet(); return true; }
  const b = $('#no') || (!H && ($('#bk0') || $('#fe'))); if (b) { b.click(); return true; }
  if (H) { leaveHole(); return true; } if (tab !== 'play') { show('play'); return true; } return false;
}
function goHome() { // the round waits at the top of the first page. At a real course the Lock Screen keeps going too
  tab = 'play'; const n = S.told3 || 0; leaveHole(!H.couch && H.a.kind !== 'range'); if (n < 2) { S.told3 = n + 1; save(); toast('Your round is saved. Tap Continue to get back to it.'); }
}
function leaveHole(going) { if (WK && H) unwalk(); WK = null; closeSheet(); if (going !== true) lockScreen.hide(); melt(() => { sock.stop(); gps.stop(); H = null; view = null; $('#hole').hidden = true; $('#hud').innerHTML = ''; phone.classList.remove('play'); show(tab, 1); }); }

const aheadPts = () => { const { L, g, pos } = H; if (!g) return null; const at = along(L, pos); return [pos, ...L.slice(at.seg), ...g.green]; };
function framed(all, ang, b, most = 5.4) { // the view that fits these spots inside a box on the screen, turned so that ang points up
  const r = [Math.cos(ang), -Math.sin(ang)], u = [Math.sin(ang), Math.cos(ang)], X = all.map(p => p[0] * r[0] + p[1] * r[1]), Y = all.map(p => p[0] * u[0] + p[1] * u[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  const s = Math.min(b.h / (y1 - y0), b.w / Math.max(8, x1 - x0), most), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { fx: mx * r[0] + my * u[0], fy: mx * r[1] + my * u[1], ang, s, cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
}
function wantView() { // fill the screen with what is left to play, tee at the bottom and green at the top
  if (H.cam) return { ...H.cam };   // you moved the map, so it stays where you put it
  const W = phone.clientWidth, Ht = phone.clientHeight, sat = $('.tl') ? $('.tl').offsetTop : 40, top = sat + 76, bot = WK && $('#dock') ? $('#dock').offsetHeight + 112 : 176, side = 50; // while you fix a hole the panel is taller, and the ball has to stay in sight
  if (!H.g) return { fx: H.pos[0], fy: H.pos[1], ang: (view || { ang: 0 }).ang || 0, s: Math.min(W, Ht) / 300, cx: W / 2, cy: Ht * .56 };
  const whole = H.mode === 'whole', gc = mid(H.g.green), near = H.mode === 'green', rv = H.rv && [H.h.shots[H.rv - 1].p, H.h.shots[H.rv].p], bk = near && (() => { const a = H.L.at(-2) || H.pos, d = Math.hypot(a[0] - gc[0], a[1] - gc[1]) || 1; return [gc[0] + (a[0] - gc[0]) / d * 55, gc[1] + (a[1] - gc[1]) / d * 55]; })();
  const all = near ? [bk, ...H.g.green] : rv ? [...rv, ...(yds(rv[1], gc) < 45 ? H.g.green : [])] : whole ? [...H.L, ...H.g.green, ...H.h.shots.map(s => s.p), H.pos] : aheadPts(), from = near ? bk : rv ? rv[0] : whole ? H.L[0] : H.pos, to = rv && !near && yds(...rv) > 8 ? rv[1] : gc, ang = Math.atan2(to[0] - from[0], to[1] - from[1]);
  return framed(all, ang, { x: side, y: top, w: W - side * 2, h: Ht - top - bot });
}
function fit(anim = true, ms = 520) {
  const to = wantView(); if (!H.cam) H.seenAt = H.me && H.me.slice(); cancelAnimationFrame(tween); tiles(to); if (!anim || !view || sock.calmed) { view = to; drawHole(); return; }
  const a = { ...view }, t0 = performance.now(), da = ((to.ang - a.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const f = t => { const k = clamp((t - t0) / ms, 0, 1), e = ms > 600 ? ease(k) : 1 - Math.pow(1 - k, 4), out = ms > 600 ? 1 - .22 * Math.sin(Math.PI * e) : 1; view = { ang: a.ang + da * e, s: a.s * Math.pow(to.s / a.s, e) * out }; for (const q of ['fx', 'fy', 'cx', 'cy']) view[q] = a[q] + (to[q] - a[q]) * e; drawHole(k < 1); if (k < 1) tween = requestAnimationFrame(f); }; tween = requestAnimationFrame(f);
}
const toS = p => { const v = view, dx = p[0] - v.fx, dy = p[1] - v.fy, c = Math.cos(v.ang), s = Math.sin(v.ang); return [v.cx + v.s * (dx * c - dy * s), v.cy - v.s * (dx * s + dy * c)]; };
const toM = q => { const v = view, x = (q[0] - v.cx) / v.s, y = (v.cy - q[1]) / v.s, c = Math.cos(v.ang), s = Math.sin(v.ang); return [v.fx + x * c + y * s, v.fy - x * s + y * c]; };
function autoAim(pos = H.pos) { // where your clubs say to put this one
  const { L, g } = H, d = yds(pos, mid(g.green)), tee = H.h.shots.length <= 1, w = club('3w').mu; if (g.par === 3 && tee) return null;
  const br = bearing(pos, L[Math.min(L.length - 1, along(L, pos).seg)]), one = q => q * airX(condNow()) * windX(condNow(), br); if (plays(d, br) < (tee ? w : club('3h').mu)) return null;
  let go = tee ? one(w) : Math.min(one(w), Math.max(60, d - 95)); go = Math.min(go, d - 40);
  const at = along(L, pos); let from = pos; for (let i = at.seg; i < L.length; i++) { const e = yds(from, L[i]); if (e >= go) { const k = go / e; return [from[0] + (L[i][0] - from[0]) * k, from[1] + (L[i][1] - from[1]) * k]; } go -= e; from = L[i]; } return null;
}
const bub = (x, y, pl, nm) => { const w1 = wide(pl, '600 20px InterD'), w2 = wide(nm, '600 15px Inter'), w = Math.round(w1 + w2 + (nm ? 6 : 0) + 28), l = -(w1 + (nm ? 6 : 0) + w2) / 2; const W = phone.clientWidth, R = $('#tot'), Lf = $('.tl'), rb = R ? R.offsetTop + R.offsetHeight + 22 : 0, lb = Lf ? Lf.offsetTop + Lf.offsetHeight + 22 : 0, X = x; x = clamp(X + w / 2 + 11, w / 2 + 8, W - w / 2 - 8);
  if (R && y < rb && x + w / 2 > W - R.offsetWidth - 20) { x = X - w / 2 - 11; if (x - w / 2 < (y < lb ? Lf.offsetWidth + 20 : 8)) { x = clamp(X + w / 2 + 11, w / 2 + 8, W - w / 2 - 8); y = rb; } } return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="${-w / 2}" y="-19" width="${w}" height="38" rx="19" fill="rgba(10,18,14,.78)" stroke="rgba(255,255,255,.28)" stroke-width=".7"/><text x="${l}" y="7" fill="#fff" style="font:600 20px InterD">${pl}</text><text x="${l + w1 + 6}" y="6" fill="#ecca80" style="font:600 15px Inter">${nm}</text></g>`; };
const wide = (() => { const c = document.createElement('canvas').getContext('2d'); return (t, f) => { c.font = f; return c.measureText(t).width; }; })();
const meDot = ([x, y]) => `<circle cx="${x}" cy="${y}" r="27" fill="url(#meg)"/><circle cx="${x}" cy="${y}" r="10.500" fill="#fff"/><circle cx="${x}" cy="${y}" r="7.500" fill="#2f86ff"/>`; // you, in the blue everyone knows from maps
const AIMS = { // the target marker: a crosshair, or a golf ball if you'd rather. cut: where the lines stop, so the middle stays clear
  cross: { name: 'Crosshair', cut: 20, art: ['rgba(6,16,11,.55)" stroke-width="4.8', '#fff" stroke-width="2.4'].map(s => `<path d="M0 -20V-9M0 20V9M-20 0H-9M20 0H9" fill="none" stroke-linecap="round" stroke="${s}"/>`).join('') + '<circle r="2.600" fill="#f0c862" stroke="rgba(6,16,11,.55)" stroke-width="1"/>' },
  ball: { name: 'Golf ball', cut: 10, art: `<ellipse cy="9.500" rx="9" ry="3" fill="rgba(0,0,0,.45)"/><circle r="10" fill="url(#gb)" stroke="rgba(20,30,25,.55)" stroke-width=".8"/>${[[-4.6, -3.4], [0, -5.2], [4.6, -3.4], [-2.4, -.8], [2.6, -.8], [-5.6, 1.4], [5.8, 1.4], [0, 2.4], [-3.2, 5], [3.4, 5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.250" fill="#9aa5a0" fill-opacity=".75"/>`).join('')}` }
}, aimNow = () => AIMS[S.mark] || AIMS.cross, aimMark = ([x, y]) => `<g transform="translate(${x} ${y})">${aimNow().art}</g>`;
const ballDot = ([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#e0ba62" stroke="#10271c" stroke-width="1.500"/>`;
function drawHole(moving) {
  if (!H || !view) return; const v = view; $('#photo').style.transform = lay(v, H.c.img);
  ground.draw(v); if (!moving) nums();
  const path = p => p.map(q => toS(q).map(x => x.toFixed(1)).join(',')).join(' '), ov = $('#ov'), o = [], { g, h, pos } = H;
  const balls = me => h.shots.slice(1).forEach(s => { const q = toS(s.p); if (Math.hypot(q[0] - me[0], q[1] - me[1]) > 9) o.push(ballDot(q)); });
  const flag = q => `<path d="M${q[0]} ${q[1]}v-22l11 5-11 5" fill="#e0ba62" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/><circle cx="${q[0]}" cy="${q[1]}" r="2.500" fill="#fff"/>`, done = () => { ov.innerHTML = o.join(''); if (!moving) { tiles(view); if (!sock.id) sock.draw(); } };
  if (H.edit) { // a tee being moved: nothing else on the map to get in the way
    const E = H.edit, [x, y] = toS(E.p); o.push(`<polyline points="${path([E.p, ...E.L.slice(1)])}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" stroke-dasharray="5 5"/>`, flag(toS(mid(g.green))), `<circle cx="${x}" cy="${y}" r="34" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${x}" cy="${y}" r="8.500" fill="#fff" stroke="#e0ba62" stroke-width="3"/>`); return done();
  }
  if (H.rv && g) { // looking back at one shot, with the rest of the hole faint behind it
    const P = h.shots.map(s => toS(s.p)), A = P[H.rv - 1], B = P[H.rv]; o.push(`<polyline points="${path(h.shots.map(s => s.p))}" fill="none" stroke="#e0ba62" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>`, flag(toS(mid(g.green))), `<path d="M${A}L${B}" stroke="rgba(0,0,0,.4)" stroke-width="6" stroke-linecap="round"/><path d="M${A}L${B}" stroke="#f0d089" stroke-width="3" stroke-linecap="round"/>`);
    P.forEach(([x, y], k) => o.push(k ? `<circle cx="${x}" cy="${y}" r="11" fill="${k === H.rv ? '#e0ba62' : 'rgba(10,18,14,.8)'}" stroke="${k === H.rv ? '#fff' : '#e0ba62'}" stroke-width="1.5"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" fill="${k === H.rv ? '#1d1605' : '#f4dca4'}" style="font:600 13px InterD">${k}</text>` : `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="#10271c" stroke-width="1.5"/>`)); if (H.me && !H.couch) o.push(meDot(toS(H.me)));
    if (!moving) o.push(bub((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, howFar(h.shots, H.rv), h.shots[H.rv].pt ? 'putt' : cs(h.shots[H.rv].club))); return done();
  }
  if (g) {
    if (h.shots.length > 1 || !H.L) o.push(`<polyline points="${path(h.shots.map(x => x.p))}" fill="none" stroke="#e0ba62" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>`);
    const G = mid(g.green), pin = toS(G), me = toS(pos), on = inside(pos, g.green); balls(me); if (!H.aim && !H.held) H.auto = autoAim(); const aim = H.aim || H.auto, W = phone.clientWidth;
    const lab = (a, b, A, B, tee) => { if (moving) return ''; const pl = Math.round(playsTo(H.c, a, b)), k = Math.hypot(A[0] - B[0], A[1] - B[1]); if (k < 46) return ''; const cl = pickClub(pl, tee), nm = pl > cl.mu + 25 ? '' /* nothing in the bag gets there */ : cl.id === 'dr' ? 'driver' : cl.id === 'pw' ? 'PW' : /\d$/.test(cl.id) ? cl.id + '°' : cl.id; return bub((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, pl, nm); };
    if (!on) {
      const at = aim && toS(aim), stop = (a, b, cut) => { const k = Math.max(0, 1 - cut / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1)); return `M${a[0]} ${a[1]}L${a[0] + (b[0] - a[0]) * k} ${a[1] + (b[1] - a[1]) * k}`; }, ps = at ? stop(me, at, aimNow().cut) + stop(pin, at, aimNow().cut) : stop(me, pin, 0);
      o.push(`<path d="${ps}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="4.500"/><path d="${ps}" fill="none" stroke="#fff" stroke-width="1.8"/>`);
      if (aim) { const [ax, ay] = toS(aim); o.push(aimMark([ax, ay]), lab(pos, aim, me, [ax, ay], h.shots.length <= 1), lab(aim, G, [ax, ay], pin)); } else o.push(lab(pos, G, me, pin, h.shots.length <= 1 && g.par === 3));
    }
    o.push(flag(pin));
  } else {
    const all = h.shots.map(x => x.p); if (all.length) o.push(`<polyline points="${path([...all, pos])}" fill="none" stroke="#e0ba62" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>`); balls(toS(pos));
    if (h.grn) { const [x, y] = toS(h.grn); o.push(`<circle cx="${x}" cy="${y}" r="${Math.max(16, 12 * v.s)}" fill="rgba(88,184,120,.28)" stroke="#ebd294" stroke-width="1.500" stroke-dasharray="5 5"/>`, flag([x, y])); }
  }
  if (H.away) o.push(`<circle cx="${toS(pos)[0]}" cy="${toS(pos)[1]}" r="6" fill="#fff" stroke="#10271c" stroke-width="1.500"/>`); o.push(meDot(toS(H.away && H.me ? H.me : pos)));
  if (H.pin) { const [x, y] = toS(H.pin); o.push(`<path d="M${x} ${y}c-6-9-13-14-13-22a13 13 0 0 1 26 0c0 8-7 13-13 22z" fill="#e0ba62" stroke="#fff" stroke-width="1.500"/><circle cx="${x}" cy="${y - 22}" r="4.500" fill="#1d1605"/>`); }
  done();
}
function hud(soft) {
  const { a, h, g, c } = H, y = g && yardage(c, h.n, a.tee), i = a.i, fin = h.fin, mat = a.kind === 'range', end = i === a.holes.length - 1 && !H.rv, len = holeLen(c, h.n, a.tee), par = parOf(c, h.n), hcp = (g && g.hcp) || (c.hcps || [])[h.n - 1], fixed = H.edit || WK;
  $('#hud').innerHTML = `<div class="tl"><${fixed ? 'div' : 'button'} class="hole" id="hno" ${fixed ? '' : `aria-label="Hole ${h.n}. Go to another hole"`}><span class="num">${h.n}</span>${len ? `<span class="len"><b class="num" id="len">${len}</b> yds</span>` : ''}</${fixed ? 'div' : 'button'}><span class="par">${par ? `Par ${par}${g && hcp ? `, hcp ${hcp}` : ''}` : ''}${g ? '' : `${par ? ', n' : 'N'}ot mapped`}</span><${mat ? 'button aria-label="Change the weather"' : 'div'} class="cw" id="cond"><span class="num tmp" id="tmp"></span><canvas id="sock"></canvas><span class="wnd" id="wnd"></span></${mat ? 'button' : 'div'}><span class="elv" id="elv"></span>${mat ? '<button class="rw glass" id="rw" hidden>Real weather</button>' : ''}</div>${H.edit ? '' : `<button class="hm glass" id="hm" aria-label="Home">${ico.home}</button>`}
  <button class="tr" id="tot" aria-label="How this yardage is calculated"></button>
  ${y && y.flag ? '<button class="flag glass p" id="flag">Yardage needs a check</button>' : ''}
  <div id="dock"><div id="clubs"></div>${fixed ? '' : `<div id="ex"></div><div class="br"><button class="pill glass p" id="sco" aria-label="Scorecard">${ico.card}<b class="num">${toPar(liveScore())}</b></button><span id="un"></span>${mat && h.shots.length < 2 && !(h.log || []).length ? '<span class="pill glass rp">Range<i>play</i></span>' : ''}<span id="rt"></span></div>`}</div>
  <div class="bar glass p">${fixed ? '' : '<button class="grab" id="grab" aria-label="Open the scorecard"><i></i></button>'}${WK ? walkBar() : H.edit ? barBtn('no', 'Cancel') + barBtn('yes', 'Save tee', ' hot') : `<button class="ar" id="prev" aria-label="${H.rv > 1 || (!H.rv && g && h.shots.length > 1) ? 'Previous shot' : 'Previous hole'}" ${i || H.rv > 1 || (!H.rv && g && h.shots.length > 1) ? '' : 'disabled'}>${ico.l}</button>${H.rv ? barBtn('es', 'Edit shot') + barBtn('tp', 'Back to play', ' hot') : end && fin ? barBtn('fin', 'Edit hole') + barBtn('er', 'Finish round', ' hot') : g ? barBtn('mark', 'Mark ball', '', '<small id="mk2"></small>') + barBtn('fin', fin ? 'Edit hole' : 'Finish hole') : mapBar()}${end ? fin ? '' : `<button class="ar gold" id="er" aria-label="Finish round">${ico.flag}</button>` : `<button class="ar" id="next" aria-label="${H.rv && H.rv < h.shots.length - 1 ? 'Next shot' : 'Next hole'}">${ico.r}</button>`}`}</div>`;
  if (mat) { $('#cond').onclick = condSheet; $('#rw').onclick = realWeather; } if ($('#hm')) $('#hm').onclick = goHome; if (!fixed) { $('#hno').onclick = holeSheet; $('#grab').onclick = () => scoreSheet(); } $('#tot').onclick = whySheet; if ($('#flag')) $('#flag').onclick = fixSheet; if (soft && !calm()) $('#hud').animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'none' }], { duration: 480, easing: 'ease-out' });
  if (WK) { wireWalk(); return drawHole(); } if (H.edit) { editPanel(); return drawHole(); }
  $('#sco').onclick = () => scoreSheet(); $('#prev').onclick = () => step(-1); if ($('#next')) $('#next').onclick = () => step(1); if ($('#er')) $('#er').onclick = endRound; row();
  if (H.rv) { $('#es').onclick = () => { const k = H.rv; shotSheet({ n: h.n, sh: h.shots, fin: h.fin, own: h, k }, () => { closeSheet(); const m = h.shots.length - 1; m ? look(Math.min(k, m)) : toPlay(); }); }; $('#tp').onclick = toPlay; } else if (g) { if ($('#mark')) $('#mark').onclick = mark; $('#fin').onclick = () => finishSheet(); } else wireMap();
  drawHole();
}
const doneNear = h => !!H.g && h.shots.length > 1 && rests(H.g, h.shots.at(-1).p); // your last marked ball is on the green, so finishing is next. Standing near the green isn't enough
function nums() { // tall: yards up or down to the green. Less than half a yard never changes a number, so it isn't shown
  const { g, h, c, a } = H, pos = H.edit ? H.edit.p : H.rv ? h.shots[H.rv - 1].p : H.pos, cd = condNow(), tr = $('#tot'); if (!tr) return; if ($('#rw')) $('#rw').hidden = !a.wx; const w = $('#wnd'), T = $('#tmp'), near = h.shots.length && yds(h.shots.at(-1).p, spotNow());
  T.textContent = cd.t + '°'; T.style.color = tempInk(cd.t); const blow = b => { w.innerHTML = cd.w < 3 ? '<b>Calm</b>' : `<b class="num">${cd.w}</b> mph${b === undefined ? '' : `<small>${windWord(cd, b)}</small>`}`; w.firstChild.style.color = windInk(cd.w); };
  if (g) {
    const e = greenEdges(pos, g.green), br = bearing(pos, e.c), up = rise(c, pos, e.c), P = d => Math.max(1, Math.round(plays(d, br) + up)), on = inside(pos, g.green), tall = on ? 0 : Math.round(Math.abs(up)), from = H.away && !H.rv ? h.shots.length > 1 ? 'from ball' : 'from tee' : 'straight';
    if ($('#len')) $('#len').textContent = holeLen(c, h.n, a.tee); blow(br); $('#elv').innerHTML = tall ? `<svg class="${up < 0 ? 'dn' : ''}" viewBox="0 0 22 14" role="img" aria-label="${up > 0 ? 'Uphill' : 'Downhill'}"><path d="M3 11 11 3.500 19 11"/></svg><b class="num">${tall}</b> ${tall === 1 ? 'yd' : 'yds'}` : '';
    tr.innerHTML = on ? `<div class="num ctr">${Math.round(yds(pos, e.c) * 3)}</div><div class="lab">feet to center</div>` : `<div class="st1"><span>${from}</span> <b class="num">${Math.round(e.center)}</b></div><div class="num ctr">${P(e.center)}</div><div class="lab">to center</div><div class="fb"><b class="num"><span>front</span> ${P(e.front)}</b><b class="num"><span>back</span> ${P(e.back)}</b></div>`;
    lockScreen.show(); const f = $('#fin'), m = $('#mark'); if (f && m) { const done = doneNear(h); f.classList.toggle('hot', done && !h.fin); m.classList.toggle('hot', !done && !h.fin); const s = $('#mk2'); if (s) s.textContent = near >= 5 ? Math.round(near) + ' yds' : ''; }
  } else { blow(); const t = h.shots[0]; tr.innerHTML = t ? `<div class="num ctr">${Math.round(yds(t.p, pos))}</div><div class="lab">from the tee</div>${h.shots.length > 1 && near >= 5 ? `<div class="fb"><b class="num"><span>last mark</span> ${Math.round(near)}</b></div>` : ''}` : ''; }
}

function fixSheet() {
  const { c, h, a } = H, y = yardage(c, h.n, a.tee), put = v => { (S.fix[c.id] = S.fix[c.id] || {})[h.n] = v; save(); closeSheet(); h.shots = h.shots.slice(0, 1); if (h.shots.length === 1) h.shots = []; delete h.at; openHole(); };
  sheet(`<h3>Hole ${h.n} doesn't add up</h3><p class="dim">The map measures ${y.map} yards and the scorecard says ${y.card}. Good Lies is using the scorecard until you say otherwise. Usually the tee is drawn in the wrong place.</p><div style="margin-top:18px"><button class="btn go" id="a">Update tee location</button><button class="btn" id="b">The scorecard is right (${y.card})</button><button class="btn" id="d">The map is right (${y.map})</button></div>`, () => {
    $('#a').onclick = editTee; $('#b').onclick = () => put('card'); $('#d').onclick = () => put('map');
  });
}

/* ---------- sheets on the hole ---------- */
function whySheet() {
  const { g, c, h, a, L, pos } = H; if (!g) return S.redo[c.id + ':' + h.n] ? selfMap(0) : 0; const y = yardage(c, h.n, a.tee), len = holeLen(c, h.n, a.tee), cd = condNow(), on = inside(pos, g.green), G = mid(g.green), d = yds(pos, G), b = bearing(pos, G), air = d / airX(cd) - d, blown = plays(d, b), up = rise(c, pos, G), tot = playsTo(c, pos, G), nm = teeName(c, a.tee), line = (k, v, s) => `<div class="f"><span>${k}${s ? `<small>${s}</small>` : ''}</span><b class="n" style="font-size:20px">${v}</b></div>`;
  sheet(`<h3>Hole ${h.n}, ${len} yards</h3><p style="margin-bottom:12px">${esc(tip(c, h.n, a.tee))}</p>${y.card ? line('Scorecard', y.card, esc(nm) + ' tees') : ''}${line('Measured on the map', Math.round(lineYds(L)), y.card ? 'From selected tee to the green' : 'No scorecard loaded for this course yet.')}${on ? '' : `<p class="lbl">From where you are to the center</p>${line('Straight distance', Math.round(d))}${line('Air', signed(Math.round(air), 0), `${cd.t}° and ${cd.h}% humidity${(cd.el || 0) > 3300 ? `, ${(Math.round(cd.el / 100) * 100).toLocaleString()} feet up` : ''}, against a 75° day in Boise`)}${line('Wind', signed(Math.round(blown) - Math.round(d) - Math.round(air), 0), cd.w < 3 ? 'Calm' : `${cd.w} mph, ${windWord(cd, b)}`)}${HILLS[c.pic || c.id] ? line('Slope', signed(Math.round(tot) - Math.round(blown), 0), Math.abs(up) < .5 ? 'Level' : `${up > 0 ? 'Uphill' : 'Downhill'} ${plural(Math.round(Math.abs(up)), 'yard')}`) : ''}${line('Plays like', Math.round(tot), 'The big number on the hole')}<p class="dim sm" style="margin-top:10px">${a.wx ? 'You set this weather yourself.' : skySays(c)}</p>`}<button class="btn" id="mt" style="margin-top:14px">${ico.pin}Update tee location</button>${(S.redo[c.id + ':' + h.n] || g.own) && c.holes.some(x => x.n === h.n) ? '<button class="ln fr" id="mo">Use the map that came with the app</button>' : `<button class="ln fr" id="ms">${g.own ? 'Map this hole again' : 'Map this hole myself'}</button>`}`, () => { $('#mt').onclick = editTee; if ($('#ms')) $('#ms').onclick = () => selfMap(1); if ($('#mo')) $('#mo').onclick = () => selfMap(0); });
}
const skySays = c => { const s = S.cond; if (s.for !== c.id) return 'No forecast has come through for this course yet, so this is the last weather Good Lies had.'; const w = new Date(s.at), old = Date.now() - s.at > 432e5; return `Weather from ${s.by || 'the forecast'}, ${old ? w.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'updated at ' + w.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`; };
function realWeather() { delete S.active.wx; save(); drawHole(); sock.draw(); toast('Back to the real weather.'); }
function condSheet() { // only from the mat, where you might want to practice in something else
  const a = S.active, names = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const up = () => { const c = condNow(), b = H.g ? bearing(H.pos, mid(H.g.green)) : 0; $('#cT').textContent = c.t + '°'; $('#cW').textContent = c.w + ' mph'; $('#cD').textContent = 'from the ' + names[Math.round(c.d / 45) % 8]; $('#cX').textContent = `A 150 yard shot at this green plays ${Math.round(plays(150, b))}.`; $('#cR').hidden = !a.wx; $('#cF').textContent = a.wx ? 'You changed this for range play. It only lasts for this round.' : skySays(H.c) + ' Move a slider to practice in something else.'; };
  const c = condNow(); sheet(`<h3>Conditions</h3><p id="cX" class="dim"></p><div class="f" style="margin-top:14px;border:0"><span>Temperature</span><b class="n" id="cT"></b></div><input type="range" id="rT" aria-label="Temperature" min="20" max="105" value="${c.t}"><div class="f" style="border:0"><span>Wind</span><b class="n" id="cW"></b></div><input type="range" id="rW" aria-label="Wind speed" min="0" max="30" value="${c.w}"><div class="f" style="border:0"><span>Direction</span><b class="n" id="cD"></b></div><input type="range" id="rD" aria-label="Wind direction" min="0" max="355" step="5" value="${c.d}"><p class="dim sm" id="cF" style="margin-top:12px"></p><button class="btn" id="cR" style="margin-top:14px" hidden>Back to real weather</button>`, () => {
    [['rT', 't'], ['rW', 'w'], ['rD', 'd']].forEach(([i, k]) => $('#' + i).oninput = e => { const { t, w, d, h } = condNow(); a.wx = { t, w, d, h, [k]: +e.target.value }; up(); drawHole(); sock.draw(); save(); }); $('#cR').onclick = () => { closeSheet(); realWeather(); }; up();
  });
}
const mk = (s, p) => { const d = s - p; return `<span class="mk ${d <= -2 ? 'b2' : d === -1 ? 'b1' : d === 1 ? 'o1' : d >= 2 ? 'o2' : ''}">${s}</span>`; };
function cardPages(holes, cur, c) { // nine to a page, swipe for the back, once more for the shots
  const page = hs => `<div class="pg gl">${etched(c)}<div class="sc hd"><span>Hole</span><span>Par</span><span data-yh>Yards</span><span>Hcp</span><span>Score</span><span>Putts</span></div>${hs.map(h => `<button class="sc${h.n === cur ? ' cur' : ''}" data-go="${h.i}"><span class="num hn">${h.n}${h.pen ? '<i class="pd" role="img" aria-label="Penalty"></i>' : ''}${h.odd ? '<i class="od" role="img" aria-label="Not confirmed">?</i>' : ''}</span><span>${h.par || ''}</span><span class="num" data-y="${h.n}">${h.len || ''}</span><span class="dim">${h.hcp || ''}</span><span${h.score ? ' data-fix' : ''}>${h.score ? mk(h.score, h.par) : ''}</span><span class="dim"${h.score ? ' data-fix' : ''}>${h.score ? h.putts : ''}</span></button>`).join('')}<div class="sc sum"><span>${hs[0].n < 10 ? 'Out' : 'In'}</span><span>${sum(hs.map(h => h.par || 0))}</span><span data-ys="${hs.map(h => h.n)}">${(sum(hs.map(h => h.len || 0)) || '').toLocaleString()}</span><span></span><span class="num">${sum(hs.map(h => h.score || 0)) || ''}</span><span class="dim">${sum(hs.map(h => h.score ? h.putts : 0)) || ''}</span></div></div>`;
  const a = holes.slice(0, 9), b = holes.slice(9); return `<div class="pages" id="pages">${page(a)}${b.length ? page(b) : ''}<div class="pg sl"><div id="sl">${shotList(holes)}</div></div></div><div class="seg nines">${(b.length ? ['Front 9', 'Back 9', 'Shots'] : ['Card', 'Shots']).map((t, i) => `<button data-nine="${i}">${t}</button>`).join('')}</div>`;
}
const PEN = '<span class="pk"><i class="pd"></i>Penalty</span>', teeRow = (c, mine, pen) => c.tees.length ? `<div class="hs rates" role="group" aria-label="Tees">${c.tees.map(t => `<button data-tv="${t.id}" class="${t.id === mine ? 'on' : ''}" aria-pressed="${t.id === mine}">${teeDot(t.id)}<span>${esc(t.name)}<small>${t.r ? `${t.r[0].toFixed(1)} / ${t.r[1]}` : 'no rating'}</small></span></button>`).join('')}</div><p class="dim tn"><span id="tn"></span>${pen ? PEN : ''}</p>` : ((c.rate || []).length ? `<div class="hs rates flat">${c.rate.map(([n, r, s]) => `<span>${esc(n)} <b>${r.toFixed(1)}</b> / <b>${s}</b></span>`).join('')}</div>` : '<p class="dim sm" style="margin-top:5px">No rating or slope on file for this one yet.</p>') + (pen ? `<p class="tn">${PEN}</p>` : '');
function wireTees(c, mine, own) { // looking at another tee only changes the yardage column. The round, its tees and its scores are never touched
  const look = id => {
    const other = id !== mine, ink = other ? teeInk(id).at(-1) : '', col = !ink || ink === TEES.black ? '#fff' : ink, y = n => own(n), z = n => holeLen(c, n, id), gap = d => d ? `<small>${signed(d, 0)}</small>` : '';
    $$('[data-tv]').forEach(b => { b.classList.toggle('on', b.dataset.tv === id); b.setAttribute('aria-pressed', b.dataset.tv === id); });
    $$('[data-y]').forEach(e => { const n = +e.dataset.y; e.style.color = other ? col : ''; e.innerHTML = other ? `${z(n)}${gap(z(n) - y(n))}` : y(n) || ''; });
    $$('[data-ys]').forEach(e => { const l = e.dataset.ys.split(',').map(Number), a = sum(l.map(y)), b = sum(l.map(z)); e.style.color = other ? col : ''; e.innerHTML = other ? b.toLocaleString() + gap(b - a) : a.toLocaleString(); });
    $$('[data-yh]').forEach(e => e.textContent = other ? teeName(c, id) : 'Yards'); $('#tn').textContent = other ? `Comparing. The round stays on ${teeName(c, mine) ? teeName(c, mine).toLowerCase() : 'its own yardages'}.` : `${teeName(c, mine) ? `On the ${teeName(c, mine).toLowerCase()} tees` : 'On the map yardages'}. Tap another to compare.`;
  }; if ($('#tn')) { $$('[data-tv]').forEach(b => b.onclick = () => look(b.dataset.tv)); look(mine); const on = $('[data-tv].on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 130; }
}
function wirePages(at = 0) { // swipe with a finger, drag with a mouse, or tap Front 9 and Back 9
  const p = $('#pages'), n = $$('[data-nine]'), mark = k => n.forEach((x, i) => x.classList.toggle('on', i === k)), go = (k, s = true) => { mark(k); p.scrollTo({ left: k * p.clientWidth, behavior: s && !calm() ? 'smooth' : 'instant' }); };
  n.forEach((b, i) => b.onclick = () => go(i)); go(at === 'shots' ? n.length - 1 : at, false); { const L = $('#sl'), q = H && L && L.querySelector(`[data-hn="${H.h.n}"]`); if (q) L.scrollTop = q.offsetTop - 8; } let t = 0; p.onscroll = () => { clearTimeout(t); t = setTimeout(() => mark(Math.round(p.scrollLeft / p.clientWidth)), 60); };
  let x0 = null, s0 = 0, moved = false; p.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = p.scrollLeft; moved = false; }); p.addEventListener('pointermove', e => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) > 5 && !moved) { moved = true; p.style.scrollSnapType = 'none'; p.setPointerCapture(e.pointerId); } if (moved) p.scrollLeft = s0 - d; });
  const up = e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (moved) { const k = clamp(Math.round(s0 / p.clientWidth) + (d < -45 ? 1 : d > 45 ? -1 : 0), 0, Math.max(0, n.length - 1)); go(k); setTimeout(() => p.style.scrollSnapType = '', 420); } }; p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up); p.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}
function scoreSheet(page) {
  const { a, c } = H, rows = a.holes.map((h, i) => { const g = geom(c, h.n); return { i, n: h.n, par: h.fin ? h.fin.par : parOf(c, h.n), hcp: (g && g.hcp) || (c.hcps || [])[h.n - 1], len: holeLen(c, h.n, a.tee), score: h.fin && h.fin.score, putts: h.fin && h.fin.putts, pen: h.fin ? h.fin.pen > 0 : counted(h.re) > 0 || h.shots.some(s => costs(s.r)), sh: h.shots, re: h.re }; });
  sheet(`<div class="top ct" style="margin:0">${crest(c)}<h3 style="margin:0">${esc(c.name)}</h3><b class="n gold" style="font-size:28px">${toPar(liveScore())}</b></div>${teeRow(c, a.tee, rows.some(h => h.pen))}${H.g ? `<p class="sm" style="margin-top:8px">${esc(tip(c, H.h.n, a.tee))}</p>` : ''}${cardPages(rows, H.h.n, c)}<div style="display:flex;gap:10px"><button class="btn" id="lv" style="margin:0">Pause</button><button class="btn go" id="fr" style="margin:0">Finish round</button></div>`, () => {
    wirePages(page || (a.i >= 9 && rows.length > 9 ? 1 : 0)); wireShots(i => { const h = a.holes[i]; return { n: h.n, sh: h.shots, re: h.re, fin: h.fin, own: h }; }, () => { openHole(); scoreSheet('shots'); }); wireTees(c, a.tee, n => holeLen(c, n, a.tee)); $$('[data-go]').forEach(b => b.onclick = e => { const i = +b.dataset.go; if (e.target.closest('[data-fix]') && a.holes[i].fin) return fixScore(i); closeSheet(); openHole(i); }); $('#lv').onclick = leaveHole; $('#fr').onclick = endRound; if (!S.seen.fix && rows.some(h => h.score)) { S.seen.fix = 1; save(); toast('Tap a score to change it.'); }
  });
}

function fixScore(i) { // from the scorecard: straight to that green, with the scoring sheet already up
  closeSheet(); if (i !== H.a.i) openHole(i); fold(); H.rv = H.cam = null; H.mode = H.g ? 'green' : 'auto'; hud(); fit(); finishSheet();
}
const spans = ns => { const o = []; ns.forEach(n => { const l = o.at(-1); l && n === l[1] + 1 ? l[1] = n : o.push([n, n]); }); const t = o.map(([x, y]) => x === y ? x : y === x + 1 ? `${x}, ${y}` : `${x} to ${y}`).join(', ').split(', '); return t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t.at(-1) : t[0]; }; // 3, 7 and 13 to 18
function endRound() { // finish from anywhere, whatever is or isn't filled in. Blank holes and odd ones are asked about together, once
  const a = S.active, c = course(a.cid), blank = a.holes.map((h, i) => ({ h, i, why: '' })).filter(x => !x.h.fin), N = a.holes.length, done = N - blank.length; if (!blank.length) return finishRound();
  const odd = flagRound(a), todo = [...blank, ...odd].sort((x, y) => x.i - y.i), one = blank.length === 1, half = blank.filter(x => x.h.shots.length > 1).length; save();
  sheet(`<h3>${done ? `${done} of ${N} holes ${done === 1 ? 'has' : 'have'} a score` : 'No holes have a score yet'}</h3><p class="dim">${done ? `${one ? 'Hole' : 'Holes'} ${spans(blank.map(x => x.h.n))} ${one ? 'is' : 'are'} blank${half ? `, though ${half === blank.length ? one ? 'its shots are' : 'the shots are' : 'some shots are'} marked` : ''}. ` : ''}${blank.some(x => geom(c, x.h.n)) ? one ? 'You can go back and enter it shot by shot, or just the score.' : 'You can go back and enter them shot by shot, or just the scores.' : one ? 'You can go back and enter the score.' : 'You can go back and enter the scores.'} Blank holes aren’t used in your stats.${done && done < 9 && a.kind === 'course' ? ' Your handicap and habits need at least nine.' : ''}</p>${odd.length ? oddCard(odd) : ''}<div style="margin-top:20px">${todo.length ? `<button class="btn go" id="e1">${done && !odd.length && one ? 'Fill it in' : odd.length ? 'Go through them' : 'Fill them in'}</button>` : ''}${done ? `<button class="btn" id="sv">Finish without ${one && !odd.length ? 'it' : 'them'}</button>` : '<button class="btn" id="kp">Keep playing</button>'}<button class="btn red" id="dc">Delete round</button></div>`, () => {
    if ($('#e1')) $('#e1').onclick = () => walk(todo); if (done) $('#sv').onclick = () => finishRound(true); else $('#kp').onclick = closeSheet; $('#dc').onclick = () => dropSheet(leaveHole);
  });
}

/* ---------- finish hole: prefilled, usually one tap ---------- */
function guess() {
  if (!H.g) { const { h, c, a } = H, par = parOf(c, h.n) || 4, n = h.shots.filter(s => !s.pt).length - 1, pen = h.shots.filter(s => costs(s.r)).length + counted(h.re); return { n: h.n, par, len: holeLen(c, h.n, a.tee) || Math.round(h.shots.length > 1 ? lineYds(h.shots.map(s => s.p)) : par === 3 ? 160 : par === 4 ? 380 : 510), score: (n > 0 ? n : par - 2) + 1 + pen, putts: 1, fp: 20, tee: par > 3 ? 'F' : '-', lie: 'fw', tc: '', td: 0, ap: 100, pen, note: '', thin: 1 }; } // no map: the score still counts, and nothing else is claimed
  const { h, g, L, a, c } = H, y = yardage(c, h.n, a.tee), s = h.shots, G = mid(g.green), lastOn = s.length > 1 && rests(g, s.at(-1).p), pt = s.filter(x => x.pt).length, first = pt ? s[s.findIndex(x => x.pt) - 1] : s.at(-1), putts = pt + 1, before = s.length > 1 ? s.length - 1 - pt + (lastOn ? 0 : 1) : g.par - 2; // starts at one putt and counts up. Every ball marked on the green after the first is another putt
  let tee = '-', td = 0, ap = Math.round(y.base); if (g.par > 3) { td = s.length > 1 ? Math.round(yds(s[0].p, s[1].p)) : Math.round(club('3w').mu); if (s.length > 1) { const o = along(L, s[1].p); tee = o.d < 18 ? 'F' : o.side > 0 ? 'R' : 'L'; } else tee = 'F'; const q = s.slice(1).filter(x => yds(x.p, G) > 35); ap = q.length ? Math.round(yds(q.at(-1).p, G)) : Math.round(Math.max(60, y.base - td - (g.par === 5 ? 200 : 0))); }
  const t1 = s[1] && s[1].r ? { k: s[1].r, side: s[1].side } : null, tr = t1 ? trFields(t1) : null, sn = seen(1), rt = counted(h.re), pen = s.filter(x => costs(x.r)).length + rt; let lie = tr ? tr.lie : tee === 'F' || tee === '-' ? 'fw' : sn && sn.k === 'sand' ? 'sand' : 'rough'; if (tr) tee = tr.tee;
  return { n: h.n, par: g.par, len: holeLen(c, h.n, a.tee), score: before + putts + pen + rt, putts, fp: putt0(g, s), tee, lie, tc: g.par > 3 ? (s[1] ? s[1].club : '3w') : '', td, ap, pen, note: '', ...(s.length > 1 ? {} : { thin: 1 }) }; // thin: a score with no shots behind it. The tee shot and first putt are only guesses until you pick them
}
function finishSheet(target) { // target: a hole in a saved round, when editing later
  const oddNow = target && target.hole.odd;
  const saved = !!target, f = { ...(target ? target.hole : H.h.fin || guess()) }, range = saved ? target.round.kind === 'range' : H.a.kind === 'range', word = d => d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double' : '+' + d, FT = [3, 6, 10, 15, 20, 30, 45]; let told = !saved && !!(H.h.shots[1] && H.h.shots[1].r), pt = !f.thin, pp = !f.thin, touched = false; const had = !saved && !WK && !!H.h.fin, bare = !saved && !had && H.h.shots.length < 2; const link = !saved && !WK && H.a.i < H.a.holes.length - 1; const again = counted(saved ? target.hole.re : H.h.re);
  const LIE = { fw: '', rough: '', sand: ', in the sand', trees: ', in the trees', brush: ', in the brush', water: ', in the water', lost: ', lost', ob: ', out of bounds' };
  const body = () => {
    const top = sheetEl.scrollTop, near = FT.reduce((a, b) => Math.abs(b - f.fp) < Math.abs(a - f.fp) ? b : a), sure = !f.thin && fpSaid({ ...f, sh: saved ? f.sh : H.h.shots }, saved ? geom(course(target.round.cid), f.n) : H.g);
    sheet(`<h3>Hole ${f.n}</h3><p class="dim sm">${oddNow ? `${esc(String(target.hole.odd))}. It stays out of your stats until you say it’s right.` : !saved && !H.g ? 'This hole has no map yet, so only the score is kept.' : had ? 'Change what’s wrong.' : bare ? 'No shots are marked here, so it starts with a green hit in regulation and one putt. Count up from there.' : f.thin ? 'No shots are marked here, so set your score. Pick the rest if you remember it, or leave it out of your stats.' : 'Filled in from your shots. Change what’s wrong.'}</p>
    ${!saved && !H.g && !parOf(H.c, f.n) ? `<div class="f" style="border:0"><span>Par</span><span class="tri">${[3, 4, 5].map(k => `<button class="chip${f.par === k ? ' on' : ''}" data-par="${k}">${k}</button>`).join('')}</span></div>` : ''}
    <div class="f big" style="border:0"><span style="font-size:19px">Score<small id="wd">${word(f.score - f.par)}</small></span><span class="st"><button data-a="score:-1" aria-label="Score down">−</button><b class="num">${f.score}</b><button data-a="score:1" aria-label="Score up">+</button></span></div>
    <div class="f"><span>Putts</span><span class="st"><button data-a="putts:-1" aria-label="Putts down">−</button><b class="num">${f.putts}</b><button data-a="putts:1" aria-label="Putts up">+</button></span></div>
    ${f.putts ? `<div class="f" style="display:block"><span>First putt${pp && !sure ? '<small>GPS can’t see the flag, so this is to the middle of the green. Tap the real length if you know it</small>' : ''}</span><div class="hs" style="margin-top:9px">${FT.map(x => `<button class="chip${pp && x === near ? sure ? ' on' : ' gs' : ''}" data-f="${x}">${x === 45 ? '45+' : x} ft</button>`).join('')}</div></div>` : ''}
    ${f.par > 3 && told ? `<div class="f"><span>Tee shot<small>You marked this out there</small></span><button class="chip on" id="ed">${f.td} yards, ${{ F: 'fairway', L: 'left', R: 'right', '-': '' }[f.tee]}${LIE[f.lie] || ''}</button></div>` : f.par > 3 ? `<div class="f"><span>Tee shot${pt ? `<small>${f.td} yards${LIE[f.lie] || ''}</small>` : ''}</span><span class="tri">${[['L', 'Left'], ['F', 'Fairway'], ['R', 'Right']].map(([k, t]) => `<button class="chip${pt && f.tee === k ? ' on' : ''}" data-tee="${k}">${t}</button>`).join('')}</span></div>` : ''}
    <div class="f"><span>Penalties${again ? `<small>${again === 1 ? 'One re-tee is' : again + ' re-tees are'} in the score</small>` : ''}</span><span class="tri">${[0, 1, 2].map(k => `<button class="chip${f.pen === k ? ' on' : ''}" data-pen="${k}">${k}</button>`).join('')}</span></div>
    ${range || f.note ? `<textarea id="note" rows="2" placeholder="What did you notice?" aria-label="Note for this hole" style="margin:4px 0 12px">${esc(f.note)}</textarea>` : ''}<button class="btn go" id="ok">${oddNow ? 'This is right' : saved || WK || had ? 'Save changes' : H.a.i < H.a.holes.length - 1 ? 'Save, on to hole ' + H.a.holes[H.a.i + 1].n : 'Save and finish round'}</button>${link ? '<button class="ln fr" id="fr">Finish round</button>' : ''}`, () => {
      sheetEl.scrollTop = top; const keep = () => { const n = $('#note'); if (n) f.note = n.value; }, seal = () => { if ((pp || !f.putts) && (pt || f.par < 4)) delete f.thin; };
      $$('[data-a]').forEach(b => b.onclick = () => { keep(); touched = true; const [k, d] = b.dataset.a.split(':'); f[k] = clamp(f[k] + +d, k === 'score' ? Math.max(1, f.putts + 1) : 0, 15); if (k === 'putts') f.score = Math.max(1, f.score + +d); body(); });
      $$('#sheet [data-par]').forEach(b => b.onclick = () => { keep(); const p = +b.dataset.par; f.score = Math.max(f.putts + 1, f.score + p - f.par); f.par = p; f.tee = p > 3 ? 'F' : '-'; body(); });
      $$('[data-f]').forEach(b => b.onclick = () => { keep(); touched = pp = true; f.fp = +b.dataset.f; f.fs = 1; body(); }); if ($('#ed')) $('#ed').onclick = () => { keep(); told = false; body(); }; $$('[data-tee]').forEach(b => b.onclick = () => { keep(); touched = pt = true; f.ts = 1; f.tee = b.dataset.tee; if (f.tee === 'F') f.lie = 'fw'; else if (f.lie === 'fw') f.lie = 'rough'; body(); }); $$('[data-pen]').forEach(b => b.onclick = () => { keep(); touched = true; const p = +b.dataset.pen; f.score += p - f.pen; f.pen = p; body(); });
      const on = $('[data-f].on') || $('[data-f].gs'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 150;
      if ($('#fr')) $('#fr').onclick = () => { keep(); seal(); const h = H.h; if (h.fin || touched || h.shots.length > 1) { snap('Score'); h.fin = f; } save(); closeSheet(); hud(); endRound(); }; // a hole you never touched stays blank
      $('#ok').onclick = () => {
        keep(); seal(); if (saved) { delete f.odd; delete target.hole.thin; Object.assign(target.hole, f, { ok: 1 }); delete target.hole.odd; save(); return target.then(); }
        const { a, h, c } = H;
        snap('Score'); h.fin = f; if (WK) { h.fin.ok = 1; save(); closeSheet(); return nextWalk(); } save(); closeSheet(); if (had) { const n = a.now ?? a.i; if (n !== a.i) openHole(n); else hud(); return toast(`Hole ${h.n} is ${tally1(h)}.`); } if (a.i < a.holes.length - 1 && !a.holes.every(x => x.fin)) return openHole(a.i + 1); hud(); endRound();
      };
    });
  }; body();
}
function teachBag(a) { // clubs you confirmed count fully, the app's own guesses half
  const mat = a.kind === 'range', cd = mat ? MAT : condNow(), list = []; a.holes.filter(h => h.fin && !h.fin.odd).forEach(h => { const g = geom(course(a.cid), h.n); h.shots.slice(1).forEach((s, i) => { const f = h.shots[i], p = f.p; if (g ? inside(p, g.green) : s.q) return; if (s.pt || costs(s.r) || s.g || f.g || s.z || f.z) return; list.push({ id: s.club, d: yds(p, s.p) / (mat ? 1 : s.x || carryX(p, s.p, cd)) + (mat ? 0 : s.u || 0), w: (mat ? .5 : 1) * (s.q ? .5 : 1) }); }); }); return learnRound(list);
}
const packRound = a => ({ id: 'r' + Date.now(), cid: a.cid, date: a.date, kind: a.kind, tee: a.tee, c: (({ t, w, d, h }) => ({ t, w, d, h }))(condNow()), holes: a.holes.filter(h => h.fin).map(h => ({ ...h.fin, sh: pack(h.shots), ...(h.re && h.re.length ? { re: h.re } : {}) })) });
const scoreLine = (r, extra = '') => `<h3>${rScore(r)} for ${plural(r.holes.length, 'hole')}</h3><p class="dim">${esc(course(r.cid).name)}, ${toPar(rScore(r) - rPar(r))}.${extra}</p>`;
function finishRound(anyway) { // numbers that can't be right are asked about once, right here, before anything is saved
  const a = S.active, odd = flagRound(a), r = packRound(a), made = r.holes.filter(h => h.odd === MADE).length; save(); if (!r.holes.length) { hud(); return endRound(); } if (odd.length && anyway !== true) return oddSheet(odd, r);
  const was = handicap().now; teachBag(a);   // clubs learn at the end, once you have had every chance to fix them
  S.rounds.push(r); S.rounds.sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0); S.active = null; save(); if (window.NATIVE) NATIVE.cheer(); const hc = r.kind === 'course' ? handicap() : null, moved = hc && hc.now !== null && hc.rec.some(x => x.r === r) ? tenth(hc.now - (was ?? hc.now)) : null, n = odd.length;
  leaveHole(); setTimeout(() => sheet(`${scoreLine(r, ' Saved.')}${made ? `<p class="dim sm" style="margin-top:6px">Couch mode hit shots for you on ${plural(made, 'hole')}, so ${made === 1 ? 'it stays' : 'they stay'} out of your stats and handicap.</p>` : ''}${n ? `<p class="dim sm" style="margin-top:6px">${n === 1 ? 'One unconfirmed hole won’t' : n + ' unconfirmed holes won’t'} count in your stats.${usable(r) ? '' : ' With this many, the whole round sits out until they’re fixed.'}</p>` : ''}${moved === null ? '' : `<div class="f" style="margin-top:12px"><span>Handicap${moved ? `<small>${moved < 0 ? 'Down' : 'Up'} ${Math.abs(moved).toFixed(1)}</small>` : ''}</span><b class="n">${showH(hc.now)}</b></div>`}${canReview(r) ? '<button class="btn go" id="s1" style="margin-top:18px">Review</button>' : ''}<button class="btn" data-shut${canReview(r) ? '' : ' style="margin-top:18px"'}>Done</button>`, () => { if ($('#s1')) $('#s1').onclick = () => review(r); }), calm() ? 0 : 380);
}
const oddCard = odd => { const n = odd.length; return `<div class="card oddc"><b>${n === 1 ? 'One hole has' : n + ' holes have'} irregular scoring numbers</b>${odd.slice(0, 4).map(x => `<p class="dim sm">Hole ${x.h.n}: ${x.why[0].toLowerCase() + x.why.slice(1)}.</p>`).join('')}${n > 4 ? `<p class="dim sm">And ${n - 4} more.</p>` : ''}</div>`; };
function oddSheet(odd, r) {
  sheet(`${scoreLine(r)}${oddCard(odd)}<button class="btn go" id="o1">Check them</button><button class="btn" id="o2">Submit anyway</button>`, () => { $('#o1').onclick = () => walk(odd); $('#o2').onclick = () => finishRound(true); });
}
function roundSheet(id, page) {
  const r = S.rounds.find(x => x.id === id), c = course(r.cid), s = saltOf(r), len = h => teeName(c, r.tee) && holeLen(c, h.n, r.tee) || h.len;
  sheet(`<div class="top ct" style="margin:0">${crest(c)}<h3 style="margin:0">${esc(c.name)}</h3><b class="n gold" style="font-size:28px">${rScore(r)}</b></div><p class="dim sm" style="margin-top:4px">${nice(r.date)}, ${r.c.t}°, wind ${r.c.w} mph${s ? '. ' + s.why[0].toUpperCase() + s.why.slice(1) + ', so be kind' : ''}. Tap a hole to fix it.</p>${teeRow(c, r.tee, r.holes.some(h => h.pen > 0))}${r.holes.some(h => h.odd) ? `<p class="dim sm" style="margin-top:6px"><i class="od">?</i> Not confirmed, so ${usable(r) ? 'left out of your stats' : 'this round sits out of your stats and handicap'}. Tap the hole to fix it.</p>` : ''}${cardPages(r.holes.map((h, i) => ({ ...h, i, len: len(h), pen: h.pen > 0, hcp: (geom(c, h.n) || {}).hcp })), 0, c)}${canReview(r) ? '<button class="btn go" id="rv1">Review</button>' : ''}<button class="btn${canReview(r) ? '' : ' go'}" id="rp">Stats for this round</button>${!c.full && myMaps(c).length ? `<button class="btn" id="shr">${ico.up}Share your map</button>` : ''}<button class="btn red" id="del">Delete round</button>`, () => {
    wirePages(page || 0); wireShots(i => { const h = r.holes[i]; return { n: h.n, sh: h.sh, re: h.re, fin: h }; }, () => { show(tab, 1); roundSheet(id, 'shots'); }); wireTees(c, r.tee, n => len(r.holes.find(h => h.n === n))); $$('[data-go]').forEach(b => b.onclick = () => finishSheet({ round: r, hole: r.holes[+b.dataset.go], then: () => { roundSheet(id); show(tab, 1); roundSheet(id); } }));
    if ($('#shr')) $('#shr').onclick = () => shareMap(c, () => roundSheet(id)); if ($('#rv1')) $('#rv1').onclick = () => review(r, () => roundSheet(id)); $('#rp').onclick = () => { closeSheet(); scope = { ...SCOPE(), kind: r.kind, ids: [r.id] }; show('stats'); }; $('#del').onclick = () => { binRound(r); closeSheet(); show(tab); toast(`Deleted. It stays in your profile for ${KEEP} days if you want it back.`); };
  });
}

// A mouse can pull any sideways row along, the way a finger does
{ let r = null, x0 = 0, s0 = 0, go = false; addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; r = e.target.closest && e.target.closest('.hs'); if (r) { x0 = e.clientX; s0 = r.scrollLeft; go = false; } }); addEventListener('pointermove', e => { if (!r) return; if (Math.abs(e.clientX - x0) > 5) go = true; if (go) r.scrollLeft = s0 - (e.clientX - x0); }); addEventListener('pointerup', () => { r = null; }); addEventListener('click', e => { if (go) { go = false; e.stopPropagation(); e.preventDefault(); } }, true); }

/* ---------- profile, backup, restore, erase ---------- */
let dl = null; if (window.claude && claude.use) claude.use('downloads').then(d => dl = d).catch(() => { });
async function saveFile(name, data, type) { // on iPhone this opens the share sheet: Save to Files, then iCloud Drive
  if (window.NATIVE) return NATIVE.share(name, data); const file = new File([data], name, { type });
  if (!window.claude && navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  if (dl) { try { await dl.save({ filename: name, data: new Blob([data], { type }) }); return true; } catch (e) { return false; } }
  if (window.claude) { toast('Saving files is off in this view.'); return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); return true;
}
const backup = async () => { const ok = await saveFile(`good-lies-backup-${iso(new Date())}.json`, JSON.stringify(S), 'application/json'); if (ok) { S.saved = Date.now(); save(); } return ok; };
const asData = (v, k) => typeof v === 'string' ? (k === 'note' ? v : v.replace(/[<>"`]/g, '')) : Array.isArray(v) ? v.map(x => asData(x, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([q, x]) => [asData(q), asData(x, q)])) : v; // a backup is only data: nothing in it can be page code. Notes keep every character, and are always shown as text
async function restore(file, then) {
  try { const j = asData(JSON.parse(await file.text())); withOwn(cleanOwn(j.own)); if (j.v !== 1 || !Array.isArray(j.rounds) || !Array.isArray(j.bag) || !j.me || j.rounds.some(r => !course(r.cid) || !Array.isArray(r.holes))) throw 0; lockScreen.hide(); S = j; tidy(); S.trash = S.trash.filter(x => x.r && course(x.r.cid)); if (S.active && !course(S.active.cid)) S.active = null; save(); closeSheet(); show('play'); toast(`Restored ${S.rounds.length} rounds and ${S.sessions.length + S.free.length} practice sessions.`); then && then(); } catch (x) { withOwn(); toast('That file is not a Good Lies backup.'); }
}
const pickBackup = id => { $(id).onchange = e => e.target.files[0] && restore(e.target.files[0]); };
function eraseSheet() {
  const n = S.rounds.length, m = S.sessions.length + S.free.length; sheet(`<h3>Erase everything?</h3><p class="dim">This removes ${n} ${n === 1 ? 'round' : 'rounds'}, ${m} practice ${m === 1 ? 'session' : 'sessions'}, your notes, your club distances and any holes you mapped. Without a backup, there is no way to get them back.</p><div style="margin-top:20px"><button class="btn go" id="e1">Back up first</button><button class="btn red" id="e2">Erase without a backup</button><button class="btn" id="e3">Cancel</button></div><p class="dim sm" style="margin-top:14px">${DROID ? 'Choose Drive, or anywhere you keep files.' : 'On iPhone, choose Save to Files and pick iCloud Drive.'} You can restore that file here any time.</p>`, () => {
    let sure = 0, safe = false; const wipe = () => { lockScreen.hide(); blank(); tidy(); save(); closeSheet(); welcome(); }; $('#e3').onclick = profile;
    $('#e1').onclick = async e => { if (safe) return; if (await backup()) { safe = true; e.target.textContent = 'Backup saved'; e.target.classList.remove('go'); $('#e2').textContent = 'Erase everything'; } };
    $('#e2').onclick = e => { if (!safe && !sure++) { e.target.textContent = 'No backup. Tap again to erase'; return; } wipe(); };
  });
}
function welcome() { // first open, or after an erase
  show('play', 1); sheet(`<h3>Welcome to Good Lies</h3><p class="dim">No account and no sign-up. Everything stays on this phone.</p><div style="margin-top:20px"><button class="btn go" id="w1">Start fresh</button><button class="btn" id="w2">Explore with a sample season</button><label class="btn" style="margin-top:10px">Restore a backup<input type="file" id="w3" accept=".json,application/json" hidden></label></div>`, () => {
    $('#w1').onclick = () => { blank(); tidy(); save(); profile(true); }; $('#w2').onclick = () => { seed(); tidy(); save(); closeSheet(); show('play'); }; pickBackup('#w3');
  });
}
function trashSheet() { // deleted rounds wait here until their time is up
  tidy(); const T = S.trash, left = x => Math.max(1, Math.ceil(KEEP - (Date.now() - x.at) / 864e5));
  sheet(`<h3>Deleted rounds</h3><p class="dim sm">${T.length ? `Kept for ${KEEP} days, then cleared. They stay out of your stats, and your backups include them.` : `Nothing here. When you delete a round, it waits here for ${KEEP} days in case you want it back.`}</p><div style="margin-top:6px">${T.map((x, i) => { const r = x.r, d = left(x); return `<div class="row">${crest(course(r.cid))}<span><b>${esc(course(r.cid).name)}</b><small>${nice(r.date)}, ${rScore(r)}${r.kind === 'range' ? ' at the range' : ''}. ${d === 1 ? 'Last day' : d + ' days left'}</small></span><button class="chip on" data-un="${i}">Restore</button></div>`; }).join('')}</div><button class="btn${T.length ? '' : ' go'}" id="tb" style="margin-top:14px">Back</button>${T.length ? '<button class="ln red" id="te">Clear them now</button>' : ''}`, () => {
    $('#tb').onclick = () => profile(); $$('[data-un]').forEach(b => b.onclick = () => { const x = T.splice(+b.dataset.un, 1)[0]; S.rounds.push(x.r); S.rounds.sort((a, c) => a.date < c.date ? -1 : a.date > c.date ? 1 : 0); save(); show(tab, 1); trashSheet(); toast(`${course(x.r.cid).name} is back in your rounds.`); });
    let sure = 0; if ($('#te')) $('#te').onclick = e => { if (!sure++) { e.target.textContent = 'Tap again. This can’t be undone'; return; } S.trash = []; save(); trashSheet(); };
  });
}
function profile(first) {
  const m = S.me, fresh = first === true, sw = on => `<span class="sw${on ? ' on' : ''}"></span>`, tile = (id, i, t, d, x = '') => `<button class="tile${x}" id="${id}">${i}<b>${t}</b><small>${d}</small></button>`, when = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), n = S.trash.length;
  const step = `<span class="st hc"><button id="h0" aria-label="Lower handicap">−</button><input id="hc" class="num" inputmode="decimal" aria-label="Handicap" value="${m.hcp}"><button id="h1" aria-label="Higher handicap">+</button></span>`, open = !m.hset, loose = m.hset && !played().length; // it can be corrected until a round has been played against it
  sheet(fresh ? `<h3>A little about you</h3><div class="f" style="margin-top:8px;border:0"><span>Name</span><input class="inp" id="nm" style="width:62%" placeholder="Golfer" value="${esc(m.name)}"></div><div class="f"><span>Handicap<small>Set it once. Your rounds take it from there</small></span>${step}</div><p class="dim sm" style="margin:12px 0">Your club distances start with typical numbers. Change them under Stats, My bag.</p><button class="btn go" id="gd">Done</button>`
    : `<div class="who">${m.pic ? `<button class="avb" id="av" aria-label="Change your picture"><span class="av">${face()}</span><i>${ico.cam}</i></button>` : `<label class="avb" aria-label="Add a picture"><span class="av" id="av">${initial()}</span><i>${ico.cam}</i>${faceInput}</label>`}<span class="wn"><input id="nm" placeholder="Your name" aria-label="Your name" value="${esc(m.name)}"><small>No account. It all stays on this phone.</small></span></div>
  <div class="grpc">${open ? `<div class="f"><span>Handicap<small>Set it once. Your rounds take it from there</small></span>${step}</div><button class="btn go" id="hs">Set at ${m.hcp}</button>` : `<div class="f"><span>Handicap<small>Set ${nice(m.hset)}</small></span>${loose ? '<button class="ln" id="hl" style="min-height:44px">Change</button>' : ''}<b class="num hset">${m.hcp}</b></div>${hcpNow()}`}<button class="f" id="cm">${ico.couch}<span>Always use couch mode<small>Off uses GPS at the course</small></span>${sw(S.couch === 'on')}</button><div class="f">${ico.back}<span>Target marker<small id="mkn">${aimNow().name}</small></span><span class="mks" role="group" aria-label="Target marker">${Object.entries(AIMS).map(([k, v]) => `<button data-mk="${k}" class="${v === aimNow() ? 'on' : ''}" aria-label="${v.name}" aria-pressed="${v === aimNow()}"><svg viewBox="-24 -24 48 48" aria-hidden="true">${v.art}</svg></button>`).join('')}</span></div>${window.NATIVE && NATIVE.lock ? `<button class="f" id="lk">${ico.lock}<span>Lock Screen yardages<small>${NATIVE.lock.says()}</small></span>${sw(S.lock !== false)}</button>` : ''}</div>
  <div class="tiles">${tile('bk', ico.up, 'Back up', S.saved ? 'Last on ' + when(S.saved) : DROID ? 'To Drive or your files' : 'To iCloud or Files', ' go')}<label class="tile">${ico.down}<b>Restore</b><small>From a backup file</small><input type="file" id="rs" accept=".json,application/json" hidden></label>${tile('tr', ico.bin, 'Deleted rounds', n ? `${n} to bring back` : 'None right now')}${tile('cs', ico.grid, 'Spreadsheet', 'All your holes')}</div>
  <div class="ends">${S.sample ? '<button class="btn" id="fresh">Clear sample season</button>' : ''}<button class="btn red" id="er">Erase all my data</button></div>
  <details class="cr"><summary>Map, photo and weather credits</summary>Hole maps © OpenStreetMap contributors (ODbL). Scorecards: yardage-hub (ODbL), course websites and published scorecards. Aerial photos: USDA NAIP and USGS The National Map, sharpened with Real-ESRGAN. Heights: USGS 3D Elevation Program. Weather: Open-Meteo and the National Weather Service.</details><p class="dim sm vn">Good Lies ${VERSION}</p>`, () => {
    $('#nm').onchange = e => { m.name = e.target.value.trim(); if ($('#av') && !m.pic) $('#av').innerHTML = initial(); save(); }; wireFace(); if (m.pic && $('#av')) $('#av').onclick = faceSheet;
    let sure = 0; const put = x => { m.hcp = clamp(Math.round((Number.isFinite(x) ? x : m.hcp) * 10) / 10, 0, 54); $('#hc').value = m.hcp; sure = 0; if ($('#hs')) $('#hs').textContent = 'Set at ' + m.hcp; save(); }; if ($('#hc')) { [['h0', -1], ['h1', 1]].forEach(([i, d]) => $('#' + i).onclick = () => put(m.hcp + d)); $('#hc').onfocus = e => e.target.select(); $('#hc').onchange = e => put(parseFloat(e.target.value.replace(',', '.'))); }
    if (fresh) { $('#gd').onclick = () => { m.hset = iso(new Date()); save(); closeSheet(); show('play'); }; return; }
    if ($('#hs')) $('#hs').onclick = e => { if (played().length && !sure++) { e.target.textContent = `Tap again. It stays at ${m.hcp}`; return; } m.hset = iso(new Date()); save(); profile(); }; if ($('#hl')) $('#hl').onclick = () => { delete m.hset; save(); profile(); }; if ($('[data-hcp]')) $('[data-hcp]').onclick = hcpSheet;
    $$('[data-mk]').forEach(b => b.onclick = () => { if (b.dataset.mk === 'cross') delete S.mark; else S.mark = b.dataset.mk; save(); $$('[data-mk]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); $('#mkn').textContent = aimNow().name; if (H) drawHole(); });
    $('#cm').onclick = () => { S.couch = S.couch === 'on' ? 'auto' : 'on'; $('#cm .sw').classList.toggle('on', S.couch === 'on'); save(); };
    if ($('#lk')) NATIVE.lock.check().then(() => { const e = $('#lk small'); if (e) e.textContent = S.lock === false ? 'Off' : NATIVE.lock.says(); }); if ($('#lk')) $('#lk').onclick = () => { S.lock = S.lock === false; if (S.lock) delete S.lock; else S.lock = false; $('#lk .sw').classList.toggle('on', S.lock !== false); save(); if (S.lock === false) { lockScreen.was = ''; NATIVE.lock.hide(); } $('#lk small').textContent = S.lock === false ? 'Off' : NATIVE.lock.says(); if (S.lock !== false) NATIVE.lock.ok ? lockScreen.example() : toast(NATIVE.lock.fix + '.'); };
    $('#bk').onclick = async () => { if (await backup()) { toast('Backup saved.'); if ($('#bk small')) $('#bk small').textContent = 'Last on ' + when(S.saved); } }; pickBackup('#rs'); $('#er').onclick = eraseSheet; $('#tr').onclick = trashSheet;
    $('#cs').onclick = () => saveFile('good-lies-holes.csv', ['date,where,course,tees,temp_f,wind_mph,hole,par,yards,score,putts,first_putt_ft,first_putt_known,tee_shot,tee_lie,tee_club,tee_yards,approach_yards,penalties,sg_tee,sg_approach,sg_short,sg_putting,note', ...S.rounds.flatMap(r => r.holes.map(h => [r.date, r.kind, course(r.cid).name, r.tee, r.c.t, r.c.w, h.n, h.par, h.len, h.score, h.putts, h.fp, ...(l => [(l && l.putt && l.putt.said) ? 1 : 0, h.tee, h.lie || '', h.tc || '', h.td, h.ap, h.pen, ...CATS.map(([c]) => l && l.sum[c] !== null ? l.sum[c].toFixed(2) : '')])(h.score && !h.odd && HOME.set(h, r) ? mine(h) : null), h.note].map(x => /[",\n]/.test(x) ? `"${String(x).replace(/"/g, '""')}"` : x).join(',')))].join('\n'), 'text/csv');
    if (S.sample) { let sure = 0; $('#fresh').onclick = e => { if (!sure++) { e.target.textContent = 'Tap again to clear'; return; } S.trash = S.trash.filter(x => !/^r\d{1,2}$/.test(x.r.id)); S.rounds = S.rounds.filter(r => !/^r\d{1,2}$/.test(r.id)); S.sessions = S.sessions.filter(s => !/^s\d$/.test(s.id)); S.free = S.free.filter(s => !/^f\d$/.test(s.id)); S.sample = false; if (S.me.name === 'Sample golfer') { S.me.name = ''; delete S.me.hset; } save(); closeSheet(); show('play'); toast('Sample season cleared.'); }; }
  });
}

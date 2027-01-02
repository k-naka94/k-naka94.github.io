// Good Lies shots: what you hit, where it went, and fixing any of it later
const TR = { fw: ['Fairway', 'ok'], L: ['Left', 'l'], R: ['Right', 'r'], sand: ['Sand', 'sand'], trees: ['Trees', 'trees'], brush: ['Brush', 'brush'], water: ['Water', 'water', 1], lost: ['Lost', 'lost', 2], ob: ['OB', 'ob', 2] };   // water costs a stroke. Dropping where a ball was lost or went out costs two (Model Local Rule E-5)
const WHY = { L: TR.L, R: TR.R, top: ['Topped it', 'top'], sand: TR.sand, trees: TR.trees, brush: TR.brush, water: TR.water, lost: TR.lost, ob: TR.ob };
const costs = k => !!(TR[k] && TR[k][2]), fee = s => s && costs(s.r) ? s.c || 1 : 0, fees = sh => sum((sh || []).map(fee)), fines = h => { const n = (h.sh || []).filter(s => costs(s.r)).length, p = h.pen || 0; return Math.max(Math.min(p, n), p - fees(h.sh) + n); }, // fee: penalty strokes on a shot. Ones saved before 1.4.1 cost one and stay that way. fines: how many times it happened, which is what the averages count
  result = (s, r, side, room = 2) => { delete s.c; if (!r) { delete s.r; delete s.side; return; } s.r = r; s.side = side; if (TR[r][2] > 1 && room > 1) s.c = 2; }, cs = id => id === 'dr' ? 'Driver' : id === 'pw' ? 'PW' : /^\d+$/.test(id || '') ? id + '°' : id || '?';
// howFar: yards, or feet for a putt
const gap = (sh, k) => Math.round(yds(sh[k - 1].p, sh[k].p)), howFar = (sh, k, long) => sh[k].pt ? `${Math.max(1, Math.round(yds(sh[k - 1].p, sh[k].p) * 3))} ${long ? 'feet' : 'ft'}` : gap(sh, k) + (long ? ' yards' : ''), counted = re => (re || []).filter(x => !x.free).length, hitting = h => 1 + 2 * counted(h.re);   // the stroke and the penalty
const cur = () => H.rv || H.h.shots.length - 1;   // the shot everything in the bottom row is about: the one you are looking at, or the last one
const clubGrid = on => `<div class="cg">${S.bag.map(b => `<button data-k="${b.id}" class="${b.id === on ? 'on' : ''}" aria-pressed="${b.id === on}" aria-label="${esc(b.name)}">${cs(b.id)}</button>`).join('')}</div>`;
const resGrid = (set, on, plus) => `<div class="rg">${Object.entries(set).map(([k, [n, i, c]]) => `<button data-tr="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${ico[i]}<span>${n}${plus && c ? ` <i>+${c}</i>` : ''}</span></button>`).join('')}</div>`;
function seen(k = cur()) { // what the map thinks: only a hint until you tap
  const { h, g, L } = H, p = k > 0 && h.shots[k] && h.shots[k].p; if (!p || !g) return null; const z = g.hz.find(z => inside(p, z.p) && !(z.dry && inside(p, z.dry))), o = along(L, p); return { k: z ? (z.w ? 'water' : 'sand') : o.d < 18 ? 'fw' : o.side > 0 ? 'R' : 'L', side: o.side > 0 ? 'R' : 'L' };
}
const trFields = t => ({ tee: t.k === 'fw' ? 'F' : t.k === 'L' || t.k === 'R' ? t.k : t.side || 'R', lie: t.k === 'fw' ? 'fw' : t.k === 'L' || t.k === 'R' ? 'rough' : t.k });
function agree(fin, sh, k, was) { // was: what it cost before. A hole that is already scored keeps its score. Only what the shot says about itself changes
  if (!fin) return; const s = sh[k], d = fee(s) - was; fin.pen = Math.max(0, (fin.pen || 0) + d);
  if (k === 1 && fin.par > 3 && s) { fin.tc = s.club; if (s.r) Object.assign(fin, trFields({ k: s.r, side: s.side })); fin.td = gap(sh, 1); }
}

/* ---------- the bottom row: score on the left, this shot and the zoom on the right ---------- */
function row() {
  const b = $('#rt'), x = $('#ex'); if (!b || !H) return; const { h, g } = H, n = h.shots.length - 1, k = cur(), s = h.shots[k], out = !!H.cam, on = g && s && k > 0 && inside(s.p, g.green), hit = hitting(h);
  const sn = k > 0 && !on ? seen(k) : null, z = H.rv ? out : n > 0 ? H.mode === 'whole' : H.mode === 'auto', name = s && (s.pt ? 'Putt' : cs(s.club));
  $('#un').innerHTML = (h.log || []).length && !H.rv ? `<button class="res glass p" id="undo" aria-label="Undo ${h.log.at(-1)[0].toLowerCase()}">${ico.undo}</button>` : '';
  b.innerHTML = k > 0 ? `<button class="pill glass p" id="shot" aria-label="Shot ${k}, ${name}, ${howFar(h.shots, k, 1)}. Change the club"><small>${H.rv ? `${k} of ${n}` : k === 1 ? 'Tee shot' : 'Shot ' + k}</small><b>${name}</b><b class="num">${howFar(h.shots, k)}</b></button>${g && !on ? `<button class="res glass p${s.r ? (s.r === 'fw' ? ' good' : ' bad') : sn && (sn.k === 'sand' || sn.k === 'water') ? ' hint' : ''}" id="tres" aria-label="${s.r ? 'Finished: ' + TR[s.r][0] + '. Change' : 'Where did it finish?'}">${ico[s.r ? TR[s.r][1] : 'ask']}</button>` : ''}`
    : g ? `<button class="pill glass p" id="ret">${ico.again}<b>Re-tee</b>${hit > 1 ? `<small>hitting ${hit}</small>` : ''}</button>` : '';
  x.innerHTML = H.panel ? '' : `${!g && !h.fin ? `<button class="pill glass p" id="scn">${ico.ok}Finish hole</button>` : ''}${out && g && !H.rv && n === 0 ? `<button class="pill glass p" id="mvt">${ico.pin}Update tee location</button>` : ''}${out ? `<button class="pill glass p" id="rtn">${ico.back}Return to ${H.rv ? 'shot' : 'me'}</button>` : ''}${g ? `<button class="res glass p" id="fitb" aria-label="${z ? 'Zoom in' : 'Zoom out'}">${z ? ico.zin : ico.zout}</button>` : ''}`; // the map has been moved: one tap brings it back
  const go = (i, f) => { const e = $(i); if (e) e.onclick = f; }, shut = () => { fold(); row(); };
  go('#scn', () => finishSheet()); go('#undo', undo); go('#rtn', () => { H.cam = null; if (H.mode === 'green') H.mode = 'auto'; fold(); row(); fit(); }); go('#shot', () => H.panel === 'club' ? shut() : clubPanel()); go('#tres', () => H.panel === 'res' ? shut() : resPanel()); go('#ret', () => H.panel === 'ret' ? shut() : reteePanel()); go('#mvt', editTee);
  go('#fitb', () => { const was = H.cam; H.cam = null; if (!was) H.mode = H.mode !== 'auto' ? 'auto' : n > 0 && !H.rv ? 'whole' : 'green'; row(); fit(); });
}
function fold() { if (!H) return; clearTimeout(H.pt); H.panel = null; const b = $('#clubs'); if (b) b.innerHTML = ''; seat(); }
function panel(kind, html) { clearTimeout(H.pt); H.panel = kind; if ($('#ex')) $('#ex').innerHTML = ''; $('#clubs').innerHTML = `<div class="pan glass p">${html}</div>`; seat(); }
function clubPanel(auto) { // comes up by itself after you mark a ball. Tap the shot in the bottom row to bring it back
  const { h } = H, k = cur(), s = h.shots[k]; if (!s || !k) return; const d = howFar(h.shots, k, 1);
  panel('club', `<p><b>${s.pt ? 'Putt' : k === 1 ? 'Tee shot' : 'Shot ' + k}, ${d}</b><span>${s.pt ? 'Not a putt?' : auto ? 'Right club?' : 'What did you hit?'}</span></p>${clubGrid(s.pt ? '' : s.club)}`);
  $$('#clubs [data-k]').forEach(b => b.onclick = () => { if (s.club !== b.dataset.k || s.q) snap('Club change'); rescore(h, () => { s.club = b.dataset.k; delete s.q; delete s.pt; agree(h.fin, h.shots, k, fee(s)); }); save(); fold(); row(); drawHole(); toast(`${club(s.club).name}, ${howFar(h.shots, k, 1)}`); });
  if (auto) { const me = H; H.pt = setTimeout(() => { if (H === me && H.panel === 'club') { fold(); row(); } }, 20000); }
}
function resPanel() { // where any shot finished
  const { h } = H, k = cur(), s = h.shots[k]; if (!s || !k) return; const again = !H.rv && !h.fin && H.g;
  panel('res', `<p><b>Where did it finish?</b><span>${s.pt ? 'Putt' : cs(s.club)}, ${howFar(h.shots, k)}</span></p>${resGrid(TR, s.r, true)}${again ? `<button class="btn" id="rt2">${ico.again}Re-tee</button>` : ''}`);
  $$('#clubs [data-tr]').forEach(b => b.onclick = () => { snap('Result'); const was = s.r, cost = fee(s), sn = seen(k), v = b.dataset.tr, t = tally1(h); rescore(h, () => { result(s, was === v ? null : v, sn ? sn.side : 'R'); agree(h.fin, h.shots, k, cost); }); save(); fold(); hud(); if (h.fin && (cost || fee(s))) toast(`Noted.${nowIs(h, t)}`); else if (fee(s)) toast(fee(s) > 1 ? 'Two strokes added. Drop near there and play on.' : 'One stroke added. Drop there and play on.'); });
  if (again) $('#rt2').onclick = askReset;
}

/* ---------- another ball off the tee ---------- */
function askReset() { // shots are marked already, so going back to the tee takes them off. It asks first
  const { h } = H, n = h.shots.length - 1; panel('ret', `<p><b>Are you sure you want to reset this hole to the tee?</b></p><p class="dim">${n === 1 ? 'The ball you marked comes' : `The ${n} balls you marked come`} off the map. Undo brings ${n === 1 ? 'it' : 'them'} back.</p><div class="two2"><button class="btn go" id="r1">Reset to the tee</button><button class="btn" id="r0">Keep playing</button></div>`);
  $('#r0').onclick = () => { fold(); row(); }; $('#r1').onclick = () => { const m = h.shots[1], sn = seen(1); snap('Reset'); h.lost = { club: m.club, d: gap(h.shots, 1), k: m.r || (sn && sn.k !== 'fw' ? sn.k : null), side: sn ? sn.side : '' }; h.shots = [h.shots[0]]; toTee(); save(); hud(); fit(); reteePanel(); };
}
function toTee() { // the map and the numbers go back to the tee, and stay there until you do or until you mark the next ball
  const { h } = H; delete h.aim; h.at = h.shots[0].p.slice(); H.pos = h.at.slice(); if (!H.couch && H.a.kind !== 'range') { h.hold = 1; if (H.me) settle(H.me); } H.aim = H.held = H.cam = null; H.mode = 'auto';
}
function reteePanel() {
  const { h, g } = H, m = h.lost, next = hitting(h) + 2; let why = m ? m.k : null;
  const body = () => {
    panel('ret', `<p><b>What went wrong?</b><span>${m ? `${cs(m.club)}, ${m.d}` : 'That tee shot'}</span></p>${resGrid(WHY, why)}<div class="two2"><button class="btn go" id="r1">Re-tee<small>Hitting ${next}</small></button><button class="btn" id="r0">Breakfast ball<small>No strokes</small></button></div>`);
    $$('#clubs [data-tr]').forEach(b => b.onclick = () => { why = why === b.dataset.tr ? null : b.dataset.tr; body(); }); $('#r1').onclick = () => done(false); $('#r0').onclick = () => done(true);
  };
  const done = free => {
    const T = H.L[0], aim = H.aim || H.auto || mid(g.green), guess = pickClub(playsTo(H.c, T, aim), true).id; snap(free ? 'Breakfast ball' : 'Re-tee'); (h.re = h.re || []).push({ k: why, free, club: m ? m.club : guess, d: m ? m.d : 0, side: why === 'L' || why === 'R' ? why : m ? m.side : '' });
    delete h.lost; toTee(); save(); fold(); hud(); fit(); toast(free ? 'Breakfast ball. It’s in your stats, not your score.' : `Two strokes added. You’re hitting ${hitting(h)}.`);
  }; body();
}

/* ---------- back and forward through the round, one shot at a time ---------- */
function look(k) { fold(); if (!S.seen.drag) { S.seen.drag = 1; save(); toast('Drag a marker if it’s in the wrong spot.'); } H.rv = k; H.cam = H.aim = null; H.mode = 'auto'; hud(); fit(true, 620); }
function goHole(i, dir) { openHole(i, dir); const n = H.h.shots.length - 1; if (dir && n > 0 && (dir < 0 || H.h.fin)) look(dir < 0 ? n : 1); }
function step(dir) {
  const { a, h } = H, n = h.shots.length - 1, i = a.i, end = a.holes.length - 1;
  if (dir < 0) return H.rv ? (H.rv > 1 ? look(H.rv - 1) : i && goHole(i - 1, -1)) : n > 0 && H.g ? look(n) : i && goHole(i - 1, -1);
  if (H.rv && H.rv < n) return look(H.rv + 1); if (H.rv && (!h.fin || i === end)) return toPlay(); if (i < end) goHole(i + 1, H.rv ? 1 : 0);
}
function toPlay() { const { a } = H, n = a.now ?? a.i; if (n !== a.i) return openHole(n); fold(); H.rv = H.cam = null; hud(); fit(true, 620); }

/* ---------- moving a tee that is drawn in the wrong place ---------- */
function editTee() {
  const { c, a, h, g } = H; if (!g) return; closeSheet(); fold(); H.rv = null; const L = playLine(c, h.n, a.tee), p = L[0].slice(), W = phone.clientWidth, Ht = phone.clientHeight, nx = L[1];
  H.edit = { p, L }; H.cam = { fx: p[0], fy: p[1], ang: Math.atan2(nx[0] - p[0], nx[1] - p[1]), s: 3.6, cx: W / 2, cy: Ht * .5 }; hud(); fit(true, 620);
}
function editPanel() {
  const { c, a, h, edit } = H, key = c.id + ':' + h.n, mine = ((S.spots || {})[key] || {})[a.tee], len = holeLen(c, h.n, a.tee), nm = teeName(c, a.tee);
  panel('edit', `<p><b>Update tee location</b><span id="el"></span></p><p class="dim sm">Drag the marker onto the tee box, or tap the spot. Pinch or drag to look around.</p>${mine || (!H.couch && H.a.kind !== 'range') ? `<div class="two2">${H.couch || H.a.kind === 'range' ? '' : '<button class="btn" id="eg">Use where I’m standing</button>'}${mine ? '<button class="btn" id="eb">Put it back</button>' : ''}</div>` : ''}`);
  const say = () => { const e = $('#el'); if (e) e.textContent = `${Math.round(lineYds([edit.p, ...edit.L.slice(1)]))} here, ${len} on the card`; }; H.say = nm ? say : null; if (nm) say(); else $('#el').textContent = '';
  if ($('#eg')) $('#eg').onclick = () => { edit.p = H.pos.slice(); drawHole(); say(); }; if ($('#eb')) $('#eb').onclick = () => { delete S.spots[key][a.tee]; leaveEdit(null, 'Back to where it was.'); };
  $('#no').onclick = () => { H.edit = H.cam = null; fold(); hud(); fit(); };
  $('#yes').onclick = () => leaveEdit(edit.p.map(v => Math.round(v * 10) / 10), `Saved${nm ? ` for the ${nm.toLowerCase()} tees` : ''}.`);
}
function leaveEdit(p, words) {
  const { c, a, h, g } = H; if (p) { if (g.own) S.maps[c.id][h.n].tee = p; else { const k = c.id + ':' + h.n; (S.spots[k] = S.spots[k] || {})[a.tee] = p; } }
  const q = playLine(c, h.n, a.tee)[0]; if (h.shots[0]) h.shots[0].p = q.slice(); if (h.shots.length < 2) delete h.at; save(); openHole(); toast(words);
}

/* ---------- every shot, written down ---------- */
const pack = sh => sh.map(s => { const o = { p: s.p.map(v => Math.round(v * 10) / 10) }; if (s.club) o.club = s.club; if (s.r) { o.r = s.r; o.side = s.side; } for (const k of ['q', 'a', 'x', 'u', 'g', 'pt', 'w', 'e', 'h', 'z', 'c']) if (s[k]) o[k] = s[k]; return o; }); // q: club not confirmed, a: target, x: air and wind, u: yards uphill, g: spot is only rough, w: temperature, wind, where it came from and humidity, e: yards the GPS could be off, h: placed by hand, z: couch mode made it up, c: penalty strokes, when it is more than one
function shotRows(h, only = () => true) { // one hole. h: n, par, sh, re, plus score and putts once it is finished. only: which clubs to show
  const sh = h.sh || [], out = (h.re || []).map((x, j) => !only(x.club) ? '' : `<button class="sr" data-re="${h.i}:${j}"><i>${ico.again}</i><b>${cs(x.club)}</b><span>${x.free ? 'Breakfast ball' : 'Re-teed, +2'}${x.k ? ', ' + WHY[x.k][0].toLowerCase() : ''}</span><b class="num">${x.d || ''}</b></button>`);
  sh.slice(1).forEach((s, j) => only(s.club) && out.push(`<button class="sr" data-sk="${h.i}:${j + 1}"><i class="num">${j + 1}</i><b>${s.pt ? 'Putt' : cs(s.club)}</b><span>${s.r ? TR[s.r][0] + (fee(s) ? ', +' + fee(s) : '') : ''}</span><b class="num">${howFar(sh, j + 1)}</b></button>`));
  if (!sh.length && h.tc && only(h.tc)) out.push(`<div class="sr old"><i class="num">1</i><b>${cs(h.tc)}</b><span>${{ F: 'Fairway', L: 'Left', R: 'Right' }[h.tee] || ''}</span><b class="num">${h.td || ''}</b></div>`);
  return out.join('');
}
const shotHole = (h, title, only) => { const r = shotRows(h, only); return `<div class="sh" data-hn="${h.n}"><p><b>${title || 'Hole ' + h.n}</b><span>${h.par ? 'Par ' + h.par : ''}${h.score ? `, made ${h.score}${h.putts ? ` with ${h.putts} ${h.putts === 1 ? 'putt' : 'putts'}` : ''}` : ''}</span></p>${r || '<small class="dim">Only the score was kept for this one.</small>'}</div>`; };
const shotList = holes => holes.filter(h => (h.sh || []).length > 1 || (h.re || []).length || h.score).map(h => shotHole(h)).join('') || '<p class="dim sm" style="padding:26px 8px;text-align:center">Every ball you mark shows up here, with the club and the yards. Tap one to change it.</p>';
function wireShots(get, then) { // get(i): the hole's shots, re-tees and saved numbers. then: where to go when you are done
  $$('[data-sk]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.sk.split(':').map(Number); shotSheet({ ...get(i), k }, then); });
  $$('[data-re]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.re.split(':').map(Number); reSheet({ ...get(i), j }, then); });
}
function shotSheet(o, then) { // o: n, sh, fin, k
  const s = o.sh[o.k], live = !!(o.own && H && H.a === S.active), keep = () => { if (live) snap('Shot change', o.own); }, does = fn => live ? rescore(o.own, fn) : fn(); let sure = 0; const body = () => {
    const y = sheetEl.scrollTop; sheet(`<h3>Hole ${o.n}, ${s.pt ? 'putt' : o.k === 1 ? 'tee shot' : 'shot ' + o.k}</h3><p class="dim">${howFar(o.sh, o.k, 1)}.${!o.fin ? '' : live ? ` The hole is ${tally1(o.own)}.` : ' The score for this hole stays as you entered it.'}</p>${worthCard(o)}<p class="lbl">Club</p>${clubGrid(s.pt ? '' : s.club)}<p class="lbl">Where it finished</p>${resGrid(TR, s.r, !o.fin || live)}<button class="btn go" id="ok" style="margin-top:20px">Done</button><button class="ln red" id="rm">Delete this shot</button>`, () => {
      sheetEl.scrollTop = y; $$('#sheet [data-k]').forEach(b => b.onclick = () => { keep(); does(() => { s.club = b.dataset.k; delete s.q; delete s.pt; agree(o.fin, o.sh, o.k, fee(s)); }); save(); body(); });
      $$('#sheet [data-tr]').forEach(b => b.onclick = () => { keep(); does(() => { const was = s.r, cost = fee(s), v = b.dataset.tr, side = v === 'L' || v === 'R' ? v : s.side || 'R'; result(s, was === v ? null : v, side, live || !o.fin ? 2 : o.fin.score - o.fin.putts - strokesMarked(o) + cost); agree(o.fin, o.sh, o.k, cost); }); save(); body(); });
      $('#ok').onclick = then; $('#rm').onclick = e => { if (!sure++) { e.target.textContent = 'Tap again to delete it'; return; } keep(); const t = live ? tally1(o.own) : ''; does(() => { const was = fee(s), g = live && geom(H.c, o.n), nx = o.sh[o.k + 1]; o.sh.splice(o.k, 1); if (live && nx) { delete nx.pt; if (g && onG(g, o.sh[o.k - 1].p)) nx.pt = 1; } if (H && H.h.shots === o.sh) refit(H.h, o.k); if (o.fin && was) o.fin.pen = Math.max(0, o.fin.pen - was); if (o.fin && o.k === 1 && o.sh[1]) agree(o.fin, o.sh, 1, fee(o.sh[1])); }); if (live && o.fin) setTimeout(() => toast(`Deleted. Hole ${o.n} is ${nowIs(o.own, t).trim().replace(/^N/, 'n').replace(/^S/, 's')}`), 30); if (H && H.h.shots === o.sh) { H.rv = null; const q = o.sh.at(-1); if (q && H.couch) { H.pos = q.p.slice(); H.h.at = H.pos; } } save(); then(); };
    });
  }; body();
}
function reSheet(o, then) { // o: n, re, fin, j
  const x = o.re[o.j], live = !!(o.own && H && H.a === S.active); const body = () => sheet(`<h3>Hole ${o.n}, ${x.free ? 'breakfast ball' : 're-tee'}</h3><p class="dim">${x.free ? 'No strokes. It only counts in your stats.' : `Two strokes, the swing and the penalty.${o.fin && !live ? ' The score for this hole stays as you entered it.' : ''}`}</p><p class="lbl">Club</p>${clubGrid(x.club)}<p class="lbl">What went wrong</p>${resGrid(WHY, x.k)}<button class="btn go" id="ok" style="margin-top:20px">Done</button><button class="ln red" id="rm">Delete this re-tee</button>`, () => {
    $$('#sheet [data-k]').forEach(b => b.onclick = () => { x.club = b.dataset.k; save(); body(); }); $$('#sheet [data-tr]').forEach(b => b.onclick = () => { x.k = x.k === b.dataset.tr ? null : b.dataset.tr; if (x.k === 'L' || x.k === 'R') x.side = x.k; save(); body(); });
    let sure = 0; $('#ok').onclick = then; $('#rm').onclick = e => { if (!sure++) { e.target.textContent = 'Tap again to delete it'; return; } const cut = () => { o.re.splice(o.j, 1); if (o.fin && !x.free) o.fin.pen = Math.max(0, o.fin.pen - 1); }; if (live) { snap('Re-tee change', o.own); rescore(o.own, cut); } else cut(); save(); then(); };
  }); body();
}

/* ---------- the long memory: every course, every hole, every date ---------- */
function allRounds() { // saved rounds, and the one being played
  const a = S.active, now = a && a.holes.some(h => h.shots.length > 1) ? [{ cid: a.cid, date: a.date, kind: a.kind, live: true, holes: a.holes.filter(h => h.shots.length > 1 || h.fin).map(h => ({ n: h.n, ...(h.fin || {}), sh: h.shots, re: h.re, src: h })) }] : []; return [...S.rounds, ...now];
}
const KINDS = [['course', 'Course rounds'], ['range', 'Range rounds'], ['free', 'Free mode']], SIDE = { l: 'left', c: 'straight', r: 'right' };
let hist = SCOPE('shots', 'all'); // what the history is narrowed to. It stays while you go in and out of a course
const wants = id => !hist.clubs.length || hist.clubs.includes(id), balls = (h, ok = wants) => { const sh = (h.sh || []).slice(1); return (h.re || []).filter(x => ok(x.club)).length + (sh.length ? sh.filter(x => ok(x.club)).length : h.tc && ok(h.tc) ? 1 : 0); };
const histRounds = () => allRounds().filter(r => (!hist.types.length || hist.types.includes(r.kind)) && (!hist.cids.length || hist.cids.includes(r.cid)) && inDates(r.date, hist) && (!hist.clubs.length || r.holes.some(h => balls(h))));
const histFree = () => (hist.types.length && !hist.types.includes('free')) || hist.cids.length ? [] : S.free.filter(f => inDates(f.date, hist) && f.shots.some(x => wants(x.c))), freeN = f => f.shots.filter(x => wants(x.c)).length, roundN = r => sum(r.holes.map(h => balls(h))), nShots = n => `${n} ${n === 1 ? 'shot' : 'shots'}`;
function histBar(n, inside) { // the filter, and the dates it can offer
  const R = allRounds(), used = new Set([...R.flatMap(r => r.holes.flatMap(h => [...(h.sh || []).slice(1).map(x => x.club), ...(h.re || []).map(x => x.club), ...((h.sh || []).length ? [] : [h.tc])])), ...S.free.flatMap(f => f.shots.map(x => x.c))]), dates = [...R, ...S.free].map(x => x.date);
  return { dates, html: filterBar(hist, { n, unit: 'shot', dates, types: KINDS.filter(([k]) => k === 'free' ? S.free.length : R.some(r => r.kind === k)), clubs: S.bag.filter(b => used.has(b.id)).map(b => [b.id, b.name]), courses: inside ? null : tally(R), sorts: inside ? null : [['course', 'By course'], ['date', 'By date']] }) };
}
function histPage(build, wire) { // a sheet that redraws in place, so the filter never jumps
  const hook = () => { const { dates, shots } = made, root = sheetEl.firstElementChild, f = $('#sheet .flt') ? wireFilter(sheetEl, made.f || hist, dates, draw) : null; root.onclick = e => { const t = e.target.closest('button'); if (t && f) f.tap(t); }; wire(shots); }; let made; const draw = () => { made = build(); sheetEl.firstElementChild.innerHTML = made.html; hook(); }; made = build(); sheet(made.html, hook);
}
const nothing = '<p class="dim" style="margin-top:18px">No shots match that. Try a wider stretch of time, or reset the filter.</p>', freePic = `<i class="fp2">${ico.range}</i>`;
function shotBook(from) { // from: the Stats tab you came from, so Range opens on range shots
  if (from) hist = { ...SCOPE('shots', 'all'), sort: 'course', types: { course: ['course'], range: ['range', 'free'], free: ['free'] }[from] || [] };
  histPage(() => {
    const R = histRounds(), Fr = histFree(), n = sum(R.map(roundN)) + sum(Fr.map(freeN)), bar = histBar(n); let body = '';
    if (hist.sort === 'date') { const all = [...R.map(r => [r.date, r]), ...Fr.map(f => [f.date, f])].sort((a, b) => a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0); let mo = ''; body = all.map(([d, x]) => { const m = monthOf(d.slice(0, 7), 'long') + ' ' + d.slice(0, 4), head = m !== mo ? `<p class="lbl">${mo = m}</p>` : ''; return head + (x.shots ? `<button class="row" data-fs2="${x.id}">${freePic}<span><b>Free mode</b><small>${nice(d)}, ${nShots(freeN(x))}</small></span>${ico.r}</button>` : `<button class="row" data-rs="${R.indexOf(x)}">${crest(course(x.cid))}<span><b>${esc(course(x.cid).name)}</b><small>${x.live ? 'Playing now' : nice(d)}${x.kind === 'range' ? ', range' : ''}, ${nShots(roundN(x))}</small></span>${ico.r}</button>`); }).join(''); }
    else { const by = new Map(); R.forEach(r => { const e = by.get(r.cid) || { r: 0, s: 0 }; e.r++; e.s += roundN(r); by.set(r.cid, e); }); body = [...by].sort((a, b) => course(a[0]).name < course(b[0]).name ? -1 : 1).map(([id, e]) => `<button class="row" data-cs="${id}">${crest(course(id))}<span><b>${esc(course(id).name)}</b><small>${e.r === 1 ? '1 round' : e.r + ' rounds'}, ${nShots(e.s)}</small></span>${ico.r}</button>`).join('') + (Fr.length ? `<button class="row" data-fs2="all">${freePic}<span><b>Free mode</b><small>${Fr.length === 1 ? '1 session' : Fr.length + ' sessions'}, ${nShots(sum(Fr.map(freeN)))}</small></span>${ico.r}</button>` : ''); }
    return { dates: bar.dates, shots: R, html: `<h3>Entire shot history</h3>${bar.html}<div class="rl">${body || nothing}</div>` };
  }, R => { $$('[data-cs]').forEach(b => b.onclick = () => shotCourse(b.dataset.cs)); $$('[data-rs]').forEach(b => b.onclick = () => shotRound(R[+b.dataset.rs])); $$('[data-fs2]').forEach(b => b.onclick = () => shotFree(b.dataset.fs2)); });
}
const fromHole = h => ({ n: h.n, sh: h.sh, re: h.re, fin: h.src ? h.src.fin : h }); // what the shot editor needs
function shotCourse(id, n) { // one course, one hole at a time, every date
  const c = course(id); histPage(() => {
    const R = histRounds().filter(r => r.cid === id).reverse(), ns = [...new Set(R.flatMap(r => r.holes.filter(h => !hist.clubs.length || balls(h)).map(h => h.n)))].sort((a, b) => a - b), at = [], bar = histBar(sum(R.map(roundN)), 1); n = ns.includes(n) ? n : ns[0];
    const list = R.map(r => { const h = r.holes.find(x => x.n === n); if (!h || (hist.clubs.length && !balls(h))) return ''; at.push(h); return shotHole({ ...h, i: at.length - 1 }, r.live ? 'Playing now' : nice(r.date) + (r.kind === 'range' ? ', range' : ''), wants); }).join('');
    return { dates: bar.dates, shots: at, html: `<button class="ln" id="bk2" style="margin-bottom:8px">Entire shot history</button><h3 style="margin-top:0">${esc(c.name)}</h3>${bar.html}${ns.length ? `<div class="hg" role="group" aria-label="Hole">${ns.map(k => `<button data-hn2="${k}" class="${k === n ? 'on' : ''}" aria-pressed="${k === n}">${k}</button>`).join('')}</div><div class="shs">${list}</div>` : nothing}` };
  }, at => { $('#bk2').onclick = () => shotBook(); $$('[data-hn2]').forEach(b => b.onclick = () => shotCourse(id, +b.dataset.hn2)); wireShots(i => fromHole(at[i]), () => shotCourse(id, n)); });
}
const clubNote = () => hist.clubs.length ? `<p class="dim sm">Showing ${andList(S.bag.filter(b => hist.clubs.includes(b.id)).map(b => b.name))} only.</p>` : '';
function shotRound(r) { // one round, first hole to last
  const L = r.holes.filter(h => !hist.clubs.length || balls(h)); sheet(`<button class="ln" id="bk2" style="margin-bottom:8px">Entire shot history</button><h3 style="margin-top:0">${esc(course(r.cid).name)}</h3><p class="dim sm">${r.live ? 'Playing now' : nice(r.date)}${r.kind === 'range' ? ', from the mat' : ''}</p>${clubNote()}<div class="shs">${L.map((h, i) => shotHole({ ...h, i }, '', wants)).join('')}</div>`, () => { $('#bk2').onclick = () => shotBook(); wireShots(i => fromHole(L[i]), () => shotRound(r.live ? allRounds().at(-1) : r)); });
}
function shotFree(id) { // free mode has no holes, just a club and what the ball did
  const L = histFree().filter(f => id === 'all' || f.id === id).reverse(); sheet(`<button class="ln" id="bk2" style="margin-bottom:8px">Entire shot history</button><h3 style="margin-top:0">Free mode</h3>${clubNote()}<div class="shs">${L.map(f => `<div class="sh"><p><b>${nice(f.date)}</b><span>${nShots(freeN(f))}</span></p>${f.shots.filter(x => wants(x.c)).map((x, i) => `<div class="sr old"><i class="num">${i + 1}</i><b>${cs(x.c)}</b><span>${(HIT.find(q => q[0] === x.k) || ['', ''])[1]}, ${SIDE[x.s]}</span><b class="num">${x.d}</b></div>`).join('')}</div>`).join('')}</div>`, () => { $('#bk2').onclick = () => shotBook(); });
}
function reteeCard(hs) { // the ones you wish you had back
  const X = hs.flatMap(h => h.re || []); if (!X.length) return ''; const n = X.length, fr = X.filter(x => x.free).length, by = {}; X.forEach(x => { const k = x.k || 'none'; by[k] = (by[k] || 0) + 1; }); const K = Object.entries(by).sort((a, b) => b[1] - a[1]), cl = {}; X.forEach(x => cl[x.club] = (cl[x.club] || 0) + 1); const top = Object.entries(cl).sort((a, b) => b[1] - a[1])[0];
  return `<h2>Tee shots you hit again</h2><div class="card">${K.map(([k, v]) => `<div class="cmp"><span class="sm">${k === 'none' ? 'Didn’t say' : WHY[k][0]}</span><i><b style="width:${v / K[0][1] * 100}%;background:#ff8f45"></b></i><b class="num">${v}</b></div>`).join('')}<p class="dim" style="font-size:13px;margin-top:8px">${n - fr ? `${n - fr} cost two strokes` : ''}${n - fr && fr ? ', ' : ''}${fr ? `${fr} ${fr === 1 ? 'was a breakfast ball' : 'were breakfast balls'} and stayed off your score` : ''}.${n > 2 && top[1] > n / 2 ? ` ${top[1]} of ${n} came off the ${(club(top[0]) || { name: 'same club' }).name.toLowerCase()}.` : ''}</p></div>`;
}

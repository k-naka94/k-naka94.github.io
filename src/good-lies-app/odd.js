// Good Lies odd scores: catches a number that can't be right before it reaches your stats, and walks you through fixing it
/* ---------- what counts as odd ---------- */
const aN = n => /^(8|11|18)/.test(String(n)) ? 'An' : 'A'; // An 8, a 9
const strokesMarked = h => (h.sh.length - 1) - h.sh.filter(s => s.pt).length + h.sh.filter(s => costs(s.r)).length + 2 * counted(h.re);
function oddRound(holes) { // holes: scored holes with their shots. Gives each odd one a reason, and leaves the rest alone
  const off = h => h.score - h.putts - strokesMarked(h), marks = holes.filter(h => h.sh.length > 1), usual = middle(marks.map(off)) || 0, past = S.rounds.slice(-20).flatMap(r => r.holes.filter(good).map(h => h.score - h.par)), worst = past.length > 80 ? Math.max(...past) : 4, long = club('dr') ? club('dr').mu * 1.45 : 340; // someone who only marks tee shots isn't told off for it on every hole
  return holes.map(h => {
    const n = h.sh.length - 1 - h.sh.filter(s => s.pt).length, d = off(h), far = h.sh.slice(1).findIndex((s, i) => { const y = gap(h.sh, i + 1), b = club(s.club); return !s.g && y > 60 && (y > long || (b && y > b.hi * 1.4)); });
    if (h.score === 1) return `A 1 on a par ${h.par}`; if (h.score <= h.par - 3) return `${aN(h.score)} ${h.score} on a par ${h.par}`;
    if (n > 0 && d < 0) return `${aN(h.score)} ${h.score} with ${n} shots marked and ${plural(h.putts, 'putt')}`; if (n > 0 && d >= usual + 3) return `${aN(h.score)} ${h.score} with only ${plural(n, 'shot')} marked`;
    if (h.putts > 5) return `${h.putts} putts`; if (h.score - h.par > Math.max(5, worst + 2)) return `${aN(h.score)} ${h.score} on a par ${h.par}`;
    if (far >= 0) return `${aN(gap(h.sh, far + 1))} ${gap(h.sh, far + 1)}-yard ${(club(h.sh[far + 1].club) || { name: 'shot' }).name.toLowerCase()}`; return '';
  });
}
const MADE = 'Couch mode hit a shot here'; // not a real one, so the hole waits until you say it happened
function flagRound(a) { // the holes of the round being finished that still need a yes
  const L = a.holes.map((h, i) => ({ h, i })).filter(x => x.h.fin), why = oddRound(L.map(({ h }) => ({ ...h.fin, sh: h.shots.length ? h.shots : [{ p: [0, 0] }], re: h.re })));
  return L.map((x, k) => ({ ...x, why: x.h.fin.ok ? '' : why[k] })).filter(x => { if (x.why) x.h.fin.odd = x.why; else if (!x.h.fin.ok && x.h.shots.some(s => s.z)) x.h.fin.odd = MADE; else delete x.h.fin.odd; return x.why; });
}

/* ---------- going through a hole one swing at a time ---------- */
let WK = null; // { list, k, step }: the odd holes, which one is open, and where you are in it
function walk(list) { closeSheet(); WK = { list, k: 0, step: 'ask' }; openWalk(); }
function openWalk() { const w = WK, x = w.list[w.k]; w.step = 'ask'; w.putts = 1; w.fp = 20; w.fs = 0; openHole(x.i); H.rv = H.cam = null; const s = x.h.shots.at(-1); if (s) H.pos = s.p.slice(); hud(); fit(); }
function endWalk(done) { WK = null; const n = S.active; if (!n) return; fold(); if (done) return finishRound(true); hud(); }
function nextWalk() { const w = WK; if (++w.k < w.list.length) return openWalk(); endWalk(true); }
const RES = { green: ['Green', 'flag'], short: ['Short', 'down'], long: ['Long', 'up'], L: TR.L, R: TR.R, sand: TR.sand, water: TR.water, lost: TR.lost, ob: TR.ob };
function rough(k, from) { // a rough place for the ball, so the next yardage makes sense. It is marked as rough and never teaches your clubs
  const { g, c } = H, G = mid(g.green), T = H.near ? G : planned().a, dx = T[0] - from[0], dy = T[1] - from[1], d = Math.hypot(dx, dy) || 1, u = [dx / d, dy / d], r = [u[1], -u[0]], go = (a, b) => [T[0] + u[0] * a + r[0] * b, T[1] + u[1] * a + r[1] * b], e = greenEdges(from, g.green), half = Math.max(...g.green.map(p => Math.abs((p[0] - G[0]) * r[0] + (p[1] - G[1]) * r[1])));
  if (k === 'lost' || k === 'ob') return from.slice(); if (k === 'green') return G.slice(); if (k === 'fw') return T.slice(); if (k === 'short') return go(-(e.center - e.front) / YD - 14, 0); if (k === 'long') return go((e.back - e.center) / YD + 10, 0);
  if (k === 'sand') { const z = g.hz.filter(z => !z.w).map(z => mid(z.p)).sort((a, b) => yds(a, T) - yds(b, T))[0]; if (z && yds(z, T) < 60) return z.slice(); }
  const w = (H.near ? half + 11 : 25) * (k === 'L' ? -1 : 1); return k === 'water' ? go(-20, 0) : go(0, w);
}
function walkPanel() { // the step you are on, in the same place the club buttons always are
  const w = WK, x = w.list[w.k], { h, g } = H, f = h.fin, n = h.shots.length - 1, from = (h.shots.at(-1) || {}).p, out = g ? yds(from, mid(g.green)) : 0, count = w.list.length > 1 ? `${w.k + 1} of ${w.list.length}` : ''; let s = h.shots.at(-1);
  if (w.step === 'shot' && n > 0 && onG(g, s.p)) w.step = 'putts'; const go = (q, fn) => $$(q).forEach(b => b.onclick = () => fn(b.dataset));
  if (w.step === 'ask') {
    panel('walk', `<p><b>Hole ${h.n}${parOf(H.c, h.n) ? ', par ' + parOf(H.c, h.n) : ''}</b><span>${count}</span></p><p class="dim">${f ? `${x.why}.${n > 0 ? '' : ' No shots are marked.'} Is that right?` : `No score yet${n > 0 ? `, but ${n === 1 ? 'your tee shot is' : n + ' shots are'} marked` : ''}.`}</p>${g ? '<button class="btn go" id="w1">Go through it shot by shot</button>' : ''}<button class="btn${g ? '' : ' go'}" id="w2">Just ${f ? 'change' : 'enter'} the score</button>`);
    if (g) $('#w1').onclick = () => { w.keep = h.shots.map(s => ({ ...s })); w.step = 'shot'; hud(); fit(); }; $('#w2').onclick = () => finishSheet();
  } else if (w.step === 'shot') {
    H.near = out < club('dr').mu + 15; const P = planned(), set = H.near ? RES : TR; w.club = w.club || (H.near && out < 60 ? '58' : P.id);
    panel('walk', `<p><b>Shot ${n + 1 + h.shots.filter(s => costs(s.r)).length + 2 * counted(h.re)}</b><span>${Math.round(playsTo(H.c, from, mid(g.green)))} to center</span></p><div class="hs wc">${S.bag.map(b => `<button class="chip${b.id === w.club ? ' on' : ''}" data-k="${b.id}">${cs(b.id)}</button>`).join('')}</div>${resGrid(set, null, true)}<button class="ln" id="wh">It went in</button>`);
    const on = $('#clubs .chip.on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 130; go('#clubs [data-k]', d => { w.club = d.k; walkPanel(); });
    const add = (k, p) => { const s = { p, club: w.club, g: 1 }; if (TR[k]) { s.r = k; s.side = k === 'L' ? 'L' : 'R'; } h.shots.push(s); H.pos = p.slice(); h.at = H.pos; w.club = null; if (navigator.vibrate) navigator.vibrate(8); hud(); fit(); };
    go('#clubs [data-tr]', d => add(d.tr, rough(d.tr, from))); $('#wh').onclick = () => { w.putts = 0; add('green', mid(g.green).slice()); w.step = 'sum'; hud(); };
  } else if (w.step === 'putts') {
    const FT = [3, 6, 10, 15, 20, 30, 45]; panel('walk', `<p><b>On the green</b><span>${count}</span></p><p class="lbl">Putts</p><div class="hs">${[1, 2, 3, 4, 5].map(k => `<button class="chip${k === w.putts ? ' on' : ''}" data-p="${k}">${k}</button>`).join('')}</div><p class="lbl">First putt</p><div class="hs">${FT.map(k => `<button class="chip${k === w.fp ? ' on' : ''}" data-f="${k}">${k === 45 ? '45+' : k} ft</button>`).join('')}</div><button class="btn go" id="wn">Next</button>`);
    go('#clubs [data-p]', d => { w.putts = +d.p; walkPanel(); }); go('#clubs [data-f]', d => { w.fp = +d.f; w.fs = 1; walkPanel(); }); $('#wn').onclick = () => { w.step = 'sum'; hud(); };
  } else {
    const q = { ...guess(), note: (f && f.note) || '' }; q.score += w.putts - q.putts; q.putts = w.putts; q.fp = w.putts ? w.fp : 0; if (w.putts && w.fs) q.fs = 1; const d = q.score - q.par;
    panel('walk', `<p><b>That makes ${q.score}</b><span>${d ? toPar(d) : 'Par'}</span></p><p class="dim">${plural(h.shots.length - 1, 'shot')}${q.pen ? `, ${plural(q.pen, 'penalty stroke')}` : ''}${q.putts ? `, ${plural(q.putts, 'putt')}` : ''}.</p><button class="btn go" id="ws">Save hole ${h.n}</button>`);
    $('#ws').onclick = () => { h.fin = { ...q, ok: 1 }; w.keep = null; save(); nextWalk(); };
  }
}
function walkBar() { const w = WK, ask = w.step === 'ask', odd = !!H.h.fin; if (ask && !odd) return '<button class="m" id="wq">Leave it blank</button><button class="m" id="wy">Finish round</button>'; return `<button class="m" id="wq">${ask ? 'Leave it' : 'Undo'}</button><button class="m${ask ? ' hot' : ''}" id="wy">${ask ? 'This is right' : 'Leave it'}</button>`; }
const unwalk = () => { const w = WK, { h } = H; if (!w.keep) return; h.shots = w.keep; w.keep = null; const s = h.shots.at(-1); if (s) h.at = s.p.slice(); save(); }; // shots half entered are dropped, and the hole goes back to how it was
function wireWalk() {
  const w = WK, { h } = H, leave = () => { unwalk(); nextWalk(); };
  if (w.step === 'ask') { $('#wq').onclick = leave; $('#wy').onclick = () => { if (!h.fin) return endWalk(true); h.fin.ok = 1; delete h.fin.odd; save(); nextWalk(); }; }
  else { $('#wy').onclick = leave; $('#wq').onclick = () => { w.club = null; if (w.step === 'sum' && w.putts) w.step = 'putts'; else if (h.shots.length > 1) { h.shots.pop(); H.pos = h.shots.at(-1).p.slice(); h.at = H.pos; w.step = 'shot'; w.putts = w.putts || 1; } else w.step = 'ask'; hud(); fit(); }; }
  walkPanel();
}

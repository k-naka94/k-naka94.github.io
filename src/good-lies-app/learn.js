// Good Lies learn: the maths behind every suggestion. Everything here runs on the phone and nothing is random.
// 1. two small models are trained on your own holes  2. every habit is priced in strokes  3. it has to beat a test for luck before you hear about it

/* ---------- two personal curves, trained on this phone ---------- */
function fitCurve(rows, pull) { // logistic regression by Newton steps. It starts as the typical golfer's curve (o) and learns two things: how much higher or lower yours sits, and how much faster it falls away
  let a = 0, b = 0; for (let n = 0; n < 12; n++) { let ga = -pull * a, gb = -pull * b, h11 = pull, h12 = 0, h22 = pull; rows.forEach(([x, y, o]) => { const p = logis(o + a + b * x), w = p * (1 - p); ga += y - p; gb += (y - p) * x; h11 += w; h12 += w * x; h22 += w * x * x; }); const d = h11 * h22 - h12 * h12, da = (h22 * ga - h12 * gb) / d, db = (h11 * gb - h12 * ga) / d; a += da; b += db; if (Math.abs(da) + Math.abs(db) < 1e-5) break; }
  return [a, b];
}
const logit = p => Math.log(p / (1 - p)), isGir = h => h.score - h.putts <= h.par - 2;
const typGreen = d => typGreenAt(d, lvl()), typPutt = f => onePutt(f, lvl()); // greens hit and putts made from any distance, for a typical golfer at your handicap (Shot Scope)
const spotted = h => mine(h).putt; // the putts on a hole, and how far off the first one was if that's known
function curves(hs) { // only approaches you marked, and only first putts you gave a length for
  const g = hs.flatMap(greenTries).map(z => [(z.a.d - 130) / 50, z.b.lie === 'green' ? 1 : 0, logit(typGreen(z.a.d)), z.a.d]), p = hs.filter(h => (spotted(h) || {}).said).map(h => [Math.log(h.fp / 10), h.putts === 1 ? 1 : 0, logit(typPutt(h.fp)), h.fp]);
  const G = fitCurve(g, 6), P = fitCurve(p, 6); return { green: d => logis(logit(typGreen(d)) + G[0] + G[1] * (d - 130) / 50), putt: f => logis(logit(typPutt(f)) + P[0] + P[1] * Math.log(f / 10)), g: g.map(q => [q[3], q[1]]), p: p.map(q => [q[3], q[1]]), ng: g.length, np: p.length };
}

/* ---------- how sure: every round is one piece of evidence ----------
   A habit has to clear three things. It must cost more than a small margin, so an averages table that is slightly off can't create one.
   It must beat a test that knows about fifteen questions are being asked. And it is only checked every five rounds, over your last twenty,
   because looking after every round is how luck gets mistaken for a habit. */
const lnG = x => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .001208650973866179, -5.395239384953e-6]; let y = x, t = x + 5.5, s = 1.000000000190015; t -= (x + .5) * Math.log(t); for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); };
const betaI = (x, a, b) => { // the regularised incomplete beta function, by continued fraction
  if (x <= 0) return 0; if (x >= 1) return 1; const eps = 1e-30, fix = v => Math.abs(v) < eps ? eps : v, cf = (x, a, b) => { let c = 1, d = 1 / fix(1 - (a + b) * x / (a + 1)), h = d; for (let m = 1; m < 200; m++) { const z = 2 * m; let q = m * (b - m) * x / ((a - 1 + z) * (a + z)); d = 1 / fix(1 + q * d); c = fix(1 + q / c); h *= d * c; q = -(a + m) * (a + b + m) * x / ((a + z) * (a + 1 + z)); d = 1 / fix(1 + q * d); c = fix(1 + q / c); const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-10) break; } return h; };
  const g = Math.exp(lnG(a + b) - lnG(a) - lnG(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? g * cf(x, a, b) / a : 1 - g * cf(1 - x, b, a) / b;
};
const tail = (t, df) => { const p = .5 * betaI(df / (df + t * t), df / 2, .5); return t > 0 ? p : 1 - p; }; // chance of a t this big by luck
const rateOf = rows => { // rows: [sum, count] for each round. The average, and how far off luck could put it when whole rounds are the unit
  const z = rows.filter(r => r[1] > 0), N = sum(z.map(r => r[1])), v = sum(z.map(r => r[0])) / (N || 1), R = z.length; return { v, se: R > 1 ? Math.sqrt(R / (R - 1) * sum(z.map(r => (r[0] - v * r[1]) ** 2))) / N : 1e9, R, N };
};
const within = rows => { // rows: [[value, 1 or 0, group]] for each round. The difference between the 1s and the 0s inside the same group of holes, so a hard hole is only ever compared with itself
  const G = {}; rows.flat().forEach(([y, x, g]) => { const q = G[g] = G[g] || [0, 0, 0]; q[0] += y; q[1] += x; q[2]++; }); const D = rows.map(r => r.map(([y, x, g]) => [y - G[g][0] / G[g][2], x - G[g][1] / G[g][2]])), F = D.flat(), xx = sum(F.map(q => q[1] * q[1])), v = sum(F.map(q => q[0] * q[1])) / (xx || 1), R = rows.filter(r => r.length).length;
  return { v, se: R > 1 && xx ? Math.sqrt(R / (R - 1) * sum(D.map(r => sum(r.map(q => (q[0] - v * q[1]) * q[1])) ** 2))) / xx : 1e9, R, na: sum(rows.flat().map(q => q[1])), nb: sum(rows.flat().map(q => 1 - q[1])) };
};
const gapOf = rows => { // rows: [[values in group A], [values in group B]] for each round. The difference between the two averages, whole rounds again
  const A = rows.flatMap(r => r[0]), B = rows.flatMap(r => r[1]), a = avg(A), b = avg(B), R = rows.filter(r => r[0].length + r[1].length).length; return { v: a - b, se: R > 1 && A.length && B.length ? Math.sqrt(R / (R - 1) * sum(rows.map(r => (sum(r[0].map(x => x - a)) / A.length - sum(r[1].map(x => x - b)) / B.length) ** 2))) : 1e9, R, na: A.length, nb: B.length };
};
const HABIT = { every: 5, from: 10, keep: 20, margin: .2, size: .3, proven: .03, watch: .3 };
const WEIGH = { side: 1, pen: 1, club: .5, ap0: 1, ap125: 1, ap175: 1, dist: 1, across: .5, ud: 1, p6: 1, p3: 1, early: .25, late: .25, tilt: .25 }, WSUM = sum(Object.values(WEIGH)); // the likelier and more useful a question, the more of the allowance it gets
const lookAt = n => { const m = Math.floor(n / HABIT.every) * HABIT.every; return m < HABIT.from ? 0 : m; };

/* ---------- the questions, each priced in strokes a round ---------- */
const p18 = (x, hs) => x / (hs.length || 1) * 18, pct = (a, b) => 100 * a / (b || 1), rate = (hs, f) => pct(hs.filter(f).length, hs.length);
const good = h => h.score && !h.odd, holesOf = r => r.holes.filter(h => good(h) && HOME.set(h, r)), longH = hs => hs.filter(teeSaid), teeSg = h => mine(h).sum.tee, teeIn = h => teeSg(h) !== null; // HOME: a hole's shots only mean something on its own course
/* What a yard of steady approach error costs on one shot, by handicap 0, 10, 20 and 36: short, long, and to one side. Worked out by playing 160 swings at each of 261 of the app's own greens, aimed ten yards off.
   It costs a better player more, because their shots are close enough together for ten yards to matter. tests/good-lies/model.cjs works it out again. */
const YARD = { short: [.0155, .0104, .0068, .0065], long: [.014, .008, .002, 0], side: [.0095, .005, .003, .003] }, yardX = k => lerp([0, 10, 20, 36], YARD[k], lvl());
const LOOSE = .05; // strokes a shot. The published averages are rounded, and no two sources agree closer than this, so a habit has to cost more than the doubt in what it's measured against
const BANDS = [[0, 125, 'inside 125 yards'], [125, 175, 'from 125 to 175'], [175, 260, 'from outside 175']];
const inBand = (h, a, b) => mine(h).shots.filter(z => z.cat === 'app' && !z.est && z.a.d >= a && z.a.d < b), shorts = h => mine(h).shots.filter(z => z.cat === 'short' && !z.est);
function checks(W) { // W: the rounds being judged. Every answer comes back with its cost and the odds that it is only luck
  const hs = W.flatMap(holesOf), H = hs.length, out = {}, per = 18 / (H || 1), put = (id, o) => { out[id] = o; }, cost = (id, pick, need, loose = 0) => { // pick: the strokes each thing on a hole cost against typical. Added up round by round
    const rows = W.map(r => { const z = holesOf(r), u = z.flatMap(pick); return [sum(u), z.length, u.length]; }), q = rateOf(rows), n = sum(rows.map(r => r[2])), R = rows.filter(r => r[2]).length; put(id, { lost: q.v * 18, p: n >= need && R > 2 ? tail((q.v * 18 - Math.max(HABIT.margin, loose * n * per)) / (q.se * 18), R - 1) : 1, n });
  };
  // off the tee
  { const L = longH(hs), nR = L.filter(h => h.tee === 'R').length, nL = L.filter(h => h.tee === 'L').length, k = nR > nL ? 'R' : 'L', F = L.filter(h => h.tee === 'F' && teeIn(h)).map(teeSg), M = L.filter(h => h.tee === k && teeIn(h)).map(teeSg), each = F.length > 4 && M.length > 4 ? clamp(avg(F) - avg(M), 0, 1.2) : 0, q = rateOf(W.map(r => { const z = longH(holesOf(r)); return [z.filter(h => h.tee === 'R').length - z.filter(h => h.tee === 'L').length, z.filter(h => h.tee === 'R' || h.tee === 'L').length]; }));
    put('side', { lost: Math.max(0, Math.max(nR, nL) - L.length * (1 - bench('fir') / 100) / 2) * each * per, /* only the misses beyond a typical golfer's share */ p: nR + nL >= 25 ? 2 * tail(Math.abs(q.v) / q.se, q.R - 1) : 1, n: L.length, k, each, a: k === 'R' ? nR : nL, b: k === 'R' ? nL : nR, m: nR + nL }); }
  cost('pen', h => [(h.pen || 0) - bench('pen') / 18], 60); out.pen.you = sum(hs.map(h => h.pen || 0)); out.pen.H = H;
  { const key = h => h.par + ':' + Math.round(h.len / 40), by = {}, L = h => teeIn(h) && h.par > 3 && h.tc; hs.filter(L).forEach(h => { const b = by[key(h)] = by[key(h)] || [0, 0]; b[h.tc === 'dr' ? 0 : 1]++; }); // only holes of the same par and length, where both clubs got used
    const g = within(W.map(r => holesOf(r).filter(h => L(h) && Math.min(...by[key(h)]) > 1).map(h => [teeSg(h), h.tc === 'dr' ? 1 : 0, key(h)])));
    put('club', { lost: Math.abs(g.v) * Math.max(0, Math.min(14, 14 * (g.v < 0 ? g.na : g.nb) / (g.na + g.nb || 1))), p: g.na >= 25 && g.nb >= 25 ? 2 * tail(Math.abs(g.v) / g.se, g.R - 1) : 1, n: g.na + g.nb, best: g.v < 0 ? '3w' : 'dr', each: Math.abs(g.v) }); }
  // approach. A penalty is left to the penalty check, so no stroke is counted against you twice
  BANDS.forEach(([a, b]) => cost('ap' + a, h => inBand(h, a, b).map(z => -z.sg - z.pen), 25, LOOSE));
  { const rows = W.map(aimed), two = (id, f, keep, free, price) => { const z = rows.map(r => r.filter(keep)), q = rateOf(z.map(v => [sum(v.map(f)), v.length])); put(id, { lost: Math.abs(q.v) * price(q.v) * q.N * per, p: q.N >= 30 && q.R > 3 ? 2 * tail((Math.abs(q.v) - free) / q.se, q.R - 1) : 1, n: q.N, v: q.v, se: q.se, a: sum(z.map(v => v.filter(o => Math.sign(f(o)) === Math.sign(q.v)).length)) }); };
    two('dist', o => o.l, o => Math.abs(o.l) < .18 * o.D, 3, v => yardX(v < 0 ? 'short' : 'long')); /* a mishit says nothing about club choice, and they all come up short, so anything further off than 18% is left out on both sides */ two('across', o => clamp(o.s, -30, 30), () => true, 3, () => yardX('side')); }
  // around the green and on it
  cost('ud', h => shorts(h).map(z => -z.sg - z.pen), 30, LOOSE);
  cost('p6', h => (spotted(h) || {}).said && h.fp >= 3 && h.fp <= 8 ? [-spotted(h).sg] : [], 25);
  cost('p3', h => h.putts && spotted(h) ? [(h.putts > 2 ? 1 : 0) - spotted(h).three] : [], 60);
  // inside the round, against your own scoring for that par and length, so a hard finish isn't mistaken for a tired one
  { const raw = h => mine(h).total, norm = [3, 4, 5].reduce((o, p) => { const z = hs.filter(h => h.par === p), mx = avg(z.map(h => h.len)), my = avg(z.map(raw)), d = sum(z.map(h => (h.len - mx) ** 2)); o[p] = [mx, my, d ? sum(z.map(h => (h.len - mx) * (raw(h) - my))) / d : 0]; return o; }, {}), over = h => { const [mx, my, b] = norm[h.par] || norm[4]; return raw(h) - my - b * (h.len - mx); };
    const part = (id, f) => { const g = gapOf(W.map(r => { const z = holesOf(r); return [z.filter((h, i) => !f(h, i, z)).map(over), z.filter((h, i) => f(h, i, z)).map(over)]; })), share = g.nb / (g.na + g.nb || 1) * 18; put(id, { lost: g.v * share, p: g.nb >= 25 && g.na >= 25 ? tail((g.v * share - HABIT.margin) / (g.se * share), g.R - 1) : 1, n: g.nb, each: g.v }); };
    part('early', h => h.n <= 3); part('late', h => h.n >= 16); part('tilt', (h, i, z) => i > 0 && z[i - 1].n === h.n - 1 && z[i - 1].score - z[i - 1].par >= 2); }
  for (const id in out) { const o = out[id]; o.id = id; o.odds = Math.min(1, o.p * WSUM / WEIGH[id]); } return out; // odds: how likely luck is, once every question asked is counted
}

/* ---------- habits: proven, worth watching, or nothing at all ---------- */
const usable = r => { const o = r.holes.filter(h => h.score && h.odd).length; return r.holes.some(good) && o * 4 <= r.holes.length; }; // with more than a quarter of its holes unconfirmed, the whole round sits out
const nineUp = r => usable(r) && holesOf(r).filter(h => !h.thin).length >= 9; // a few holes, or bare scores, still add to your averages. They aren't a round's worth of evidence
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, asPct = (a, b) => Math.round(100 * a / (b || 1)) + '%';
let HB = null;
function habits() { // always your last twenty course rounds, whatever the filter says. Hunting through filters is a good way to find a habit that isn't there
  const all = S.rounds.filter(r => r.kind === 'course' && nineUp(r)), key = JSON.stringify([all.length, (all.at(-1) || {}).id, S.me.hcp, sum(all.slice(-25).map(r => sum(r.holes.map(h => (h.score || 0) + (h.putts || 0) * 3 + (h.odd ? 7 : 0) + (h.sh || []).length))))]); if (HB && HB.key === key) return HB;
  const m = lookAt(all.length), out = { key, n: all.length, m, proven: [], watch: [], next: (m ? m + HABIT.every : HABIT.from) - all.length }; if (!m) return HB = out;
  const at = k => { const W = all.slice(Math.max(0, k - HABIT.keep), k), C = checks(W); return [W, C]; }, is = (o, q) => o && o.lost >= HABIT.size && o.odds < q, [W, C] = at(m), P = m - HABIT.every >= HABIT.from ? at(m - HABIT.every)[1] : {};
  for (const id in C) { const o = C[id], sure = is(o, HABIT.proven) || (is(P[id], HABIT.proven) && o.lost >= HABIT.size && o.p < .05); if (sure) out.proven.push(o); else if (is(o, HABIT.watch)) out.watch.push(o); } // once proven it stays until the evidence really fades, so the page doesn't flicker
  const w = o => o.lost * (1 - Math.min(.9, o.odds)); out.proven.sort((a, b) => w(b) - w(a)); out.watch.sort((a, b) => w(b) - w(a)); const T = noteThemes(); [...out.proven, ...out.watch].forEach(o => { Object.assign(o, coach(o, W)); const t = T.find(t => t.n > 1 && t.ids.includes(o.id)); if (t) o.notes = t; }); out.W = W; return HB = out;
}
const sideWord = k => k === 'R' ? 'right' : 'left', TEECLUB = { dr: 'driver', '3w': '3 wood' };
function coach(o, W) { // what happened, against what, and one thing to do about it. Causes are only ever offered as a maybe
  const hs = W.flatMap(holesOf), R = W.length, lv = `${S.me.hcp} handicap`, count = (use, f) => { const z = hs.filter(use); return [z.filter(f).length, z.length, z]; }, r1 = x => (x * 18 / hs.length).toFixed(1);
  const band = BANDS.find(b => 'ap' + b[0] === o.id);
  if (band) { const z = hs.flatMap(greenTries).filter(z => z.a.d >= band[0] && z.a.d < band[1]), n = z.length, a = z.filter(z => z.b.lie === 'green').length, t = 100 * avg(z.map(z => typGreen(z.a.d))); return { cat: 'app', title: `Greens ${band[2]}`, head: 'Approaches are where the strokes are going.', say: `You hit ${a} of ${n} greens ${band[2]}. A typical ${lv} would hit about ${Math.round(n * t / 100)}. The strokes count how far off the misses were too.`, you: ['You', 100 * a / n], them: ['Typical', t], where: 'range', fix: 'Aim for the middle of the green instead of the flag, and practice from this distance.', drill: { ap0: 'ladder', ap125: 'nine', ap175: 'mix' }[o.id] }; }
  switch (o.id) {
    case 'side': { const s = sideWord(o.k), t = o.k === 'R' ? 'left' : 'right'; return { cat: 'tee', title: `Tee shots miss ${s}`, head: `Plan for the miss ${s}.`, say: `${o.a} of ${o.m} missed fairways were ${s}.`, you: [s === 'right' ? 'Right' : 'Left', 100 * o.a / o.m], them: [t === 'right' ? 'Right' : 'Left', 100 * o.b / o.m], where: 'course', fix: `A miss you can predict is one you can plan for. Aim so the ${s} side has room. The start-line drill is there if you’d rather change it.`, drill: 'gate' }; }
    case 'pen': return { cat: 'tee', title: 'Penalty strokes', head: 'Keep the ball in play.', say: `${plural(o.you, 'penalty stroke')} in ${R} rounds, about ${r1(o.you)} a round. A typical ${lv} takes about ${bench('pen').toFixed(1)}.`, where: 'course', fix: 'Where water or out of bounds is in reach, take the club whose usual miss stays dry.', drill: 'fair' };
    case 'club': { const b = TEECLUB[o.best], w = o.best === 'dr' ? '3 wood' : 'driver'; return { cat: 'tee', title: `${b[0].toUpperCase() + b.slice(1)} over ${w}`, head: `Lean on the ${b}.`, say: `On holes of the same par and length, the ${b} has been worth ${o.each.toFixed(2)} strokes a tee shot more than the ${w}. That counts the difference in distance.`, where: 'course', fix: `Make the ${b} your first choice, and save the ${w} for holes that ask for it.`, drill: 'fair' }; }
    case 'dist': { const sh = o.v < 0, y = Math.round(Math.abs(o.v)); return { cat: 'app', title: `Approaches finish ${sh ? 'short' : 'long'}`, head: sh ? 'Take more club.' : 'Take less club.', say: `Leaving out the clear mishits, ${o.a} of ${o.n} approaches finished ${sh ? 'short of' : 'past'} the target, by ${y} yards on average.`, where: 'course', fix: `This is a choice, so it doesn’t need range time. When you’re between clubs, take the ${sh ? 'longer' : 'shorter'} one.` }; }
    case 'across': { const s = o.v > 0 ? 'right' : 'left', t = o.v > 0 ? 'left' : 'right'; return { cat: 'app', title: `Approaches finish ${s}`, head: `Allow for the drift ${s}.`, say: `${o.a} of ${o.n} approaches finished ${s} of the target, by ${Math.round(Math.abs(o.v))} yards on average.`, where: 'course', fix: `Aim that much further ${t} for now. The start-line drill is there if you’d rather change it.`, drill: 'gate' }; }
    case 'ud': { const z = hs.map(upDown).filter(Boolean), n = z.length, a = z.filter(u => u.got).length, t = 100 * avg(z.map(u => u.typ)); return { cat: 'short', title: 'Up and downs', head: 'There are strokes to save around the green.', say: `From inside ${FEW} yards you got up and down ${a} of ${n} times. A typical ${lv} would about ${Math.round(n * t / 100)} times from the same spots.`, you: ['You', 100 * a / (n || 1)], them: ['Typical', t], where: 'range', fix: 'Judge each chip by how far it finished from the hole, long or short. For most of us that matters more than direction.', drill: 'spot' }; }
    case 'p6': { const [a, n, z] = count(h => (spotted(h) || {}).said && h.fp >= 3 && h.fp <= 8, h => h.putts === 1), t = 100 * avg(z.map(h => typPutt(h.fp))); return { cat: 'putt', title: 'Putts from 3 to 8 feet', head: 'Short putts are worth your practice time.', say: `You made ${a} of ${n}. A typical ${lv} would make about ${Math.round(n * t / 100)}.`, you: ['You', 100 * a / n], them: ['Typical', t], where: 'range', fix: 'This is one for the practice green. The clock drill covers exactly these lengths.', drill: 'clock' }; }
    case 'p3': { const z = hs.filter(h => h.putts && spotted(h)), a = z.filter(h => h.putts > 2).length, t = sum(z.map(h => spotted(h).three)); return { cat: 'putt', title: 'Three-putts', head: 'Work on the first putt’s distance.', say: `${a} in ${R} rounds, about ${r1(a)} a round. From the same first putts, a typical ${lv} would have about ${Math.round(t)}.`, where: 'range', fix: 'On long putts, count it a good one if it finishes within three feet.', drill: 'lag' }; }
    case 'early': return { cat: 'app', title: 'The first three holes', head: 'The first three holes run high.', say: `They cost about ${o.each.toFixed(1)} of a stroke more per hole than the rest, allowing for par and length.`, where: 'course', fix: 'It could be a cold start. A short warm-up is an easy way to find out.', drill: 'warm' };
    case 'late': return { cat: 'app', title: 'The last three holes', head: 'The last three holes run high.', say: `They cost about ${o.each.toFixed(1)} of a stroke more per hole than the rest, allowing for par and length.`, where: 'course', fix: 'It could be tiredness or focus. Keep the same routine for every shot and see if it changes.' };
    case 'tilt': return { cat: 'app', title: 'The hole after a double', head: 'The hole after a double runs high.', say: `It costs about ${o.each.toFixed(1)} of a stroke more than your other holes, allowing for par and length.`, where: 'course', fix: 'On the next tee, take the club you trust most.' };
  } return {};
}
const moreThanLuck = (rs, cat) => { const z = rs.map(r => holesOf(r).map(h => ledger(h).sum[cat]).filter(x => x !== null)).filter(v => v.length > 8); if (z.length < 5) return false; const q = rateOf(z.map(v => [sum(v), v.length])); return 2 * tail(Math.abs(q.v) / q.se, q.R - 1) * 4 < .05; }; // color on a bar has to be earned, and four bars get four chances
const coin = (a, b) => { const n = a + b, k = Math.max(a, b); if (!n) return 1; let p = 0, c = -n * Math.log(2); for (let i = 0; i <= n; i++) { if (i) c += Math.log(n - i + 1) - Math.log(i); if (i >= k) p += Math.exp(c); } return Math.min(1, 2 * p); }; // how often an even split would look this lopsided
function change(rounds, cat) { // is one part of your game moving? A straight line through up to twenty rounds, checked every five, allowing for four being asked at once
  const all = rounds.map(sgRound).filter(s => s.n[cat] > 8).map(s => s[cat]), m = lookAt(all.length), y = all.slice(0, m || all.length).slice(-HABIT.keep), n = y.length; if (!m) return { y, way: 0, few: 1 };
  const mx = (n - 1) / 2, my = avg(y), sx = n * (n * n - 1) / 12, b = sum(y.map((v, i) => (i - mx) * (v - my))) / sx, se = Math.sqrt(sum(y.map((v, i) => (v - my - b * (i - mx)) ** 2)) / (n - 2) / sx), p = 2 * tail(Math.abs(b) / se, n - 2) * 4; return { y, way: p < .05 && Math.abs(b * (n - 1)) > .5 ? Math.sign(b) : 0 };
}

/* ---------- reading your notes: a tiny word model that learns from your taps ---------- */
const WORDS = { short: 1.3, long: .8, left: .5, right: .5, went: .4, goes: .4, going: .3, everything: .5, started: -.6, leak: 1.6, leaked: 1.6, leaking: 1.6, slice: 1.7, sliced: 1.7, hook: 1.6, hooked: 1.6, pull: 1.3, pulled: 1.4, push: 1.3, pushed: 1.4, chunk: 1.8, chunked: 1.8, chunky: 1.8, fat: 1.7, thin: 1.6, thinned: 1.6, top: 1, topped: 1.8, shank: 2, shanked: 2, blade: 1.4, bladed: 1.6, rushed: 1.7, rushing: 1.6, quick: 1.3, fast: .7, lost: 1.4, miss: 1.2, missed: 1.2, misses: 1.2, missing: 1.2, weak: 1.4, poor: 1.6, bad: 1.5, worse: 1.4, worst: 1.6, struggle: 1.7, struggled: 1.7, struggling: 1.7, trouble: 1.5, inconsistent: 1.7, off: .6, heavy: 1.3, late: .9, early: .9, over: .4, across: .6, flip: 1.3, flipping: 1.4, stuck: 1.3, tense: 1.3, tight: 1, tired: 1.2, nervous: 1.3, hard: .7, harder: .5, sore: 1.5, hurt: 1.5, hurts: 1.5, pain: 1.6, watch: 1.2, careful: 1.1, need: .8, needs: .9, work: .6, still: .5, cant: 1.1, comes: .5, coming: .4, every: .2, penalty: 1.3, water: .8, ob: 1.4, three: .2,
  great: -1.7, good: -1.4, better: -1.3, best: -1.6, clean: -1.5, dialed: -1.9, solid: -1.6, pure: -1.6, pured: -1.7, nice: -1.4, flush: -1.6, perfect: -1.8, love: -1.4, loved: -1.4, easy: -1, smooth: -1.4, hold: -.7, point: -.5, works: -1.2, worked: -1.2, working: -1, rhythm: -.9, confident: -1.4, fixed: -1.4, straight: -1.2, piped: -1.8, stays: -.7, tall: -.4 };
const toks = t => t.toLowerCase().replace(/[’']/g, '').match(/[a-z]+/g) || [];
const NOT = new Set(['no', 'not', 'didnt', 'dont', 'stopped', 'without', 'never', 'wasnt', 'less', 'fewer']);
function worry(t) { let s = -.35, neg = 0; toks(t).forEach(w => { if (NOT.has(w)) { neg = 3; return; } const v = (WORDS[w] || 0) + (S.words[w] || 0); s += neg > 0 ? -v * .8 : v; neg--; }); return 1 / (1 + Math.exp(-2.2 * s)); }
const flagged = k => k in S.fixes ? S.fixes[k] : worry(k) > .6; // your word beats the model's
const parts = t => t.match(/[^.!?;\n]+?(?:(?=,? (?:but|however|though) )|[.!?;\n]+|$)/g) || [];
function marked(t) { return parts(t).map(p => { const k = p.trim().toLowerCase(); if (!k) return esc(p); const hit = flagged(k); const lead = p.match(/^[\s,]*/)[0], body = p.slice(lead.length); return esc(lead) + (hit ? `<mark data-w="${esc(k)}">${esc(body)}</mark>` : `<span data-w="${esc(k)}">${esc(body)}</span>`); }).join(''); }
const watchy = t => parts(t).some(p => { const k = p.trim().toLowerCase(); return k && flagged(k); });
function teach(k) { const now = flagged(k); S.fixes[k] = !now; const step = (now ? -1 : 1) * .35; toks(k).forEach(w => { if (w.length > 2 && !NOT.has(w)) S.words[w] = clamp((S.words[w] || 0) + step, -2.5, 2.5); }); save(); }

/* ---------- what the highlighted phrases add up to ---------- */
const APS = ['ap0', 'ap125', 'ap175'], THEMES = [ // name, the words that belong to it, the ideas it can back up, a drill for it
  ['right', 'Missing right', /\b(slic\w*|push\w*|leak\w*|right(?! (away|now|back|before|after|on|at))\b)/, ['side', 'across'], 'gate'],
  ['left', 'Missing left', /\b(hook\w*|pull\w*|left(?! (it|them|one|two|me|my|the|a|some|short|myself)\b)\b)/, ['side', 'across'], 'gate'],
  ['fat', 'Chunked shots', /\b(chunk\w*|fat|heavy|hit the towel)\b/, [...APS, 'ud'], 'towel'],
  ['thin', 'Thin contact', /\b(thin\w*|blad\w*|topp\w*|skull\w*|shank\w*)\b/, [...APS, 'ud'], 'nine'],
  ['short', 'Coming up short', /\bshort(?! (putt|game|iron|side|grass|swing|back))/, ['dist', ...APS], 'ladder'],
  ['rush', 'Rushing it', /\b(rush\w*|quick\w*|too fast|hurr\w*|jumpy)\b/, ['early', 'late', 'tilt'], 'mix'],
  ['tired', 'Tired or sore', /\b(tired|sore|stiff\w*|hurts?|pain\w*|ache\w*)\b/, ['late'], 'nine'],
  ['nerves', 'Nerves and focus', /\b(nerv\w*|tense|tight|focus\w*|distract\w*|frustrat\w*)\b/, ['early', 'tilt'], 'mix'],
  ['putts', 'Putts not dropping', /\b(putt(?!er)\w*|low side|lipp?\w* out)\b/, ['p6', 'p3'], 'clock']];
function noteThemes(ok) { // counts only what is highlighted, over the last four months unless told otherwise. Free mode stays out
  if (typeof entries === 'undefined') return []; const from = iso(new Date(Date.now() - 120 * 864e5)), es = entries().filter(e => e.text && e.type !== 'Free mode' && (ok ? ok(e.date) : e.date >= from));
  return THEMES.map(([id, label, re, ids, drill]) => { const hits = es.flatMap(e => parts(e.text).filter(p => { const k = p.trim().toLowerCase(); return k && re.test(k) && flagged(k); }).map(p => ({ text: p.trim().replace(/^[,\s]+/, ''), date: e.date }))); return { id, label, re, ids, drill, n: hits.length, last: hits[0] }; }).filter(t => t.n).sort((a, b) => b.n - a.n);
}
const themeOf = k => THEMES.filter(t => t[2].test(k));

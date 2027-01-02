// Good Lies typical: what an ordinary golfer at each handicap does from anywhere on a hole. Strokes gained, habits and the review are all measured against this one golfer
/* Every number is a published average or a smooth line fitted through published averages. CREDITS.md has the links. tests/good-lies/model.cjs checks each line against the published figures and fails if the app drifts from them.
   Shot Scope: putts made and three-putts by distance, greens hit by distance, up and downs, strokes to finish inside 50 yards and from par 3 tees, averages on par 3s, 4s and 5s, penalties. 0 to 25 handicap.
   Broadie: the tour tables in core.js. The average past 25 is the same line carried on, so it is the least certain part. */
const NODE = [-5.4, 0, 5, 10, 15, 20, 25, 36], lerp = (X, Y, x) => { let i = 1; while (i < X.length - 1 && x > X[i]) i++; return Y[i - 1] + (Y[i] - Y[i - 1]) * clamp((x - X[i - 1]) / (X[i] - X[i - 1]), 0, 1); };
const logis = x => 1 / (1 + Math.exp(-x)), atHcp = (t, h) => { const k = Object.keys(t).map(Number).sort((a, b) => a - b); return lerp(k, k.map(x => t[x]), h); }, past = (t, h) => atHcp(t, Math.max(0, h)); // -5.4: tour pros are about five and a half strokes better than scratch (Every Shot Counts)
const BENCH = {
  fir: { 0: 50, 5: 51, 10: 48, 15: 47, 20: 45, 25: 45, 36: 43 }, gir: { 0: 59, 5: 41, 10: 32, 15: 21, 20: 14, 25: 9, 36: 5 }, putts: { 0: 29.9, 5: 30.3, 10: 31.2, 15: 32.1, 20: 33.4, 25: 34.3, 36: 36 },
  p3: { 0: .5, 5: 1.1, 10: 1.3, 15: 1.9, 20: 2.2, 25: 2.4, 36: 3.2 }, pen: { 0: .56, 5: .91, 10: 1.62, 15: 2.45, 20: 3.03, 25: 4.67, 36: 6.5 }
};
const UD = [{ 0: 63, 5: 56, 10: 47, 15: 43, 20: 41, 25: 35, 36: 28 }, { 0: 32, 5: 25, 10: 20, 15: 16, 20: 14, 25: 9, 36: 5 }], typUd = (d, h) => { const a = past(UD[0], h), b = past(UD[1], h); return clamp(a + (b - a) * (d - 12) / 25, 2, 85) / 100; }; // up and down: inside 25 yards, then 25 to 50

/* ---------- putting ---------- */
const PFT = [2.2, 4.5, 7.5, 10.5, 15, 21, 27, 40].map(Math.log), PA = [3.7, 1.052, -.077, -.59, -1.371, -1.867, -2.473, -3.238], PB = [-.071, -.045, -.032, -.042, -.022, -.033, -.02, -.031];
const onePutt = (f, h) => { const x = Math.log(Math.max(1, f)); let i = 1; while (i < PFT.length - 1 && x > PFT[i]) i++; const k = (x - PFT[i - 1]) / (PFT[i] - PFT[i - 1]), y = j => PA[j] + PB[j] * h; return logis(y(i - 1) + (y(i) - y(i - 1)) * k); }; // straight lines between the published distances, on the scale where chances add up
const threePutt = (f, h) => logis(-2.76 + .0405 * h + (2.47 + .06 * h) * Math.log(Math.max(1, f) / 30)); // crosses the line above where Shot Scope says a three-putt becomes likelier than a one-putt: 29 feet at scratch, 28 at 10, 25 at 20
const puttsFrom = (f, h) => h === null ? ex('green', f) : 2 - onePutt(f, h) + threePutt(f, h);

/* ---------- everything off the green ----------
   Strokes to finish = tour's number from that spot and lie, plus the gap for this handicap. The gap has one shape over distance and one size for each handicap, and that alone lands
   within about a tenth of a stroke of the published averages, from chips to par 5s. The exception is par 3s over 200 yards, where the published scores run up to .4 higher. */
const GAPX = [10, 45, 65, 100, 130, 150, 172, 215, 375, 500, 600], GAPY = [.33, .34, .43, .6, .67, .76, .83, 1, 1.17, 1.6, 1.9], SIZE = [0, .21, .51, .73, 1, 1.23, 1.63, 2.1];
const gapTo = (d, h) => lerp(GAPX, GAPY, d) * lerp(NODE, SIZE, h);
const lieGap = (lie, d, h) => { const far = clamp((d - 40) / 40, 0, 1), two = (near, out) => near + (out - near) * far; return lie === 'sand' ? two(.33 * clamp((h + 5.4) / 5.4, 0, 1), clamp(.016 * h - .04, 0, .5)) : h < 0 ? 0 : lie === 'fw' ? .03 * far : lie === 'rough' ? -.03 * far : 0; }; // sand costs an amateur more than it costs a pro, and rough a little less. From 40 to 80 yards one turns into the other, so a yard never changes the answer by a jump
const strokesLeft = (lie, d, h) => lie === 'green' ? puttsFrom(d, h) : ex(lie, d) + (h === null ? 0 : gapTo(d, h) + lieGap(lie, d, h)); // d: yards, or feet on the green. h: a handicap, or null for tour
const typGreenAt = (d, h) => logis(.384 - .0771 * h - (.524 + .0173 * h) * (d - 130) / 50); // greens hit from d yards, every lie together
const lvl = () => clamp(S.me.hcp, -5, 36), who = () => S.me.vs === 'tour' ? null : lvl(), bench = k => past(BENCH[k], lvl()); // the averages stop at 36

/* ---------- how far shots scatter ----------
   One rule for every handicap, fitted to greens hit from 75 to 175 yards and to how far approaches finish from the hole. Direction grows with handicap the way Broadie and Ko measured it. */
const spread = h => ({ sd: Math.max(.02, .0053 + .0042 * h), dir: 5.22 + .138 * h, bad: clamp(.15 + .0094 * h, .1, .45) }); // distance as a share of the shot, direction in degrees, and how often one is mishit
const PAT = (() => { const van = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, z = (u, v) => Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); return [...Array(160)].map((_, i) => [z(van(i + 1, 2), van(i + 1, 3)), z(van(i + 1, 5), van(i + 1, 7)), van(i + 1, 11)]); })(); // 160 swings, always the same ones, so the same round always gets the same review
let SW = null;
const swings = h => SW && SW.h === h ? SW.v : (SW = { h, v: PAT.map(([a, b, c]) => { const q = spread(h), bad = c < q.bad; return [bad ? -.33 + .1 * a : q.sd * a, q.dir * b * (bad ? 1.6 : 1)]; }) }).v;
const LEAVE = [[17, [8, 11, 14, 15, 18, 20, 22, 26]], [75, [20, 26, 36, 41, 48, 49, 57, 68]], [125, [27, 38, 50, 57, 72, 81, 91, 110]], [175, [38, 54, 82, 92, 122, 132, 168, 200]]]; // feet from the hole after a shot from this many yards, by handicap
const leaveFt = (d, h) => { const v = LEAVE.map(([x, y]) => lerp(NODE, y, h ?? -5.4)); return d < 17 ? v[0] * (.5 + .5 * d / 17) : lerp(LEAVE.map(x => x[0]), v, d); };

/* ---------- a ball on the green when nobody said where the hole was ----------
   GPS knows where the ball is, not the flag. So every place the hole could be cut is weighed by how likely that shot was to finish there, and the putts are averaged over all of them. */
function pinsOf(g) {
  if (g.pins) return g.pins; const X = g.green.map(p => p[0]), Y = g.green.map(p => p[1]), far = p => Math.min(...g.green.map((a, i) => { const b = g.green[(i + 1) % g.green.length], vx = b[0] - a[0], vy = b[1] - a[1], t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(p[0] - a[0] - vx * t, p[1] - a[1] - vy * t); })), out = [];
  for (let x = Math.min(...X) + 1; x < Math.max(...X); x += 2.4) for (let y = Math.min(...Y) + 1; y < Math.max(...Y); y += 2.4) if (inside([x, y], g.green) && far([x, y]) > 3.5) out.push([x, y]); // holes are cut at least four paces in
  return g.pins = out.length ? out : [mid(g.green)];
}
function unseen(g, p, from, h) { // p: the ball, or null when only the shot is known. from: yards the shot was hit from
  const s = leaveFt(from, h) * .47, k = h ?? -5.4; let W = 0, v = 0, v2 = 0, one = 0, three = 0; const add = (f, w) => { f = Math.max(1, f); const q = puttsFrom(f, h); W += w; v += w * q; v2 += w * q * q; one += w * onePutt(f, k); three += w * threePutt(f, k); };
  if (p && g) pinsOf(g).forEach(q => { const f = yds(p, q) * 3; add(f, Math.exp(-f * f / (2 * s * s)) + 1e-9); }); else for (let i = 0; i < 12; i++) add(s * Math.sqrt(-2 * Math.log(1 - (i + .5) / 12)), 1); v /= W; return { v, one: one / W, three: three / W, pm: Math.sqrt(Math.max(0, v2 / W - v * v)) };
}

/* ---------- one hole, stroke by stroke ----------
   Strokes gained on a shot = strokes left before it, less the one you used, less any penalty, less strokes left after it. What one shot leaves is where the next one starts,
   so the shots on a hole always add up to the hole. Nothing is filled in that wasn't marked, unless the strokes prove it, and then it says so (est). */
const FEW = 50; // yards. Inside this it's the short game, the line Shot Scope draws
const GPS = 5.4; // yards. A phone under open sky is usually within 4.9 meters (GPS.gov). Used when a shot didn't save its own figure
const HOME = new WeakMap(), BOOK = new WeakMap(), marksOf = h => { const s = h.sh || []; return s.length > 1 && !s.some(x => x.z) ? s : []; }; // z: couch mode made that one up, so the hole has no real shots
const putt0 = (g, sh) => { const i = sh.findIndex(x => x.pt), s = i > 0 ? sh[i - 1] : sh.at(-1); return sh.length > 1 && rests(g, sh.at(-1).p) ? clamp(Math.round(yds(s.p, mid(g.green)) * 3), 2, 90) : 20; }; // what the app fills in for a first putt: feet to the middle of the green
function fpSaid(h, g) { // did you say how long the first putt was, or did the app measure to the middle of the green?
  if (!h.putts || !h.fp) return false; if (h.fs) return true; if (h.thin || (h.sh || []).some(s => s.z)) return false; const sh = marksOf(h); return sh.length ? !!g && [3, 6, 10, 15, 20, 30, 45].includes(h.fp) && Math.abs(h.fp - putt0(g, sh)) > 1 : true; // rounds from before 1.4 didn't keep which it was, but only a tap gives a round number that isn't the measured one
}
const fpFt = h => h.fp === 45 ? 50 : h.fp; // 45+ on the card: first putts that long average about 50 feet
const teeSaid = h => h.par > 3 && !(h.sh || []).some(s => s.z) && (marksOf(h).length > 1 || !!h.ts || !h.thin); // a tee shot you marked, or one you tapped the side for
function leftTo(g, L, p) { // yards to the middle of the green. Straight, unless a bend is in the way, and then around it
  const G = mid(g.green), d = yds(p, G), a = along(L, p); if (a.seg >= L.length - 1) return d; for (let i = 1; i < 8; i++) if (along(L, [p[0] + (G[0] - p[0]) * i / 8, p[1] + (G[1] - p[1]) * i / 8]).d > 35) return Math.max(d, lineYds([p, ...L.slice(a.seg)])); return d;
}
const lying = (g, L, h, k) => { // what the ball was sitting on: what you tapped, or failing that what the map shows there
  const s = h.sh[k]; if (!k) return 'tee'; if (onG(g, s.p) || (h.sh[k + 1] || {}).pt) return 'green'; if (s.r === 'sand') return 'sand'; if (s.r === 'trees' || s.r === 'brush') return 'trees'; if (s.r === 'fw') return 'fw'; if (s.r) return 'rough';
  if (g.hz.some(z => !z.w && inside(s.p, z.p))) return 'sand'; return along(L, s.p).d < 18 ? 'fw' : 'rough';
};
function stand(h, g, L, k, w) { // strokes left from where ball k lies, and how far off that could be
  const s = h.sh[k], lie = lying(g, L, h, k); if (lie === 'tee') { const d = h.len || lineYds(L); return { lie, d, v: strokesLeft('tee', d, w), pm: 0 }; }
  if (lie === 'green') { const from = k > 1 ? yds(h.sh[k - 1].p, mid(g.green)) : h.par > 3 ? 60 : h.len || 150; if (fpSaid(h, g)) { const f = fpFt(h); return { lie, d: f, said: 1, v: puttsFrom(f, w), pm: (puttsFrom(f * 1.2, w) - puttsFrom(f / 1.2, w)) / 2 }; } return { lie, d: yds(s.p, mid(g.green)) * 3, ...unseen(g, s.p, from, w) }; }
  const d = Math.max(6, leftTo(g, L, s.p)), e = s.g ? 20 : s.e || GPS, v = strokesLeft(lie, d, w), a = along(L, s.p).d, other = !s.r && Math.abs(a - 18) < e && lie !== 'sand' ? Math.abs(v - strokesLeft(lie === 'fw' ? 'rough' : 'fw', d, w)) / 2 : 0; return { lie, d, v, pm: Math.hypot((strokesLeft(lie, d + e, w) - strokesLeft(lie, Math.max(5, d - e), w)) / 2, other) };
}
const kind = (h, k, d) => k === 1 && h.par > 3 ? 'tee' : d > FEW ? 'app' : 'short';
function swingsOf(h, w, g, L) { // every marked swing that didn't start on the green
  const sh = marksOf(h), out = []; for (let k = 1; k < sh.length; k++) { const a = stand(h, g, L, k - 1, w); if (a.lie === 'green') break; const b = stand(h, g, L, k, w), pen = fee(sh[k]); out.push({ h, k, cat: kind(h, k, a.d), a, b, pen, n: 1, sg: a.v - 1 - pen - b.v, pm: Math.hypot(a.pm, b.pm), s: sh[k], f: sh[k - 1], ...(sh[k].g || sh[k - 1].g ? { est: 1 } : {}) }); } return out;
}
function ledger(h, w = who()) {
  const r = HOME.get(h), key = w + JSON.stringify(h) + (r ? r.cid + r.tee + JSON.stringify((S.maps[r.cid] || {})[h.n] || 0) : ''), old = BOOK.get(h) || {}, slot = w === null ? 't' : 'h'; if (old[slot] && old[slot].key === key) return old[slot];
  const c = r && course(r.cid), g = c && geom(c, h.n), L = g && playLine(c, h.n, r.tee), said = fpSaid(h, g), F = fpFt(h), total = strokesLeft('tee', h.len || (L ? lineYds(L) : [0, 0, 0, 160, 380, 510][h.par] || 380), w) - h.score, o = { key, g, L, total, shots: [], long: false, putt: null, sum: { tee: null, app: null, short: null, putt: null } };
  old[slot] = o; BOOK.set(h, old); const putts = (v, x) => o.putt = { n: h.putts, sg: v - h.putts, ...x };
  if (!h.putts) o.putt = { n: 0, sg: 0, one: 0, three: 0 }; else if (said) putts(puttsFrom(F, w), { said: 1, one: onePutt(F, w ?? -5.4), three: threePutt(F, w ?? -5.4) });
  const Z = g && marksOf(h).length ? swingsOf(h, w, g, L) : [], rt = counted(h.re), more = h.score - h.putts - (h.pen || 0) - rt - Z.length, loose = (h.pen || 0) - rt - sum(Z.map(z => z.pen)), last = Z.at(-1);
  if (last && more >= 0 && loose >= 0) { o.long = true;
    const on = last.b.lie === 'green', end = !h.putts ? { v: 0, pm: 0 } : on ? last.b : said ? { v: puttsFrom(F, w), pm: .05 } : null, A = on ? last.a : last.b, K = on ? 1 + more : more, kA = on ? last.k : last.k + 1, G = end || (more ? unseen(null, null, A.d, w) : { v: puttsFrom(clamp(last.b.d * 3, 2, 90), w), pm: .1, three: threePutt(last.b.d * 3, w ?? -5.4), one: onePutt(last.b.d * 3, w ?? -5.4) });
    if (h.putts && !o.putt) putts(G.v, { one: G.one, three: G.three }); if (on && (more || !h.putts)) Z.pop(); else if (!on && !more) { last.b = { ...last.b, ...G, lie: h.putts ? 'green' : 'in' }; last.sg = last.a.v - 1 - last.pen - G.v; } // putted from just off it
    if (K && (!on || more || !h.putts)) { const cat = kind(h, kA, A.d), pen = on ? last.pen : 0, base = { h, k: kA, a: A, pen, s: on ? last.s : null, f: on ? last.f : last.s, pm: Math.hypot(A.pm, G.pm || 0) };
      if (K === 1 || cat === 'short') Z.push({ ...base, cat, b: { lie: h.putts ? 'green' : 'in', d: 0, ...G }, n: K, sg: A.v - K - pen - G.v, ...(said || on || !h.putts ? {} : { est: 1 }) });
      else if (cat === 'tee') o.long = false; // a tee shot and then a ball on the green, with strokes between that nobody marked. Whose they were can't be known
      else { const M = strokesLeft('rough', 20, w); Z.push({ ...base, cat, b: { lie: 'rough', d: 20, v: M }, n: 1, est: 1, sg: A.v - 1 - pen - M }, { ...base, k: kA + 1, cat: 'short', a: { lie: 'rough', d: 20, v: M }, b: { lie: 'green', d: 0, ...G }, pen: 0, s: null, n: K - 1, est: 1, sg: M - (K - 1) - G.v }); } } // the approach missed somewhere and the rest was around the green: split where a miss usually lands
    if (o.long && loose) { const wet = z => z.s && g.hz.some(q => q.w && (inside(z.s.p, q.p) || q.p.some(p => yds(p, z.s.p) < 25))), t = Z.find(wet) || (h.tee !== 'F' && Z.find(z => z.cat === 'tee')) || Z.find(z => z.cat === 'app') || Z[0]; t.sg -= loose; t.pen += loose; t.est = 1; } // a penalty you counted without saying which shot it was
    if (o.long) { o.shots = Z; (h.re || []).filter(x => !x.free).forEach(x => o.shots.push({ h, re: 1, cat: h.par > 3 ? 'tee' : 'app', a: { lie: 'tee', d: h.len }, n: 1, pen: 1, sg: -2, pm: 0 })); for (const c of ['tee', 'app', 'short']) o.sum[c] = sum(o.shots.filter(z => z.cat === c).map(z => z.sg)); }
  } if (o.putt) o.sum.putt = o.putt.sg; return o;
}
function sgOf(holes) { // per 18 over any set of holes, against whoever you chose. Each part of the game only counts the holes where it was really seen
  const hs = holes.filter(good), o = { n: {} }; CATS.forEach(([c]) => { const v = hs.map(h => ledger(h).sum[c]).filter(x => x !== null), n = v.length; o.n[c] = n; o[c] = n ? sum(v) * (n < 9 ? 1 : 18 / n) : 0; }); return o; // a handful of holes is shown as it was, never blown up to 18
}
const mine = h => ledger(h, lvl()), sgRound = r => sgOf(holesOf(r));
const greenTries = h => { const o = mine(h); return o.shots.filter(z => z.cat === 'app' && !z.est && z.s && !z.s.g && !z.f.g && z.a.d <= 230 && z.a.lie !== 'trees' && !(z.s.a && yds(z.s.a, mid(o.g.green)) > 35)); }; // approaches that were going for the green: not a layup, not a chip out of the trees
const upDown = h => { const o = mine(h), i = o.shots.findIndex(z => z.cat === 'short'), z = o.shots[i]; return o.long && z && !z.est ? { d: z.a.d, got: sum(o.shots.slice(i).map(q => q.n + q.pen)) + h.putts <= 2, typ: typUd(z.a.d, lvl()) } : null; };

/* ---------- one shot, in words: only when you open it ---------- */
const LIES = { tee: 'the tee', fw: 'the fairway', rough: 'the rough', sand: 'the sand', trees: 'the trees' };
function worthCard(o) { // o: a hole's number and shots, and which one (k). What it was worth, why, and how far off that could be
  const live = S.active && S.active.holes.some(h => h.shots === o.sh), r = live ? S.active : S.rounds.find(r => r.holes.some(h => h.sh === o.sh)), c = r && course(r.cid), g = c && geom(c, o.n), s = o.sh[o.k]; if (!g || s.pt) return '';
  const h = { par: g.par, len: holeLen(c, o.n, r.tee), ...o.fin, n: o.n, sh: o.sh, re: o.re }, hint = t => `<p class="dim sm wc1">${t}</p>`; if (!marksOf(h).length) return hint('Couch mode hit a shot on this hole, so nothing on it is measured.');
  const L = playLine(c, o.n, r.tee), last = o.k === o.sh.length - 1, done = !!(o.fin && o.fin.score) && !o.fin.odd; if (done) HOME.set(h, r); const book = done ? mine(h) : null, z = (book && book.long ? book.shots : swingsOf(h, lvl(), g, L)).find(z => z.k === o.k && z.s); if (!z || (last && !done && z.b.lie !== 'green' && o.fin)) return '';
  const spot = (q, end) => q.lie === 'tee' ? `the tee, ${Math.round(q.d)} yards out` : q.lie === 'green' ? q.said ? `${h.fp === 45 ? '45 feet or more' : h.fp + ' feet'} from the hole` : 'on the green' : q.lie === 'in' ? 'in the hole' : `${end ? 'in ' : ''}${LIES[q.lie]}, ${Math.round(q.d)} yards out`, pm = Math.max(.05, z.pm), flat = s.x ? Math.round(gap(o.sh, o.k) / s.x + (s.u || 0)) : 0, W = s.w, same = Math.abs(flat - gap(o.sh, o.k)) < 2;
  return `<div class="soft wc2"><p><b class="n">${signed(z.sg)}</b> ${z.est ? 'estimated, ' : ''}against a typical ${S.me.hcp} handicap, give or take ${pm.toFixed(1)}.</p><p class="dim sm">They average ${z.a.v.toFixed(1)} strokes to finish from ${spot(z.a)}${z.b.lie === 'in' ? '. This one went in.' : `, and ${z.b.v.toFixed(1)} from where this finished, ${spot(z.b, 1)}.`}${z.pen ? z.pen > 1 ? ' The two penalty strokes are in there too.' : ' The penalty is in there too.' : ''}</p>${flat && !same ? `<p class="dim sm">${W ? `${W[0]}°, ${W[1] < 3 ? 'calm' : W[1] + ' mph ' + windWord({ w: W[1], d: W[2] }, bearing(z.f.p, s.p))}${s.u ? `, ${Math.round(Math.abs(s.u))} ${Math.round(Math.abs(s.u)) === 1 ? 'yard' : 'yards'} ${s.u > 0 ? 'uphill' : 'downhill'}` : ''}. ` : ''}On level ground on a calm 75° day it’s a ${flat} yard shot.</p>` : ''}${s.g ? '<p class="dim sm">This spot is only rough.</p>' : s.h ? '<p class="dim sm">You placed this spot by hand.</p>' : s.e ? `<p class="dim sm">GPS had you within about ${s.e} ${s.e === 1 ? 'yard' : 'yards'}.</p>` : ''}</div>`;
}

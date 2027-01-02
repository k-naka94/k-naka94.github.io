// Invented golfers who play the app's own courses. What they can really do is known, so what the app says about them can be marked right or wrong
module.exports = function golfers(run, seed = 1) {
  let s = seed * 7919 % 2147483647 || 1; for (let i = 0; i < 20; i++) s = s * 16807 % 2147483647;
  const u = () => (s = s * 16807 % 2147483647) / 2147483647, z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), pick = a => a[Math.floor(u() * a.length)], RAD = Math.PI / 180;
  const A = run(`({ COURSES, geom, playLine, holeLen, mid, inside, onG, along, yds, pinsOf, spread, onePutt, threePutt, lerp, YD, lineYds, puttsFrom, putt0, pickClub, S: () => S })`), { mid, inside, yds, YD } = A;
  const HC = [0, 5, 10, 15, 20, 25, 36], DRIVE = [255, 240, 228, 216, 206, 196, 180]; // Shot Scope's average drives
  const SHORT = { r: [.15, .17, .2, .235, .27, .33, .42], duff: [.1, .125, .145, .165, .185, .205, .28] }; // how a chip misses: a share of its length, and how often it barely moves. Set so up and downs and strokes to finish match the published ones
  const courses = A.COURSES.filter(c => c.full && c.holes.length === 18 && c.tees.some(t => t.id === 'white'));
  const at = (L, d) => { let k = d / YD; for (let i = 1; i < L.length; i++) { const v = [L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]], l = Math.hypot(...v); if (k <= l || i === L.length - 1) return [L[i - 1][0] + v[0] * k / l, L[i - 1][1] + v[1] * k / l]; k -= l; } };
  function golfer(h, x = {}) { return { h, drive: A.lerp(HC, DRIVE, h), sp: A.spread(h), r: A.lerp(HC, SHORT.r, h), duff: A.lerp(HC, SHORT.duff, h), lean: 0, putt: 0, lag: 0, wide: 1, chip: 1, long: 1, wild: 1, said: .8, gps: 2.2, club: 'dr', ...x }; }
  function hole(G, c, n, teeId) {
    const g = A.geom(c, n), L = A.playLine(c, n, teeId), len = A.holeLen(c, n, teeId), par = g.par, M = mid(g.green), pin = pick(A.pinsOf(g)), noisy = p => p.map(v => v + z() * G.gps), sh = [{ p: L[0].slice() }], re = []; let p = L[0].slice(), strokes = 0, pen = 0, lie = 'tee', onGreen = false, td = 0, tee = '-', tl = 'fw', true_ = { tee: 0, app: 0, short: 0 };
    for (let k = 1; k < 14 && !onGreen; k++) {
      const d = yds(p, M), dp = yds(p, pin), first = k === 1 && par > 3, B = first ? G.drive : lie === 'trees' ? 75 : G.drive * (lie === 'rough' ? .88 : lie === 'sand' ? .7 : .93); let q, aim, how = d <= 50 ? 'short' : first ? 'tee' : 'app';
      if (d <= 50) { aim = pin; const f = (lie === 'sand' ? 1.55 : lie === 'rough' ? 1.05 : .85) * G.chip, bad = u() < G.duff * (lie === 'sand' ? 1.8 : 1), t = Math.atan2(pin[0] - p[0], pin[1] - p[1]), l = dp * (bad ? .2 + .45 * u() : 1 + z() * G.r * f * .9) + (bad ? 0 : z() * 1.3), e = dp * z() * G.r * f * .36 + z() * .8; q = [p[0] + (Math.sin(t) * l + Math.cos(t) * e) / YD, p[1] + (Math.cos(t) * l - Math.sin(t) * e) / YD]; }
      else { const reach = d <= B + 8 && lie !== 'trees', run0 = A.along(L, p).run; aim = reach ? [(M[0] + pin[0]) / 2, (M[1] + pin[1]) / 2] : at(L, Math.min(run0 + B, A.lineYds(L) - 30)); const T = Math.min(yds(p, aim), B * 1.02), sp = G.sp, bad = u() < sp.bad * (how === 'tee' ? .7 : .5 + .5 * (T / 155) ** 2), wide = how === 'tee' ? G.wide : how === 'app' ? G.wild : 1, l = T * (1 + (bad ? -.33 + .1 * z() : sp.sd * z())) * (how === 'app' ? G.long : 1), t = Math.atan2(aim[0] - p[0], aim[1] - p[1]) + (z() * sp.dir * (bad ? 1.6 : 1) * wide + (how === 'tee' ? G.lean : 0)) * RAD; q = [p[0] + Math.sin(t) * l / YD, p[1] + Math.cos(t) * l / YD]; }
      strokes++; let r = null; const o = A.along(L, q), side = o.side > 0 ? 'R' : 'L', hz = g.hz.find(h => inside(q, h.p) && !(h.dry && inside(q, h.dry)));
      if (A.onG(g, q) && inside(q, g.green)) { onGreen = true; lie = 'green'; }
      else if (hz && hz.w) { pen++; r = 'water'; lie = 'rough'; for (let i = 0; i < 40 && inside(q, hz.p); i++) q = [q[0] + (p[0] - q[0]) * .06, q[1] + (p[1] - q[1]) * .06]; }
      else if (hz) lie = 'sand'; else if (o.d > 46 && u() < .4) { if (k === 1) { re.push({ k: 'lost', free: false, club: 'dr', d: 200, side }); pen++; strokes++; k = 0; continue; } pen += 2; r = 'lost'; lie = 'rough'; q = at(L, o.run); q = [q[0] + 20, q[1]]; }
      else if (o.d > 24 && u() < .3) { lie = 'trees'; r = 'trees'; } else lie = o.d < 18 ? 'fw' : 'rough';
      const shown = noisy(q); if (first || (k === 1 && par > 3)) { td = Math.round(yds(p, q)); const a = A.along(L, shown); tee = r ? side : a.d < 18 ? 'F' : a.side > 0 ? 'R' : 'L'; tl = lie; }
      sh.push({ p: shown.map(v => Math.round(v * 10) / 10), club: first ? G.club : d <= 50 ? '58' : A.pickClub(Math.min(d, B), false).id, ...(r ? { r, side, ...(r === 'lost' ? { c: 2 } : {}) } : {}), ...(how === 'app' && yds(p, aim) < 215 ? { a: aim.map(v => Math.round(v * 10) / 10) } : {}), x: 1 }); p = q;
      if (onGreen && yds(p, pin) < .6 && u() < .5) break;
    }
    const f = Math.max(1, yds(p, pin) * 3), v = x => 1 / (1 + Math.exp(-x)), lg = a => Math.log(a / (1 - a)), one = v(lg(A.onePutt(f, G.h)) + G.putt), three = Math.min(1 - one, v(lg(A.threePutt(f, G.h)) + G.lag)), w = u(), putts = w < one ? 1 : w > 1 - three ? 3 : 2, FT = [3, 6, 10, 15, 20, 30, 45], said = u() < G.said;
    const out = { n, par, len, score: strokes + pen + putts, putts, fp: said ? FT.reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a) : A.putt0(g, sh) ?? 20, tee, lie: tl, tc: par > 3 ? G.club : '', td, ap: 0, pen, note: '', sh, ...(said ? { fs: 1 } : {}), ...(re.length ? { re } : {}) }; Object.defineProperty(out, 'ft', { value: f, enumerable: false }); return out;
  }
  let id = 0; const round = (G, i = 0) => { const c = pick(courses), d = new Date(Date.UTC(2024, 0, 1) + i * 5 * 864e5).toISOString().slice(0, 10), day = z() * .0; return { id: 'sim' + ++id, cid: c.id, date: d, kind: 'course', tee: 'white', c: { t: 75, w: 0, d: 0, h: 30 }, holes: c.holes.map(q => hole(G, c, q.n, 'white')) }; };
  return { golfer, round, u, z };
};

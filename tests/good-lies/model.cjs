// Checks the numbers behind Stats and the Review against what was published, and the sums against each other
// node tests/good-lies/model.cjs
const run = require('./app.cjs')(), sim = require('./golfers.cjs')(run, 11), A = run(`({ ex, tail, onePutt, threePutt, puttsFrom, strokesLeft, typGreenAt, typUd, spread, swings, BENCH, worth, howMany, saltOf: typeof saltOf === 'function' ? saltOf : null, windX, airX, unseen, pinsOf, geom, holesOf, mine, ledger, sgOf, onG, COURSES, yds, YD })`);
let bad = 0; const H = [0, 5, 10, 15, 20, 25], ok = (what, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${what}${more ? '  ' + more : ''}`); }, avg = v => v.reduce((a, b) => a + b, 0) / v.length, f2 = x => x.toFixed(2);
function near(what, mine, real, far, show = f2) { let worst = 0, at = 0; mine.forEach((v, i) => { const d = Math.abs(v - real[i]); if (d > worst) { worst = d; at = i; } }); ok(what, worst <= far, `furthest apart ${show(worst)} (app ${show(mine[at])}, published ${show(real[at])}), allowed ${show(far)}`); }

// Broadie 2011, table 9: strokes to finish on tour, by yards, from the tee, fairway, rough, sand and trees
const NEAR = { 10: [2.18, 2.34, 2.43, 3.45], 20: [2.40, 2.59, 2.53, 3.51], 30: [2.52, 2.70, 2.66, 3.57], 40: [2.60, 2.78, 2.82, 3.71], 50: [2.66, 2.87, 2.92, 3.79], 60: [2.70, 2.91, 3.15, 3.83], 70: [2.72, 2.93, 3.21, 3.84], 80: [2.75, 2.96, 3.24, 3.84], 90: [2.77, 2.99, 3.24, 3.82] };
const FAR = { 100: [2.92, 2.80, 3.02, 3.23, 3.80], 120: [2.99, 2.85, 3.08, 3.21, 3.78], 140: [2.97, 2.91, 3.15, 3.22, 3.80], 160: [2.99, 2.98, 3.23, 3.28, 3.81], 180: [3.05, 3.08, 3.31, 3.40, 3.82], 200: [3.12, 3.19, 3.42, 3.55, 3.87], 220: [3.17, 3.32, 3.53, 3.70, 3.92], 240: [3.25, 3.45, 3.64, 3.84, 3.97], 260: [3.45, 3.58, 3.74, 3.93, 4.03], 280: [3.65, 3.69, 3.83, 4.00, 4.10], 300: [3.71, 3.78, 3.90, 4.04, 4.20], 320: [3.79, 3.84, 3.95, 4.12, 4.31], 340: [3.86, 3.88, 4.02, 4.26, 4.44], 360: [3.92, 3.95, 4.11, 4.41, 4.56], 380: [3.96, 4.03, 4.21, 4.55, 4.66], 400: [3.99, 4.11, 4.30, 4.69, 4.75], 420: [4.02, 4.19, 4.40, 4.83, 4.84], 440: [4.08, 4.27, 4.49, 4.97, 4.94], 460: [4.17, 4.34, 4.58, 5.11, 5.03], 480: [4.28, 4.42, 4.68, 5.25, 5.13], 500: [4.41, 4.50, 4.77, 5.40, 5.22], 520: [4.54, 4.58, 4.87, 5.54, 5.32], 540: [4.65, 4.66, 4.96, 5.68, 5.41], 560: [4.74, 4.74, 5.06, 5.82, 5.51], 580: [4.79, 4.82, 5.15, 5.96, 5.60], 600: [4.82, 4.89, 5.25, 6.10, 5.70] };
const LIE = ['tee', 'fw', 'rough', 'sand', 'trees']; let cells = 0, off = 0; for (const d in NEAR) NEAR[d].forEach((v, i) => { cells++; off += Math.abs(A.ex(LIE[i + 1], +d) - v) > 1e-9; }); for (const d in FAR) FAR[d].forEach((v, i) => { cells++; off += Math.abs(A.ex(LIE[i], +d) - v) > 1e-9; }); ok(`Tour table: ${cells} figures off the green match Broadie`, !off, off ? off + ' wrong' : '');
// the same paper, putts to finish on tour by feet
const PUTT = [[3, 1.04], [5, 1.23], [8, 1.5], [10, 1.61], [15, 1.78], [20, 1.87], [30, 1.98], [40, 2.06], [50, 2.14], [60, 2.21], [90, 2.4]]; near('Tour putts to finish, 3 to 90 feet', PUTT.map(([f]) => A.ex('green', f)), PUTT.map(p => p[1]), .005); near('The amateur putting lines carried on to tour level land on the same table', PUTT.map(([f]) => A.puttsFrom(f, -5.4)), PUTT.map(p => p[1]), .08);

// Shot Scope: putts made, by distance and handicap 0, 5, 10, 15, 20, 25
const MADE = { 2.2: [98, 96, 96, 93, 90, 88], 4.5: [76, 67, 65, 59, 55, 48], 7.5: [49, 44, 39, 36, 33, 30], 10.5: [34, 34, 26, 22, 18, 17], 15: [19, 19, 18, 16, 14, 12], 21: [12, 13, 10, 9, 7, 6], 27: [7, 7, 7, 7, 5, 4], 40: [4, 3, 3, 2, 2, 2] }, pc = x => x.toFixed(1) + '%'; near('Putts made, 48 published percentages', Object.keys(MADE).flatMap(f => H.map(h => 100 * A.onePutt(+f, h))), Object.values(MADE).flat(), 4, pc);
const EVEN = [29, 28, 25, 22]; near('Feet where a three-putt becomes likelier than a one-putt', [0, 10, 20, 25].map(h => { for (let f = 10; f < 60; f += .1) if (A.threePutt(f, h) > A.onePutt(f, h)) return f; }), EVEN, 2, x => x.toFixed(1) + ' ft');
// Shot Scope: greens hit, by yards
const GREEN = { 100: [70, 57, 49, 40, 34, 28], 150: [55, 38, 30, 24, 17, 13] }; near('Greens hit from 100 and 150 yards', Object.keys(GREEN).flatMap(d => H.map(h => 100 * A.typGreenAt(+d, h))), Object.values(GREEN).flat(), 7, pc);
// Shot Scope: average scores and strokes to finish
const J = A.strokesLeft, mixed = (d, h) => .35 * J('fw', d, h) + .5 * J('rough', d, h) + .15 * J('sand', d, h);
const AVG = { 'inside 50 yards': [h => .7 * mixed(11, h) + .3 * mixed(36, h), [2.45, 2.55, 2.68, 2.78, 2.86, 3.01], .12], 'par 3s, 100 to 150 yards': [h => J('tee', 130, h), [3.08, 3.29, 3.41, 3.62, 3.75, 4.02], .12], 'par 3s, 150 to 200 yards': [h => J('tee', 172, h), [3.18, 3.52, 3.68, 3.83, 3.98, 4.31], .12], 'par 3s over 200 yards': [h => J('tee', 215, h), [3.55, 3.89, 4.01, 4.39, 4.78, 5.07], .42], 'par 4s': [h => J('tee', 375, h), [4.2, 4.5, 4.8, 5.1, 5.4, 5.9], .15], 'par 5s': [h => J('tee', 500, h), [4.8, 5.3, 5.6, 6, 6.3, 7], .15] };
for (const k in AVG) near('Average strokes, ' + k, H.map(AVG[k][0]), AVG[k][1], AVG[k][2]);

// nothing may run backwards: further out never costs less, and a worse handicap never does better. Tour's own table dips by a few hundredths in places, so that much is let through
let back = 0; for (const h of [-5, 0, 7, 13, 22, 36]) { for (let f = 2; f < 90; f++) back += A.puttsFrom(f, h) < A.puttsFrom(f - 1, h) - 1e-9; for (const l of ['fw', 'rough', 'sand', 'trees']) for (let d = 10; d < 590; d += 5) { back += J(l, d + 5, h) < J(l, d, h) - .04; back += h < 36 && J(l, d, h + 1) < J(l, d, h) - 1e-9; } } ok('Further is never easier, and a higher handicap never does better', !back, back ? back + ' places' : '');

// the luck test against printed tables
const T = [[2.228, 10, .025], [1.812, 10, .05], [2.093, 19, .025], [2.861, 19, .005], [12.706, 1, .025], [3.169, 10, .005], [-1.812, 10, .95]]; near('Student t against printed tables', T.map(([t, d]) => A.tail(t, d)), T.map(x => x[2]), .0002, x => x.toFixed(4));

// wind: what was measured
run(`club('dr').mu = 300`); const into = A.windX({ w: 20, d: 0 }, 0), help = A.windX({ w: 20, d: 180 }, 0); near('300 yards into and with 20 mph, against TrackMan', [300 * into, 300 * help], [259, 333], 1.5, x => x.toFixed(0)); run(`club('dr').mu = 200`); near('200 yard hitters with the wind, against PING', [200 * (A.windX({ w: 10, d: 180 }, 0) - 1)], [5], .5, x => x.toFixed(1)); run('blank(); tidy()');

// every shot on a hole adds up to the hole, whatever was marked, on 400 invented rounds
let most = 0, seen = 0, whole = 0, pins = 0; for (let i = 0; i < 400; i++) { const h = [0, 6, 12, 18, 24, 30][i % 6]; run(`S.me.hcp = ${h}; S.me.vs = '${i % 2 ? 'tour' : 'hcp'}'`); const r = sim.round(sim.golfer(h), i); for (const q of A.holesOf(r)) { const o = A.ledger(q); seen++; if (!o.long) continue; whole++; const s = o.shots.reduce((a, z) => a + z.sg, 0) + o.putt.sg; most = Math.max(most, Math.abs(s - o.total)); pins = Math.max(pins, ...o.shots.map(z => z.pm || 0)); } }
ok(`Shots add up to the hole on ${whole} of ${seen} holes`, most < 1e-9 && whole > seen * .97, `furthest off ${most.toExponential(1)}`);

// handicap rules
const c = A.COURSES.find(c => c.full && c.holes.length === 18 && c.tees.some(t => t.r && t.id === 'white')), tee = c.tees.find(t => t.id === 'white'), par = c.holes.reduce((a, h) => a + h.par, 0), card = more => ({ id: 'x', cid: c.id, date: '2026-06-01', kind: 'course', tee: 'white', holes: c.holes.map((h, i) => ({ n: h.n, par: h.par, len: tee.y[h.n - 1], score: h.par + (i ? 1 : more), putts: 2 })) });
const ch = Math.round(14 * tee.r[1] / 113 + tee.r[0] - par), get = (ch >= 0 ? Math.floor(ch / 18) + ((c.holes[0].hcp || 1) <= ch % 18 ? 1 : 0) : 0);
ok('A blow-up counts as net double bogey once you have a handicap', A.worth(card(9), 14).score === par + 17 + 2 + get, `${A.worth(card(9), 14).score}`); ok('and as five over par before that (rule 3.1a)', A.worth(card(9), 14, true).score === par + 17 + 5); ok('A round is worth 113 over slope, times score less rating (rule 5.1)', Math.abs(A.worth(card(1), 14).raw - 113 / tee.r[1] * (par + 18 - tee.r[0])) < 1e-9);
ok('How many rounds count (rule 5.2)', JSON.stringify([3, 4, 5, 6, 8, 11, 14, 16, 18, 19, 20].map(n => A.howMany(n))) === '[[1,-2],[1,-1],[1,0],[2,-1],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0],[8,0]]');

// penalty strokes
const P = run(`({ fee, fees, fines, result, strokesMarked })`), hit = (r, room) => { const s = {}; P.result(s, r, 'R', room); return P.fee(s); };
ok('Water costs one stroke, and a drop for a lost or out of bounds ball two', hit('water') === 1 && hit('lost') === 2 && hit('ob') === 2 && hit('sand') === 0); ok('A lost ball saved before 1.4.1 still costs one', P.fee({ r: 'lost' }) === 1 && hit('lost', 1) === 1);
ok('The averages count a lost ball once, whatever it cost', [[{ r: 'lost', c: 2 }, 2], [{ r: 'lost' }, 1], [{ r: 'water' }, 1], [{ r: 'lost', c: 2 }, 1]].every(([s, pen]) => P.fines({ sh: [{}, s], pen }) === 1) && P.fines({ sh: [{}, {}], pen: 2 }) === 2 && P.fines({ pen: 1 }) === 1);

console.log(bad ? `\n${bad} failed` : '\nAll passed'); process.exit(bad ? 1 : 0);

// Plays invented golfers through the app's own habit check. Ordinary golfers should hear nothing. Golfers with a real weakness should hear about that one, in time
// node habits.cjs [golfers] [rounds] [seed] [what]: what is 'ordinary' or the name of a weakness below
const app = require('./app.cjs')(), sim = require('./golfers.cjs'), [N = 60, R = 20, seed = 1, what = 'ordinary'] = process.argv.slice(2).map((v, i) => i < 3 ? +v : v), g = sim(app, +seed);
const WEAK = { ordinary: [{}, []], putts: [{ putt: -.75 }, ['p6']], lag: [{ lag: 1.1 }, ['p3']], side: [{ lean: 6 }, ['side']], wild: [{ wild: 1.5 }, ['ap0', 'ap125', 'ap175']], short: [{ long: .93 }, ['dist', 'ap0', 'ap125', 'ap175']], chips: [{ duff: .42 }, ['ud']] };
const [x, want] = WEAK[what], tally = {}, first = []; let any = 0, hit = 0, looks = 0, wrong = 0;
for (let i = 0; i < N; i++) {
  const h = [2, 7, 12, 17, 22, 27][i % 6], G = g.golfer(h, x), rounds = [...Array(+R)].map((_, k) => g.round(G, k)); app(`S.me.hcp = ${h}; S.me.vs = 'hcp'; S.rounds = []; HB = null`); const add = app('r => S.rounds.push(r)'), look = app(`() => { HB = null; return habits().proven.map(o => o.id); }`); let told = false, right = false, bad = false;
  rounds.forEach((r, k) => { add(r); if (k >= 9 && (k + 1) % 5 === 0) { looks++; for (const id of look()) { const ok = want.includes(id); if (!told || !tally[i + id]) { tally[i + id] = 1; tally[id] = (tally[id] || 0) + 1; } told = true; if (ok && !right) { right = true; first.push(k + 1); } if (!ok) bad = true; } } });
  any += told; hit += right; wrong += bad;
}
const ids = Object.fromEntries(Object.entries(tally).filter(([k]) => !/^\d/.test(k))); first.sort((a, b) => a - b);
console.log(JSON.stringify({ what, golfers: +N, rounds: +R, told: any, right: hit, wrong, by: ids, half: first[Math.floor(N / 2)] || null }));

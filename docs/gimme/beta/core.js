// Good Lies core: storage, distances, weather maths, clubs, strokes gained, sample season
const VERSION = '1.3.2'; // the iPhone and Android projects carry the same number
const YD = 1.0936133, RAD = Math.PI / 180;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sum = a => a.reduce((x, y) => x + y, 0), avg = a => a.length ? sum(a) / a.length : 0;
const unroll = s => { const r = []; let x = 0, y = 0; for (let i = 1; i < s.length; i += 2) r.push([(x += s[i]) / 20, (y += s[i + 1]) / 20]); return r; };   // an outline kept as small steps of 5 cm
const pts = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const yds = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * YD;
const mid = p => p.c || [avg(p.map(q => q[0])), avg(p.map(q => q[1]))];
const bearing = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD + 360) % 360;
const lineYds = p => sum(p.slice(1).map((q, i) => yds(p[i], q)));
const toPar = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : 'E';
const signed = (n, d = 1) => (n < -.04 ? '−' : n > .04 ? '+' : '') + Math.abs(n).toFixed(d);
const day = d => { const [y, m, q] = d.split('-').map(Number); return new Date(y, m - 1, q); };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nice = d => day(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const ico = {
  flag: '<svg class="i" viewBox="0 0 24 24"><path d="M7 21V3l11 4.500L7 12"/><path d="M3.500 21h10"/></svg>',
  range: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="5"/><path d="M8.500 15.500h7M12 15.500V21"/></svg>',
  stats: '<svg class="i" viewBox="0 0 24 24"><path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/></svg>',
  find: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  me: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500"/></svg>',
  help: '<svg class="i" viewBox="0 0 24 24"><path d="M8.700 9a3.400 3.400 0 1 1 5 3c-1.200.7-1.700 1.300-1.700 2.700M12 18.300h.01"/></svg>', funnel: '<svg class="i" viewBox="0 0 24 24"><path d="M4 6.500h16M7.500 12h9M10.500 17.500h3"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24"><path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M4.500 14v4.500a1.500 1.500 0 0 0 1.500 1.500h12a1.500 1.500 0 0 0 1.500-1.500V14"/></svg>', down: '<svg class="i" viewBox="0 0 24 24"><path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M4.500 14v4.500a1.500 1.500 0 0 0 1.500 1.500h12a1.500 1.500 0 0 0 1.500-1.500V14"/></svg>',
  home: '<svg class="i" viewBox="0 0 24 24"><path d="M4 11.200 12 4.500l8 6.700M6.200 9.700V19h11.600V9.700"/><path d="M10 19v-4.800h4V19"/></svg>', card: '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="3.500" width="14" height="17" rx="2.500"/><path d="M8.500 8.500h7M8.500 12h7M8.500 15.500h4"/></svg>', lock: '<svg class="i" viewBox="0 0 24 24"><rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/></svg>',
  grid: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4.500" width="16" height="15" rx="2.500"/><path d="M4 9.500h16M4 14.500h16M10 9.500v10"/></svg>', bin: '<svg class="i" viewBox="0 0 24 24"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 11.500a1.500 1.500 0 0 0 1.500 1.500h6.400a1.500 1.500 0 0 0 1.500-1.500L17.500 7M10.200 11v5M13.800 11v5"/></svg>',
  sky: '<svg class="i" viewBox="0 0 24 24"><path d="M7 18.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600 1.300A3.400 3.400 0 0 1 17 18.500z"/></svg>', couch: '<svg class="i" viewBox="0 0 24 24"><path d="M5.500 11V8.500a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3V11M3.500 13a2 2 0 0 1 4 0v1.500h9V13a2 2 0 0 1 4 0v5h-17zM6 18v1.800M18 18v1.800"/></svg>',
  cam: '<svg class="i" viewBox="0 0 24 24"><path d="M4 8.500h3.500L9 6h6l1.500 2.500H20v10H4z"/><circle cx="12" cy="13" r="3.200"/></svg>', trail: '<svg class="i" viewBox="0 0 24 24"><path d="M3.500 17.500C6 9.500 11.500 6 17.500 7.200"/><circle cx="19.700" cy="8" r="1.900"/><path d="M3.500 20.800h17"/></svg>',
  l: '<svg class="i" viewBox="0 0 24 24"><path d="m14.500 5-7 7 7 7"/></svg>', r: '<svg class="i" viewBox="0 0 24 24"><path d="m9.500 5 7 7-7 7"/></svg>',
  fit: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  ok: '<svg class="i" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>',
  zin: '<svg class="i" viewBox="0 0 24 24"><circle cx="10.500" cy="10.500" r="6.500"/><path d="m20 20-4.700-4.700M10.500 8v5M8 10.500h5"/></svg>', zout: '<svg class="i" viewBox="0 0 24 24"><circle cx="10.500" cy="10.500" r="6.500"/><path d="m20 20-4.700-4.700M8 10.500h5"/></svg>',
  ask: '<svg class="i" viewBox="0 0 24 24"><path d="M12 4 21 19.500H3z"/><path d="M12 10v4.200M12 16.800h.01"/></svg>', ok: '<svg class="i" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>',
  sand: '<svg class="i" viewBox="0 0 24 24"><path d="M3 14c3 5 15 5 18 0-3 1.500-6-1-9 0s-6 1.500-9 0z"/><circle cx="12" cy="8.500" r="3"/></svg>', trees: '<svg class="i" viewBox="0 0 24 24"><path d="M12 21v-5M12 3 6.500 10H9l-3.500 6h13L15 10h2.500z"/></svg>', water: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3.500c3.500 4.200 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.800 5.500-10z"/></svg>', lost: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.500"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
  brush: '<svg class="i" viewBox="0 0 24 24"><path d="M12 20.500V11M12 15 7.500 9.500M12 13.500 16.500 8M5.500 20.500 4 13M18.500 20.500 20 13M3 20.500h18M12 11V5"/></svg>', ob: '<svg class="i" viewBox="0 0 24 24"><path d="M6 21V5M18 21V5M6 9h12M6 14h12"/></svg>', top: '<svg class="i" viewBox="0 0 24 24"><circle cx="8" cy="15" r="3.500"/><path d="M3 20h18M13.500 13.500c2-2 4.500-2 6.500 0M14 9l5-5"/></svg>',
  undo: '<svg class="i" viewBox="0 0 24 24"><path d="M8.500 5 4 9.500 8.500 14"/><path d="M4.500 9.500H14a5.500 5.500 0 0 1 0 11H9.500"/></svg>', again: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 1 2.200 5.100M5 18.500V13.500h5"/></svg>', back: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/></svg>', pin: '<svg class="i" viewBox="0 0 24 24"><path d="M12 21c4-5 6.500-8 6.500-11.500a6.500 6.500 0 0 0-13 0C5.500 13 8 16 12 21z"/><circle cx="12" cy="9.500" r="2.300"/></svg>',
  book: '<svg class="i" viewBox="0 0 24 24"><path d="M6 3.500h11.500v17H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM8 3.500v17M11 8h3.500M11 12h3.500"/></svg>',
  salt: '<svg class="i" viewBox="0 0 24 24"><path d="M8 9h8l1.500 12h-11zM8.500 9a3.500 3.500 0 0 1 7 0"/><path d="M11 6.500h.01M13 6.500h.01"/></svg>'
};

/* ---------- storage: everything lives on the phone ---------- */
const KEY = 'gimme1';
let S = null, COURSES = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } if (window.NATIVE) NATIVE.keep(); }; // NATIVE: only in the iPhone and Android apps
const course = id => COURSES.find(c => c.id === id);
const nHoles = c => c.full ? c.holes.length : (S.nh || {})[c.id] || c.n || 18; // nine means nine. On a course without a map you can say so yourself
const cleanOwn = l => (Array.isArray(l) ? l : []).filter(o => o && COURSES.some(c => c.id === o.of && !c.of) && plainName(o.part)).map(o => { const n = clamp(Math.round(+o.n) || 9, 1, 36), part = plainName(o.part); return { id: ownId(o.of, n, part), of: o.of, n, part }; });
function withOwn(list = S.own) { // courses you added at a club that has more than one. They borrow the club's photo
  COURSES = COURSES.filter(c => !c.mine).flatMap(c => [c, ...(list || []).filter(o => o.of === c.id).map(o => ({ id: o.id, of: o.of, part: o.part, name: `${c.name} ${o.part}`, city: c.city, mi: c.mi, area: c.area, ll: c.ll, el: c.el, img: c.img, pic: c.pic || c.id, holes: [], tees: [], full: false, n: o.n, mk: { i: (c.name[0] + o.part[0]).toUpperCase(), g: [] }, mine: true }))]);
}
const BAG = [['dr', 'Driver', 230, 280, 1], ['3w', '3 wood', 215, 260], ['3h', '3 hybrid', 190, 220], ['4i', '4 iron', 195, 215, 1], ['5i', '5 iron', 185, 200], ['6i', '6 iron', 175, 185], ['7i', '7 iron', 160, 175], ['8i', '8 iron', 150, 160], ['9i', '9 iron', 135, 145], ['pw', 'PW', 125, 135], ['48', '48°', 120, 130], ['50', '50°', 90, 115], ['54', '54°', 70, 100], ['58', '58°', 5, 70]]
  .map(([id, name, lo, hi, trouble]) => ({ id, name, lo, hi, trouble: !!trouble, mu: id === '58' ? 62 : (lo + hi) / 2, n: 0, k: 10 }));
BAG.find(b => b.id === '4i').mu = 200;

/* ---------- weather: air density and wind along the shot ---------- */
const rho = (tF, rh, ft = 2700) => { const c = (tF - 32) / 1.8, K = c + 273.15, p = 101325 * Math.pow(1 - 2.25577e-5 * ft * .3048, 5.25588), v = 610.78 * Math.exp(17.27 * c / (c + 237.3)) * rh / 100; return (p - v) / (287.05 * K) + v / (461.5 * K); };
const RHO0 = rho(75, 30);                          // a normal Boise golf day, which your club distances already include
const airX = c => 1 + .5 * (1 - rho(c.t, c.h) / RHO0) + ((c.el || 2700) - 2700) * 1.16e-5;   // about 1.5 yards per 10°F on a 150 yard shot, and 1.16% for every 1,000 feet above Boise (Titleist)
const headwind = (c, b) => c.w * Math.cos((c.d - b) * RAD); // c.d is where the wind comes from
const windX = (c, b) => { const h = headwind(c, b); return h > 0 ? 1 - .0068 * h : 1 - .0055 * h; };
const condNow = () => { const a = S.active; return { ...S.cond, ...(a && a.kind === 'range' && a.wx), el: a ? (course(a.cid) || {}).el : 0 }; }; // always the real weather. Only a round from the mat can swap it (a.wx)
const MAT = { t: 75, w: 0, d: 0, h: 30 };          // what your clubs learn from a mat: the ball flew at the range, not in the weather on screen
const plays = (d, b, c = condNow()) => d / (airX(c) * windX(c, b));
/* ---------- slope: heights from the US Geological Survey, worked out when the course was built ---------- */
let HILLS = {}; // course: a grid of heights in quarter feet, two letters a square
function height(c, p) { // feet, relative to the lowest spot on the course
  const g = c && HILLS[c.pic || c.id]; if (!g || !p) return null; if (!g.v) { g.v = new Float32Array(g.w * g.h); for (let i = 0; i < g.v.length; i++) g.v[i] = ((g.d.charCodeAt(i * 2) - 35) * 90 + g.d.charCodeAt(i * 2 + 1) - 35) / 4; }
  if (p[0] < g.x - 40 || p[1] < g.y - 40 || p[0] > g.x + g.w * g.s + 20 || p[1] > g.y + g.h * g.s + 20) return null; const x = clamp((p[0] - g.x) / g.s, 0, g.w - 1.001), y = clamp((p[1] - g.y) / g.s, 0, g.h - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, at = (i, j) => g.v[j * g.w + i]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
function nearHills(c, P) { // just the squares around one hole, for the locked screen
  const g = HILLS[c.pic || c.id]; if (!g) return null; const X = P.map(p => (p[0] - g.x) / g.s), Y = P.map(p => (p[1] - g.y) / g.s), i0 = clamp(Math.floor(Math.min(...X)) - 5, 0, g.w - 2), i1 = clamp(Math.ceil(Math.max(...X)) + 5, i0 + 1, g.w - 1), j0 = clamp(Math.floor(Math.min(...Y)) - 5, 0, g.h - 2), j1 = clamp(Math.ceil(Math.max(...Y)) + 5, j0 + 1, g.h - 1);
  let d = ''; for (let j = j0; j <= j1; j++) d += g.d.slice((j * g.w + i0) * 2, (j * g.w + i1 + 1) * 2); return { x: g.x + i0 * g.s, y: g.y + j0 * g.s, s: g.s, w: i1 - i0 + 1, h: j1 - j0 + 1, d };
}
const rise = (c, a, b) => { const p = height(c, a), q = height(c, b); return p === null || q === null ? 0 : (q - p) / 3; }; // yards up from a to b. A yard up plays a yard longer, and a yard down a yard shorter (TrackMan)
const carryX = (a, b, cd = condNow()) => airX(cd) * windX(cd, bearing(a, b)); // how much further than normal the air and wind carry it
const playsTo = (c, a, b, cd = condNow()) => Math.max(1, yds(a, b) / carryX(a, b, cd) + rise(c, a, b)); // the one number for any shot: wind, air and slope
const windWord = (c, b) => { const h = headwind(c, b); return c.w < 3 ? 'calm' : h > c.w * .5 ? 'into you' : h < -c.w * .5 ? 'helping' : 'across'; };

/* ---------- clubs that learn ---------- */
const club = id => S.bag.find(b => b.id === id);
function pickClub(d, tee) { // nearest typical distance; clubs marked as trouble only when nothing else fits
  let best = null, e = 1e9;
  for (const b of S.bag) { if (b.trouble && (!tee || d < club('3w').hi + 12)) continue; const x = Math.abs(b.mu - d); if (x < e) { e = x; best = b; } }
  return d < 62 ? club('58') : best;
}
function learn(id, dist, brg, w, c) { // drift each club toward what you really do, on a normal day
  const b = club(id); if (!b) return;
  const d = dist / (airX(c) * windX(c, brg));
  if (d < b.mu * .82 || d > b.mu * 1.25) return;   // chunks, layups and wrong picks don't count
  const was = b.mu; b.mu = (b.mu * b.k + d * w) / (b.k + w); b.k = Math.min(40, b.k + w); b.n += w; b.lo += b.mu - was; b.hi += b.mu - was;
  b.lo += (Math.min(b.lo, d) - b.lo) * .3 * w; b.hi += (Math.max(b.hi, d) - b.hi) * .3 * w;
}

function learnRound(list) { // every full shot in a round, read together. If the whole bag comes up short, the whole bag moves
  const z = list.map(o => ({ ...o, b: club(o.id) })).filter(o => o.b && o.b.mu > 60 && o.d > o.b.mu * .68 && o.d < o.b.mu * 1.3).map(o => ({ ...o, y: Math.log(o.d / o.b.mu) })).sort((a, b) => a.y - b.y); if (!z.length) return 0;
  const n = sum(z.map(o => o.w)); let run = 0; const mid = z.find(o => (run += o.w) >= n / 2).y; let f = 0; // the middle shot, so one thin one can't move it
  if (n >= 4) { const B = S.bagv ?? .0025, R = .0088 / n + .0002, K = B / (B + R); f = clamp(K * mid, -.08, .08); S.bagv = B * (1 - K) + .0002; S.bag.forEach(b => { const by = b.mu * (Math.exp(f) - 1); b.mu += by; b.lo += by; b.hi += by; }); }
  z.forEach(o => { const b = o.b, d = b.mu * Math.exp(clamp(o.y - f, -.12, .12)), was = b.mu; b.mu = (b.mu * b.k + d * o.w) / (b.k + o.w); b.k = Math.min(40, b.k + o.w); b.n += o.w; b.lo += b.mu - was; b.hi += b.mu - was; b.lo += (Math.min(b.lo, d) - b.lo) * .3 * o.w; b.hi += (Math.max(b.hi, d) - b.hi) * .3 * o.w; }); return f;
}

/* ---------- hole geometry and the one yardage ---------- */
function geom(c, n) { // map data, plus anything you mapped or fixed yourself
  const own = (S.maps[c.id] || {})[n], h = c.holes.find(x => x.n === n);
  if (own && own.tee && own.green) {
    const g = own.green, ring = [...Array(18)].map((_, i) => [g[0] + 11 * Math.cos(i / 9 * Math.PI), g[1] + 13 * Math.sin(i / 9 * Math.PI)]);
    return { n, par: own.par, hcp: (h && h.hcp) || (c.hcps || [])[n - 1] || 0, line: [own.tee, ...(own.mid || []), g], green: ring, hz: [], own: true };
  }
  if (!h || (S.redo || {})[c.id + ':' + n]) return null; // redo: you said you'd rather map this one yourself
  if (!h.P) { h.P = { n, par: h.par, hcp: h.hcp, line: pts(h.line), green: h.g === undefined ? [] : unroll(c.sh[h.g]), hz: h.z.map(i => ({ w: c.sh[i][0] % 3 === 1, p: unroll(c.sh[i]), dry: c.isl && c.isl[i] ? unroll([0, ...c.isl[i]]) : null })) }; if (!h.P.green.length) { const g = h.P.line.at(-1); h.P.green = [...Array(14)].map((_, i) => [g[0] + 11 * Math.cos(i / 7 * Math.PI), g[1] + 12 * Math.sin(i / 7 * Math.PI)]); } if (!inside(mid(h.P.green), h.P.green)) h.P.green.c = heart(h.P.green); h.P.line[h.P.line.length - 1] = mid(h.P.green); const t = (S.tees || {})[c.id + ':' + n]; if (t) h.P.line[0] = t.slice(); }
  return h.P;
}
function mappedTee(c) { // whichever set of tees the map's hole lines agree with best
  if (c.mt === undefined) { const raw = c.holes.map(h => [h.n, lineYds(pts(h.line))]), off = t => { const d = raw.filter(([n]) => t.y[n - 1]).map(([n, L]) => Math.abs(t.y[n - 1] - L)).sort((a, b) => a - b); return d.length ? d[d.length >> 1] : 1e9; }; c.mt = c.tees.length && raw.length ? c.tees.reduce((a, b) => off(b) < off(a) ? b : a) : null; }
  return c.mt;
}
function yardage(c, n, teeId) { // blend when map and card agree; ask when they don't
  const g = geom(c, n), t = c.tees.find(x => x.id === teeId), card = t && t.y[n - 1], fix = (S.fix[c.id] || {})[n]; if (!g) return card ? { map: 0, card, base: card, flag: false, how: 'card' } : null; // no map yet, but the scorecard is known
  const map = lineYds(g.line);
  const out = { map: Math.round(map), card: card || 0, flag: false, how: 'map' };
  if (!card || (g.own && Math.abs(card - map) > 60)) { out.base = map; return out; } if (g.own) { out.base = card; out.how = 'card'; return out; } // you stood on that tee, so the scorecard's number fits it
  const from = mappedTee(c), drawn = from ? from.y[n - 1] : card;   // the tees the map was drawn from
  if (fix === 'map') { out.base = map; return out; }
  if (Math.abs(card - map) <= 10) { out.base = card * .6 + map * .4; out.how = 'blend'; return out; }
  out.base = card; out.how = 'card'; out.flag = !!drawn && Math.abs(drawn - map) > 20 && fix !== 'card' && !teeSpot(c, n, teeId);   // a tee checked on the photo, or placed by you, settles it
  return out;
}
const holeLen = (c, n, teeId) => { const y = yardage(c, n, teeId); return y ? y.how === 'map' ? y.map : y.card : 0; }; // the hole's one fixed length: what the scorecard prints for your tees
const TEES = { black: '#0b0d0e', blue: '#5b9bf0', white: '#ffffff', yellow: '#f4d64e', gold: '#dba63a', red: '#f0635a', green: '#58b878', silver: '#c2c9cc', orange: '#f39a4a', grey: '#98a1a4', copper: '#cf8455', bronze: '#b98a5a', purple: '#a883e0' };
const teeInk = id => { const k = id.split('-').filter(x => TEES[x]); return k.map(x => TEES[x]); }, teeDot = id => { const k = teeInk(id); return k.length ? `<i class="td" style="background:${k[1] ? `linear-gradient(115deg,${k[0]} 50%,${k[1]} 50%)` : k[0]}"></i>` : ''; };
const parOf = (c, n) => { const g = geom(c, n), h = c.holes.find(x => x.n === n); return g ? g.par : (c.pars || [])[n - 1] || (h ? h.par : 0); };
const teeName = (c, id) => (c.tees.find(t => t.id === id) || {}).name;
function teeSpot(c, n, teeId) { // where this tee box really is: where you put it, or where the photo shows it
  const mine = ((S.spots || {})[c.id + ':' + n] || {})[teeId], h = c.holes.find(x => x.n === n); return mine || (h && h.tp && h.tp[teeId]) || null;
}
function playLine(c, n, teeId) {
  const L = slideTee(c, n, teeId), p = L && !geom(c, n).own && teeSpot(c, n, teeId); if (!p) return L; L[0] = p.slice();
  while (L.length > 2 && (L[1][0] - p[0]) * (L[2][0] - L[1][0]) + (L[1][1] - p[1]) * (L[2][1] - L[1][1]) < 0) L.splice(1, 1); return L;   // a bend that is now behind the tee
}
function slideTee(c, n, teeId) { // slide the tee along the hole so it matches the tees you picked
  const g = geom(c, n), y = yardage(c, n, teeId); if (!g) return null;
  let L = g.line.map(p => p.slice()), diff = (y.base - lineYds(L)) / YD; if (y.how === 'map' || g.own) return L;
  if (diff > 0) { const [a, b] = L, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; L[0] = [a[0] - (b[0] - a[0]) / len * diff, a[1] - (b[1] - a[1]) / len * diff]; return L; }
  let go = Math.min(-diff, lineYds(L) / YD * .7);   // forward tees: walk up the hole, past its first bend if need be
  while (go > 0) { const [a, b] = L, len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (go < len || L.length < 3) { const k = Math.min(.95, go / (len || 1)); L[0] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; break; } go -= len; L.shift(); }
  return L;
}
function greenEdges(from, g) { // front, centre and back along your line in
  const c = mid(g), dx = c[0] - from[0], dy = c[1] - from[1], t = [];
  g.forEach((p, i) => { const q = g[(i + 1) % g.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (!den) return; const s = ((p[0] - from[0]) * ey - (p[1] - from[1]) * ex) / den, u = ((p[0] - from[0]) * dy - (p[1] - from[1]) * dx) / den; if (u >= 0 && u <= 1 && s > 0) t.push(s); });
  const d = yds(from, c); return { c, center: d, front: t.length > 1 ? d * Math.min(...t) : Math.max(0, d - 12), back: t.length ? d * Math.max(...t) : d + 12 };
}
const heart = g => { // on a green shaped like a boomerang the middle is off the green, so take the roomiest spot near it
  const m = [avg(g.map(q => q[0])), avg(g.map(q => q[1]))], X = g.map(q => q[0]), Y = g.map(q => q[1]); let best = m, e = -1e9;
  for (let x = Math.min(...X); x < Math.max(...X); x++) for (let y = Math.min(...Y); y < Math.max(...Y); y++) { const p = [x, y]; if (!inside(p, g)) continue; const s = Math.min(6, ...g.map(q => Math.hypot(q[0] - x, q[1] - y))) - .5 * Math.hypot(x - m[0], y - m[1]); if (s > e) { e = s; best = p; } } return best;
};
const inside = (p, g) => { let r = false; g.forEach((a, i) => { const b = g[(i + 1) % g.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; }); return r; };
const onG = (g, p) => inside(p, g.green) || g.green.some(q => yds(p, q) < (g.own ? 5 : 2)); // on the green, allowing for GPS being a step off
const rests = (g, p) => onG(g, p) || yds(p, mid(g.green)) < 14; // close enough that the next one is as good as a putt
function along(L, p) { // distance down the hole and how far off line (+ is right)
  let best = { d: 1e9 }, run = 0;
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], b = L[i], vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy, t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2, 0, 1), q = [a[0] + vx * t, a[1] + vy * t], d = yds(p, q);
    if (d < best.d) best = { d, run: run + Math.sqrt(l2) * t * YD, side: Math.sign((p[0] - a[0]) * vy - (p[1] - a[1]) * vx) * d, seg: i };
    run += Math.sqrt(l2) * YD;
  }
  return best;
}
function usualMiss() { // which way your tee shots miss, once that is proven, or 0
  const o = habits().proven.find(o => o.id === 'side'); return o ? (o.k === 'R' ? 1 : -1) : 0;
}
function tip(c, n, teeId) {
  const g = geom(c, n), L = playLine(c, n, teeId); if (!g) return 'Not mapped yet. Play it once and Good Lies will draw it.';
  const total = lineYds(L), out = [], near = [], fair = [];
  const word = s => s > 0 ? 'right' : 'left';
  g.hz.forEach(z => { const a = along(L, mid(z.p)), e = Math.min(...z.p.map(p => along(L, p).d)); if (e > 32 || a.run < 60) return; if (z.w) { const r = z.p.map(p => along(L, p)).filter(x => x.d < 45).map(x => x.run); out.push(`Water ${a.d < 9 ? 'across the hole' : word(a.side)} from ${Math.round(Math.min(...r) / 5) * 5} to ${Math.round(Math.max(...r) / 5) * 5}.`); } else (a.run > total - 38 ? near : fair).push(a); });
  if (L.length > 2) { const t = ((bearing(L.at(-2), L.at(-1)) - bearing(L[0], L[1]) + 540) % 360) - 180; if (Math.abs(t) > 14) out.unshift(`Bends ${word(t)} at about ${Math.round(yds(L[0], L[1]) / 5) * 5}.`); }
  if (fair.length) out.push(`Fairway sand ${[...new Set(fair.map(a => word(a.side)))].join(' and ')} at ${[...new Set(fair.map(a => Math.round(a.run / 5) * 5))].sort((a, b) => a - b).slice(0, 2).join(' and ')}.`);
  if (near.length) out.push(`Green is guarded ${[...new Set(near.map(a => word(a.side)))].sort().join(' and ')}.`);
  if (g.par > 3) { const w = club('3w').mu, left = total - w; if (left > 40) out.push(`A 3 wood leaves about ${Math.round(left / 5) * 5}.`); }
  const m = usualMiss(); if (m && g.hz.some(z => z.w && Math.sign(along(L, mid(z.p)).side) === m && along(L, mid(z.p)).d < 45)) out.push(`Your usual miss goes ${word(m)} and so does the water. Start it down the ${word(-m)}.`);
  return out.join(' ') || 'Nothing in the way. Center of the green is a good answer.';
}

/* ---------- strokes gained ----------
   Average strokes to finish from each spot: Broadie, Assessing Golfer Performance on the PGA TOUR, table B.1 (2003 to 2010).
   Putting averages: Broadie, Every Shot Counts. */
const TB = (() => {
  const D = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340, 360, 380, 400, 420, 440, 460, 480, 500, 520, 540, 560, 580, 600], z = (v, d = D) => v.map((x, i) => [d[i], x]);
  return {
    tee: z([2.92, 2.99, 2.97, 2.99, 3.05, 3.12, 3.17, 3.25, 3.45, 3.65, 3.71, 3.79, 3.86, 3.92, 3.96, 3.99, 4.02, 4.08, 4.17, 4.28, 4.41, 4.54, 4.65, 4.74, 4.79, 4.82], D.slice(9)),
    fw: z([2.18, 2.4, 2.52, 2.6, 2.66, 2.7, 2.72, 2.75, 2.77, 2.8, 2.85, 2.91, 2.98, 3.08, 3.19, 3.32, 3.45, 3.58, 3.69, 3.78, 3.84, 3.88, 3.95, 4.03, 4.11, 4.19, 4.27, 4.34, 4.42, 4.5, 4.58, 4.66, 4.74, 4.82, 4.89]),
    rough: z([2.34, 2.59, 2.7, 2.78, 2.87, 2.91, 2.93, 2.96, 2.99, 3.02, 3.08, 3.15, 3.23, 3.31, 3.42, 3.53, 3.64, 3.74, 3.83, 3.9, 3.95, 4.02, 4.11, 4.21, 4.3, 4.4, 4.49, 4.58, 4.68, 4.77, 4.87, 4.96, 5.06, 5.15, 5.25]),
    sand: z([2.43, 2.53, 2.66, 2.82, 2.92, 3.15, 3.21, 3.24, 3.24, 3.23, 3.21, 3.22, 3.28, 3.4, 3.55, 3.7, 3.84, 3.93, 4, 4.04, 4.12, 4.26, 4.41, 4.55, 4.69, 4.83, 4.97, 5.11, 5.25, 5.4, 5.54, 5.68, 5.82, 5.96, 6.1]),
    trees: z([3.45, 3.51, 3.57, 3.71, 3.79, 3.83, 3.84, 3.84, 3.82, 3.8, 3.78, 3.8, 3.81, 3.82, 3.87, 3.92, 3.97, 4.03, 4.1, 4.2, 4.31, 4.44, 4.56, 4.66, 4.75, 4.84, 4.94, 5.03, 5.13, 5.22, 5.32, 5.41, 5.51, 5.6, 5.7]),
    green: z([1, 1.04, 1.13, 1.23, 1.34, 1.42, 1.5, 1.56, 1.61, 1.78, 1.87, 1.98, 2.06, 2.14, 2.21, 2.4], [1, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 40, 50, 60, 90])
  };
})();
const ex = (k, d) => { const t = TB[k]; if (d <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (d <= t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i]; return x + (y - x) * (d - a) / (b - a); } return t.at(-1)[1]; };
function sgHole(h) {
  const E = ex('tee', h.len), P = h.putts ? ex('green', h.fp) : 0, putt = h.putts ? P - h.putts : 0, long = h.par > 3, pen = h.pen || 0, rt = (h.re || []).filter(x => !x.free).length, tp = h.sh ? Math.min(pen, rt + (h.sh[1] && ['water', 'lost', 'ob'].includes(h.sh[1].r) ? 1 : 0)) : pen;
  const lie = h.tee === 'F' ? 'fw' : h.lie === 'sand' || h.lie === 'trees' ? h.lie : h.lie === 'brush' ? 'trees' : 'rough', tee = long ? E - ex(lie, Math.max(20, h.len - (h.td || 225))) - 1 - tp - rt : 0;
  const mids = h.score - h.putts - pen - rt - (long ? 1 : 0), ns = h.score - h.putts <= h.par - 2 ? 0 : Math.max(mids > 0 ? 1 : 0, mids - (h.par === 5 ? 2 : 1));
  const shrt = ns ? 2.55 - P - ns : 0;
  return { tee, app: E - h.score - tee - shrt - putt, short: shrt, putt };
}
const helpBtn = t => `<button class="rb" id="hp" aria-label="${t}">${ico.help}</button>`;
const CATS = [['tee', 'Off the tee'], ['app', 'Approach'], ['short', 'Short game'], ['putt', 'Putting']];
/* A typical golfer at each handicap against tour, per 18 holes. Totals, fairways and driving distance: Shot Scope averages.
   The split between long game, short game and putting: Broadie 2008, table 4. The two are combined, so it is an estimate. */
const TYPS = { 0: [-1.2, -2.7, -.6, -.8], 5: [-2.3, -4.7, -2, -1.8], 10: [-3.5, -6.6, -3.3, -2.4], 15: [-4.7, -8.4, -4.6, -3.1], 20: [-5.9, -10, -6, -4], 36: [-9.5, -16, -10, -7] };
const BENCH = { fir: { 0: 50, 5: 51, 10: 48, 15: 47, 20: 45, 36: 40 }, gir: { 0: 59, 5: 41, 10: 32, 15: 23, 20: 19, 36: 9 }, ud: { 0: 53, 5: 47, 10: 39, 15: 34, 20: 31, 36: 22 }, putts: { 0: 29.9, 5: 30.3, 10: 31.2, 15: 32.3, 20: 33.4, 36: 36 }, p3: { 0: .8, 5: 1.5, 10: 2.4, 15: 3.5, 20: 4.6, 36: 7 }, over: { 0: 2.4, 5: 8, 10: 13, 15: 18, 20: 23.2, 36: 39 } };
const atHcp = (t, h) => { const k = Object.keys(t).map(Number).sort((a, b) => a - b); for (let i = 1; i < k.length; i++) if (h <= k[i]) { const a = k[i - 1], b = k[i], q = (h - a) / (b - a), x = t[a], y = t[b]; return Array.isArray(x) ? x.map((v, j) => v + (y[j] - v) * q) : x + (y - x) * q; } return t[k.at(-1)]; };
const bench = k => atHcp(BENCH[k], S.me.hcp);
function typ() { const v = S.me.vs === 'tour' ? [0, 0, 0, 0] : atHcp(TYPS, S.me.hcp); return { tee: v[0], app: v[1], short: v[2], putt: v[3] }; }
function sgOf(holes) { // average per 18 over any set of holes, against whoever you chose
  const hs = holes.filter(h => h.score && !h.odd && !h.thin), o = { tee: 0, app: 0, short: 0, putt: 0 }, t = typ(); hs.forEach(h => { const s = sgHole(h); for (const k in o) o[k] += s[k]; }); const n = hs.length, few = n < 9; /* a handful of holes is shown as it was, never blown up to 18 */ for (const k in o) o[k] = few ? o[k] - t[k] * n / 18 : o[k] * 18 / n - t[k]; return o;
}
const sgRound = r => sgOf(r.holes);
const rScore = r => sum(r.holes.map(h => h.score || 0)), rPar = r => sum(r.holes.filter(h => h.score).map(h => h.par));
const saltOf = r => { const c = r.c, x = Math.max(0, 50 - c.t) * .06 + Math.max(0, c.w - 11) * .2; return x >= .6 ? { x, why: [c.t < 46 ? 'cold' : '', c.w > 13 ? 'windy' : ''].filter(Boolean).join(' and ') || 'rough weather' } : null; };

/* ---------- a made-up season so the app opens in use ---------- */
function seed() {
  let a = 20261225; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), exp = m => -m * Math.log(1 - rnd() * .97);
  S = { v: 1, me: { name: 'Sample golfer', hcp: 10, hset: '2025-08-16', tee: 'white', vs: 'hcp' }, couch: 'auto', cond: { t: 46, w: 9, d: 305, h: 52, live: false }, bag: JSON.parse(JSON.stringify(BAG)), rounds: [], sessions: [], free: [], maps: {}, fix: {}, active: null, warm: null, sample: true }; if (S.cond.live !== !window.claude) S.cond.live = !window.claude;
  const near = COURSES.filter(c => c.area === 'boise'), late = c => /^(quail|falcon|timber)/.test(c.id), full = near.filter(c => c.full && c.tees.length && !late(c)), oth = near.filter(c => c.full);
  const dates = ['2025-08-16', '2025-09-20', '2025-10-11', '2026-03-14', '2026-03-29', '2026-04-11', '2026-04-25', '2026-05-09', '2026-05-23', '2026-06-06', '2026-06-20', '2026-07-03', '2026-07-18', '2026-08-01', '2026-08-15', '2026-08-29', '2026-09-12', '2026-09-26', '2026-10-10', '2026-10-24', '2026-11-07', '2026-11-21', '2026-12-05', '2026-12-19'];
  const T = [50, 50, 52, 62, 71, 80, 92, 89, 79, 66, 50, 40];
  const one = (c, date, kind) => {
    const m = +date.slice(5, 7) - 1, cond = kind === 'range' ? { t: 75, w: 0, h: 30, d: 0 } : { t: Math.round(T[m] + g() * 6), w: Math.round(clamp(6 + exp(5), 1, 24)), d: Math.round(rnd() * 360), h: 40 }, drv = date < '2026-11-01', teeId = late(c) ? 'map' : (c.tees.find(t => t.id === 'white') || c.tees[Math.min(2, c.tees.length - 1)] || { id: 'map' }).id; // cards that came later stay out, so the season never changes
    const holes = c.holes.slice(0, 18).map(h => {
      const y = yardage(c, h.n, teeId), len = holeLen(c, h.n, teeId) || 380, par = h.par; let pen = 0, tee = '-', lie = 'fw', td = 0, ap = len, lay = 0;
      if (par > 3) { td = Math.round(Math.min(len - 55, (drv ? 246 : 234) + g() * (drv ? 20 : 13) - Math.max(0, 60 - cond.t) * .25)); const x = rnd(); tee = drv ? (x < .37 ? 'F' : x < .83 ? 'R' : 'L') : (x < .6 ? 'F' : x < .86 ? 'R' : 'L'); if (tee !== 'F') { const q = rnd(); if (q < (drv ? .17 : .04)) { pen = 1; lie = rnd() < .5 ? 'water' : 'lost'; } else lie = q < .34 ? 'trees' : q < .46 ? 'sand' : 'rough'; } ap = len - td; if (par === 5 && ap > 215) { lay = 1; ap = Math.round(clamp(ap - 205 + g() * 12, 40, 200)); } }
      const gir = rnd() < clamp(1 / (1 + Math.exp((ap - 142) / 50)) + (ap < 100 ? -.06 : 0) - (!lay && (tee === 'R' || tee === 'L') ? (lie === 'trees' ? .2 : .08) : 0) - pen * .08 - Math.max(0, cond.w - 10) * .008, .06, .8);
      const ns = gir ? 0 : rnd() < .77 ? 1 : 2, fp = Math.round(gir ? clamp(5 + exp(19 + ap * .05), 4, 70) : clamp(3 + exp(9), 2, 40)), x = rnd(), p1 = fp < 4 ? .93 : clamp(1.75 / Math.pow(fp, .78) - .06, .03, .9), p3 = fp > 22 ? .17 + (fp - 22) * .008 : .035, putts = x < p1 ? 1 : x > 1 - p3 ? 3 : 2;
      return { n: h.n, par, len, score: (par > 3 ? 1 : 0) + lay + 1 + ns + pen + putts, putts, fp, tee, lie, tc: par > 3 ? (drv ? 'dr' : '3w') : '', td, ap: Math.round(ap), pen, note: '' };
    });
    S.rounds.push({ id: 'r' + S.rounds.length, cid: c.id, date, kind, tee: teeId, c: cond, holes });
  };
  dates.forEach((d, i) => one(i % 4 === 3 ? oth[(i * 5) % oth.length] : full[i % full.length], d, 'course'));
  [['2026-02-15', 0], ['2026-03-08', 3], ['2026-12-13', 0]].forEach(([d, i]) => { one(full[i], d, 'range'); const r = S.rounds.at(-1); r.holes[0].note = 'Started it left, let it fall.'; r.holes[6].note = 'Rushed it.'; if (i) r.holes[10].note = 'Pushed it right again.'; }); S.rounds.at(-1).holes[10].note = 'Pushed it right again.';
  const notes = [['gate', 'Two felt great. Rest leaked right when I got quick.'], ['towel', 'Clean strike once I stopped trying to lift it.'], ['ladder', '70 is dialed. 90 with the 54 comes up short.'], ['mix', 'Harder than ten in a row, which is the point.'], ['nine', 'Good rhythm today.'], ['flight', 'Hold the finish and it stays down.'], ['fair', '3 wood won 4 to 1. Driver sliced twice.'], ['clock', 'Missed three from the low side.'], ['spot', 'Landing it close. A couple were chunked.'], ['lag', 'Great from 20. From 40 I leave them short.'], ['gate', 'Better tempo, still a little push.'], ['towel', 'Hit the towel twice when I got tired.'], ['fair', 'Solid contact with the 3 wood.'], ['ladder', '50 and 70 were easy.'], ['mix', 'Lost focus on the long irons.'], ['nine', 'Pure most of the way through.'], ['flight', 'One thin, rest came out low.'], ['clock', 'Missed two short putts when I rushed.'], ['lag', 'Speed was good.'], ['spot', 'Clean.'], ['gate', 'Straight when I breathe first. Leaks right when I don’t.']];
  ['2026-02-21', '2026-03-22', '2026-05-16', '2026-08-08', '2026-10-31', '2026-11-28', '2026-12-12'].forEach((d, i) => S.sessions.push({ id: 's' + i, date: d, drills: [0, 1, 2].map(j => { const [id, t] = notes[(i * 3 + j) % notes.length], n = 10, r = Math.round(n * (.42 - i * .035) + rnd() * 2), l = Math.round(rnd() * 2); return { id, rate: 1 + Math.floor(rnd() * 2), note: t, hits: { l, r, c: n - l - r } }; }) }));
  [['2026-11-14', '7i', 34, 166, 7], ['2026-12-06', '7i', 41, 169, 6], ['2026-12-06', '3w', 22, 236, 13], ['2026-12-20', '54', 30, 84, 6]].forEach(([d, c, n, m, sd], i) => S.free.push({ id: 'f' + i, date: d, shots: [...Array(n)].map((_, j) => { const x = rnd(), bad = x < .16; return { c, d: Math.round(m + g() * sd - (bad ? 14 + rnd() * 16 : 0)), k: bad ? (rnd() < .6 ? 'fat' : 'thin') : x < .8 ? 'pure' : x < .9 ? 'low' : 'high', s: rnd() < .55 ? 'c' : rnd() < .72 ? 'r' : 'l', note: j === 5 ? ['Better when I finish tall.', 'Chunked two when I rushed.', 'Swinging at eighty percent went just as far.', 'Distance is there, but it comes out low when I lean.'][i] : '' }; }) }));
  seedShots(); save();
}
function seedShots() { // where the sample golfer's shots finished, worked back from the same scores. It never changes the scores themselves
  S.rounds.forEach((r, ri) => {
    let z = 4801 + ri * 977; const u = () => (z = z * 16807 % 2147483647) / 2147483647, c = course(r.cid), n = {}; r.holes.forEach(h => {
      const g = geom(c, h.n), L = g && playLine(c, h.n, r.tee); if (!g || !h.score) return; const G = mid(g.green), spot = (d, s) => { let p = L[0], k = d / YD; for (let i = 1; i < L.length; i++) { const v = [L[i][0] - p[0], L[i][1] - p[1]], l = Math.hypot(...v) || 1; if (k <= l || i === L.length - 1) { const q = k / l; return [p[0] + v[0] * q + v[1] / l * s / YD, p[1] + v[1] * q - v[0] / l * s / YD]; } k -= l; p = L[i]; } }, total = lineYds(L), sh = [{ p: L[0].slice() }], gir = h.score - h.putts <= h.par - 2, round1 = p => p.map(v => Math.round(v * 10) / 10);
      const add = (p, club, a, x = {}) => { const f = sh.at(-1).p; sh.push({ p: round1(p), club, ...(a ? { a: round1(a) } : {}), ...(u() < .25 ? { q: 1 } : {}), x: Math.round(carryX(f, p, { ...r.c, el: c.el }) * 1000) / 1000, ...x }); n[club] = (n[club] || 0) + 1; };
      if (h.par > 3) add(spot(Math.min(h.td, total - 40), h.tee === 'F' ? (u() - .5) * 26 : (h.tee === 'R' ? 1 : -1) * (24 + u() * 22)), h.tc || '3w', spot(Math.min(232, total - 60), 0), ['sand', 'trees', 'water', 'lost'].includes(h.lie) ? { r: h.lie, side: h.tee === 'L' ? 'L' : 'R' } : {});
      const left = h.score - h.putts - (h.pen || 0) - (h.par > 3 ? 1 : 0), short = gir ? 0 : Math.max(1, left - 1 - (h.par === 5 && total - h.td > 215 ? 1 : 0)); if (left - 1 - short > 0) { const p = spot(total - h.ap, (u() - .5) * 24); add(p, pickClub(yds(sh.at(-1).p, p)).id, p); }
      const f = sh.at(-1).p, e = greenEdges(f, g.green), b = Math.atan2(G[0] - f[0], G[1] - f[1]), off = (d, s) => [f[0] + Math.sin(b) * d / YD + Math.cos(b) * s / YD, f[1] + Math.cos(b) * d / YD - Math.sin(b) * s / YD], on = k => { let w = Math.max(1, k / 3) / YD, t = u() * 6.28; for (;;) { const p = [G[0] + Math.cos(t) * w, G[1] + Math.sin(t) * w]; if (inside(p, g.green) || w < 1) return p; w *= .8; } }, v = u(), miss = v < .68 ? off(e.front - 4 - u() * 16, (u() - .4) * 20) : v < .78 ? off(e.back + 4 + u() * 8, (u() - .5) * 14) : off(e.center - 3 + u() * 6, (u() < .7 ? 1 : -1) * (17 + u() * 12));
      add(gir ? on(h.fp) : miss, pickClub(yds(f, G)).id, G); for (let i = 1; i <= short; i++) add(i === short ? on(h.fp) : off(e.front - 1 - u() * 3, (u() - .5) * 8), '58'); h.sh = sh;
    }); S.bag.forEach(b => b.n += n[b.id] || 0);
  });
}
function blank() { S = { v: 1, me: { name: '', hcp: 10, tee: 'white', vs: 'hcp' }, couch: 'auto', cond: { t: 72, w: 4, d: 305, h: 35, live: !window.claude }, bag: JSON.parse(JSON.stringify(BAG)), rounds: [], sessions: [], free: [], maps: {}, fix: {}, active: null, warm: null }; }
const KEEP = 120; // days a deleted round can still be brought back
function trimRound() { // a nine that was started as eighteen gives the empty back nine back
  const a = S.active, c = course(a.cid), n = c && nHoles(c); if (!c || c.full || a.holes.length <= n || a.kind === 'range' || a.holes.slice(n).some(h => h.fin || h.shots.length > 1)) return; a.holes.length = n; a.i = Math.min(a.i, n - 1); if (a.now >= n) a.now = n - 1;
}
function tidy() { S.cond.live = !window.claude; S.rate = S.rate || {}; if (S.me.pic && !/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(S.me.pic)) delete S.me.pic; S.spots = S.spots || {}; S.nh = S.nh || {}; S.redo = S.redo || {}; S.own = cleanOwn(S.own); withOwn(); if (S.active) trimRound(); if (S.active) S.active.holes.forEach(h => { if (h.tr) { if (h.shots[1] && !h.shots[1].r) { h.shots[1].r = h.tr.k; h.shots[1].side = h.tr.side; } delete h.tr; } }); S.free = S.free || []; S.trash = (S.trash || []).filter(x => Date.now() - x.at < KEEP * 864e5); S.said = S.said || {}; S.words = S.words || {}; S.fixes = S.fixes || {}; S.seen = S.seen || {}; if (S.couch === true) S.couch = 'auto'; S.rounds = S.rounds.filter(r => !(/^r\d{1,2}$/.test(r.id) && r.holes.some(h => h.par < 0))); S.rounds.forEach(r => r.holes.forEach(h => h.par = Math.abs(h.par))); S.sessions.forEach(x => x.drills.forEach(d => d.rate = clamp(d.rate || 0, 0, 2))); }

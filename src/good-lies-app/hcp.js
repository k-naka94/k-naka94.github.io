// Good Lies handicap: you set it once, then your own rounds move it
/* World Handicap System, Rules of Handicapping 2024 (USGA and The R&A): 3.1 the most a hole can count for, 3.2 holes you didn't play, 5.1 what a round was worth, 5.2 how many rounds count,
   5.7 and 5.8 limits on how fast it can rise, 5.9 exceptional rounds, 6.1 strokes for the course and tees.
   Two parts can't be done on one phone. The playing conditions adjustment needs everyone's scores from that day, so it stays at 0. The formula for holes you didn't play isn't published,
   so this uses .52 × handicap + 1.2 for nine holes, which lands on the USGA's own worked example (14.0 with a 7.2 nine makes 15.7). */
const tenth = x => Math.floor(x * 10 + .5 + 1e-9) / 10;
const howMany = n => n < 3 ? null : n === 3 ? [1, -2] : n === 4 ? [1, -1] : n === 5 ? [1, 0] : n === 6 ? [2, -1] : [n < 9 ? 2 : n < 12 ? 3 : n < 15 ? 4 : n < 17 ? 5 : n < 19 ? 6 : n < 20 ? 7 : 8, 0]; // rule 5.2
const rateKey = r => r.cid + ':' + r.tee, rated = r => (S.rate || {})[rateKey(r)] || (course(r.cid).tees.find(t => t.id === r.tee) || {}).r || null; // yours first, then the one on file
const blank9 = h => .52 * h + 1.2, showH = h => h < 0 ? '+' + (-h).toFixed(1) : h.toFixed(1), anH = h => /^(8|11|18)/.test(String(h)) ? 'an' : 'a';
function strokesFor(r, ch) { // how many strokes you get on each hole you played, hardest first
  const c = course(r.cid), n = r.holes.length, base = n === 9 ? 9 : 18, own = r.holes.map(h => (c.holes.find(x => x.n === h.n) || {}).hcp), all = own.every(x => x > 0);
  const hard = r.holes.map((h, i) => all ? own[i] : -h.len / ({ 3: 165, 4: 380, 5: 510 }[h.par] || 380)), order = hard.map((v, i) => i).sort((a, b) => hard[a] - hard[b]), rank = []; order.forEach((i, k) => rank[i] = all && n !== 9 ? own[i] : (k + 1) * base / n);
  return rank.map(k => ch >= 0 ? Math.floor(ch / base) + (k <= ch % base ? 1 : 0) : k > base + ch ? -1 : 0);
}
function worth(r, hi) { // the round's score differential against a handicap of hi
  const n = r.holes.length, R = rated(r); if (n < 9) return { no: 'short' }; if (!R) return { no: 'rating' };
  const c = course(r.cid), par = rPar(r), nine = n === 9, whole = n === 18 ? par : c.holes.length === 18 ? sum(c.holes.map(h => h.par)) : Math.round(par * 18 / n), cr = R[0] < 45 ? R[0] * 2 : R[0], mine = cr * par / whole;
  const ch = Math.round(nine ? tenth(hi / 2) * R[1] / 113 + mine - par : hi * R[1] / 113 + cr - whole), st = strokesFor(r, ch), score = sum(r.holes.map((h, i) => Math.min(h.score, h.par + (ch > 54 && st[i] > 3 ? 5 : 2 + st[i]))));
  return { raw: 113 / R[1] * (score - mine) + (n < 18 ? blank9(hi) * (18 - n) / 9 : 0), score, n };
}
function handicap() { // every round that counts, oldest first, and where your number stood after each
  const rec = [], pts = [], skip = []; let hi = null;
  S.rounds.filter(r => r.kind === 'course').map((r, i) => [r, i]).sort((a, b) => a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1]).forEach(([r]) => {
    const w = worth(r, hi ?? S.me.hcp); if (w.no) return skip.push({ r, why: w.no });
    rec.push({ r, d: tenth(w.raw), adj: 0, score: w.score }); const L = rec.slice(-20), gap = hi === null ? 0 : hi - w.raw, cut = gap >= 10 ? 2 : gap >= 7 ? 1 : 0; if (cut) L.forEach(x => x.adj -= cut);
    const u = howMany(L.length); if (!u) return; const best = L.slice().sort((a, b) => a.d + a.adj - b.d - b.adj).slice(0, u[0]); let x = tenth(avg(best.map(b => b.d + b.adj)) + u[1]);
    if (L.length === 20) { const y = day(r.date); y.setDate(y.getDate() - 365); const from = iso(y), back = pts.filter(p => p.n === 20 && p.date >= from).map(p => p.v), low = back.length ? Math.min(...back) : null; if (low !== null && x > low + 3) x = tenth(Math.min(low + 5, low + 3 + (x - low - 3) / 2)); }
    hi = Math.min(54, x); pts.push({ date: r.date, v: hi, n: L.length, best });
  });
  return { rec, pts, skip, now: hi, last: rec.slice(-20) };
}
function drift(K) { // which way it is going. The formula reads low until about nine rounds are in, so nothing is called before that
  const p = K.pts, a = p.at(-1); if (!a || a.n < 10) return null; const j = Math.max(p.findIndex(q => q.n > 6), p.length - 6), from = p[j], by = tenth(a.v - from.v), way = by <= -.5 ? -1 : by >= .5 ? 1 : 0; return { by, way, from, over: p.length - 1 - j };
}
function practised(T, K) { // the drills or range sessions since then, but only drills for a part of your game that really got better
  const a = T.from.date, z = K.pts.at(-1).date, inIt = d => d > a && d <= z, rs = S.rounds.filter(r => r.kind === 'course'), after = rs.filter(r => inIt(r.date)).flatMap(r => r.holes), before = rs.filter(r => r.date <= a).slice(-8).flatMap(r => r.holes); if (after.length < 27 || before.length < 27) return '';
  const x = sgOf(after), y = sgOf(before), n = {}; S.sessions.filter(s => inIt(s.date)).forEach(s => new Set(s.drills.map(d => d.id)).forEach(id => n[id] = (n[id] || 0) + 1));
  const top = Object.keys(n).map(id => DR.find(d => d.id === id)).filter(d => d && x[d.cat] - y[d.cat] > .3).sort((p, q) => n[q.id] - n[p.id] || (x[q.cat] - y[q.cat]) - (x[p.cat] - y[p.cat])).slice(0, 2);
  if (top.length) return `the ${top.map(d => d.name).join(' and ')} drill${top.length > 1 ? 's are' : ' is'} paying off`;
  const days = new Set([...S.sessions.filter(s => s.drills.length), ...S.free, ...S.rounds.filter(r => r.kind === 'range')].map(s => s.date).filter(inIt)).size; return days > 1 ? `your ${days} range sessions are paying off` : '';
}
function hcpSay(K) { // the short version, in a sentence or two
  const n = K.rec.length, need = 3 - n, T = drift(K), me = S.me.name && S.me.name !== 'Sample golfer' ? ', ' + esc(S.me.name.split(/\s+/)[0]) : '';
  if (need > 0) return `${n ? `${n} of 3 rounds in.` : 'Play three rounds of nine holes or more.'} ${n ? `${need} more and your number shows up here.` : 'Then your number shows up here.'}`;
  if (!T) return `Worked out from ${n} rounds. It moves around a lot at first, so Good Lies waits for ten before calling a direction.`;
  const over = `over your last ${T.over} rounds`, by = Math.abs(T.by).toFixed(1); if (!T.way) return `Your handicap is holding steady ${over}.`;
  if (T.way > 0) return `Your handicap is trending <b style="color:var(--red)">up</b>, ${by} higher ${over}.`;
  const p = practised(T, K); return `Your handicap is trending <b style="color:var(--mint)">down</b>, ${by} lower ${over}. ${p ? `Looks like ${p}! ` : ''}Good work${me}.`;
}
function hcpLine(K, big) { // your number after each round, with the one you set as a dashed line. Down is better
  const P = K.pts.slice(big ? -60 : -24); if (P.length < 2) return ''; const W = big ? 320 : 216, H = big ? 118 : 50, end = big ? 60 : 8, T = drift(K), col = !T || !T.way ? '#c9cfcc' : T.way < 0 ? 'var(--mint)' : 'var(--red)', set = S.me.hcp, v = [...P.map(p => p.v), set], lo = Math.min(...v) - .6, hi = Math.max(...v) + .6, X = i => 6 + i * (W - 6 - end) / (P.length - 1), Y = q => 9 + (hi - q) / (hi - lo) * (H - 18), q = P.map((p, i) => `${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`), e = P.at(-1), close = Math.abs(Y(e.v) - Y(set)) < 15;
  return `<svg viewBox="0 0 ${W} ${H + (big ? 20 : 0)}" class="hl" role="img" aria-label="Your handicap from ${showH(P[0].v)} to ${showH(e.v)}, against ${set} when you set it"><path d="M6 ${Y(set).toFixed(1)}H${W - end}" stroke="#a3aaa7" stroke-opacity=".6" stroke-width="1.500" stroke-dasharray="3 5"/>${close || !big ? '' : `<text x="${W - 52}" y="${(Y(set) + 4).toFixed(1)}" fill="#a3aaa7" style="font:400 13px Inter">set ${set}</text>`}<polyline points="${q.join(' ')}" fill="none" stroke="${col}" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(P.length - 1)}" cy="${Y(e.v).toFixed(1)}" r="4" fill="${col}"/>${big ? `<text x="${W - 52}" y="${(Y(e.v) + 5).toFixed(1)}" fill="#fff" style="font:600 16px InterD">${showH(e.v)}</text><text x="6" y="${H + 15}" fill="#a3aaa7" style="font:400 13px Inter">${day(P[0].date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</text><text x="${W - end}" y="${H + 15}" text-anchor="end" fill="#a3aaa7" style="font:400 13px Inter">${day(e.date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</text>` : ''}</svg>`;
}
function hcpNow(K = handicap(), cls = '') { // the block under the one you set, and the card in Stats
  const T = drift(K), col = T && T.way ? T.way < 0 ? 'var(--mint)' : 'var(--red)' : '#fff', need = K.skip.filter(x => x.why === 'rating').length;
  return `<button class="hn2${cls}" data-hcp="1">${K.now === null ? '' : `<span class="hv"><small>Now</small><b class="num" style="color:${col}">${showH(K.now)}</b></span>`}${hcpLine(K)}<span class="hs2">${hcpSay(K)}${need ? ` <span class="gold">${need === 1 ? '1 round needs' : need + ' rounds need'} a course rating.</span>` : ''}</span>${ico.r}</button>`;
}
function hcpSheet() { // where the number comes from
  const K = handicap(), best = new Set((K.pts.at(-1) || { best: [] }).best), L = K.last.slice().reverse(), row = (r, right, sub, cls = '') => `<button class="row hr${cls}" data-rt="${r.id}"><img src="${pic(course(r.cid))}-t.webp" alt="" loading="lazy"><span><b>${esc(course(r.cid).name)}</b><small>${sub}</small></span>${right}</button>`, u = howMany(L.length);
  const why = x => x.why === 'rating' ? 'Needs a course rating. Tap to add it' : `Only ${x.r.holes.length} ${x.r.holes.length === 1 ? 'hole' : 'holes'}. It takes nine`;
  sheet(`<h3>Your handicap</h3><div class="hb"><span><small>Now</small><b class="num">${K.now === null ? '–' : showH(K.now)}</b></span><span><small>Set${S.me.hset ? ' ' + nice(S.me.hset) : ''}</small><b class="num dim">${S.me.hcp}</b></span></div>${hcpLine(K, 1)}<p style="margin-top:10px">${hcpSay(K)}</p>
  ${L.length ? `<p class="lbl">The rounds behind it</p><p class="dim sm">${u ? `The best ${u[0] === 1 ? 'one' : u[0]} of your last ${L.length} ${u[0] === 1 ? 'counts' : 'count'}, marked in gold${u[1] ? `, less ${-u[1]} while you have so few` : ''}.` : 'Three are needed before there is a number.'} The figure on the right is what that round was worth, allowing for how hard the tees are.</p>${L.map(e => { const on = best.has(e), n = e.r.holes.length; return row(e.r, `<b class="n hd">${showH(tenth(e.d + e.adj))}</b>`, `${nice(e.r.date)}, ${rScore(e.r)}${e.score < rScore(e.r) ? `, counted as ${e.score}` : ''}${n < 18 ? `. ${n} holes, the rest filled in` : ''}`, on ? ' on' : ''); }).join('')}` : ''}
  ${K.skip.length ? `<p class="lbl">Not counted</p>${K.skip.slice().reverse().slice(0, 12).map(x => row(x.r, x.why === 'rating' ? '<span class="tag g">Add</span>' : '', `${nice(x.r.date)}. ${why(x)}`)).join('')}` : ''}
  <details class="grp" style="margin-top:14px"><summary><b>How it’s worked out</b></summary><p class="gp">It follows the World Handicap System, the rules the USGA and The R&A use everywhere. Each round is measured against the course rating and slope for your tees, so an 85 on a hard course can beat an 82 on an easy one. Your best 8 of the last 20 are averaged.</p><p class="gp">One bad hole can’t wreck it. Each hole counts for at most a double bogey plus any strokes you get there. Nine holes or more counts, and the holes you didn’t play are filled in with what your handicap would expect. If you play worse for a while, it can only rise so far in a year.</p><p class="gp">Range play, drills and free mode never count.</p><p class="gp">This is an estimate for you, not an official Handicap Index. Those come through a golf club or your state golf association. It also leaves out the daily conditions adjustment, which needs everyone’s scores from that day.</p></details><button class="btn go" id="hx" style="margin-top:14px">Done</button>`, () => {
    $('#hx').onclick = closeSheet; $$('[data-rt]').forEach(b => b.onclick = () => { const r = S.rounds.find(x => x.id === b.dataset.rt); r.holes.length < 9 ? roundSheet(r.id) : rateSheet(r); });
  });
}
function rateSheet(r) { // the rating and slope for one set of tees, straight off the scorecard
  const c = course(r.cid), had = rated(r), mine = (S.rate || {})[rateKey(r)], nm = teeName(c, r.tee); sheet(`<h3>${esc(c.name)}</h3><p class="dim">${nm ? nm + ' tees. ' : ''}${had ? `Good Lies has ${had[0]} / ${had[1]}${mine ? ', which you entered' : ''}. If your scorecard says something else, fix it here.` : `Good Lies doesn’t have a rating for ${nm ? 'these' : 'this course'} yet. It’s printed on the scorecard, two numbers like 71.2 and 128.`}</p><div class="sels"><label class="sel"><small>Course rating</small><input id="r0" inputmode="decimal" placeholder="71.2" value="${had ? had[0] : ''}"></label><label class="sel"><small>Slope</small><input id="r1" inputmode="numeric" placeholder="128" value="${had ? had[1] : ''}"></label></div><p class="sm" id="re" role="alert" style="color:var(--red);min-height:21px;margin-top:8px"></p><button class="btn go" id="rk">Save</button>${mine ? '<button class="btn" id="ru">Remove mine</button>' : ''}<button class="btn" id="rb">Back</button><button class="ln" id="ro" style="display:block;margin:14px auto 0;min-height:44px">Open this round</button>`, () => {
    $('#rb').onclick = hcpSheet; $('#ro').onclick = () => roundSheet(r.id); if ($('#ru')) $('#ru').onclick = () => { delete S.rate[rateKey(r)]; save(); hcpSheet(); };
    $('#rk').onclick = () => { const a = parseFloat($('#r0').value.replace(',', '.')), b = parseInt($('#r1').value, 10); if (!((a >= 55 && a <= 82) || (a >= 26 && a <= 42))) return $('#re').textContent = 'A course rating is about 60 to 78, or 28 to 40 for a nine-hole course.'; if (!(b >= 55 && b <= 155)) return $('#re').textContent = 'Slope runs from 55 to 155.'; (S.rate = S.rate || {})[rateKey(r)] = [a, b]; save(); hcpSheet(); toast('Saved for every round from those tees.'); };
  });
}

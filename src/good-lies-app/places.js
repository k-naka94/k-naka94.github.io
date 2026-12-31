// Good Lies places: what is close to you, the course list, and clubs with more than one course
const AREAS = [['near', 'Near me'], ['boise', 'Boise'], ['slc', 'Salt Lake City']], areaOf = () => S.me.pick || 'near';
let INDEX = null, here = null, every = false, tooFar = false;
const pic = c => `${window.PHOTOS || 'photos/'}${c.pic || c.id}`, lastSpot = () => here || S.me.spot || null; // where you were last time, to the nearest mile, so the list is in order before GPS answers
const miles = c => { const q = lastSpot(); return q ? Math.round(Math.hypot((q[0] - c.ll[0]) * 69, (q[1] - c.ll[1]) * 69 * Math.cos(q[0] * RAD)) * 10) / 10 : c.mi; };
const away = (c, pre = '', post = '') => lastSpot() ? `${pre}${miles(c)} miles${post}` : ''; // no guess until it knows where you are
const kids = c => COURSES.filter(x => x.of === c.id), family = c => { const r = c.of ? course(c.of) : c; return [r, ...kids(r)]; }, partOf = c => c.part || 'Main course';
const inArea = k => { const near = k === 'near', by = near && !lastSpot() ? S.me.area || 'boise' : k; return COURSES.filter(c => !c.of && ((near && lastSpot()) || c.area === by)).sort((a, b) => miles(a) - miles(b)); };
const areaChips = () => `<div class="seg areas" role="group" aria-label="Area">${AREAS.map(([k, t]) => `<button data-ar="${k}" class="${areaOf() === k ? 'on' : ''}" aria-pressed="${areaOf() === k}">${t}</button>`).join('')}</div>`;
const nearNote = () => areaOf() !== 'near' || lastSpot() ? '' : tooFar ? '<p class="dim sm" style="margin-bottom:6px">You’re a long way from Boise and Salt Lake City, which is all Good Lies covers for now.</p>' : `<button class="btn" id="loc" style="margin:4px 0 8px">${ico.pin}Find the closest to me</button>`;
function wireAreas(then) { $$('[data-ar]').forEach(b => b.onclick = () => { if (areaOf() === b.dataset.ar) return; S.me.pick = b.dataset.ar; if (S.me.pick !== 'near') S.me.area = S.me.pick; every = false; save(); then(); }); if ($('#loc')) $('#loc').onclick = () => locate(true, then); }
async function locate(ask, then) { // the phone apps ask once, the first time you see the list. In a browser it waits for you to tap
  if (here || (S.couch === 'on' && !ask) || !navigator.geolocation) return; let st = 'prompt'; try { st = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) { }
  if (!ask && (phone.classList.contains('open') || H || st === 'denied')) return; if (st !== 'granted' && !ask) { if (!window.NATIVE || S.seen.loc) return; S.seen.loc = 1; save(); }
  navigator.geolocation.getCurrentPosition(p => {
    const q = [p.coords.latitude, p.coords.longitude], was = JSON.stringify(inArea(areaOf()).slice(0, 13).map(c => c.id + away(c))); here = q; tooFar = false; const c = COURSES.slice().sort((a, b) => miles(a) - miles(b))[0];
    if (miles(c) > 90) { here = null; delete S.me.spot; tooFar = true; } else { S.me.spot = q.map(v => Math.round(v * 60) / 60); if (areaOf() === 'near') S.me.area = c.area; } save();
    if (then) return then(); if (tab === 'play' && !H && !phone.classList.contains('open') && !($('#q') || {}).value && was !== JSON.stringify(inArea(areaOf()).slice(0, 13).map(c => c.id + away(c)))) { const y = $('#view').scrollTop; playTab(); $('#view').scrollTop = y; }
  }, e => { if (ask) toast(e.code === 1 ? 'Location is off for Good Lies. You can turn it on in Settings.' : 'No GPS right now. Try again in a moment.'); }, { maximumAge: 3e5, timeout: 10000 });
}
function playTab() {
  const v = $('#view'), L = inArea(areaOf()), near = L[0], a = S.active, few = every ? L.slice(1) : L.slice(1, 13);
  v.innerHTML = `<div class="top"><h1 class="t">Let’s golf!</h1><span class="tb">${helpBtn('How playing works')}<button class="rb" id="me" aria-label="Profile, backup and settings">${face() || ico.me}</button></span></div>
  <label class="search glass">${ico.find}<input id="q" type="search" placeholder="Search courses" autocomplete="off" aria-label="Search courses"></label><div id="res"></div><div id="home">
  ${a ? `<div class="swp"><span class="del" aria-hidden="true">${ico.bin}<b>Delete</b></span><button class="card row" id="cont">${crest(course(a.cid))}<span><b>${esc(course(a.cid).name)}</b><small>${a.kind === 'range' ? 'At the range, on' : 'On'} hole ${a.holes[a.i].n}, ${toPar(liveScore())}</small></span><span class="tag g">Continue</span></button></div>` : ''}
  <div class="seg"><button data-s="courses">Courses</button><button data-s="rounds">Rounds</button></div><div id="list"></div></div>`;
  $('#me').onclick = () => profile(); $('#hp').onclick = () => intro('play'); if (a) swipeAway($('.swp'), () => melt(() => openHole()), () => dropSheet(() => playTab()));
  $$('[data-s]').forEach(b => { b.classList.toggle('on', b.dataset.s === playSeg); b.onclick = () => { playSeg = b.dataset.s; melt(playTab, 1); }; });
  const par = near.full ? `, par ${sum(near.holes.map(h => h.par))}` : '', two = kids(near).length + 1;
  $('#list').innerHTML = playSeg === 'courses'
    ? `<button class="hero" data-c="${near.id}"><img src="${pic(near)}.webp" alt=""><div><b>${esc(near.name)}</b><span>${away(near, '', ', ')}${two > 1 ? two + ' courses' : nHoles(near) + ' holes' + par}</span></div></button>${areaOf() === 'near' ? '' : '<h2>Around</h2>'}${areaChips()}${nearNote()}${few.map(courseRow).join('')}${few.length < L.length - 1 ? `<button class="btn" id="evy" style="margin-top:14px">Show all ${L.length}</button>` : ''}`
    : roundList();
  if (playSeg === 'courses') { wireAreas(() => { const y = v.scrollTop; playTab(); v.scrollTop = y; }); if ($('#evy')) $('#evy').onclick = () => { every = true; const y = v.scrollTop; playTab(); v.scrollTop = y; }; locate(); }
  if (playSeg === 'rounds') wireRows();
  const own = playSeg === 'rounds' && $('#list .flt') ? wireFilter(v, rounds, played().map(r => r.date), playTab) : null;
  v.onclick = e => { const t = e.target.closest('button'); if (own && t && own.tap(t)) return; const c = e.target.closest('[data-c]'), r = e.target.closest('[data-r]'); if (c) courseSheet(c.dataset.c, 'course'); if (r) roundSheet(r.dataset.r); };
  $('#q').oninput = async e => {
    const q = e.target.value.trim().toLowerCase(); $('#home').hidden = !!q; if (!q) { $('#res').innerHTML = ''; return; }
    if (!INDEX) { $('#res').innerHTML = '<p class="dim">Loading the course list</p>'; try { INDEX = await (await fetch('index.json')).json(); } catch (x) { INDEX = []; } }
    const words = $('#q').value.trim().toLowerCase().split(/\s+/), fits = t => words.every(w => t.toLowerCase().includes(w)), mine = COURSES.filter(c => fits(c.name + ' golf course ' + c.city + ' ' + AREAS.find(a => a[0] === c.area)[1])).sort((a, b) => miles(a) - miles(b) || !!a.of - !!b.of), hit = INDEX.filter(r => fits(r[0] + ' golf course ' + r[1] + ' ' + r[2])).sort((x, y) => y[3] - x[3]).slice(0, Math.max(6, 40 - mine.length));
    $('#res').innerHTML = mine.map(courseRow).join('') + hit.map(r => `<button class="row" data-far="${esc(r[0])}"><span><b>${esc(r[0])}</b><small>${esc([r[1], r[2]].filter(Boolean).join(', '))}</small></span><span class="tag">Coming soon</span></button>`).join('') || '<p class="dim">No course by that name.</p>';
    $$('[data-far]').forEach(b => b.onclick = () => sheet(`<h3>${esc(b.dataset.far)}</h3><p class="dim">This one isn’t in Good Lies yet. Courses around Boise and Salt Lake City are ready to play.</p><button class="btn" style="margin-top:18px" onclick="closeSheet()">OK</button>`));
  };
}
const canMat = c => c.full || myMaps(c).length > 0; // from the mat you need at least one hole to look at
const courseRow = c => { const own = myMaps(c).length, k = kids(c).length; return `<button class="row" data-c="${esc(c.id)}">${crest(c)}<span><b>${esc(c.name)}</b><small>${esc(c.city)}${away(c, ', ')}${k ? `, ${k + 1} courses` : ''}</small></span>${c.full ? '' : `<span class="tag g">${own ? own + ' mapped' : 'Map as you play'}</span>`}</button>`; };

/* ---------- a course's page: which course at the club, which tees, then off you go ---------- */
function courseSheet(id, kind) {
  let c = course(id), tee = null, start = 0; if (!c) return;
  if (S.active) return sheet(`<h3>You have a round going</h3><p class="dim">${esc(course(S.active.cid).name)}, hole ${S.active.holes[S.active.i].n}.</p><button class="btn go" id="a" style="margin-top:18px">Go back to it</button><button class="btn" id="b">Delete it and start here</button>`, () => { $('#a').onclick = () => { closeSheet(); openHole(); }; $('#b').onclick = () => dropSheet(() => { if (tab === 'play') playTab(); courseSheet(id, kind); }); });
  const mat = kind === 'range'; if (mat && !canMat(c)) return toast('That one needs a map first. Play it once.');
  const pick = x => { c = x; start = 0; tee = (c.tees.find(t => t.id === S.me.tee) || c.tees[Math.min(2, c.tees.length - 1)] || { id: 'map' }).id; }; pick(c);
  const body = () => {
    const fam = family(c).filter(x => !mat || canMat(x)), root = family(c)[0], n = nHoles(c), ks = [...Array(n)].map((_, i) => c.full ? c.holes[i].n : i + 1), P = ks.map(k => parOf(c, k)), Y = ks.map(k => holeLen(c, k, tee)), own = myMaps(c).length, facts = [P.every(Boolean) ? `Par ${sum(P)}` : '', Y.every(Boolean) ? `${sum(Y).toLocaleString()} yards` : '', fam.length > 1 || !P.every(Boolean) ? `${n} holes` : ''].filter(Boolean).join(', ');
    const move = c === root ? kids(c).find(k => looksLike(c, k)) : !own && !c.full && myMaps(root).length ? c : null, step = (i, t, d) => `<div class="step"><span class="num">${i}</span><span><b>${t}</b>${d ? `<br><span class="dim sm">${d}</span>` : ''}</span></div>`;
    sheet(`<div class="hero" style="height:150px;margin:0 0 14px"><img src="${pic(c)}.webp" alt=""><div><b>${esc(root.name)}</b><span>${facts}</span></div></div>
    ${fam.length > 1 ? `<div class="hs parts" role="group" aria-label="Course">${fam.map(x => `<button class="chip${x === c ? ' on' : ''}" data-part="${esc(x.id)}" aria-pressed="${x === c}">${esc(partOf(x))}</button>`).join('')}${mat ? '' : '<button class="chip" id="add">Add</button>'}</div>` : ''}
    ${move ? `<div class="card" style="margin:12px 0 0"><p class="sm">${move === c ? `You mapped ${plural(myMaps(root).length, 'hole')} under ${esc(root.name)}. Are they this course?` : `The holes you mapped here fit the scorecard for the ${esc(partOf(move))} course.`}</p><button class="btn" id="mv" style="margin-top:10px">Move them ${move === c ? 'here' : 'there'}</button></div>` : ''}
    ${c.tees.length ? `<div class="hs" id="tees" style="margin-top:12px">${c.tees.map(t => `<button class="chip${t.id === tee ? ' on' : ''}" data-t="${t.id}">${teeDot(t.id)}${esc(t.name)}</button>`).join('')}</div>` : c.full ? '<p class="dim sm">Yardages are measured from the map. No scorecard loaded for this course yet.</p>' : ''}
    ${!c.full && !c.tees.length && !c.pars && !mat ? `<div class="f" style="margin-top:6px;border:0"><span>Holes</span><span class="tri">${[9, 18].map(k => `<button class="chip${n === k ? ' on' : ''}" data-nh="${k}">${k}</button>`).join('')}</span></div>` : ''}
    ${n > 9 && !(mat && !c.full) ? `<div class="f" style="margin-top:${c.full ? 12 : 4}px;border:0"><span>Start on</span><span class="tri"><button class="chip${start ? '' : ' on'}" data-h="0">Hole 1</button><button class="chip${start ? ' on' : ''}" data-h="9">Hole 10</button></span></div>` : ''}
    ${c.full ? '' : mat ? `<p class="dim sm" style="margin-top:12px">${own === n ? '' : `You’ve mapped ${own} of ${n}, so you’ll play ${own === 1 ? 'that one' : 'those'}.`}</p>` : own === n ? '' : `<p class="lbl" style="margin-top:12px">${own ? `${own} of ${n} holes mapped. For the rest:` : 'No map yet. You draw it by playing.'}</p>${step(1, 'On the tee, tap Set tee.')}${step(2, 'At each ball, tap Mark ball.')}${step(3, 'On the green, tap Set green.', 'Forgot one? Press and hold the map where it was. The map stays on this phone and in your backups.')}`}
    <button class="btn go" id="go" style="margin-top:12px">${mat ? 'Play it at the range' : c.full || own === n ? 'Tee off' : own ? 'Play and keep mapping' : 'Map it as I play'}</button>${c.full || mat ? '' : `<button class="btn" id="${own ? 'shm' : 'pam'}">${own ? `${ico.up}Share your map` : 'Add a friend’s map'}</button>`}
    ${mat ? '' : c.mine && !usedCourse(c) ? '<button class="ln red" id="rmc">Remove this course</button>' : fam.length > 1 ? '' : '<button class="ln fr" id="add">Add another course at this club</button>'}`, () => {
      const on = (q, f) => { const e = $('#sheet ' + q); if (e) e.onclick = f; }, all = (q, f) => $$('#sheet ' + q).forEach(b => b.onclick = () => { f(b.dataset); body(); });
      on('#shm', () => shareMap(c, () => courseSheet(c.id, kind))); on('#pam', pasteMap); on('#add', () => addCourse(root, c)); on('#mv', () => moveMaps(root, move)); on('#rmc', () => { S.own = S.own.filter(o => o.id !== c.id); delete S.maps[c.id]; delete S.nh[c.id]; withOwn(); save(); if (tab === 'play') playTab(); toast(`${partOf(c)} removed.`); courseSheet(root.id, kind); });
      all('[data-part]', d => pick(course(d.part))); all('[data-t]', d => tee = d.t); all('[data-h]', d => start = +d.h); all('[data-nh]', d => { S.nh[c.id] = +d.nh; if (+d.nh < 10) start = 0; save(); }); const ch = $('#sheet .parts .on'); if (ch) ch.parentNode.scrollLeft = ch.offsetLeft - 110;
      $('#go').onclick = () => { closeSheet(); melt(() => startRound(c, tee, kind, start)); };
    });
  }; body();
}
const usedCourse = c => [...S.rounds, ...S.trash.map(x => x.r)].some(r => r.cid === c.id) || (S.active && S.active.cid === c.id), plainName = t => String(t || '').replace(/[^\p{L}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24), ownId = (of, n, part) => `${of}~${n}~${part}`;
function addCourse(root, back) { // one the list doesn't know about. A name and how many holes is all it takes
  let n = 9, nm = ''; const body = () => sheet(`<h3>Add a course</h3><p class="dim">Another course at ${esc(root.name)}, like an executive or a par 3 nine.</p><input id="on" class="inp" maxlength="24" placeholder="Name, like Executive" aria-label="Course name" autocomplete="off" value="${esc(nm)}" style="margin-top:16px"><div class="f" style="border:0;margin-top:6px"><span>Holes</span><span class="tri">${[6, 9, 12, 18].map(k => `<button class="chip${k === n ? ' on' : ''}" data-n="${k}">${k}</button>`).join('')}</span></div><button class="btn go" id="ok">Add it</button><button class="btn" id="no2">Cancel</button>`, () => {
    $$('#sheet [data-n]').forEach(b => b.onclick = () => { nm = $('#on').value; n = +b.dataset.n; body(); }); $('#no2').onclick = () => courseSheet(back.id, 'course');
    $('#ok').onclick = () => { const part = plainName($('#on').value) || `${n} holes`, same = family(root).find(x => x.part && x.part.toLowerCase() === part.toLowerCase()); if (same) return courseSheet(same.id, 'course'); courseSheet(makeCourse(root.id, n, part).id, 'course'); };
  }); body();
}
function makeCourse(of, n, part) { const id = ownId(of, n, part); if (!course(id)) { S.own.push({ id, of, n, part }); withOwn(); save(); if (tab === 'play' && !H && $('#list')) playTab(); } return course(id); }
function looksLike(root, kid) { // the holes you mapped under the main course fit the other one's scorecard better
  const M = myMaps(root), L = m => lineYds([m.tee, ...(m.mid || []), m.green]), fits = c => M.filter(([n, m]) => c.tees.some(t => t.y[n - 1] && Math.abs(t.y[n - 1] - L(m)) <= 40)).length, a = fits(kid); return M.length > 2 && a > 2 && a >= M.length * .6 && a > fits(root);
}
function moveMaps(root, kid) { // the map goes, and so do the rounds played on it
  const was = JSON.stringify([S.maps, S.rounds, S.trash]), M = S.maps[root.id], ns = new Set(Object.keys(M).map(Number)), P = kid.pars || [], tee = t => (kid.tees.find(x => x.id === t) || kid.tees[0] || { id: 'map' }).id; let moved = 0;
  S.maps[kid.id] = M; delete S.maps[root.id]; Object.entries(M).forEach(([n, m]) => { if (P[n - 1]) m.par = P[n - 1]; });
  [...S.rounds, ...S.trash.map(x => x.r)].forEach(r => { if (r.cid !== root.id || !r.holes.length || !r.holes.every(h => ns.has(h.n))) return; r.cid = kid.id; r.tee = tee(r.tee); r.holes.forEach(h => { if (P[h.n - 1]) h.par = P[h.n - 1]; }); moved++; }); save(); if (tab === 'play') playTab(); courseSheet(kid.id, 'course');
  toast(`Moved${moved ? `, with ${plural(moved, 'round')}` : ''}.`, 'Undo', () => { [S.maps, S.rounds, S.trash] = JSON.parse(was); save(); if (tab === 'play') playTab(); courseSheet(root.id, 'course'); });
}
function startRound(c, tee, kind, start) {
  S.me.area = c.area; const mat = kind === 'range', ns = c.full ? c.holes.map(h => h.n) : mat ? myMaps(c).map(([n]) => +n).sort((a, b) => a - b) : [...Array(nHoles(c))].map((_, i) => i + 1);
  S.active = { cid: c.id, tee, kind, date: iso(new Date()), i: Math.min(start, ns.length - 1), map: !c.full, holes: ns.map(n => ({ n, shots: [], fin: null })) };
  save(); whereAmI(c); weather(c); openHole(); keepOffline(c); if (c.full) intro('play', 1100);
}

// Good Lies ground: greens, sand and water drawn as crisp shapes on top of the photo.
// The soft shading is worked out once for each shape. After that a frame is only a few fills and lines, so panning stays light on the battery.
const ground = (() => {
  let cv = $('#gnd'), cx = cv.getContext('2d'), W = 0, Ht = 0, list = [], key = '', dpr = 1;
  const mix = (a, b, k) => a + (b - a) * k;
  const LOOKS = {
    w: { fill: [[0, '#1d4557'], [1, '#12303f']], dir: [1, 1], soft: ['#3f8799', .68, r => Math.min(r * .6, 7), .42], line: ['#a9d6e2', 1, 1, .5, .5] },
    s: { fill: [[0, '#cdb888'], [1, '#e2d1a6']], dir: [.4, 1], soft: ['#5e4820', .8, r => Math.min(r * .55, 1.5), .3], lip: 1, line: ['#fff3d2', .9, .9, .5, .5] },
    g: { fill: [[0, [84, 154, 108], [72, 140, 96]], [.5, [58, 125, 86], [49, 113, 76]], [1, [42, 102, 70], [33, 87, 59]]], dir: [1, 1], soft: ['#0b2a19', .5, r => Math.min(r * .7, 6), .46], ring: ['#0f3321', 2.2, .1, .22], line: ['#ebd294', .85, 1.1, .55, .76] }
  };
  const curve = P => { // one smooth closed line through every point
    const n = P.length, p = new Path2D(); p.moveTo(...P[0]);
    for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n]; p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
    p.closePath(); return p;
  };
  function shape(k, P, i, quiet, land) {
    const X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), c = [(x0 + x1) / 2, (y0 + y1) / 2], Q = P.map(p => [p[0] - c[0], p[1] - c[1]]);
    let A = 0; Q.forEach((p, j) => { const q = Q[(j + 1) % Q.length]; A += p[0] * q[1] - q[0] * p[1]; });
    const path = curve(Q); if (land) path.addPath(curve(land.map(p => [p[0] - c[0], p[1] - c[1]])));   // an island is a hole in the pond
    return { k, i, quiet, c, w: x1 - x0, h: y1 - y0, R: Math.hypot(x1 - x0, y1 - y0) / 2, r: Math.sqrt(Math.abs(A / 2) / Math.PI), path, pic: null };
  }
  function shade(z) { // a blurred line along the edge, kept as a small picture
    const [ink, , wide, blur] = LOOKS[z.k].soft, w = wide(z.r), b = w * blur, pad = w / 2 + b * 3 + .5, q = Math.min(z.k === 's' ? 8 : 4, 900 / Math.max(z.w + pad * 2, z.h + pad * 2)), W = Math.ceil((z.w + pad * 2) * q), Ht = Math.ceil((z.h + pad * 2) * q);
    const c = document.createElement('canvas'); c.width = W; c.height = Ht; const x = c.getContext('2d'); x.shadowColor = ink; x.shadowBlur = 2 * b * q; x.shadowOffsetX = W * 2; x.setTransform(q, 0, 0, q, W / 2 - W * 2, Ht / 2); x.lineWidth = w; x.lineJoin = 'round'; x.stroke(z.path);
    z.pic = c; z.pw = W / q; z.ph = Ht / q;
  }
  function load(c) {
    const own = S.maps[c.id] || {}, mine = Object.keys(own).filter(n => own[n].green), k = c.id + mine.map(n => n + own[n].green).join(); if (k === key) return; key = k;
    const gone = new Set(c.holes.filter(h => mine.includes(String(h.n))).map(h => h.g)); list = (c.sh || []).map((s, i) => gone.has(i) ? null : shape('swg'[s[0] % 3], unroll(s), i, s[0] > 2, c.isl && c.isl[i] && unroll([0, ...c.isl[i]]))).filter(Boolean);
    mine.forEach(n => list.push(shape('g', geom(c, +n).green, 'm' + n))); list.sort((a, b) => 'wsg'.indexOf(a.k) - 'wsg'.indexOf(b.k));
  }
  function teeBox(v, d) { // where this hole starts: the same green as the greens, with a soft white light under it
    const s0 = H.h.shots[0], p = H.edit ? H.edit.p : H.g ? H.L[0] : s0 && s0.p; if (!p) return; const next = H.g ? H.L[1] : (H.h.shots[1] || {}).p || H.h.grn || (yds(H.pos, p) > 15 ? H.pos : null), [x, y] = toS(p), b = next ? toS(next) : [x, y - 1], turn = Math.atan2(b[0] - x, y - b[1]), k = Math.max(1, 20 / (8.5 * v.s)), w = 8.5 * v.s * k, h = 12.5 * v.s * k, r = Math.min(w, h) * .26; if (x < -90 || y < -90 || x > W + 90 || y > Ht + 90) return;   // never smaller than you can see
    cx.save(); cx.setTransform(d, 0, 0, d, d * x, d * y); cx.rotate(turn); const box = new Path2D(); box.roundRect ? box.roundRect(-w / 2, -h / 2, w, h, r) : box.rect(-w / 2, -h / 2, w, h); cx.lineJoin = 'round'; cx.strokeStyle = '#fff';
    for (const [wide, a] of [[26, .05], [19, .07], [13, .1], [8, .15], [4.5, .24]]) { cx.globalAlpha = a; cx.lineWidth = wide; cx.stroke(box); }
    const f = cx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); f.addColorStop(0, 'rgb(84,154,108)'); f.addColorStop(1, 'rgb(38,96,65)'); cx.globalAlpha = 1; cx.fillStyle = f; cx.fill(box); cx.lineWidth = 1.8; cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.stroke(box); cx.restore();
  }
  function draw(v, small) {
    if (!H) return; load(H.c); if (!small) { W = phone.clientWidth; Ht = phone.clientHeight; } const d = Math.min(devicePixelRatio || 1, 3); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(Ht * d)) { cv.width = Math.round(W * d); cv.height = Math.round(Ht * d); } dpr = d;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); if (!list.length) return teeBox(v, d);
    const h = H.c.holes.find(x => x.n === H.h.n) || {}, here = new Set([h.g, ...(h.z || []), 'm' + H.h.n]), C = Math.cos(v.ang), N = Math.sin(v.ang), s = v.s, near = clamp((s - 1.6) / 2.8, 0, 1);   // near: 0 with the whole hole on screen, 1 up at the green
    const local = (x, y) => [(x * C - y * N) / s, (-x * N - y * C) / s];   // a step on the screen, in this map's metres
    cx.lineJoin = 'round'; { const im = H.c.img, q = [[im.x, im.y], [im.x + im.w, im.y], [im.x + im.w, im.y - im.h], [im.x, im.y - im.h]].map(toS); cx.save(); cx.setTransform(d, 0, 0, d, 0, 0); cx.beginPath(); q.forEach((p, i) => i ? cx.lineTo(...p) : cx.moveTo(...p)); cx.clip(); }   // nothing past the edge of the photo
    for (const z of list) {
      const [x, y] = toS(z.c), reach = z.R * s + 12; if (x < -reach || y < -reach || x > W + reach || y > Ht + reach) continue;
      const L = LOOKS[z.k], a = here.has(z.i) ? 1 : .55; if (!H.g && z.k === 'g' && a < 1) continue;   // drawing a hole yourself: no other greens in the way
      cx.setTransform(d * s * C, -d * s * N, -d * s * N, -d * s * C, d * x, d * y);
      if (z.quiet) { cx.globalAlpha = a * .16; cx.fillStyle = L.line[0]; cx.fill(z.path); cx.globalAlpha = a * .4; cx.strokeStyle = L.line[0]; cx.lineWidth = 1 / s; cx.stroke(z.path); continue; }   // the map lists it, but the photo shows grass, trees or a dry bed
      if (!z.pic) shade(z);
      if (L.ring) { cx.globalAlpha = a * mix(L.ring[2], L.ring[3], near); cx.strokeStyle = L.ring[0]; cx.lineWidth = L.ring[1]; cx.stroke(z.path); }
      const D = local(L.dir[0] * z.r * s, L.dir[1] * z.r * s), f = cx.createLinearGradient(-D[0], -D[1], D[0], D[1]); L.fill.forEach(q => f.addColorStop(q[0], q[2] ? `rgb(${q[1].map((x, j) => Math.round(mix(x, q[2][j], near)))})` : q[1]));
      cx.save(); cx.clip(z.path, 'evenodd'); cx.globalAlpha = a; cx.fillStyle = f; cx.fillRect(-z.w / 2 - 1, -z.h / 2 - 1, z.w + 2, z.h + 2);
      const o = L.lip ? local(Math.min(z.r * .16, .5) * s, Math.min(z.r * .16, .5) * s) : [0, 0]; cx.globalAlpha = a * L.soft[1] * (z.k === 'g' ? mix(.55, 1, near) : 1); cx.drawImage(z.pic, o[0] - z.pw / 2, o[1] - z.ph / 2, z.pw, z.ph); cx.restore();
      cx.globalAlpha = a * mix(L.line[3], L.line[4], near); cx.strokeStyle = L.line[0]; cx.lineWidth = mix(L.line[1], L.line[2], near) / s; cx.stroke(z.path);
    }
    cx.restore(); cx.globalAlpha = 1; teeBox(v, d);
  }
  function onto(canvas, w, h, v, hole) { // the same ground on a smaller map, for a hole that isn't being played
    const was = [cv, cx, W, Ht, H, view]; cv = canvas; cx = canvas.getContext('2d'); W = w; Ht = h; H = hole; view = v; try { draw(v, true); } finally { [cv, cx, W, Ht, H, view] = was; }
  }
  return { draw, onto, looks: LOOKS };
})();

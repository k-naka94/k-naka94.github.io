// Good Lies pictures that move: the warm-up golfer, played from rendered frames, and the club heads
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const REEL = { legs: [17, 5], hips: [17, 5], ribs: [17, 5], swing: [39, 7] }, SWING_AT = [0.1,0.129,0.158,0.187,0.216,0.245,0.275,0.304,0.333,0.362,0.391,0.42,0.46,0.5,0.514,0.529,0.543,0.557,0.571,0.586,0.6,0.617,0.633,0.65,0.667,0.683,0.7,0.72,0.74,0.76,0.78,0.8,0.865,0.93,0.944,0.958,0.972,0.986,1], FW = 560, FH = 448;
const mover = {
  id: 0, last: -1,
  start(cv, kind, per) { // the movements swing back and forth through one set of frames; the golf swing plays straight through
    this.stop(); const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, x = cv.getContext('2d'), im = new Image(), [n, cols] = REEL[kind], me = this; cv.width = FW; cv.height = FH;
    const at = t => { if (kind !== 'swing') return Math.round((Math.sin(t * Math.PI * 2) + 1) / 2 * (n - 1)); let i = 0; while (i < n - 1 && SWING_AT[i + 1] <= t) i++; return i; }, put = i => { if (i === me.last) return; me.last = i; x.drawImage(im, i % cols * FW, (i / cols | 0) * FH, FW, FH, 0, 0, FW, FH); };
    im.onload = () => { if (!cv.isConnected) return; const t0 = performance.now(), f = () => { if (!cv.isConnected) return me.stop(); if (!document.hidden) put(at(calm ? (kind === 'swing' ? .46 : .22) : ((performance.now() - t0) / 1000 / per) % 1)); }; f(); if (!calm) me.id = setInterval(f, 33); }; im.src = `art/${kind}.webp`;
  },
  stop() { clearInterval(this.id); this.id = 0; this.last = -1; }
};
const CLUBPIC = { dr: 'dr', '3w': '3w', '3h': '3h', '4i': '6i', '5i': '6i', '6i': '6i', '7i': '8i', '8i': '8i', '9i': '8i', pw: 'pw', 48: 'pw', 50: 'pw', 54: '58', 58: '58' };
const clubArt = b => `<div class="art"><img src="art/c-${CLUBPIC[b.id] || '8i'}.webp" width="960" height="560" alt="${esc(b.name)}" decoding="async"></div>`;

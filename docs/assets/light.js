// The soft light on the site: behind page openings, on the glass panes and behind the blog's drawings.
// A browser rounds a dark gradient to a few dozen shades, and on a good screen those show as rings and stripes. Here the light is worked out
// in full precision, once for every pixel of the screen, and the rounding is scattered by a fine, even pattern that is too small to see.
// A pane without this script is plain black glass, so nothing depends on it.
{
  const tile = Uint8Array.from(atob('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'), c => c.charCodeAt(0)); // 64 x 64, blue noise
  const rgb = v => { const n = parseInt(v.trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3').slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const bell = (at, wide) => v => Math.exp(-.5 * ((v - at) / wide) ** 2);

  // What each thing looks like. floor: colors from top to bottom. lights: [color, strength, x, y, how wide, how tall], in page pixels.
  const pane = (w, h, glow) => ({ floor: [[24, 24, 27], [11, 11, 13]], lights: [[glow, .1, w / 2, 0, w * .4, Math.min(h * .4, 150)], [[255, 255, 255], .05, 0, 0, w * .42, Math.min(h * .5, 190)]] });
  const LOOKS = {
    '.open': (w, h, glow) => ({ floor: [[0, 0, 0], [0, 0, 0]], lights: [[glow, .2, w / 2, -20, Math.min(w * .3, 620), Math.min(h * .3, 190)]] }),
    '.feed a,.latest a,.trio>div,.steps li,.spec': pane,
    '.art': (w, h, glow, el) => ({ floor: [[28, 26, 23], [7, 7, 7]], lights: [[[255, 255, 255], .05, 0, 0, w * .4, h * .5], ...(el.dataset.light || '').split(';').filter(Boolean).flatMap(l => {
      const [x, y, r, kind] = l.split(','), k = w / 600, c = kind === 'pale' ? [174, 180, 194] : [215, 158, 42], a = kind === 'pale' ? .6 : 1;
      return [[c, .2 * a, x * k, y * k, r * .36 * k, r * .36 * k], [c, .32 * a, x * k, y * k, r * .15 * k, r * .15 * k]];
    })] }),
    '.draw': (w, h) => ({ floor: [[27, 28, 32], [14, 14, 16]], lights: [[[255, 255, 255], .035, w / 2, 0, w * .35, h * .4]] }),
    '.mac': (w, h) => ({ floor: [[37, 38, 43], [13, 14, 17]], lights: [[[255, 255, 255], .05, 0, 0, w * .35, h * .35]] }),
    '.band': (w, h, glow) => ({ floor: [[16, 26, 20], [8, 14, 10]], lights: [[glow, .34, w / 2, 0, Math.min(w * .28, 560), h * .7]] }),
    '.links': (w, h, glow) => ({ floor: [[0, 0, 0], [5, 14, 9]], lights: [[glow, .5, w * .33, h * 1.06, Math.min(w * .22, 460), h * .36]] }),
  };

  const paint = (el, canvas, look) => {
    const W = canvas.width, H = canvas.height; if (!W || !H) return;
    const box = el.getBoundingClientRect(), k = W / box.width, css = getComputedStyle(el), { floor: [top, low], lights } = look(box.width, box.height, rgb(css.getPropertyValue('--glow')), el);
    const L = lights.map(([c, a, x, y, sx, sy]) => { const fx = bell(x, sx), fy = bell(y, sy); return { c: c.map(v => v * a), x: Float32Array.from({ length: W }, (_, i) => fx((i + .5) / k)), y: Float32Array.from({ length: H }, (_, j) => fy((j + .5) / k)) }; });
    const pen = canvas.getContext('2d', { alpha: false }), image = pen.createImageData(W, H), out = new Uint32Array(image.data.buffer), n = L.length, xs = L.map(l => l.x);
    for (let j = 0, at = 0; j < H; j++) {
      const t = (j + .5) / H, r0 = top[0] + (low[0] - top[0]) * t, g0 = top[1] + (low[1] - top[1]) * t, b0 = top[2] + (low[2] - top[2]) * t;
      const now = L.map(l => l.c.map(v => v * l.y[j])), row = (j & 63) << 6, row2 = (j + 23 & 63) << 6, row3 = (j + 41 & 63) << 6;
      for (let i = 0; i < W; i++) {
        let r = r0, g = g0, b = b0;
        for (let q = 0; q < n; q++) { const f = xs[q][i], c = now[q]; r += c[0] * f; g += c[1] * f; b += c[2] * f; }
        // each color is rounded up or down by its own part of the pattern
        out[at++] = 0xff000000 | (b + tile[row3 | i + 13 & 63] / 256) << 16 | (g + tile[row2 | i + 37 & 63] / 256) << 8 | (r + tile[row | i & 63] / 256);
      }
    }
    pen.putImageData(image, 0, 0);
  };

  const jobs = new Map(), near = new Set(), due = new Set(); let next = 0;
  const run = () => { // a few at a time, so scrolling stays smooth
    next = 0; const t = performance.now();
    for (const canvas of due) { due.delete(canvas); const { el, look, size } = jobs.get(canvas); [canvas.width, canvas.height] = size; paint(el, canvas, look); canvas.dataset.on = ''; if (performance.now() - t > 9) break; }
    if (due.size) next = requestAnimationFrame(run);
  };
  const ask = canvas => { const j = jobs.get(canvas); if (!near.has(canvas) || !j.size || (canvas.width === j.size[0] && canvas.height === j.size[1] && 'on' in canvas.dataset)) return; due.add(canvas); next ||= requestAnimationFrame(run); };
  const sizes = new ResizeObserver(all => { for (const e of all) { const s = e.devicePixelContentBoxSize?.[0], d = devicePixelRatio; jobs.get(e.target).size = s && Math.abs(s.inlineSize - e.contentRect.width * d) < 2 ? [s.inlineSize, s.blockSize] : [Math.round(e.contentRect.width * d), Math.round(e.contentRect.height * d)]; ask(e.target); } });
  const seen = new IntersectionObserver(all => { for (const e of all) { e.isIntersecting ? near.add(e.target) : near.delete(e.target); ask(e.target); } }, { rootMargin: '900px' });
  for (const [what, look] of Object.entries(LOOKS)) for (const el of document.querySelectorAll(what)) {
    const canvas = document.createElement('canvas'); canvas.className = 'light'; canvas.setAttribute('aria-hidden', 'true'); canvas.width = canvas.height = 1;
    el.prepend(canvas); jobs.set(canvas, { el, look, size: null });
    try { sizes.observe(canvas, { box: 'device-pixel-content-box' }); } catch { sizes.observe(canvas); }
    seen.observe(canvas);
  }
}

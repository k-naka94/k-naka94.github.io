// The photo wall: choose where the rows break so that every row, the last one too, fills the width at nearly the same height.
{
  const wall = document.querySelector('.wall');
  if (wall) {
    const photos = [...wall.children], shapes = photos.map(a => +a.style.getPropertyValue('--r'));
    let before = '';
    const arrange = () => {
      const width = wall.clientWidth, gap = parseFloat(getComputedStyle(wall).columnGap), aim = width < 560 ? 200 : 340;
      const best = [{cost: 0}];
      for (let end = 1; end <= shapes.length; end++) {
        best[end] = {cost: Infinity};
        for (let start = end - 1, sum = 0; start >= 0; start--) {
          sum += shapes[start];
          const tall = (width - gap * (end - start - 1)) / sum, cost = best[start].cost + Math.log(tall / aim) ** 2;
          if (cost < best[end].cost) best[end] = {cost, start, sum};
        }
      }
      const rows = [];
      for (let end = shapes.length; end; end = best[end].start) rows.push([best[end].start, end, best[end].sum]);
      if (before === (before = rows.join())) return;
      wall.classList.add('even');
      for (const [start, end, sum] of rows)
        for (let i = start; i < end; i++) photos[i].style.flex = `0 0 calc((100% - ${end - start - 1} * var(--gap) - .1px) * ${(shapes[i] / sum).toFixed(6)})`;
    };
    arrange();
    new ResizeObserver(arrange).observe(wall);
  }
}

// Photos: open one over the page, then move with the arrow keys, the buttons or a swipe.
{
  const links = [...document.querySelectorAll('.wall a')], viewer = document.querySelector('.viewer');
  if (links.length && viewer) {
    const stage = viewer.querySelector('.stage'), words = viewer.querySelector('footer p'), flickr = viewer.querySelector('nav a');
    const ready = new Map();
    let at = 0;
    const load = i => {
      i = (i + links.length) % links.length;
      if (!ready.has(i)) {
        const img = new Image();
        img.src = links[i].href;
        img.alt = links[i].querySelector('img').alt;
        ready.set(i, img);
      }
      return ready.get(i);
    };
    const show = i => {
      at = (i + links.length) % links.length;
      const img = load(at), small = links[at].querySelector('img');
      if (img.complete) stage.replaceChildren(img);
      else {
        // The small copy stands in, at the final size, until the sharp one is decoded: no blank, no jump.
        const stand = small.cloneNode();
        stand.removeAttribute('loading');
        stand.removeAttribute('srcset');
        stand.src = small.currentSrc || small.src;
        const [w, h] = links[at].dataset.size.split('x');
        stand.width = w; stand.height = h;
        stage.replaceChildren(stand);
        const here = at;
        img.decode().then(() => { if (here === at) stage.replaceChildren(img); }, () => {});
      }
      words.textContent = [links[at].dataset.title, `${at + 1} of ${links.length}`].filter(Boolean).join('  ·  ');
      flickr.href = links[at].dataset.flickr;
      load(at + 1); load(at - 1);
    };
    links.forEach((a, i) => a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      show(i);
      viewer.showModal();
      document.documentElement.style.overflow = 'hidden';
    }));
    viewer.addEventListener('close', () => {
      document.documentElement.style.overflow = '';
      links[at].focus({ preventScroll: true });
      links[at].scrollIntoView({ block: 'nearest' });
    });
    viewer.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show(at + 1);
      else if (e.key === 'ArrowLeft') show(at - 1);
      else return;
      e.preventDefault();
    });
    viewer.querySelector('[data-go="-1"]').addEventListener('click', () => show(at - 1));
    viewer.querySelector('[data-go="1"]').addEventListener('click', () => show(at + 1));
    viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
    let from = null;
    stage.addEventListener('pointerdown', e => { from = e.isPrimary ? [e.clientX, e.clientY] : null; });
    stage.addEventListener('pointerup', e => {
      if (!from) return;
      const x = e.clientX - from[0], y = e.clientY - from[1];
      from = null;
      if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.5) show(at + (x < 0 ? 1 : -1));
      else if (e.target === stage && Math.abs(x) + Math.abs(y) < 6) viewer.close();
    });
    stage.addEventListener('dragstart', e => e.preventDefault());
  }
}

// Darkslide: the file starts to download, and the page moves on to how to open it.
for (const a of document.querySelectorAll('a[data-download]')) {
  a.addEventListener('click', () => setTimeout(() => document.getElementById(a.dataset.download || 'first-open').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 250));
}

// Good Lies: Android's button turns on once its file is up, and one tap adds the web app where a browser allows that.
{
  const home = document.querySelector('#home');
  if (home) {
    const soon = document.querySelector('#apk');
    fetch('https://api.github.com/repos/k-naka94/k-naka94.github.io/releases?per_page=30').then(r => r.ok ? r.json() : []).then(list => {
      const file = list.flatMap(r => r.assets).find(a => a.state === 'uploaded' && /^good.?lies.*\.apk$/i.test(a.name));
      if (!file) return;
      const get = document.createElement('a');
      get.className = 'button two'; get.id = 'apk'; get.href = file.browser_download_url;
      get.innerHTML = '<small>Android</small>Download Now';
      soon.replaceWith(get);
      document.querySelector('#size').textContent = `, ${Math.round(file.size / 1e6)} MB,`;
      document.querySelector('#android').hidden = false;
    }).catch(() => {});

    let ask = null;
    const phone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), hand = document.querySelector('.hand');
    addEventListener('beforeinstallprompt', e => { if (phone) { e.preventDefault(); ask = e; } });
    home.addEventListener('click', e => {
      if (ask) { e.preventDefault(); ask.prompt(); ask = null; }        // Android: the phone's own question, right here
      else if (!phone) { e.preventDefault(); hand.showModal(); }         // a computer hands it over to your phone
    });                                                                  // iPhone: the app opens with the steps to follow
    hand.addEventListener('click', e => { if (e.target === hand || e.target.closest('.shut')) hand.close(); });
  }
}

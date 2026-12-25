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

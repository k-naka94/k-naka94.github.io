// The menu opens by itself under a mouse pointer (site.css). This is for fingers and for the keyboard.
const closeMenus = () => { for (const el of document.querySelectorAll('.menu.out,.apps.out')) el.classList.remove('out'); document.querySelector('.apps>a').setAttribute('aria-expanded', 'false'); };
{
  const menu = document.querySelector('.menu'), apps = menu.querySelector('.apps'), button = apps.querySelector('a'), folds = menu.classList.contains('fold');
  let mouse = false;
  menu.addEventListener('pointerdown', e => { mouse = e.pointerType === 'mouse'; });
  menu.addEventListener('keydown', e => { mouse = false; if (e.key === 'Escape') { closeMenus(); document.activeElement.blur(); } });
  menu.addEventListener('click', e => {
    if (mouse) return;
    const here = e.target.closest('.here>a');
    if (here && folds && e.detail && !menu.classList.contains('out')) { e.preventDefault(); menu.classList.add('out'); }   // the first tap shows the others, the next one goes there
    if (e.target.closest('a') !== button || !e.detail || apps.classList.contains('out')) return;   // Apps works the same way, and the Enter key goes straight to its page
    e.preventDefault();
    const on = true;
    if (folds && apps.classList.contains('here')) menu.classList.toggle('out', on);
    apps.classList.toggle('out', on); button.setAttribute('aria-expanded', on);
  });
  for (const [kind, on] of [['pointerenter', true], ['pointerleave', false]]) apps.addEventListener(kind, e => { if (e.pointerType === 'mouse') button.setAttribute('aria-expanded', on); });
  if (folds && !apps.classList.contains('here')) { // the menu opens under the pointer, often with Apps right beneath it: its list waits for the pointer to move
    let since = 0; const settled = () => menu.classList.remove('settling');
    menu.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { since = performance.now(); menu.classList.add('settling'); } });
    menu.addEventListener('pointermove', () => { if (performance.now() - since > 320) settled(); });
    menu.addEventListener('pointerleave', settled); menu.addEventListener('pointerdown', settled);
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.menu')) closeMenus(); });
}

// The top bar slides away once you are on your way down the page, and comes back as soon as you scroll up.
{
  const page = document.documentElement, bar = document.querySelector('.bar');
  let last = scrollY, turn = last;   // turn: where the direction last changed
  addEventListener('scroll', () => {
    const y = Math.min(Math.max(scrollY, 0), page.scrollHeight - innerHeight);   // a phone's bounce at either end doesn't count
    if ((y > last) !== (last > turn)) turn = last;
    last = y;
    page.classList.toggle('down', y > 8);
    if (Math.abs(y - turn) > 24) closeMenus();
    if (y < 160 || turn - y > 24) page.classList.remove('away');
    else if (y - turn > 24) page.classList.add('away');
  }, {passive: true});
  page.classList.toggle('down', scrollY > 8);
  bar.addEventListener('focusin', () => page.classList.remove('away'));   // moving through the links with the Tab key
}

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

// My Shots on the home page: a random set at each visit, then a new one every few seconds while you look. Color and black and white
// take turns, no two colors alike. It holds still under the pointer, out of sight, and for anyone who asked for less motion.
{
  const strip = document.querySelector('.strip');
  if (strip) {
    const slots = [...strip.children], all = JSON.parse(strip.dataset.photos), calm = matchMedia('(prefers-reduced-motion:reduce)');
    let shown = [], recent = [], gray = Math.random() < .5, seen = false, busy = false;
    const deal = () => {
      const set = [];
      gray = !gray;
      slots.forEach((slot, i) => {
        const fits = all.filter(p => p[1] === +slot.classList.contains('wide') && (p[2] === 'gray') === (i % 2 ? !gray : gray) && !set.includes(p) && !shown.includes(p) && (p[2] === 'gray' || !set.some(q => q[2] === p[2])));
        const fresh = fits.filter(p => !recent.includes(p)), from = fresh.length ? fresh : fits;
        set.push(from[Math.floor(Math.random() * from.length)]);
      });
      recent = [...recent, ...set].slice(-12);
      return shown = set;
    };
    const picture = p => Object.assign(new Image(), {alt: p[3] || 'Photograph', decoding: 'async'});
    const address = p => `photos/${p[0]}-1000.jpg`;
    deal().forEach((p, i) => { const img = picture(p); img.loading = 'lazy'; img.src = address(p); slots[i].replaceChildren(img); });
    const turn = async () => {
      if (busy || !seen || document.hidden || calm.matches || strip.matches(':hover,:focus-within')) return;
      busy = true;
      const now = slots.map(s => s.offsetWidth > 0), next = deal().map(picture);
      try {
        await Promise.all(next.map((img, i) => { if (!now[i]) { img.loading = 'lazy'; img.src = address(shown[i]); return; } img.src = address(shown[i]); return img.decode(); }));
        await Promise.all(next.map((img, i) => {
          if (!now[i]) return slots[i].replaceChildren(img);
          slots[i].append(img);
          return img.animate({opacity: [0, 1]}, {duration: 1400, delay: i * 220, easing: 'ease-in-out', fill: 'backwards'}).finished.then(() => slots[i].replaceChildren(img));
        }));
      } catch { }   // a photo didn't arrive: the old ones stay, and the next turn tries others
      busy = false;
    };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, {threshold: .3}).observe(strip);
    setInterval(turn, 7000);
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

// Darkslide and Good Lies: the file starts to download, and the page moves on to how to open it.
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-download]');
  if (a) setTimeout(() => document.getElementById(a.dataset.download || 'first-open').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 250);
});

// Good Lies: Android's button turns on once its file is up, and one tap adds the web app where a browser allows that.
{
  const home = document.querySelector('#home');
  if (home) {
    const soon = document.querySelector('#apk');
    fetch('https://api.github.com/repos/k-naka94/k-naka94.github.io/releases?per_page=30').then(r => r.ok ? r.json() : []).then(list => {
      const file = list.flatMap(r => r.assets).find(a => a.state === 'uploaded' && /^good.?lies.*\.apk$/i.test(a.name));
      if (!file) return;
      const get = document.createElement('a');
      get.className = 'button two'; get.id = 'apk'; get.dataset.download = 'android'; get.href = file.browser_download_url;
      get.append(...soon.childNodes); get.querySelector('small').textContent = 'Download for';
      soon.replaceWith(get);
      document.querySelector('#size').textContent = `, ${Math.round(file.size / 1e6)} MB,`;
      document.querySelector('#android').hidden = false;
    }).catch(() => {});

    let ask = null;
    const phone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), hand = document.querySelector('.hand:not(.letter)');
    addEventListener('beforeinstallprompt', e => { if (phone) { e.preventDefault(); ask = e; } });
    home.addEventListener('click', e => {
      if (ask) { e.preventDefault(); ask.prompt(); ask = null; }        // Android: the phone's own question, right here
      else if (!phone) { e.preventDefault(); hand.showModal(); }         // a computer hands it over to your phone
    });                                                                  // iPhone: the app opens with the steps to follow
    for (const box of document.querySelectorAll('.hand')) box.addEventListener('click', e => { if (e.target === box || e.target.closest('.shut')) box.close(); });

    // Feedback: one box, sent to Kyle's inbox. What you typed stays put until it has really gone.
    const say = document.querySelector('#say'), note = document.querySelector('#note');
    if (say) {
      const form = note.querySelector('form'), words = form.elements.message, send = form.querySelector('.button'), line = form.querySelector('[role=status]'), title = note.querySelector('h2'), first = line.textContent;
      say.addEventListener('click', () => {
        if (note.classList.contains('sent')) { note.classList.remove('sent'); title.textContent = 'Send Feedback'; line.textContent = first; }
        note.showModal(); words.focus();
      });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        if (!words.value.trim()) return words.focus();
        send.disabled = true; send.textContent = 'Sending';
        let ok = false;
        try {
          const r = await fetch('https://api.web3forms.com/submit', {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
            body: JSON.stringify({access_key: form.dataset.key, subject: 'Good Lies feedback', from_name: 'Good Lies page', message: words.value.trim(), phone: `${navigator.userAgent} (${screen.width} x ${screen.height})`, botcheck: form.elements.botcheck.checked})});
          ok = r.ok && (await r.json()).success === true;
        } catch { }
        send.disabled = false; send.textContent = 'Send';
        if (!ok) { line.textContent = 'That didn’t go through. Your words are still here, so try again in a moment.'; return; }
        words.value = ''; note.classList.add('sent'); title.textContent = 'Thank you'; line.textContent = 'Kyle has it now.';
      });
    }
  }
}

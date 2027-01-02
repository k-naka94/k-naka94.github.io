// Shows how to put Tachyon on the Home Screen. iOS lets only the person do that, so a small
// drawn iPhone plays every tap in this browser, in order. The buttons moved in iOS 26 and again in 27.

const INK = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const SIGNS = {
  menu: '<path d="M5 7h14M5 12h14M5 17h9"/>', more: '<circle cx="6" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="18" cy="12" r=".9"/>',
  share: '<path d="M12 15V3.5M8 7l4-4 4 4M8 10.5H6.5V20.5h11V10.5H16"/>', down: '<circle cx="12" cy="12" r="9"/><path d="M8 10.5l4 4 4-4"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>', yes: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const sign = (name, x, y, size, color) => `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" ${INK} stroke-width="2.2" color="${color}">${SIGNS[name]}</g>`;
const box = (x, y, w, h, r, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const words = (x, y, text, size = 8, fill = '#f4f1fa', more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="600" fill="${fill}" ${more}>${text}</text>`;
const tap = (x, y) => `<circle class="ring" cx="${x}" cy="${y}" r="13"/><circle class="touch" cx="${x}" cy="${y}" r="7"/>`;
const CARD = '#2a2438', LIGHT = '#f1ecfb', DARK = '#3b1d7c', SOFT = '#ffffff30';
const globe = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#07030f" stroke="#8a58e6" stroke-width="${r / 6}"/><ellipse cx="${x}" cy="${y}" rx="${r * 1.55}" ry="${r * 0.5}" fill="none" stroke="#b497f2" stroke-width="${r / 9}" transform="rotate(-10 ${x} ${y})"/>`;

// Each picture is 120 by 220.
/** The browser with its first button. `where` is top or bottom, and `side` is left or right of the address. */
const page = (where, side, mark) => {
  const y = where === 'top' ? 24 : 199, x = side === 'left' ? 20 : 100;
  return globe(60, 108, 19) + box(7, y - 11, 106, 22, 11, CARD) + words(60, y + 3, 'tachyon', 7.5, '#cfc8dd', 'text-anchor="middle"') + sign(mark, x, y, 13, '#fff') + tap(x, y);
};
const menu = at => { const y = at === 'top' ? 42 : 112; return globe(60, at === 'top' ? 160 : 60, 17) + box(10, y, 100, 76, 12, CARD) + box(14, y + 5, 92, 20, 8, '#4b3a78') + sign('share', 25, y + 15, 12, '#fff') + words(36, y + 18, 'Share') + box(20, y + 36, 62, 6, 3, SOFT) + box(20, y + 54, 48, 6, 3, SOFT) + tap(92, y + 15); };
const sheet = () => globe(60, 48, 15) + box(3, 92, 114, 125, 15, CARD) + [0, 1, 2, 3].map(n => `<circle cx="${20 + n * 27}" cy="118" r="9" fill="${SOFT}"/>`).join('') + [0, 1, 2].map(n => `<circle cx="${20 + n * 27}" cy="160" r="9" fill="${SOFT}"/>`).join('') + `<circle cx="101" cy="160" r="9" fill="${LIGHT}"/>` + sign('down', 101, 160, 13, DARK) + words(101, 180, 'View More', 5.6, '#f4f1fa', 'text-anchor="middle"') + tap(101, 160);
const rows = () => box(3, 20, 114, 197, 15, CARD) + [0, 1, 3, 4].map(n => box(14, 44 + n * 33, 58 - (n % 2) * 14, 6, 3, SOFT) + box(94, 41 + n * 33, 12, 12, 4, SOFT)).join('') + box(7, 101, 106, 25, 8, LIGHT) + words(13, 116.5, 'Add to Home Screen', 7.4, DARK) + sign('add', 102, 113.5, 13, DARK) + tap(60, 113.5);
const name = () => box(3, 20, 114, 197, 15, CARD) + words(12, 40, 'Cancel', 7, '#cfc8dd') + box(83, 29, 28, 17, 8.5, LIGHT) + words(97, 40.5, 'Add', 7.6, DARK, 'text-anchor="middle"') + box(12, 62, 24, 24, 6, '#0b0713') + globe(24, 74, 6) + words(44, 77, 'Tachyon', 8) + box(12, 98, 96, 1, 0, SOFT) + words(12, 117, 'Open as Web App', 7, '#cfc8dd') + box(88, 108, 20, 12, 6, '#3ecf6e') + '<circle cx="102" cy="114" r="4.8" fill="#fff"/>' + tap(97, 37.5);
const apps = () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => box(12 + (n % 4) * 26, 30 + Math.floor(n / 4) * 34, 18, 18, 5, SOFT)).join('') + box(90, 98, 18, 18, 5, '#0b0713') + globe(99, 107, 4.6) + words(99, 124, 'Tachyon', 5.4, '#f4f1fa', 'text-anchor="middle"') + box(8, 186, 104, 27, 11, '#ffffff1c') + tap(99, 107);

const SHARE = ['share', 'Tap Share'], MORE = ['down', 'Tap View More', sheet], ADD = ['add', 'Tap Add to Home Screen', rows], YES = ['yes', 'Tap Add', name];

/** The steps in this browser, or nothing if it can't do it. `point` is where the real first button is. */
export function steps(browser, version, pad) {
  const first = (mark, text, where, side, hint) => [mark, text, () => page(where, side, mark), hint], rest = [MORE, ADD, YES];
  if (pad) return { list: [first('share', 'Tap Share at the top', 'top', 'right'), ...rest] };
  if (browser === 'Safari' && version >= 27) return { point: 'menu', list: [first('menu', 'Tap the three lines', 'bottom', 'left', 'Beside the address'), [...SHARE, () => menu('bottom')], ...rest] };
  if (browser === 'Safari') return { point: 'more', list: [first('more', 'Tap the three dots', 'bottom', 'right', 'No dots? Start at 2'), [...SHARE, () => menu('bottom')], ...rest] };
  const maybe = [['down', 'Tap View More', sheet, 'If you see it'], ADD, YES];
  if (browser === 'Chrome' || browser === 'DuckDuckGo') return { list: [first('share', 'Tap Share', 'top', 'right', 'Beside the address'), ...maybe] };
  if (browser === 'Edge' || browser === 'Firefox') return { list: [first('menu', 'Tap the three lines', 'bottom', 'right', 'At the bottom'), [...SHARE, () => menu('bottom')], ...maybe] };
  if (browser) return { list: [first('share', 'Tap Share', 'bottom', 'right', "Or in the menu"), ...maybe] };
  return null;
}

/** The drawn iPhone with the list beside it. It plays by itself, and a tap on a line shows that one. */
export function guide({ list }) {
  const all = [...list, [null, 'Open Tachyon', apps, 'It connects by itself']], e = document.createElement('div'); e.className = 'guide';
  const phone = document.createElement('div'), lines = document.createElement('ol'); phone.className = 'phone';
  all.forEach(([mark, text, , hint], n) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span>${mark ? `<svg viewBox="0 0 24 24" ${INK} stroke-width="1.9" aria-hidden="true">${SIGNS[mark]}</svg>` : '<img src="icon-192.png" alt="">'}</span>`;
    const say = document.createElement('div'); say.textContent = `${n + 1}. ${text}`; if (hint) { const s = document.createElement('small'); s.textContent = hint; say.append(s); }
    b.append(say); b.onclick = () => { turn(n); rest = performance.now() + 6000; }; li.append(b); lines.append(li);
  });
  let at = -1, rest = 0;
  const turn = n => { at = n; phone.innerHTML = `<svg viewBox="0 0 120 220" aria-hidden="true" font-family="-apple-system,system-ui,sans-serif">${all[n][2]()}</svg>`; [...lines.children].forEach((li, k) => li.classList.toggle('now', k === n)); };
  turn(0); e.append(phone, lines);
  const clock = setInterval(() => { if (!e.isConnected) { if (at > 0 || performance.now() > 5000) clearInterval(clock); return; } if (performance.now() > rest) turn((at + 1) % all.length); }, 2600);
  return e;
}

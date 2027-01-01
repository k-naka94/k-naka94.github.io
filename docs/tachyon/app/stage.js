// The globe and everything that moves around it. Only arithmetic, and the same as the other versions.
const { PI, abs, cos, exp, max, min, pow, round, sin } = Math;
const clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, u) => a + (b - a) * u, unit01 = v => clamp(v, 0, 1);
const ease = u => 1 - pow(1 - u, 3), back = u => 1 + 2.9 * pow(u - 1, 3) + 1.9 * pow(u - 1, 2);
const pose = o => ({ x: 0, y: 0, size: 1, stretch: 1, turn: 0, depth: 0, opacity: 1, ...o });
const WORDS = { photo: 'photo', video: 'video', text: 'note', other: 'file' };

export class Stage {
  phase = 'hold'; answer = 'none'; piles = []; arrivals = [];
  width = 400; height = 640; progress = -1; lost = false; lit = 1; calling = false; reading = false; calm = false;
  finger = null; time = 6; flow = 0; open = null; focused = null; spin = 0.6; drift = 1;
  lights = Array.from({ length: 16 }, () => pose({ opacity: 0 }));

  get tall() { return this.height > this.width; }
  get unit() { return this.tall ? clamp(this.width / 500, 0.72, 1.1) : clamp(min(this.width / 960, this.height / 640), 0.62, 1.5); }
  get cx() { return this.width / 2; }
  get cy() { return this.height * (this.tall ? 0.46 : 0.47); }
  get radius() { return (92 + this.flow * 3) * this.unit; }
  get spread() { return clamp(Math.trunc((this.width - 90) / 52), 4, 10); }
  get tiles() { return this.piles.flatMap(p => p.tiles); }
  get landed() { return this.arrivals.flatMap(p => p.tiles); }
  get count() { return this.piles.reduce((n, p) => n + p.tiles.length, 0); }
  get summary() { return this.piles.map(p => p.label).join(', '); }

  gather(all, old) {
    const order = new Map();
    for (const t of all) {
      const k = t.item.group;
      if (!order.has(k)) order.set(k, { key: k, tiles: [], tag: old.find(p => p.key === k)?.tag ?? pose({ opacity: 0 }) });
      order.get(k).tiles.push(t);
    }
    for (const p of order.values()) p.label = `${p.tiles.length} ${WORDS[p.key] ?? p.key + ' file'}${p.tiles.length === 1 ? '' : 's'}`;
    return [...order.values()];
  }
  add(items) {
    if (this.phase !== 'hold') return false;
    const fresh = items.map((item, k) => ({ item, pose: pose({ x: this.cx, y: this.height, size: 0.4, turn: k % 2 ? 35 : -35, opacity: 0 }), along: 0, hold: 0, late: min(1, k * 0.05), shown: true }));
    this.piles = this.gather([...this.tiles, ...fresh], this.piles);
    return true;
  }
  remove(tile) { if (this.phase !== 'hold') return; this.piles = this.gather(this.tiles.filter(t => t !== tile), this.piles); this.focused = null; }
  swap(tile, item) { if (this.phase !== 'hold' || !this.tiles.includes(tile)) return false; tile.item = item; this.piles = this.gather(this.tiles, this.piles); this.focused = null; return true; }
  clear() { this.piles = []; this.answer = 'none'; this.progress = -1; this.phase = 'hold'; this.close(); }
  send() {
    this.answer = 'none'; this.close(); this.phase = 'flight';
    this.piles.forEach((p, g) => p.tiles.forEach((t, j) => { t.along = 0; t.hold = g * 0.32 + min(j, 12) * 0.09; }));
  }
  reply(yes) {
    if (this.phase !== 'flight' || this.answer === 'no') return;
    this.answer = yes ? 'yes' : 'no';
    if (!yes) this.tiles.forEach((t, k) => { t.hold = min(k, 24) * 0.05; });
  }
  arrive(items) { this.arrivals = this.gather(items.slice(0, 60).map((item, k) => ({ item, pose: pose({ opacity: 0 }), along: 0, late: 0, hold: 0.1 + min(k, 24) * 0.07, shown: true })), []); }
  forget() { this.arrivals = []; }
  close() { this.open = null; this.focused = null; }

  gap(count) { const n = min(count, this.spread); return n < 2 ? 0 : min(92, min(this.width - (this.tall ? 104 : 190), 720) / (n - 1)); }
  home(g, groups, j, count, fanned) {
    const { width, height, cx, cy, unit, tall, spread } = this;
    const reach = min((groups === 1 ? 300 : 346) * unit, width / 2 - (tall ? 62 : 84));
    const flat = tall ? min(1.55, (cy - 96) / reach) : min(0.5, (cy - 78) / reach);
    const a = 2 * PI * g / groups + this.spin, z = sin(a), fan = fanned && count > 1;
    const s = ((groups > 6 ? 0.72 : 0.9) + 0.13 * z) * mix(0.8, 1, unit01((unit - 0.62) / 0.38)), many = min(count, spread);
    let x = 0, y = 0, r = 0;
    if (fan) { const c = min(j, many - 1) - (many - 1) / 2; x = c * this.gap(count) / s; y = c * c * 2 - 16; r = c * min(4, 20 / many); }
    else if (j > 0) { const q = min(j, 5), d = j % 2 ? 1 : -1; x = d * (5 + q * 4.5); y = -q * 2.5; r = d * (2.5 + q * 2.6); }
    const edge = tall ? 54 : 72, room = fan ? min(width / 2 - edge, (many - 1) * this.gap(count) / 2) : 0;
    const px = clamp(cx + cos(a) * reach, edge + room, width - edge - room);
    const py = clamp(cy + z * reach * flat - 18 + sin(this.time * 0.8 + g * 2) * 4, 72, height - 96);
    return { x: px, y: py, pose: pose({ x: px + x * s, y: py + y * s, size: fan ? s * 1.04 : s, turn: r + (fan ? 0 : cos(a) * 4), depth: (fan ? 600 : 200) + z * 90 - j }) };
  }
  // A short lean back, then one fast pull straight to the globe, stretching on the way.
  into(h, u) {
    const { cx, cy } = this, lean = sin(unit01(u / 0.28) * PI) * 0.07, k = pow(unit01((u - 0.14) / 0.86), 2.6), d = 1 + lean - k;
    const x0 = h.x - cx, y0 = h.y - cy, a = k * 0.5, x = x0 * cos(a) - y0 * sin(a), y = x0 * sin(a) + y0 * cos(a);
    const pull = sin(unit01(k * 1.05) * PI), near = unit01((1 - d - 0.35) / 0.65);
    return pose({ x: cx + x * d, y: cy + y * d, size: h.size * mix(1, 0.05, pow(near, 1.2)), stretch: abs(x) > abs(y) ? 1 + pull * 0.55 : 1 / (1 + pull * 0.55), turn: h.turn * (1 - k), depth: 300, opacity: unit01((1 - u) * 9) });
  }
  spit(h, u, i) {
    const e = back(u), l = sin(u * PI);
    return pose({ x: mix(this.cx, h.x, e) + sin(i * 2.4) * l * 46, y: mix(this.cy, h.y, e) - l * (110 + i % 4 * 26) * this.unit, size: h.size * mix(0.07, 1, ease(unit01(u * 1.5))), turn: h.turn + (1 - u) * (1 - u) * (i % 2 ? 1 : -1) * 300, depth: 420 - i, opacity: unit01(u * 10) });
  }
  berth(g, groups, j) {
    const step = min(150 * this.unit, (this.width - (this.tall ? 90 : 120)) / groups), q = min(j, 5), d = !j ? 0 : j % 2 ? 1 : -1;
    return pose({ x: this.cx + (g - (groups - 1) / 2) * step + d * (3 + q * 3.5), y: this.height - 122 * min(1, this.unit) - q * 2, size: 0.84 * min(1, this.unit + 0.1), turn: d * (2.5 + q * 2.6), depth: 500 - j });
  }

  // Touch
  within(x, y, h, half, up, down) { return abs(x - h.x) < half && y > h.y - up && y < h.y + down; }
  choose(x, y, g, exactly) {
    const p = this.piles[g], n = p.tiles.length, many = min(n, this.spread), fan = this.home(g, this.piles.length, 0, n, true), half = (many - 1) * this.gap(n) / 2 + 96;
    if (!(exactly ? this.within(x, y, fan, half - 30, 96, 84) : this.within(x, y, fan, half, 130, 130))) return false;
    const place = many < 2 ? 0 : (x - fan.x) / this.gap(n) + (many - 1) / 2, j = round(clamp(place, 0, many - 1)), old = p.tiles.indexOf(this.focused);
    if (old < 0 || (old !== j && abs(place - old) > 0.6)) this.focused = p.tiles[j]; // A clear move, so it never flickers between two.
    return true;
  }
  slide(x, y) { this.finger = [x, y]; const g = this.piles.findIndex(p => p.key === this.open); if (this.phase === 'hold' && g >= 0) this.choose(x, y, g, false); }
  tap(x, y) {
    if (this.phase !== 'hold') return null;
    const now = this.piles.findIndex(p => p.key === this.open);
    if (now >= 0 && this.choose(x, y, now, true)) return this.focused;
    this.close();
    const g = this.piles.findIndex((p, i) => this.within(x, y, this.home(i, this.piles.length, 0, p.tiles.length, false), 74, 74, 78));
    if (g < 0) return null;
    if (this.piles[g].tiles.length === 1) return this.piles[g].tiles[0];
    this.open = this.piles[g].key; this.choose(x, y, g, false);
    return null;
  }
  arrivalAt(x, y) {
    for (let g = 0; g < this.arrivals.length; g++) { const b = this.berth(g, this.arrivals.length, 0); if (abs(x - b.x) < 62 && abs(y - b.y) < 66) return this.arrivals[g].tiles[0]; }
    return null;
  }

  get resting() {
    return this.phase === 'hold' && this.progress < 0 && !this.calling && this.open === null && !this.finger &&
      this.arrivals.every(p => p.tiles.every(t => t.along >= 1)) && this.tiles.every(t => t.late <= 0 && t.pose.opacity > 0.98);
  }
  step(dt) {
    const { calm } = this, soft = k => calm ? 1 : 1 - exp(-dt * k);
    this.time += dt;
    this.drift += ((this.finger || this.open !== null || this.reading ? 0 : 1) - this.drift) * (1 - exp(-dt * 6));
    if (!calm) this.spin += dt * 0.11 * this.drift;
    const goal = this.phase === 'hold' || this.answer === 'no' ? 0 : 1; let rest = 0, gone = 0, n = 0;
    this.piles.forEach((pile, g) => {
      const fan = pile.key === this.open, size = pile.tiles.length;
      pile.tiles.forEach((t, j) => {
        const k = n++;
        if (this.phase === 'flight') {
          if (calm) t.along = goal;
          else if (t.hold > 0) t.hold -= dt;
          else if (goal > t.along) t.along = min(1, t.along + dt);
          else if (goal < t.along) t.along = max(0, t.along - dt / 0.95);
        } else t.along = goal;
        if (t.along <= 0) rest++; else if (t.along >= 1) gone++;
        t.shown = j < (fan ? this.spread : 7) || (t.along > 0 && t.along < 1 && j < 40);
        const h = this.home(g, this.piles.length, j, size, fan).pose;
        if (fan && t === this.focused) { h.depth += 80; if (size > 1) { h.y -= 14; h.size *= 1.14; h.turn *= 0.3; } }
        if (t.late > 0) { t.late -= dt; return; }
        const want = t.along <= 0 ? h : t.along >= 1 ? pose({ x: this.cx, y: this.cy, size: 0.06, depth: 200, opacity: 0 }) : this.answer === 'no' ? this.spit(h, 1 - t.along, k) : this.into(h, t.along);
        const u = soft(t.along > 0 ? 26 : 9), p = t.pose;
        t.pose = { x: mix(p.x, want.x, u), y: mix(p.y, want.y, u), size: mix(p.size, want.size, u), stretch: want.stretch, turn: mix(p.turn, want.turn, u), depth: want.depth, opacity: want.opacity };
      });
      const h = this.home(g, this.piles.length, 0, size, fan), still = this.phase === 'hold' && pile.tiles.every(t => t.along <= 0 && t.late <= 0);
      pile.tag = pose({ x: h.x, y: h.y + 64 * h.pose.size + (fan ? 44 : 22), depth: h.pose.depth + 20, opacity: pile.tag.opacity + ((still ? 1 : 0) - pile.tag.opacity) * soft(8) });
    });
    this.arrivals.forEach((pile, g) => {
      const groups = this.arrivals.length;
      pile.tiles.forEach((t, j) => {
        if (calm) t.along = 1; else if (t.hold > 0) t.hold -= dt; else t.along = min(1, t.along + dt / 0.95);
        t.shown = j < 7 || t.along < 1;
        const b = this.berth(g, groups, j), e = ease(t.along), l = sin(t.along * PI), i = g * 7 + j;
        t.pose = t.along >= 1 ? b : pose({ x: mix(this.cx, b.x, e) + sin(i * 1.9) * l * 40, y: mix(this.cy, b.y, back(t.along)) - l * 70, size: b.size * mix(0.06, 1, e), turn: b.turn + (1 - e) * (i % 2 ? 1 : -1) * 200, depth: 520 - j, opacity: t.along <= 0 ? 0 : unit01(t.along * 8) });
      });
      const b = this.berth(g, groups, 0);
      pile.tag = pose({ x: b.x, y: b.y + 72 * b.size + 6, depth: 560, opacity: unit01(pile.tag.opacity + (pile.tiles.every(t => t.along >= 1) ? dt * 5 : -1)) });
    });
    const busy = !this.lost && ((this.phase === 'flight' && gone < n) || this.calling || (this.progress >= 0 && this.progress < 1));
    this.lit += ((this.lost ? 0.34 + 0.12 * sin(this.time * 2.6) : 1) - this.lit) * soft(5);
    this.flow += ((busy ? 1 : this.phase === 'flight' ? 0.25 : 0) - this.flow) * soft(3);
    this.lights.forEach((light, i) => {
      const far = (26 + i % 4 * 11) * this.unit, a = this.time * (1.5 - i % 4 * 0.22) + i * 2.4, on = this.phase === 'flight' && this.answer === 'none' && i < gone ? 1 : 0;
      light.opacity += (on - light.opacity) * soft(4);
      light.x = this.cx + cos(a) * far * light.opacity; light.y = this.cy + sin(a) * far * 0.72 * light.opacity;
    });
    if (this.phase === 'flight' && this.answer === 'no' && rest === n) { this.phase = 'hold'; this.answer = 'none'; }
  }
}

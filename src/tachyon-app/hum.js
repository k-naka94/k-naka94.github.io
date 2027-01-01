// The app's sounds. Phones only allow sound after a touch, so nothing is loaded before one.
const LOOPS = ['orbit-light', 'orbit-heavy', 'pull'], NOTES = ['send', 'done', 'back', 'offer'];
export class Hum {
  constructor() { this.on = localStorage.getItem('sound') !== 'off'; this.sounds = {}; this.gains = []; this.rates = []; this.want = { audible: true, weight: 0, level: 0, rise: 0 }; }
  async wake() {
    if (!this.on) return;
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    try { navigator.audioSession && (navigator.audioSession.type = 'ambient'); } catch { /* Not on this phone. */ } // Mixes with music and respects the silent switch.
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const load = async name => { try { this.sounds[name] = await ctx.decodeAudioData(await (await fetch(`sounds/${name}.wav`)).arrayBuffer()); } catch { /* Silence is fine. */ } };
    NOTES.forEach(load);
    await Promise.all(LOOPS.map(load));
    LOOPS.forEach((name, i) => {
      if (!this.sounds[name]) return;
      const s = ctx.createBufferSource(), g = this.gains[i] = ctx.createGain(); s.buffer = this.sounds[name]; s.loop = true; g.gain.value = 0; s.connect(g).connect(ctx.destination); s.start(); this.rates[i] = s.playbackRate;
    });
    this.tune();
  }
  toggle() { this.on = !this.on; localStorage.setItem('sound', this.on ? 'on' : 'off'); if (this.on) this.wake(); this.tune(); return this.on; }
  play(name) { const ctx = this.ctx; if (!this.on || !ctx || !this.sounds[name] || document.hidden) return; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = 0.62; s.buffer = this.sounds[name]; s.connect(g).connect(ctx.destination); s.start(); }
  set(change) { if (Object.keys(change).some(k => this.want[k] !== change[k])) { Object.assign(this.want, change); this.tune(); } }
  tune() {
    if (!this.ctx) return;
    const { audible, weight, level, rise } = this.want, hum = this.on && audible, t = this.ctx.currentTime;
    [hum ? (1 - weight * 0.6) * 0.17 : 0, hum ? weight * 0.2 : 0, this.on ? level * 0.2 : 0].forEach((v, i) => this.gains[i]?.gain.setTargetAtTime(v, t, 0.5));
    if (level > 0) this.rates[2]?.setTargetAtTime(0.75 + 0.25 * rise, t, 0.5);
  }
  hush(hidden) { if (this.ctx) (hidden ? this.ctx.suspend() : this.on ? this.ctx.resume() : Promise.resolve()).catch(() => {}); }
}

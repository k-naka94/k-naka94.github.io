// The black globe, its light and the dark glass around it. The same shader as on the other systems.
const VERTEX = '#version 300 es\nout vec2 at;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));at=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}';
export class Globe {
  constructor(canvas, fragment) {
    this.canvas = canvas; this.fragment = fragment; this.detail = 1; this.slow = 0;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.gl = null; });
    canvas.addEventListener('webglcontextrestored', () => this.start());
    this.start();
  }
  start() {
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error("The globe can't be drawn", gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, this.fragment)); gl.linkProgram(p); gl.useProgram(p);
    this.spots = {}; this.spot = name => this.spots[name] ??= gl.getUniformLocation(p, name);
    this.gl = gl;
    for (const [k, v] of [['lens', 0.6], ['hawk', 0.6], ['grainy', 1]]) gl.uniform1f(this.spot(k), v);
    gl.uniform4f(this.spot('tint'), 0.0296, 0.0296, 0.0328, 1); this.color(this.tint);
  }
  /** Its light in this phone's color, or in Tachyon's own purple. */
  color(tint) {
    this.tint = tint; if (!this.gl) return;
    let c = [90, 47, 176];
    if (tint) {
      // As deep as the purple, so the light keeps its richness and the words stay easy to read.
      c = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16)); const low = Math.min(...c), most = Math.max(...c);
      c = c.map(v => (v - low * 0.45) / (most - low * 0.45) * 168);
    }
    this.gl.uniform4f(this.spot('purple'), c[0] / 255, c[1] / 255, c[2] / 255, 1);
  }
  fit(width, height) { this.width = width; this.height = height; const sharp = devicePixelRatio || 1; this.detail = Math.min(1, Math.sqrt(2e6 / (width * height * sharp * sharp))); this.size(); }
  size() { const sharp = (devicePixelRatio || 1) * this.detail; this.canvas.width = Math.max(1, Math.round(this.width * sharp)); this.canvas.height = Math.max(1, Math.round(this.height * sharp)); }
  /** Draws less finely until the graphics chip keeps up. */
  pace(ms) { this.slow = ms > 30 ? this.slow + 1 : Math.max(0, this.slow - 1); if (this.slow > 30 && this.detail > 0.4) { this.slow = 0; this.detail = Math.max(0.4, this.detail * 0.8); this.size(); } }
  draw(s) {
    const gl = this.gl; if (!gl) return;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    for (const [k, v] of [['t', s.time], ['flow', s.flow], ['lit', s.lit], ['radius', s.radius], ['progress', s.progress], ['ratio', this.canvas.width / this.width]]) gl.uniform1f(this.spot(k), v);
    gl.uniform2f(this.spot('size'), this.width, this.height); gl.uniform2f(this.spot('center'), s.cx, s.cy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

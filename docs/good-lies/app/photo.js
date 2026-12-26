// Good Lies profile picture: chosen on the phone, fitted here, and kept small so it travels with your backup
const face = () => S.me.pic ? `<img src="${esc(S.me.pic)}" alt="">` : '', initial = () => S.me.name ? esc(S.me.name.trim()[0].toUpperCase()) : ico.me;
const faceInput = '<input type="file" class="fi" accept="image/*" hidden>', wireFace = () => $$('.fi').forEach(i => i.onchange = e => { pickFace(e.target.files[0]); e.target.value = ''; });
function pickFace(file) {
  if (!file) return; const im = new Image(), url = URL.createObjectURL(file), bad = () => { URL.revokeObjectURL(url); toast('That picture didn’t open. Try another one.'); };
  im.onerror = bad; im.onload = () => { const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return bad(); const k = Math.min(1, 1200 / Math.min(w, h), 4000 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); fitFace(c); }; im.src = url;
}
function fitFace(src) { // drag to move, pinch or slide to zoom
  const w = src.width, h = src.height, m = Math.min(w, h), at = { z: 1, x: w / 2, y: h > w ? Math.max(m / 2, h * .42) : h / 2 };
  sheet(`<h3>Fit your picture</h3><p class="dim sm">Drag to move it. Pinch or use the slider to zoom.</p><canvas id="fc2" width="780" height="780" class="crop" role="img" aria-label="Your picture, cropped to a circle"></canvas><input type="range" id="fz2" min="1" max="4" step=".01" value="1" aria-label="Zoom"><button class="btn go" id="f1" style="margin-top:14px">Use this picture</button><button class="btn" id="f2">Cancel</button>`, () => {
    const cv = $('#fc2'), g = cv.getContext('2d'), P = new Map(); let far = 0;
    const draw = () => { const r = m / at.z / 2; at.x = clamp(at.x, r, w - r); at.y = clamp(at.y, r, h - r); g.clearRect(0, 0, 780, 780); g.drawImage(src, at.x - r, at.y - r, r * 2, r * 2, 0, 0, 780, 780); }, zoom = z => { at.z = clamp(z, 1, 4); $('#fz2').value = at.z; draw(); };
    ['touchstart', 'touchend'].forEach(t => cv.addEventListener(t, e => e.stopPropagation(), { passive: true })); // or a drag down would close the sheet
    cv.onpointerdown = e => { P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); far = 0; };
    cv.onpointermove = e => { const a = P.get(e.pointerId); if (!a) return; const b = [e.clientX, e.clientY], k = m / at.z / cv.clientWidth; at.x -= (b[0] - a[0]) * k / P.size; at.y -= (b[1] - a[1]) * k / P.size; P.set(e.pointerId, b); if (P.size === 2) { const [p, q] = [...P.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (far) return zoom(at.z * d / far), void (far = d); far = d; } draw(); };
    cv.onpointerup = cv.onpointercancel = e => { P.delete(e.pointerId); far = 0; }; $('#fz2').oninput = e => zoom(+e.target.value); draw();
    $('#f2').onclick = () => profile(); $('#f1').onclick = () => { const o = document.createElement('canvas'), r = m / at.z / 2; o.width = o.height = 240; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.fillStyle = '#143a2b'; c.fillRect(0, 0, 240, 240); c.drawImage(src, at.x - r, at.y - r, r * 2, r * 2, 0, 0, 240, 240); S.me.pic = o.toDataURL('image/jpeg', .86); save(); if (tab === 'play' && !H) playTab(); profile(); };
  });
}
function faceSheet() {
  sheet(`<h3>Your picture</h3><span class="av big">${face()}</span><label class="btn go" style="margin-top:20px">Choose another${faceInput}</label><button class="btn" id="fx">Back</button><button class="ln red" id="fr">Remove it</button>`, () => { wireFace(); $('#fx').onclick = () => profile(); $('#fr').onclick = () => { delete S.me.pic; save(); if (tab === 'play' && !H) playTab(); profile(); }; });
}

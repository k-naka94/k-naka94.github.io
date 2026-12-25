// The edge of a pane brightens where the pointer is near it. Nothing here runs on touch screens.
for (const shot of document.querySelectorAll('.shot')) {
  const sheet = document.createElement('span');
  sheet.className = 'shot-glass';
  shot.replaceWith(sheet);
  sheet.append(shot);
}
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const panes = document.querySelectorAll('.feed a,.latest a,.trio>div,.steps li,.spec,.mac,.shot-glass,.strip a');
  let next = 0;
  addEventListener('pointermove', e => {
    next ||= requestAnimationFrame(() => {
      next = 0;
      const boxes = [...panes].map(p => p.getBoundingClientRect());
      panes.forEach((p, i) => {
        const b = boxes[i];
        if (b.bottom < -300 || b.top > innerHeight + 300) return;
        p.style.setProperty('--x', `${e.clientX - b.left}px`);
        p.style.setProperty('--y', `${e.clientY - b.top}px`);
      });
    });
  }, {passive: true});
}

// For someone who came from the website to put the web app on their phone. The iPhone and Android apps never show this
let installer = null, homeOpen = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if (homeOpen) homeOpen(); });
const UA = navigator.userAgent, APPLE = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), BOXED = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|LinkedInApp|GSA\/|; wv\)/.test(UA) || (APPLE && !/Safari\//.test(UA)); // BOXED: a page opened inside another app, which can't save icons
const wantsHome = () => !window.NATIVE && !window.claude && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches && (APPLE || DROID) && /[?&]add\b/.test(location.search);
const shareIcon = '<svg class="i" viewBox="0 0 24 24"><path d="M12 14.500V3.500M8 7l4-3.800L16 7M8 10.500H6.500a1.500 1.500 0 0 0-1.500 1.500v7a1.500 1.500 0 0 0 1.500 1.500h11a1.500 1.500 0 0 0 1.500-1.500v-7a1.500 1.500 0 0 0-1.500-1.500H16"/></svg>', plusIcon = '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/></svg>';
function homeGuide(then) { // then: what a new golfer sees next
  const leave = () => { homeOpen = null; history.replaceState(null, '', location.pathname); closeSheet(); if (then) then(); }, step = (n, t, d, pic) => `<li><div class="hd1" aria-hidden="true">${pic}</div><h4><span class="num">${n}</span>${t}</h4><p>${d}</p></li>`;
  const top = t => `<div class="hd0"><img src="icon.png" width="60" height="60" alt=""><div><h3 style="margin:0">${t}</h3><p class="dim sm">It opens full screen, like any other app.</p></div></div>`, later = '<button class="btn" id="hx">Not now, just look around</button>';
  const draw = () => {
    if (BOXED) return sheet(`${top('Open this in ' + (APPLE ? 'Safari' : 'Chrome'))}<p style="margin-top:16px">You’re inside another app right now, and only ${APPLE ? 'Safari' : 'Chrome'} can add Good Lies to your Home Screen. Copy the link, open ${APPLE ? 'Safari' : 'Chrome'} and paste it in.</p><button class="btn go" id="hc" style="margin-top:18px">Copy the link</button>${later}`, () => { $('#hx').onclick = leave; $('#hc').onclick = async e => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = 'Copied'; } catch (x) { e.target.textContent = location.host + location.pathname; } }; });
    if (APPLE) return sheet(`${top('Put Good Lies on your Home Screen')}<ol class="hd">
      ${step(1, 'Tap ••• and then Share', '••• is next to the address. If you don’t see it, tap the Share button itself.', `<span class="ab"><i>${esc(location.host)}</i><b class="ring">•••</b></span><span class="ar">${ico.r || '›'}</span><span class="rw ring">${shareIcon}Share</span>`)}
      ${step(2, 'Tap Add to Home Screen', 'It’s further down the list. Scroll, or tap View More.', `<span class="rw wide ring">Add to Home Screen${plusIcon}</span>`)}
      ${step(3, 'Tap Add', 'Leave Open as Web App turned on.', '<span class="rw wide">Open as Web App<em class="tg"></em></span><span class="rw add ring">Add</span>')}
    </ol><p class="dim sm" style="margin:2px 0 4px">That’s it. Open Good Lies from your Home Screen from now on, so your rounds stay in one place.</p>${later}`, () => $('#hx').onclick = leave);
    sheet(`${top('Put Good Lies on your Home Screen')}${installer ? '<button class="btn go" id="hi" style="margin-top:20px">Add it now</button>' : `<ol class="hd">${step(1, 'Open the browser’s menu', 'In Chrome it’s ⋮, next to the address.', `<span class="ab"><i>${esc(location.host)}</i><b class="ring">⋮</b></span>`)}${step(2, 'Tap Add to Home screen', 'Some browsers call it Install app. Then confirm.', `<span class="rw wide ring">Add to Home screen${plusIcon}</span>`)}</ol>`}${later}`, () => {
      $('#hx').onclick = leave; if ($('#hi')) $('#hi').onclick = async () => { const p = installer; installer = null; p.prompt(); const { outcome } = await p.userChoice; if (outcome === 'accepted') { leave(); toast('Good Lies is on its way to your Home Screen.'); } else draw(); };
    });
  };
  homeOpen = () => { if (!BOXED && !APPLE) draw(); }; draw();
}

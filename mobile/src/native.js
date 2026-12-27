// What Good Lies gets from being a real app. The same web app runs inside; this file only swaps in the phone's own parts.
import { Capacitor, registerPlugin } from '@capacitor/core';

// Asked for by name, so none of their browser versions come along
const [App, Filesystem, Geolocation, Haptics, LockScreen, Share, SplashScreen] = ['App', 'Filesystem', 'Geolocation', 'Haptics', 'LockScreen', 'Share', 'SplashScreen'].map(n => registerPlugin(n));

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('nat');
  const put = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true });

  /* ---- GPS: the phone's own, so it asks once, in our words ---- */
  const trouble = e => { const t = `${e && e.code} ${e && e.message}`; return { code: /GLOC-00(03|07|08|09|18)|denied/i.test(t) ? 1 : /GLOC-0010/.test(t) ? 3 : 2, message: t }; }; // 1 means location is off or not allowed
  const watches = new Map(); let next = 1;
  put('geolocation', {
    getCurrentPosition(ok, no = () => { }, o = {}) { Geolocation.getCurrentPosition({ timeout: 12000, maximumAge: 60000, ...o, enableHighAccuracy: true }).then(ok, e => no(trouble(e))); }, // always precise, so Android never asks twice
    watchPosition(ok, no = () => { }, o = {}) {
      const id = next++, w = { on: true, key: null }; watches.set(id, w);
      const go = async () => {
        if (!w.on) return;
        const key = await Geolocation.watchPosition({ timeout: 20000, maximumAge: 4000, ...o, enableHighAccuracy: true, interval: 3000, minimumUpdateInterval: 1500 }, (p, e) => {
          if (!w.on) return; if (p) return ok(p); const t = trouble(e); no(t);
          if (t.code !== 1 && w.key) { const old = w.key; w.key = null; Geolocation.clearWatch({ id: old }).catch(() => { }); setTimeout(go, 4000); } // lost for a moment: start over quietly
        }).catch(e => { if (w.on) no(trouble(e)); return null; });
        if (!w.on) { if (key) Geolocation.clearWatch({ id: key }).catch(() => { }); } else w.key = key;
      };
      go(); return id;
    },
    clearWatch(id) { const w = watches.get(id); if (!w) return; watches.delete(id); w.on = false; if (w.key) Geolocation.clearWatch({ id: w.key }).catch(() => { }); }
  });
  const ask = navigator.permissions && navigator.permissions.query.bind(navigator.permissions);
  put('permissions', { query: async d => d.name !== 'geolocation' ? ask(d) : { state: await Geolocation.checkPermissions().then(s => s.location === 'granted' || s.coarseLocation === 'granted' ? 'granted' : 'prompt', () => 'denied') } });

  /* ---- a light tap in the hand, which a web page can't do on iPhone ---- */
  put('vibrate', () => { Haptics.impact({ style: 'LIGHT' }).catch(() => { }); return true; });

  /* ---- rounds: the usual copy, plus one in the app's own files that iOS never clears to save space ---- */
  const KEY = 'gimme1', FILE = n => ({ path: `good-lies-${n}.json`, directory: 'DATA', encoding: 'utf8' });
  let turn = 0, timer = 0, busy = Promise.resolve(), last = '';
  const write = () => { clearTimeout(timer); timer = 0; const now = localStorage.getItem(KEY); if (!now || now === last) return busy; last = now; const slot = turn = 1 - turn; return busy = busy.then(() => Filesystem.writeFile({ ...FILE(slot), data: `{"at":${Date.now()},"s":${now}}` })).catch(() => { last = ''; }); }; // two files, written in turn, so a crash halfway never costs the older one
  const read = async n => { try { const j = JSON.parse((await Filesystem.readFile(FILE(n))).data); return j && j.s && j.s.v === 1 ? { ...j, n } : null; } catch (e) { return null; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });

  App.addListener('backButton', () => { if (!(window.goBack && goBack())) App.minimizeApp(); }); // Android

  /* ---- a friend's map: goodlies://m/... opens the app and hands it over ---- */
  let link = ''; const hand = () => { if (link && window.gotMap) { const l = link; link = ''; window.gotMap(l); } }, took = u => { if (/^goodlies:\/\/m\//.test(u || '')) { link = u; if (window.NATIVE && window.NATIVE.up) hand(); } };
  App.addListener('appUrlOpen', e => took(e && e.url)); App.getLaunchUrl().then(r => took(r && r.url), () => { });

  /* ---- yardages on the locked screen: the app says which hole, the phone does the measuring (ios/App/App/LockScreen.swift, android YardageService.java) ---- */
  const lock = Capacitor.isPluginAvailable('LockScreen') ? {
    ok: true, on: false, why: '', fix: Capacitor.getPlatform() === 'ios' ? 'Turn on Live Activities for Good Lies in Settings' : 'Allow notifications for Good Lies in Settings',
    took(r) { lock.on = !!r.on; lock.why = r.why || ''; if ('ok' in r) lock.ok = r.ok; },
    says() { return !lock.ok ? lock.fix : lock.on ? 'On your Lock Screen now' : lock.why || 'Shows whenever you’re in a round'; }, // so a phone that isn't showing it can tell you why
    check() { return LockScreen.available().then(lock.took, () => { }); },
    show(hole) { LockScreen.show({ hole: JSON.stringify(hole) }).then(lock.took, e => { lock.why = String(e && e.message || e); }); }, example(hole) { LockScreen.example({ hole: JSON.stringify(hole) }).then(lock.check, () => { }); }, hide() { LockScreen.hide().catch(() => { }); }
  } : null;
  if (lock) { lock.check(); LockScreen.hide().catch(() => { }); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock.check(); }); }

  window.NATIVE = {
    lock,
    platform: Capacitor.getPlatform(),
    keep() { if (!timer) timer = setTimeout(write, 1500); },
    async ready() { // before the app reads its data
      const f = (await Promise.all([read(0), read(1)])).filter(Boolean).sort((a, b) => b.at - a.at)[0]; if (f) turn = f.n;
      let mine = null; try { mine = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!(mine && mine.v === 1) && f) localStorage.setItem(KEY, JSON.stringify(f.s));
    },
    shown() { SplashScreen.hide().catch(() => { }); window.NATIVE.up = true; setTimeout(hand, 300); },
    send(url, text) { Share.share({ title: text, text, url, dialogTitle: 'Share your map' }).catch(() => { }); }, // AirDrop, Quick Share, Messages
    cheer() { Haptics.notification({ type: 'SUCCESS' }).catch(() => { }); },
    async share(name, data) { // Save to Files, iCloud Drive, Google Drive, AirDrop, Mail
      try { const { uri } = await Filesystem.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' }); await Share.share({ title: name, files: [uri], dialogTitle: 'Save your file' }); return true; } catch (e) { return false; }
    }
  };
}

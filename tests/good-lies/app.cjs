// Loads the app's own scripts, in the page's own order, into a bare page with nothing on it. The tests then call the real functions, not copies of them
const fs = require('fs'), path = require('path'), vm = require('vm'), SRC = path.join(__dirname, '../../src/good-lies-app/');
module.exports = function app() {
  const nothing = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : nothing(), apply: () => nothing(), set: () => true }), store = {};
  const page = { console, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, localStorage: { getItem: k => store[k] ?? null, setItem(k, v) { store[k] = v; } }, navigator: {}, performance: { now: () => 0 }, addEventListener() { }, matchMedia: () => ({ matches: false, addEventListener() { } }), location: { href: '', search: '', hash: '' }, document: new Proxy({}, { get: (t, k) => k === 'hidden' ? false : nothing() }) };
  page.window = page; page.globalThis = page; vm.createContext(page);
  const files = [...fs.readFileSync(SRC + 'index.html', 'utf8').matchAll(/<script src="([a-z]+\.js)">/g)].map(m => m[1]).filter(f => f !== 'qr.js');
  vm.runInContext(files.map(f => fs.readFileSync(SRC + f, 'utf8')).join('\n;\n') + '\n;globalThis.run = code => eval(code);', page, { filename: 'good-lies.js' });
  page.run(`COURSES = ${fs.readFileSync(SRC + 'courses.json', 'utf8')}; blank(); tidy();`);
  return page.run;
};

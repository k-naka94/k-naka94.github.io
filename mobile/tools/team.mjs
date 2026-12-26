// Your Apple team is the one thing Xcode needs to know about you. It is kept in Team.xcconfig, which git ignores, so a
// new version of the project never argues with yours. Whatever Xcode wrote into the project file is moved there first.
import { X509Certificate } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const project = 'ios/App/App.xcodeproj/project.pbxproj', team = 'ios/App/Team.xcconfig', kept = 'ios/App/project-before-update.txt', OURS = 'io.github.knaka94.goodlies';
const run = (cmd, ...a) => { try { return execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return ''; } };
const read = f => existsSync(f) ? readFileSync(f, 'utf8') : '';
const teamIn = t => (t.match(/DEVELOPMENT_TEAM = "?([A-Z0-9]{10})"?;?$/m) || [])[1];
const idIn = t => [...t.matchAll(/(?:PRODUCT_BUNDLE_IDENTIFIER|APP_ID) = "?([\w.-]+)"?;?$/gm)].map(m => m[1]).find(id => id !== OURS && !id.endsWith('.live'));
const certificate = () => run('security', 'find-certificate', '-a', '-c', 'Apple Development', '-p').split(/(?=-----BEGIN)/).filter(p => p.includes('BEGIN')).map(p => { try { return (new X509Certificate(p).subject.match(/^OU=([A-Z0-9]{10})$/m) || [])[1]; } catch (e) { return ''; } }).find(Boolean);

const now = read(project), mine = read(team), stashes = teamIn(now) || teamIn(mine) ? [] : run('git', 'stash', 'list', '--format=%gd').split('\n').filter(Boolean).slice(0, 5).map(s => run('git', 'show', `${s}:./${project}`));
const id = teamIn(now) || teamIn(mine) || stashes.map(teamIn).find(Boolean) || certificate(), app = idIn(now) || idIn(mine) || stashes.map(idIn).find(Boolean);
if (id || app) writeFileSync(team, `// Written by ./iphone.sh. Your Apple team, for signing the app on this Mac\n${id ? `DEVELOPMENT_TEAM = ${id}\n` : ''}${app ? `APP_ID = ${app}\n` : ''}`);
const clean = run('git', 'show', `HEAD:./${project}`);
if (clean && now !== clean && (id || /^(<{7}|>{7}) /m.test(now))) { writeFileSync(kept, now); run('git', 'checkout', 'HEAD', '--', project); if (read(project) !== clean) writeFileSync(project, clean); }
console.log(id ? 'Signing with your Apple team.' : 'No Apple team yet. In Xcode: click the blue App icon at the top left, then App under Targets, then Signing & Capabilities, and pick your name as the Team. Do the same for GoodLiesLive.');

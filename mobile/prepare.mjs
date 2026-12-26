// Copies the app from ../src/good-lies-app into www/, the folder both phone apps are built from.
// The app itself is never edited here: change it in one place and the website and both apps get it.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url)), from = join(here, '../src/good-lies-app'), to = join(here, 'www');
const skip = /^(sw\.js|manifest\.json|CREDITS\.md|favicon\.png|\.DS_Store|.*-t\.webp)$/; // only the website needs these
await rm(to, { recursive: true, force: true }); await mkdir(to);
await cp(from, to, { recursive: true, filter: f => !skip.test(basename(f)) });
await build({ entryPoints: [join(here, 'src/native.js')], outfile: join(to, 'native.js'), bundle: true, minify: true, format: 'iife', target: ['safari16', 'chrome111'], legalComments: 'none' });
let page = await readFile(join(to, 'index.html'), 'utf8');
page = page.replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\n/g, '').replace(/<meta name="(claude:search|robots|apple-mobile-web-app-[a-z-]+)"[^>]*>\n/g, '').replace('<link rel="stylesheet"', '<script src="native.js"></script>\n<link rel="stylesheet"');
if (!page.includes('native.js')) throw new Error('index.html has changed: the native part was not added');
await writeFile(join(to, 'index.html'), page);
console.log('The app is ready in www/');

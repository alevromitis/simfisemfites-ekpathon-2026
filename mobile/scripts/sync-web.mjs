// Copies the Doko web app into ./www and points it at your Doko server.
//   DOKO_API_BASE=https://doko.example.org npm run sync      (live / production)
//   DOKO_API_BASE=http://192.168.1.20:8787 DOKO_DEV=1 npm run sync   (laptop on the same Wi-Fi)
import { cpSync, rmSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../src/doko-live/static');
const out = resolve(here, '../www');
const base = (process.env.DOKO_API_BASE || '').replace(/\/+$/, '');

if (!existsSync(src)) throw new Error('Web app not found at ' + src);
if (!base) console.warn('! DOKO_API_BASE is not set: the metro finder works offline, but buses, lifts and news need a server.');
if (base.startsWith('http://') && process.env.DOKO_DEV !== '1') {
  console.warn('! Plain http only works with DOKO_DEV=1 (Android and iOS block it otherwise). Use https for a real build.');
}
rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });
rmSync(resolve(out, 'sw.js'), { force: true }); // the app uses native notifications instead
// The offline metro finder is the front door of the phone app; the full app (buses, lifts, news) is /app.html.
renameSync(resolve(out, 'index.html'), resolve(out, 'app.html'));
renameSync(resolve(out, 'metro.html'), resolve(out, 'index.html'));
writeFileSync(resolve(out, 'config.js'), `window.DOKO_API_BASE = ${JSON.stringify(base)};\n`);
console.log('www/ ready, API base:', base || '(none)');

// npm run stamp: rewrites every local script/stylesheet reference in the HTML pages to file?v=<first 8 hex of its sha1>.
// GitHub Pages caches files for 10 minutes; a new hash makes browsers fetch the new file together with the new HTML,
// so a fresh page never runs with an old cached script. npm test fails when a hash is stale.
// Line endings are normalised so a CRLF checkout (Windows autocrlf) gets the same hash as CI.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const page of ['index.html', 'rpg.html', 'foes.html', 'map.html']) {
  const file = path.join(ROOT, page), html = fs.readFileSync(file, 'utf8');
  const out = html.replace(/(src|href)="([^"#:?]+\.(?:js|css))(?:\?v=[0-9a-f]*)?"/g, (m, attr, ref) =>
    `${attr}="${ref}?v=${crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, ref), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8)}"`);
  if (out !== html) { fs.writeFileSync(file, out); console.log(`stamped ${page}`); }
}

// The manifest keys of every fixture an export can still rewrite (1.8 on), in fixtures/keys.json: a list that may only grow. A fixture is
// regenerated from the export, so on its own it cannot tell that a key went missing. Run by selfcheck.mjs (throws on import), and:
//   node selfcheck-keys.mjs --add          after a regenerated or new fixture: adds its new keys, never removes one
//   node selfcheck-keys.mjs --since file   also: nothing that is in this older keys.json is gone from today's (CI: the one on main)
import assert from 'node:assert';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = new URL('./fixtures/', import.meta.url), FILE = new URL('keys.json', DIR), FIRST = 8;
const isObj = (v) => v !== null && typeof v === 'object';
// the keys below v as a tree, added to T; the items of an array share one place. So this does not see a key that only some items lose, a list that
// became one object (or the other way round), or a list that got shorter or empty while another item in the same place still has the keys
const keys = (v, T = {}) => { if (Array.isArray(v)) v.forEach((x) => keys(x, T)); else if (isObj(v)) for (const k of Object.keys(v)) keys(v[k], T[k] ??= {}); return T; };
// in the file, keys without any below them stand together: { "": "sheet loop", "frames": "x y w h" }
const pack = (T) => { const deep = Object.keys(T).filter((k) => Object.keys(T[k]).length), flat = Object.keys(T).filter((k) => !deep.includes(k)).join(' '); return deep.length ? { ...(flat && { '': flat }), ...Object.fromEntries(deep.map((k) => [k, pack(T[k])])) } : flat; };
const names = (s) => Object.fromEntries(s.split(' ').map((k) => [k, {}]));
const unpack = (P) => (typeof P === 'string' ? names(P) : Object.assign({}, ...Object.entries(P).map(([k, v]) => (k === '' ? names(v) : { [k]: unpack(v) }))));
const read = (f) => Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(f, 'utf8'))).map(([v, P]) => [v, unpack(P)]));
// what A has and B has not, as paths
const lost = (A, B, at = '') => Object.keys(A).flatMap((k) => (Object.hasOwn(B, k) ? lost(A[k], B[k], `${at}/${k}`) : [`${at}/${k}`]));
const merge = (A, B) => { for (const k of Object.keys(B)) merge(A[k] ??= {}, B[k]); return A; };

const now = {};
for (const f of fs.readdirSync(DIR)) { const m = /^manifest-v1\.(\d+)\.json$/.exec(f); if (m && +m[1] >= FIRST) now[`1.${m[1]}`] = keys(JSON.parse(fs.readFileSync(new URL(f, DIR), 'utf8'))); }
const [arg, file, more] = process.argv[1] === fileURLToPath(import.meta.url) ? process.argv.slice(2) : [];
assert(!more && (arg === undefined || (arg === '--add' && !file) || (arg === '--since' && file)), 'usage: node selfcheck-keys.mjs [--add | --since keys.json]');
if (arg === '--add') {
  const all = merge(fs.existsSync(FILE) ? read(FILE) : {}, now), text = Object.keys(all).sort((a, b) => a.slice(2) - b.slice(2)).map((v) => `"${v}": ${JSON.stringify(pack(all[v]), null, 1)}`).join(',\n');
  fs.writeFileSync(FILE, `{\n${text}\n}\n`);
}
const list = read(FILE), say = (L) => `${L.slice(0, 5).join(', ')}${L.length > 5 ? ` and ${L.length - 5} more` : ''}`;
const gone = lost(list, now), fresh = lost(now, list);
assert(!gone.length, `manifest keys are gone (a reader may use them: keep them, or export the change under a new minorVersion): ${say(gone)}`);
assert(!fresh.length, `manifest keys not in fixtures/keys.json yet (node selfcheck-keys.mjs --add): ${say(fresh)}`);
if (arg === '--since') { const cut = lost(read(file), list); assert(!cut.length, `fixtures/keys.json may only grow, but lost: ${say(cut)}`); }
// what happened in 1.20 before its release: segel_gua "open" became "lit", and the regenerated fixture agreed
{ const was = structuredClone(now), O = was['1.20'].env.hutan.objects.segel_gua.states; O.open = O.lit; delete O.lit;
  assert.deepEqual([lost(list, was), lost(was, list)], [['/1.20/env/hutan/objects/segel_gua/states/lit'], ['/1.20/env/hutan/objects/segel_gua/states/open']]);
  assert.deepEqual(lost(list, merge(structuredClone(was), list)), []); assert.deepEqual(unpack(pack(list)), list); assert.deepEqual(lost({ a: { b: {} } }, { a: {} }), ['/a/b']); }
console.log(`selfcheck-keys OK: ${Object.keys(list).length} manifest versions`);

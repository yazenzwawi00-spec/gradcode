/**
 * Copies the 3D campus map (built as its own page) into public/campus-3d/ so the site can embed it.
 * - Three.js is bundled locally (no CDN needed, works offline and in the preview).
 * - ?lang=en opens it in English, ?g=fam pre-selects a visitor group.
 * - The parent page switches its language with postMessage({type:'gc-lang', lang}),
 *   and the map tells the parent when its own language button is used ({type:'gc-map-lang'}).
 * Usage: node scripts/import-campus3d.mjs [/path/to/campus-3d]
 */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2] ?? '/mnt/project-files/campus-3d';
const out = 'public/campus-3d';
mkdirSync(out, { recursive: true });
for (const f of ['campus-data.js', 'base.jpg']) copyFileSync(join(src, f), join(out, f));

let html = readFileSync(join(src, 'index.html'), 'utf8');
const swap = (from, to) => { if (!html.includes(from)) throw new Error(`campus map changed, cannot find: ${from.slice(0, 60)}`); html = html.replace(from, to); };
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, '<script type="importmap">{"imports":{"three":"./three-map.js","three/addons/controls/MapControls.js":"./map-controls.js"}}</script>');
swap("let lang = 'ar', mode = 'in', group = 'all', is3D = true;", "let lang = qs.get('lang') === 'en' ? 'en' : 'ar', mode = 'in', group = 'all', is3D = true;");
swap('// ---------- start ----------', `// ---------- GradCode site bridge ----------
{ const g0 = qs.get('g'); if (g0 && groupsOf(mode).includes(g0)) group = g0; }
addEventListener('message', (e) => { const d = e.data; if (d && d.type === 'gc-lang' && (d.lang === 'ar' || d.lang === 'en') && d.lang !== lang) $('#lang').click(); });
$('#lang').addEventListener('click', () => { if (parent !== window) parent.postMessage({ type: 'gc-map-lang', lang }, '*'); });
// ---------- start ----------`);
// Site theme: university green instead of the map's navy.
html = html.replaceAll('#0B1F3A', '#053d22').replaceAll('#1b2a44', '#163a29');
writeFileSync(join(out, 'index.html'), html);

writeFileSync('/tmp/three-entry.js', "export * from 'three';\nexport { MapControls } from 'three/examples/jsm/controls/MapControls.js';\n");
await build({ entryPoints: ['/tmp/three-entry.js'], bundle: true, minify: true, format: 'esm', outfile: join(out, 'three-map.js'), nodePaths: ['node_modules'], absWorkingDir: process.cwd(), logLevel: 'warning' });
writeFileSync(join(out, 'map-controls.js'), "export { MapControls } from './three-map.js';\n");
console.log('campus-3d imported into', out);

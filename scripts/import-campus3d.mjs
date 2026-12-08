/**
 * Copies the 3D campus map (built as its own page) into public/campus-3d/ so the site can embed it.
 * - Three.js is bundled locally (no CDN needed, works offline and in the preview).
 * - ?lang=en opens it in English, ?g=fam pre-selects a visitor group.
 * - The parent page switches its language with postMessage({type:'gc-lang', lang}),
 *   and the map tells the parent when its own language button is used ({type:'gc-map-lang'}).
 * Usage: node scripts/import-campus3d.mjs [/path/to/campus-3d]
 */
import { build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2] ?? '/mnt/project-files/campus-3d';
const out = 'public/campus-3d';
mkdirSync(out, { recursive: true });
for (const f of ['campus-data.js', 'base.jpg']) copyFileSync(join(src, f), join(out, f));
// Place photos (photos/<id>.jpg), shown when a place is tapped.
if (existsSync(join(src, 'photos'))) cpSync(join(src, 'photos'), join(out, 'photos'), { recursive: true });
// Campus road gates are "بوابة الجامعة N" everywhere, so they never get mixed up with the stadium gates.
writeFileSync(join(out, 'campus-data.js'), readFileSync(join(out, 'campus-data.js'), 'utf8').replace(/"بوابة ([١-٥])/g, '"بوابة الجامعة $1').replace(/"Gate ([1-5])/g, '"Campus gate $1'));

let html = readFileSync(join(src, 'index.html'), 'utf8');
// A patch the maps thread has already applied upstream is skipped with a note, instead of stopping the import.
const swap = (from, to) => { if (!html.includes(from)) { console.warn('skip (already changed upstream):', from.slice(0, 70).replace(/\n/g, ' ')); return; } html = html.replace(from, to); };
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, '<script type="importmap">{"imports":{"three":"./three-map.js","three/addons/controls/MapControls.js":"./map-controls.js"}}</script>');
swap("let lang = 'ar', mode = 'in', group = 'all', is3D = true;", "let lang = qs.get('lang') === 'en' ? 'en' : 'ar', mode = 'in', group = 'all', is3D = true;");
swap('// ---------- start ----------', `// ---------- GradCode site bridge ----------
{ const g0 = qs.get('g'); if (g0 && groupsOf(mode).includes(g0)) group = g0; }
addEventListener('message', (e) => { const d = e.data; if (d && d.type === 'gc-lang' && (d.lang === 'ar' || d.lang === 'en') && d.lang !== lang) $('#lang').click(); });
$('#lang').addEventListener('click', () => { if (parent !== window) parent.postMessage({ type: 'gc-map-lang', lang }, '*'); });
// ---------- start ----------`);
// Site theme: university green instead of the map's navy.
html = html.replaceAll('#0B1F3A', '#053d22').replaceAll('#1b2a44', '#163a29');
// ---------- GradCode fixes (one source for gates; outside review 7 Dec) ----------
// Campus gates (the university's road gates) and stadium gates are different things: name them so nobody mixes them up.
// Stadium gate names match data/stadium.json exactly (a test checks this).
const AR = '٠١٢٣٤٥٦٧٨٩';
const SGN = { 1: ['الغربية', 'West'], 2: ['الشمالية', 'North'], 3: ['الشرقية', 'East'], 4: ['الجنوبية', 'South'] };
for (const [n, [a, e]] of Object.entries(SGN)) {
  swap(`{ar:'بوابة ${AR[n]} ${a}',en:'Gate ${n} ${e}'`, `{ar:'بوابة الاستاد ${AR[n]} (${a})',en:'Stadium gate ${n} (${e})'`);
}
for (const n of [1, 2, 3, 5]) html = html.replace(`{ar:'بوابة ${AR[n]}',en:'Gate ${n}',`, `{ar:'بوابة الجامعة ${AR[n]}',en:'Campus gate ${n}',`);
html = html.replaceAll('مع البوابة الجنوبية ٤ للملعب', 'قرب بوابة الاستاد ٤ (الجنوبية)');
// Newer map (8 Dec) calls them "مدخل الملعب N (جهة)": map them to the site's one source of names.
const SHORTDIR = { 1: 'غرب', 2: 'شمال', 3: 'شرق', 4: 'جنوب' };
for (const [n, [a, e]] of Object.entries(SGN)) {
  html = html.replaceAll(`مدخل الملعب ${AR[n]} (${SHORTDIR[n]})`, `بوابة الاستاد ${AR[n]} (${a})`);
  html = html.replace(new RegExp(`Stadium entrance ${n} \\((?:${e}|${e[0]})\\)`, 'g'), `Stadium gate ${n} (${e})`);
}
html = html.replaceAll('مدخل الملعب', 'بوابة الاستاد').replaceAll('Stadium entrance', 'Stadium gate');
// Search: one row per name (two traced parts of the same lot showed twice).
swap('  return P;\n}', "  const seen=new Set(); return P.filter(p=>{const k=p.cat+'|'+p.ar; if(seen.has(k)) return false; seen.add(k); return true;});\n}");
// Filter chips wrap onto a second line instead of being cut off.
swap('.chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;pointer-events:auto;padding-bottom:2px}', '.chips{display:flex;flex-wrap:wrap;gap:6px;pointer-events:auto;padding-bottom:2px}');
// Notices are a small toast at the bottom that hides by itself, never a box over the map.
swap('.toast{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9;padding:14px 16px;max-width:320px;text-align:center;display:none}',
  'body.gc-place .chips,body.gc-place #tabs,body.gc-place .legend,body.gc-place .top{display:none}\nbody.gc-place::after{content:"";position:fixed;left:50%;top:50%;width:22px;height:22px;margin:-30px 0 0 -11px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#c43c3c;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);z-index:5;pointer-events:none}\n.toast{position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:9;padding:10px 14px;max-width:min(320px,calc(100vw - 24px));text-align:center;display:none;font-size:14px}\n.vmode{font-size:12px;font-weight:700;text-align:center;padding:4px 0;border-radius:10px}\n.src{display:block;margin-top:6px;font-size:12px;opacity:.85;max-width:240px;line-height:1.5}');
// Neutral wording for the light map (we did not measure the device), and always say which map you are on.
html = html.replace(/lite:'[^']*',slow:/, "lite:'أنت على الخريطة الخفيفة (2D). تقدر تبدّل لـ 3D من الزر.',slow:");
html = html.replace(/lite:'Opened[^']*',slow:/, "lite:'You are on the light 2D map. Switch to 3D with the button.',slow:");
swap("leg:'المسارات',", "leg:'المسارات',now2:'خريطة 2D',now3:'خريطة 3D',to2:'بدّل إلى 2D',to3:'بدّل إلى 3D',src:'المصدر: خرائط لجنة الحفل ومخطط الجامعة · آخر تحديث ٧ ديسمبر ٢٠٢٦. المواقع تقريبية، والمرجع النهائي لوحات الموقع ورجال الأمن.',");
swap("leg:'Routes',", "leg:'Routes',now2:'2D map',now3:'3D map',to2:'Switch to 2D',to3:'Switch to 3D',src:'Source: ceremony committee maps and the campus plan · updated 7 Dec 2026. Positions are approximate; field signs and security staff are the final reference.',");
swap('<button class="card ib" id="dim" aria-label="2D">2D</button>', '<button class="card ib" id="dim" aria-label="2D">2D</button><div class="card vmode" id="vmode" aria-live="polite"></div>');
swap("  $('#dim').textContent = is3D?'2D':'3D';\n", "  $('#dim').textContent = is3D?'2D':'3D'; $('#dim').setAttribute('aria-label', u(is3D?'to2':'to3')); $('#dim').title=u(is3D?'to2':'to3'); $('#vmode').textContent=u(is3D?'now3':'now2');\n  $('#legend').insertAdjacentHTML('beforeend', `<small class=\"src\">${u('src')}</small>`);\n");
// Arabic chip label for the consulate lot used a raw key in English mode: keep names translated.
// Open on one exact place: ?place=b68 (building id), a lot key, or part of a name ("بوابة الاستاد ١").
// Buttons inside a step use this so "go to the pickup place" shows that building, not the whole campus.
swap("  renderChrome(); $('#load').classList.add('off'); showMyLot(); startRoles();\n", "  renderChrome(); $('#load').classList.add('off'); showMyLot(); startRoles();\n  { const pk = qs.get('place'); const f = gcFindPlace(pk); if (f) { document.body.classList.add('gc-place'); setTimeout(() => { if (is3D && three) three.focus(f.px, f.z); else if (svg2d) svg2d.focus(f.px); }, 300); } }\n");
swap('// ---------- start ----------', `function gcFindPlace(key){ if(!key) return null; const all=placeList(); const byId=all.find(p=>{const i=p.info(); return i.id===key || i.lot===key;}); if(byId) return byId; const nk=norm(key); return all.find(p=>norm(p.ar).includes(nk) || norm(p.en).includes(nk)) || null; }
addEventListener('message', (e) => { const d = e.data; if (d && d.type === 'gc-place') { const f = gcFindPlace(d.id); if (f) focusPlace(f); } });
// ---------- start ----------`);
// The map's own role memory must not share the site's 'gc-role' key (same origin): give it its own key.
html = html.replaceAll("localStorage.setItem('gc-role'", "localStorage.setItem('gc-map-role'").replaceAll("localStorage.getItem('gc-role')", "localStorage.getItem('gc-map-role')");
writeFileSync(join(out, 'index.html'), html);

writeFileSync('/tmp/three-entry.js', "export * from 'three';\nexport { MapControls } from 'three/examples/jsm/controls/MapControls.js';\n");
await build({ entryPoints: ['/tmp/three-entry.js'], bundle: true, minify: true, format: 'esm', outfile: join(out, 'three-map.js'), nodePaths: ['node_modules'], absWorkingDir: process.cwd(), logLevel: 'warning' });
writeFileSync(join(out, 'map-controls.js'), "export { MapControls } from './three-map.js';\n");
console.log('campus-3d imported into', out);

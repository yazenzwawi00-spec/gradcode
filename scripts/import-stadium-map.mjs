/**
 * Copies the attendees' stadium map (its own self-contained page) into public/stadium-map/.
 * The page reads ?who=fam|single|male|female|access to open straight on one group's route.
 * Usage: node scripts/import-stadium-map.mjs [/path/to/stadium-map-attendees]
 */
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2] ?? '/mnt/project-files/stadium-map-attendees';
const out = 'public/stadium-map';
if (!existsSync(join(src, 'index.html'))) throw new Error(`no index.html in ${src}`);
rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });
console.log('stadium map imported into', out);

import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
mkdirSync('preview/dist', { recursive: true });
execSync('npx @tailwindcss/cli -i app/globals.css -o preview/dist/app.css --minify', { stdio: 'inherit' });
const r = await build({
  entryPoints: ['preview/entry.tsx'], bundle: true, minify: true, format: 'iife', write: false, jsx: 'automatic', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' }, alias: { 'next/dynamic': './preview/next-dynamic-shim.tsx' }, tsconfig: 'tsconfig.json', legalComments: 'none',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('preview/dist/app.css', 'utf8');
const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>حفل تخرج ٥٧ · GradCode</title><meta name="theme-color" content="#08363a"><link rel="icon" href="icon-192.png">
<script>try{var t=localStorage.getItem('gc-theme');if(t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>:root{--font-plex-arabic:'IBM Plex Sans Arabic';--font-inter:'Inter'}${css}</style></head>
<body class="min-h-dvh antialiased"><div id="root"><div role="status" style="min-height:90vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:sans-serif;color:#08363a"><div class="gl-toss"><svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><path d="M32 10 L60 22 L32 34 L4 22 Z" fill="#0b2a1c" stroke="#d4af37" stroke-width="1.5"/><path d="M16 28 V40 C16 45 24 48 32 48 C40 48 48 45 48 40 V28 L32 35 Z" fill="#103d29"/><path d="M32 22 L52 27 V40" fill="none" stroke="#d4af37" stroke-width="1.6"/><path d="M49 40 L52 49 L55 40 Z" fill="#e0c25e"/></svg></div><p style="font-weight:600">حفل تخرج ٥٧ · نجهّز لك رحلتك…</p></div></div><script>${js}</script></body></html>`;
writeFileSync('preview/dist/index.html', html);
console.log(`preview/dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
// The 3D campus map is its own small page; ship it next to index.html (publish both).
cpSync('public/campus-3d', 'preview/dist/campus-3d', { recursive: true });
cpSync('public/stadium-map', 'preview/dist/stadium-map', { recursive: true });
for (const d of ['grad-route', 'step-icons', 'exit-plan']) cpSync(`public/${d}`, `preview/dist/${d}`, { recursive: true });
cpSync('public/official', 'preview/dist/official', { recursive: true });
for (const f of ['tour.mp4', 'icon-192.png', 'og.png']) cpSync(`public/${f}`, `preview/dist/${f}`);

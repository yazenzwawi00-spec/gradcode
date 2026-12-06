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
<title>رحلة الخريج · GradCode</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>:root{--font-plex-arabic:'IBM Plex Sans Arabic';--font-inter:'Inter'}${css}</style></head>
<body class="min-h-dvh antialiased"><div id="root"><p style="padding:24px;font-family:sans-serif">رحلة الخريج… جاري التحميل</p></div><script>${js}</script></body></html>`;
writeFileSync('preview/dist/index.html', html);
console.log(`preview/dist/index.html ${(html.length / 1024).toFixed(0)} KB`);
// The 3D campus map is its own small page; ship it next to index.html (publish both).
cpSync('public/campus-3d', 'preview/dist/campus-3d', { recursive: true });
cpSync('public/tour.mp4', 'preview/dist/tour.mp4');

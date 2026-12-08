'use client';
import { inFrame } from '@/lib/share';
import { motion } from 'motion/react';
import { saveFile } from '@/lib/save-file';
import { en, nameIn } from '@/lib/en';
import { Camera, Download, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { HILL_PHOTO, PAINTED_ART, VISION_ART, WORD_WHITE } from '@/lib/brand';
import { THEMES } from '../journey/GradId';

/** Shareable graduation card drawn on a canvas (1080×1350), with an optional photo from the phone. */
/** `congrats`: the family's version, a congratulation card signed by them (like KSU's تهنئة الخريج). */
export default function GradCard({ grad, lang, onClose, congrats }: { grad: Grad; lang: Lang; onClose: () => void; congrats?: boolean }) {
  const [from, setFrom] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [url, setUrl] = useState('');
  const ar = lang === 'ar';

  // Same look as the graduate card on the home page, but share-safe: no student ID and no gate.
  // The design takes turns like the home card; the one showing is the one you share.
  const [theme, setTheme] = useState(0);
  useEffect(() => { const id = setInterval(() => setTheme((v) => (v + 1) % THEMES.length), 7000); return () => clearInterval(id); }, []);
  useEffect(() => { try { const s = localStorage.getItem(`gc-photo-${grad.graduate_id}`); if (s) { const img = new Image(); img.onload = () => setPhoto((p) => p ?? img); img.src = s; } } catch { /* blocked */ } }, [grad.graduate_id]);
  const [art, setArt] = useState<HTMLImageElement[]>([]);
  useEffect(() => { Promise.all([PAINTED_ART, VISION_ART, HILL_PHOTO, WORD_WHITE].map((src) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(i); i.src = src; }))).then(setArt); }, []);

  useEffect(() => {
    const c = ref.current; if (!c || art.length < 4) return;
    const g = c.getContext('2d')!; const W = 1080, H = 1350;
    const th = THEMES[theme];
    const font = (w: number, s: number) => `${w} ${s}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
    const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    const cover = (img: HTMLImageElement, x: number, y: number, w: number, h: number, ay = 1) => {
      const s = Math.max(w / img.width, h / img.height); const sw = w / s, sh = h / s;
      g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * ay, sw, sh, x, y, w, h);
    };
    const draw = () => {
      const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, th.stops[0]); bg.addColorStop(0.5, th.stops[1]); bg.addColorStop(1, th.stops[2]);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // artwork strip at the bottom, fading up into the card
      const sy = 1000, sh = H - sy;
      if (theme === 3) {
        const cols = 34, rows = 4, cw = W / cols, ch = sh / rows;
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const on = ((k * 7 + r * 13) % 10) < 6; g.fillStyle = on ? '#f0ba4f' : 'rgba(255,255,255,.14)'; g.fillRect(k * cw + 3, sy + r * ch + 4, cw * (0.35 + ((k * 3 + r) % 5) / 8), ch - 8); }
      } else {
        g.save(); if (theme === 2) { g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.85; }
        cover(art[theme === 0 ? 0 : theme === 1 ? 1 : 2], 0, sy, W, sh, theme === 0 ? 0.7 : 1); g.restore();
      }
      const fade = g.createLinearGradient(0, sy, 0, sy + 160); fade.addColorStop(0, th.stops[2]); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade; g.fillRect(0, sy, W, 160);
      // gold top line + frame
      const gold = g.createLinearGradient(0, 0, W, 0); gold.addColorStop(0, '#f2c56c'); gold.addColorStop(0.5, '#f0ba4f'); gold.addColorStop(1, '#f2c56c');
      g.fillStyle = gold; g.fillRect(0, 0, W, 14);
      // header: KFUPM wordmark + university name
      const wm = art[3]; const wh = 66, ww = wm.width ? (wm.width / wm.height) * wh : 0;
      if (ww) g.drawImage(wm, 70, 70, ww, wh);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(70 + ww + 34, 62, 3, 86);
      g.textAlign = ar ? 'right' : 'left'; g.direction = ar ? 'rtl' : 'ltr';
      const tx = ar ? W - 70 : 70 + ww + 64;
      g.fillStyle = '#fff'; g.font = font(700, 36); g.fillText(ar ? 'جامعة الملك فهد للبترول والمعادن' : 'King Fahd University of Petroleum & Minerals', tx, 100, W - ww - 190);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(500, 32); g.fillText(congrats ? (ar ? 'تهنئة بالتخرج · الدفعة ٥٧' : 'Graduation wishes · Class 57') : ar ? 'خريج الدفعة ٥٧' : 'Class of 57 graduate', tx, 148, W - ww - 190);
      // photo
      const px = (W - 360) / 2, py = 220;
      g.save(); rr(px, py, 360, 360, 56); g.clip();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px, py, 360, 360);
      if (photo) { const s = Math.max(360 / photo.width, 360 / photo.height); g.drawImage(photo, px + 180 - (photo.width * s) / 2, py + 180 - (photo.height * s) / 2, photo.width * s, photo.height * s); }
      else { g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = font(400, 190); g.fillText('🎓', W / 2, py + 250); }
      g.restore();
      g.strokeStyle = '#f0ba4f'; g.lineWidth = 8; rr(px - 4, py - 4, 368, 368, 60); g.stroke();
      // name, major, degree · college
      g.textAlign = 'center';
      g.fillStyle = '#fff'; g.font = font(800, 78); g.fillText(nameIn(grad.name, lang), W / 2, 690, W - 120);
      g.fillStyle = '#f2c56c'; g.font = font(600, 44); g.fillText(ar ? grad.major : grad.major_en ?? grad.major, W / 2, 760, W - 120);
      g.fillStyle = 'rgba(255,255,255,.82)'; g.font = font(400, 36); g.fillText(`${ar ? grad.degree : grad.degree_en ?? grad.degree} · ${en(grad.college, lang)}`, W / 2, 815, W - 120);
      // facts row (share-safe)
      g.fillStyle = 'rgba(255,255,255,.1)'; rr(90, 860, W - 180, 130, 32); g.fill();
      const cells: [string, string][] = ar ? [['الدفعة', '٥٧'], ['حفل التخرج', 'الخميس ١٥ أبريل ٢٠٢٧']] : [['Class', '57'], ['Ceremony', 'Thu 15 April 2027']];
      cells.forEach(([k, v], i) => { const cx = ar ? W - 90 - (W - 180) * (i * 2 + 1) / 4 : 90 + (W - 180) * (i * 2 + 1) / 4;
        g.fillStyle = 'rgba(255,255,255,.65)'; g.font = font(400, 30); g.fillText(k, cx, 910);
        g.fillStyle = '#fff'; g.font = font(700, 40); g.fillText(v, cx, 962); });
      // hashtag or the family's signature, over the artwork
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 16;
      g.fillStyle = '#f0ba4f'; g.font = font(700, 36); g.fillText(congrats && from.trim() ? (ar ? `بكل فخر، من ${from.trim()}` : `With pride, from ${from.trim()}`) : '#حفل_تخرج_57', W / 2, H - 50);
      g.shadowBlur = 0;
      setUrl(c.toDataURL('image/png'));
    };
    (document.fonts?.ready ?? Promise.resolve()).then(draw);
  }, [grad, photo, ar, congrats, from, theme, art, lang]);

  const onFile = (f?: File) => { if (!f) return; const img = new Image(); img.onload = () => setPhoto(img); img.src = URL.createObjectURL(f); };
  const share = async () => {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], 'graduation-57.png', { type: 'image/png' });
    try {
      if (!inFrame() && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: ar ? 'تخرجت! 🎓' : 'I graduated! 🎓' });
      else await saveFile('graduation-57.png', blob);
    } catch (e) { if ((e as Error)?.name !== 'AbortError') await saveFile('graduation-57.png', blob); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={ar ? 'بطاقة التخرج' : 'Graduation card'}>
      <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-full max-w-sm rounded-t-[32px] bg-sand-50 p-5 sm:rounded-[32px]">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{congrats ? (ar ? 'بطاقة تهنئة لخريجكم 🎉' : 'Congratulation card 🎉') : ar ? 'بطاقة تخرجك 🎓' : 'Your graduation card 🎓'}</h2>
          <button onClick={onClose} aria-label={ar ? 'إغلاق' : 'Close'} className="grid size-9 place-items-center rounded-full bg-card ring-1 ring-black/10"><X className="size-4" /></button></div>
        <canvas ref={ref} width={1080} height={1350} className="w-full rounded-2xl shadow-lg" />
        {congrats && <input value={from} onChange={(e) => setFrom(e.target.value.slice(0, 30))} placeholder={ar ? 'من؟ مثل: أمك وأبوك' : 'From? e.g. Mum and Dad'} aria-label={ar ? 'اسم المرسل' : 'From'} className="mt-3 h-12 w-full rounded-2xl bg-card px-4 text-sm ring-1 ring-black/10" />}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-card text-sm font-semibold ring-1 ring-black/10">
            <Camera className="size-4" />{congrats ? (ar ? 'أضف صورته' : 'Add their photo') : ar ? 'أضف صورتك' : 'Add photo'}<input type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} /></label>
          <button onClick={share} disabled={!url} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand-700 text-sm font-semibold text-white">
            {typeof navigator !== 'undefined' && 'share' in navigator ? <Share2 className="size-4" /> : <Download className="size-4" />}{ar ? 'مشاركة' : 'Share'}</button>
        </div>
        <p className="mt-2 text-center text-xs text-ink-400">{ar ? 'التصميم يتبدّل كل بضع ثوانٍ، وتُشارَك البطاقة الظاهرة. صورتك تبقى على جهازك.' : 'The design changes every few seconds; you share the one showing. Your photo stays on your phone.'}</p>
      </motion.div>
    </div>
  );
}

'use client';
import { inFrame } from '@/lib/share';
import { motion } from 'motion/react';
import { saveFile } from '@/lib/save-file';
import { en, nameIn } from '@/lib/en';
import { Camera, Download, Share2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

/** Shareable graduation card drawn on a canvas (1080×1350), with an optional photo from the phone. */
/** `congrats`: the family's version, a congratulation card signed by them (like KSU's تهنئة الخريج). */
export default function GradCard({ grad, lang, onClose, congrats }: { grad: Grad; lang: Lang; onClose: () => void; congrats?: boolean }) {
  const [from, setFrom] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [url, setUrl] = useState('');
  const ar = lang === 'ar';

  useEffect(() => {
    const c = ref.current; if (!c) return;
    const g = c.getContext('2d')!; const W = 1080, H = 1350;
    const draw = () => {
      const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#115f66'); bg.addColorStop(1, '#08363a');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#f0ba4f'; g.lineWidth = 6; g.strokeRect(40, 40, W - 80, H - 80);
      g.lineWidth = 2; g.strokeRect(58, 58, W - 116, H - 116);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(240,186,79,${0.15 + (i % 5) * 0.08})`; g.beginPath(); g.arc((i * 263) % W, ((i * 151) % 380) + 70, 4 + (i % 4) * 2, 0, Math.PI * 2); g.fill(); }
      g.textAlign = 'center'; g.direction = 'rtl';
      const font = (w: number, s: number) => `${w} ${s}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
      g.fillStyle = '#f0ba4f'; g.font = font(600, 40); g.fillText(ar ? 'جامعة الملك فهد للبترول والمعادن' : 'KFUPM', W / 2, 170);
      g.fillStyle = '#fff'; g.font = font(700, 92); g.fillText(congrats ? (ar ? 'مبروك التخرج 🎉' : 'Congratulations!') : ar ? 'خريج الدفعة ٥٧' : 'Class of 57', W / 2, 290);
      const cy = 610, r = 210;
      g.save(); g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.closePath();
      g.fillStyle = '#ffffff15'; g.fill(); g.clip();
      if (photo) { const s = Math.max((2 * r) / photo.width, (2 * r) / photo.height); g.drawImage(photo, W / 2 - (photo.width * s) / 2, cy - (photo.height * s) / 2, photo.width * s, photo.height * s); }
      else { g.font = font(400, 200); g.fillText('🎓', W / 2, cy + 70); }
      g.restore();
      g.strokeStyle = '#f0ba4f'; g.lineWidth = 8; g.beginPath(); g.arc(W / 2, cy, r + 6, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#fff'; g.font = font(700, 76); g.fillText(nameIn(grad.name, lang), W / 2, 930);
      g.fillStyle = '#f2c56c'; g.font = font(500, 42); g.fillText(en(grad.college, lang), W / 2, 1005);
      g.fillStyle = '#d6eedf'; g.font = font(400, 38); g.fillText(`${ar ? grad.major : grad.major_en ?? grad.major} · ${ar ? grad.degree : grad.degree_en ?? grad.degree}`, W / 2, 1065);
      g.fillStyle = '#ffffffaa'; g.font = font(400, 34); g.fillText(ar ? 'الخميس ١٥ أبريل ٢٠٢٧ · حفل تخرج الدفعة ٥٧' : 'Thursday 15 April 2027 · Batch 57 ceremony', W / 2, 1180);
      g.fillStyle = '#f0ba4f'; g.font = font(600, 30); g.fillText(congrats && from.trim() ? (ar ? `بكل فخر، من ${from.trim()}` : `With pride, from ${from.trim()}`) : '#حفل_تخرج_57', W / 2, 1250);
      setUrl(c.toDataURL('image/png'));
    };
    (document.fonts?.ready ?? Promise.resolve()).then(draw);
  }, [grad, photo, ar, congrats, from]);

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
        <p className="mt-2 text-center text-xs text-ink-400">{ar ? 'الصورة تبقى على جهازك ولا تُرفع لأي مكان' : 'Your photo stays on your phone, nothing is uploaded'}</p>
      </motion.div>
    </div>
  );
}

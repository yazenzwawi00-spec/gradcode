'use client';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { Lang } from '@/lib/i18n';

/** A bottom sheet on phones, a centred card on bigger screens. */
export default function Sheet({ title, onClose, children, lang, reduce, top }: { title: string; onClose: () => void; children: React.ReactNode; lang: Lang; reduce: boolean; top?: React.ReactNode }) {
  return (<>
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-40 bg-black/45" aria-hidden />
    <motion.div role="dialog" aria-modal="true" aria-label={title}
      initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ type: 'tween', duration: 0.25 }}
      className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-sand-50 shadow-2xl sm:bottom-6 sm:rounded-3xl">
      <div className="flex items-center gap-2 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">{top}<h2 className="text-2xl font-bold leading-tight">{title}</h2></div>
        <button autoFocus onClick={onClose} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="grid size-10 shrink-0 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto px-4 pb-6">{children}</div>
    </motion.div>
  </>);
}

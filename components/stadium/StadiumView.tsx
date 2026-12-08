'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { StadiumProps } from './Stadium3D';
import Stadium2D from './Stadium2D';
import GradLoader from '../ui/GradLoader';
import SafeBoundary from '../ui/SafeBoundary';
import { ui, type Lang } from '@/lib/i18n';

// Three.js is loaded only when a stadium station is opened, keeping the first page load light.
const Stadium3D = dynamic(() => import('./Stadium3D'), { ssr: false, loading: () => <GradLoader variant="block" text="جارٍ تجهيز الاستاد… · Building the stadium" /> });

function canUse3D() {
  if (typeof window === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) return false;
  } catch { return false; }
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if (nav.deviceMemory && nav.deviceMemory < 2) return false;
  return true;
}

export default function StadiumView(props: StadiumProps & { lang: Lang; className?: string }) {
  const [mode3d, setMode3d] = useState<boolean | null>(null);
  useEffect(() => {
    const saved = localStorage.getItem('gc-3d');
    setMode3d(saved ? saved === '1' && canUse3D() : canUse3D());
  }, []);
  const set = (v: boolean) => { setMode3d(v); localStorage.setItem('gc-3d', v ? '1' : '0'); };
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-brand-900 ${props.className ?? ''}`}>
      {mode3d === null ? null : mode3d ? <SafeBoundary fallback={<Stadium2D {...props} />} onError={() => localStorage.setItem('gc-3d', '0')}><Stadium3D {...props} /></SafeBoundary> : <Stadium2D {...props} />}
      <div className="absolute top-3 end-3 z-10 flex rounded-full bg-black/40 p-1 text-xs font-semibold text-white backdrop-blur" role="group">
        <button onClick={() => set(true)} aria-pressed={!!mode3d} className={`min-h-9 rounded-full px-3.5 py-2 ${mode3d ? 'bg-white text-brand-900' : ''}`}>{ui('view3d', props.lang)}</button>
        <button onClick={() => set(false)} aria-pressed={mode3d === false} className={`min-h-9 rounded-full px-3.5 py-2 ${mode3d === false ? 'bg-white text-brand-900' : ''}`}>{ui('view2d', props.lang)}</button>
      </div>
    </div>
  );
}

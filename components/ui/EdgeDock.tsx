'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GripHorizontal } from 'lucide-react';

/**
 * Side buttons pinned to the left edge ("اسأل", messages), stacked with a gap so each can be tapped.
 * They sit near the bottom corner by default, and the user can drag the group up or down by any button;
 * a drag never counts as a tap. The position is remembered on this device (gc-dock-y).
 */
export default function EdgeDock({ children, label }: { children: ReactNode; label: string }) {
  const [y, setY] = useState<number | null>(null); // px from the top; null = default (bottom corner)
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; from: number; moved: boolean } | null>(null);
  const clamp = (v: number) => { const h = box.current?.offsetHeight ?? 120; return Math.min(window.innerHeight - h - 96, Math.max(72, v)); };
  useEffect(() => { try { const v = Number(localStorage.getItem('gc-dock-y')); if (v) setY(clamp(v)); } catch { /* blocked */ } }, []);

  const down = (e: React.PointerEvent) => { drag.current = { start: e.clientY, from: box.current?.getBoundingClientRect().top ?? 0, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (!d.moved && Math.abs(e.clientY - d.start) < 6) return;
    if (!d.moved) { d.moved = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
    setY(clamp(d.from + e.clientY - d.start));
  };
  const up = () => { const d = drag.current; if (d?.moved && y !== null) { try { localStorage.setItem('gc-dock-y', String(Math.round(y))); } catch { /* blocked */ } } setTimeout(() => { drag.current = null; }, 0); };
  // Swallow the click that ends a drag, so moving the buttons never opens one.
  const click = (e: React.MouseEvent) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); } };

  return (
    <div ref={box} role="group" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}
      style={y === null ? { bottom: 'calc(156px + env(safe-area-inset-bottom))', touchAction: 'none' } : { top: y, touchAction: 'none' }}
      className="fixed left-0 z-30 flex flex-col items-start gap-3">
      {children}
      <span aria-hidden className="ms-2 grid h-4 w-6 place-items-center rounded-full bg-brand-700/60 text-white"><GripHorizontal className="size-3.5" /></span>
    </div>
  );
}

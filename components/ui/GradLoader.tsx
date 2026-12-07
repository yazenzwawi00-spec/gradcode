/**
 * The site's loading animation: a graduation cap tossed in the air (spins, lands), over a gold line that fills up,
 * with a short line of text. One look everywhere: page loads, the 3D stadium, the campus map, buttons.
 * Pure markup + CSS (see .gl-* in globals.css), so it also works before React starts. Motion stops with reduced-motion.
 */
export function Cap({ className = 'size-12', light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M32 10 L60 22 L32 34 L4 22 Z" fill={light ? '#ffffff' : '#0b2a1c'} stroke="#f0ba4f" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M16 28 V40 C16 45 24 48 32 48 C40 48 48 45 48 40 V28 L32 35 Z" fill={light ? '#dfe9e3' : '#103d29'} />
      <path d="M32 22 L52 27 V40" fill="none" stroke="#f0ba4f" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M49 40 L52 49 L55 40 Z" fill="#f2c56c" />
      <circle cx="32" cy="22" r="2.2" fill="#f2c56c" />
    </svg>
  );
}

export default function GradLoader({ text, variant = 'page', className = '' }: { text?: string; variant?: 'page' | 'block' | 'inline'; className?: string }) {
  if (variant === 'inline') {
    return <span className={`inline-flex items-center gap-2 ${className}`} role="status"><span className="gl-toss inline-block"><Cap className="size-5" /></span>{text}</span>;
  }
  const dark = variant === 'block';
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-4 ${variant === 'page' ? 'min-h-[70dvh]' : 'size-full'} ${dark ? 'bg-brand-900 text-white' : 'text-ink-900'} ${className}`}>
      <div className="relative h-24 w-24">
        <div className="gl-toss absolute inset-x-0 top-6 mx-auto w-fit"><Cap className="size-14" light={dark} /></div>
        <div className={`gl-shadow absolute bottom-1 left-1/2 h-2 w-12 -translate-x-1/2 rounded-full ${dark ? 'bg-white/20' : 'bg-black/20'}`} />
      </div>
      <div className={`h-1.5 w-40 overflow-hidden rounded-full ${dark ? 'bg-white/15' : 'bg-ink-400/20'}`}><div className="gl-bar h-full rounded-full bg-gold-500" /></div>
      {text && <p className={`text-sm font-semibold ${dark ? 'text-white/80' : 'text-ink-600'}`}>{text}</p>}
    </div>
  );
}

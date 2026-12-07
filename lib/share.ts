/**
 * Sharing and links that work everywhere, including inside sandboxed previews (the Claude viewer, some in-app browsers),
 * where Web Share, window.open and sometimes the clipboard are blocked.
 */
export const inFrame = () => { try { return window.self !== window.top; } catch { return true; } };

/** Open a web address in a new tab. A real <a> click works in places where window.open is blocked. */
export function openUrl(url: string) {
  const a = document.createElement('a');
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
}

/** Copy text. Tries the clipboard first, then the old select-and-copy way. Returns false if both are blocked. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked */ }
  try {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch { return false; }
}

export const whatsapp = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** The phone's own share menu, only where it can really open (not inside a sandboxed frame). */
export const canNativeShare = () => typeof navigator !== 'undefined' && !!navigator.share && !inFrame();

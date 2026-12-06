/**
 * Save a generated file (calendar, graduation card). On the real site this is a normal download;
 * inside the Claude preview (where plain downloads are blocked) it asks the viewer through the preview's own save prompt.
 */
type Saver = { save: (r: { filename: string; data: Blob | string }) => Promise<unknown> };
declare global { interface Window { claude?: { use: (name: string) => Promise<unknown> } } }

export async function saveFile(filename: string, data: Blob) {
  if (typeof window !== 'undefined' && window.claude?.use) {
    try {
      const d = (await window.claude.use('downloads')) as Saver | null;
      if (d) { await d.save({ filename, data }); return; }
    } catch { /* declined or unavailable: fall through */ return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

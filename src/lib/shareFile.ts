/**
 * Hand a file to the user: the iPhone share sheet (Save to Files → iCloud Drive) when the browser
 * supports sharing files, otherwise a normal download. Must be called directly from a tap.
 */
export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function shareOrDownload(content: string, name: string, type: string): Promise<ShareOutcome> {
  const blob = new Blob([content], { type });
  let file: File | null = null;
  try {
    file = new File([blob], name, { type });
  } catch {
    file = null;
  }
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (file && typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      const n = (e as DOMException)?.name;
      if (n === 'AbortError') return 'cancelled';
      // NotAllowedError (tap expired) or unsupported type: fall back to a download.
    }
  }
  download(blob, name);
  return 'downloaded';
}

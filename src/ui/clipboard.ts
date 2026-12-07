async function copyWithClipboardApi(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const clipboard = navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== 'function') return false;
  await clipboard.writeText(text);
  return true;
}

/**
 * Copy text with the async Clipboard API, falling back to a temporary
 * selection. Desktop browsers only expose the Clipboard API in a secure
 * context, so a game served over plain HTTP from a LAN address otherwise has
 * no working copy button at all.
 */
function copyWithSelection(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;

  const previous = document.activeElement as HTMLElement | null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '-9999px';
  area.style.width = '1px';
  area.style.height = '1px';
  area.style.opacity = '0';

  let copied = false;
  try {
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    copied = document.execCommand('copy');
  } catch {
    // Leave copied as false when the browser refuses the command.
  } finally {
    area.remove();
    previous?.focus?.();
  }
  return copied;
}

/** Copy text to the clipboard, returning whether either path succeeded. */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (await copyWithClipboardApi(text)) return true;
  } catch {
    // Permission denied or an unavailable API: try the legacy path below.
  }

  return copyWithSelection(text);
}

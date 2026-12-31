/**
 * Client-side bridge helpers for the optional Android/iOS WebView wrapper (`window.DfurnNative`).
 * All helpers no-op or return false in standard web browsers or if the native handler throws,
 * ensuring browser fallbacks continue to work unchanged.
 */

export interface DfurnNativeBridge {
  saveAndShareFile(base64: string, filename: string, mimeType: string): void;
  printHtml(html: string, title: string): void;
  onLogout(): void;
  getAppVersion?(): string;
}

declare global {
  interface Window {
    DfurnNative?: DfurnNativeBridge;
  }
}

export function isDfurnNativeApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.DfurnNative);
}

export function saveBase64InNativeApp(
  base64: string,
  filename: string,
  mimeType: string
): boolean {
  if (typeof window === 'undefined' || !base64) return false;
  const bridge = window.DfurnNative;
  if (!bridge || typeof bridge.saveAndShareFile !== 'function') return false;
  try {
    bridge.saveAndShareFile(base64, filename, mimeType);
    return true;
  } catch {
    return false;
  }
}

export function printHtmlInNativeApp(html: string, title: string): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = window.DfurnNative;
  if (!bridge || typeof bridge.printHtml !== 'function') return false;
  try {
    bridge.printHtml(html, title);
    return true;
  } catch {
    return false;
  }
}

export function notifyNativeLogout(): void {
  if (typeof window === 'undefined') return;
  const bridge = window.DfurnNative;
  if (!bridge || typeof bridge.onLogout !== 'function') return;
  try {
    bridge.onLogout();
  } catch {
    // Ignore bridge errors so web logout redirect always proceeds
  }
}

import { Platform, Share } from 'react-native';

// URL base pública. En web usa el dominio actual; en nativo, la variable de entorno.
export function getBaseUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return process.env.EXPO_PUBLIC_SITE_URL ?? 'https://canchago.app';
}

export function ownerLink(slug: string) {
  return `${getBaseUrl()}/c/${slug}`;
}

export function courtLink(courtId: string) {
  return `${getBaseUrl()}/court/${courtId}`;
}

export type ShareResult = 'shared' | 'copied' | 'failed';

// Comparte con la hoja nativa si existe; si no, copia al portapapeles.
export async function shareLink(url: string, title: string, text?: string): Promise<ShareResult> {
  if (Platform.OS === 'web') {
    const nav: any = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav?.share) {
      try {
        await nav.share({ title, text, url });
        return 'shared';
      } catch (e: any) {
        if (e?.name === 'AbortError') return 'shared';
      }
    }
    return copyLink(url);
  }
  try {
    await Share.share({ title, message: text ? `${text} ${url}` : url, url });
    return 'shared';
  } catch {
    return 'failed';
  }
}

export async function copyLink(url: string): Promise<ShareResult> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return 'failed';
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch {
      // sigue con el método clásico
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) return 'copied';
  } catch {
    // ignorado
  }
  // Último recurso: mostrar el enlace para copiarlo a mano
  if (typeof window !== 'undefined' && window.prompt) {
    window.prompt('Copiá este enlace:', url);
    return 'shared';
  }
  return 'failed';
}

export function whatsappLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

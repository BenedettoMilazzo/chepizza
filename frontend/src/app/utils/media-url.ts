import { environment } from '../../environments/environment';

/**
 * Resolve a media/storage URL for the current environment.
 * - Absolute http(s)/data URLs are returned as-is (host rewritten to mediaUrl when set).
 * - Relative `/storage/...` paths are prefixed with `environment.mediaUrl` in local dev
 *   (API on :8000, SPA on :4200). In production `mediaUrl` is empty → same-origin paths work
 *   on chepizzact.com / public_html.
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) {
    return '';
  }
  let u = String(url).trim();
  if (!u) {
    return '';
  }
  if (u.startsWith('data:')) {
    return u;
  }

  const mediaOrigin = String((environment as { mediaUrl?: string }).mediaUrl || '')
    .trim()
    .replace(/\/$/, '');

  if (/^https?:\/\//i.test(u)) {
    if (!mediaOrigin) {
      return u;
    }
    try {
      const parsed = new URL(u);
      const media = new URL(mediaOrigin);
      // Point storage assets at the API/media host (localhost ↔ 127.0.0.1, prod CDN, etc.).
      if (parsed.pathname.startsWith('/storage/') || parsed.pathname.includes('/storage/')) {
        return `${media.origin}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      /* keep original */
    }
    return u;
  }

  if (!u.startsWith('/')) {
    u = `/${u}`;
  }
  if (!mediaOrigin) {
    return u;
  }
  return `${mediaOrigin}${u}`;
}

export type BrandingSlotEntry = {
  url?: string;
  path?: string;
  /** Display height in px for this logo slot. */
  height?: number | null;
};

export type BrandingMap = Record<string, BrandingSlotEntry>;

/** Default logo heights (px) per branding slot. */
export const BRANDING_LOGO_DEFAULTS: Record<string, number> = {
  navbar: 72,
  footer: 48,
  sidebar: 44,
  fallback: 72,
  breadcrumb: 40,
  favicon: 32,
};

export const BRANDING_LOGO_MIN = 24;
export const BRANDING_LOGO_MAX = 140;

export function brandingSlotUrl(
  branding: BrandingMap | null | undefined,
  slot: string,
  fallback = ''
): string {
  const entry = branding?.[slot];
  if (!entry) {
    return fallback;
  }
  const fromUrl = resolveMediaUrl(entry.url);
  if (fromUrl) {
    return fromUrl;
  }
  if (entry.path) {
    return resolveMediaUrl(`/storage/${entry.path}`);
  }
  return fallback;
}

/**
 * Resolved logo height for a slot (own height → fallback slot → default).
 */
export function brandingSlotHeight(
  branding: BrandingMap | null | undefined,
  slot: string,
  fallbackSlots: string[] = []
): number {
  const read = (key: string): number | null => {
    const raw = branding?.[key]?.height;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) {
      return null;
    }
    return Math.min(BRANDING_LOGO_MAX, Math.max(BRANDING_LOGO_MIN, Math.round(n)));
  };

  const own = read(slot);
  if (own != null) {
    return own;
  }
  for (const key of fallbackSlots) {
    const h = read(key);
    if (h != null) {
      return h;
    }
  }
  return BRANDING_LOGO_DEFAULTS[slot] ?? 48;
}

/**
 * Resolve a product/gallery image path from the API.
 * - Absolute http(s)/data URLs
 * - Root-absolute public paths (`/media/...`, `/assets/...`, `/storage/...`)
 * - Relative disk paths under the public storage disk (`products/foo.jpg` → `/storage/...`)
 */
export function productImageUrl(path?: string | null, url?: string | null): string {
  const preferred = String(url || path || '').trim();
  if (!preferred) {
    return '';
  }
  if (/^https?:\/\//i.test(preferred) || preferred.startsWith('data:')) {
    return resolveMediaUrl(preferred);
  }
  if (
    preferred.startsWith('/media/') ||
    preferred.startsWith('/assets/') ||
    preferred.startsWith('/storage/') ||
    preferred.startsWith('media/') ||
    preferred.startsWith('assets/') ||
    preferred.startsWith('storage/')
  ) {
    return resolveMediaUrl(preferred);
  }
  return resolveMediaUrl(`/storage/${preferred.replace(/^\/+/, '')}`);
}

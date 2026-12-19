import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { API_ORIGIN } from "@/lib/api-client";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes asset/image URLs returned by backend APIs:
 * - Rejects null, undefined, whitespace, and literal "null"/"undefined".
 * - Preserves data:/blob: URLs and Next.js local /assets/, /images/, /_next/ paths.
 * - Normalizes protocol-relative (//...) URLs to https:.
 * - Resolves relative API storage paths (e.g. /uploads/..., uploads/...) against API_ORIGIN.
 * - Validates full HTTP/HTTPS URLs before returning.
 */
export function resolveAssetUrl(raw?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower === "null" || lower === "undefined" || lower === "none") {
    return null;
  }

  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  if (trimmed.startsWith("//")) {
    try {
      const url = new URL(`https:${trimmed}`);
      return url.toString();
    } catch {
      return null;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      return url.toString();
    } catch {
      return null;
    }
  }

  if (
    trimmed.startsWith("/assets/") ||
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("/_next/")
  ) {
    return trimmed;
  }

  // Relative path without protocol -> resolve against API_ORIGIN
  const cleanedPath = trimmed.replace(/^\/+/, "");
  if (!cleanedPath || /\s/.test(cleanedPath)) {
    return null;
  }

  try {
    const resolved = new URL(`${API_ORIGIN.replace(/\/+$/, "")}/${cleanedPath}`);
    return resolved.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts and normalizes shop logo & cover image fields from any backend payload shape.
 */
export function extractShopImages(raw: Record<string, unknown> | null | undefined): {
  logoUrl: string | undefined;
  coverImageUrl: string | undefined;
} {
  if (!raw || typeof raw !== "object") {
    return { logoUrl: undefined, coverImageUrl: undefined };
  }

  const logoCandidates = [
    raw.logo_url,
    raw.logoUrl,
    raw.logo,
    raw.shop_logo_url,
    raw.shopLogoUrl,
    raw.shop_logo,
    raw.shopLogo,
  ];
  const coverCandidates = [
    raw.cover_image_url,
    raw.coverImageUrl,
    raw.cover_image,
    raw.coverImage,
    raw.shop_cover_image_url,
    raw.shopCoverImageUrl,
    raw.shop_cover_image,
    raw.shopCoverImage,
  ];

  let logoUrl: string | undefined;
  for (const c of logoCandidates) {
    if (typeof c === "string") {
      const resolved = resolveAssetUrl(c);
      if (resolved) {
        logoUrl = resolved;
        break;
      }
    }
  }

  let coverImageUrl: string | undefined;
  for (const c of coverCandidates) {
    if (typeof c === "string") {
      const resolved = resolveAssetUrl(c);
      if (resolved) {
        coverImageUrl = resolved;
        break;
      }
    }
  }

  return { logoUrl, coverImageUrl };
}

/**
 * Appends a cache-busting query parameter for freshly uploaded HTTP(S) images
 * when the backend overwrites a static path or returns the same URL.
 * Signed URLs (e.g., X-Amz-Signature) and data/blob URLs are left untouched.
 */
export function appendImageCacheBuster(
  rawUrl: string | null | undefined,
  version?: number | string | null
): string | null {
  const resolved = resolveAssetUrl(rawUrl);
  if (!resolved) return null;
  if (!version || version === 0) return resolved;
  if (
    resolved.startsWith("data:") ||
    resolved.startsWith("blob:") ||
    resolved.includes("X-Amz-Signature=") ||
    resolved.includes("Signature=")
  ) {
    return resolved;
  }
  try {
    const u = new URL(resolved);
    u.searchParams.set("_v", String(version));
    return u.toString();
  } catch {
    return resolved;
  }
}

/**
 * Generates a 1-2 character monogram for shop fallback avatars.
 */
export function getShopInitials(name?: string | null): string {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return "M";
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

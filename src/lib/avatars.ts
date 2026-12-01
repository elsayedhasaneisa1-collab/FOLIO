import data from "@/data/avatars.json";

/**
 * The built-in avatar library lives in `src/data/avatars.json` — one entry
 * per avatar, each pointing at its own file by URL. Reading it costs no
 * database query. Avatars an admin adds later are stored in PostgreSQL
 * (`avatar_library`) and merged in by `/api/avatars`.
 *
 * This module is pure so it can be used by both server and client code.
 */

export type AvatarItem = {
  id: string;
  label: string;
  group: string;
  url: string;
  source: "builtin" | "custom";
};

export const AVATAR_GROUPS: Record<string, string> = data.groups;

export const BUILTIN_AVATARS: AvatarItem[] = data.avatars.map((a) => ({
  ...a,
  source: "builtin" as const,
}));

/** Files shipped in /public/avatars. */
const BUNDLED_RE = /^\/avatars\/[A-Za-z0-9_.-]{1,80}\.(?:svg|png|webp|jpe?g|avif)$/;
/** Files created by /api/upload when the local storage driver is active. */
export const UPLOAD_RE =
  /^\/uploads\/[0-9a-f-]{36}\/[0-9a-f]{24}\.(?:webp|jpg|png|gif|avif)$/i;

function isHttps(u: string): boolean {
  try {
    return new URL(u).protocol === "https:";
  } catch {
    return false;
  }
}

/** An avatar URL we are willing to store and render (never data: / javascript:). */
export function isValidAvatarUrl(u: string): boolean {
  if (!u || u.length > 600) return false;
  return BUNDLED_RE.test(u) || UPLOAD_RE.test(u) || isHttps(u);
}

export const isUploadUrl = (u: string) => UPLOAD_RE.test(u);

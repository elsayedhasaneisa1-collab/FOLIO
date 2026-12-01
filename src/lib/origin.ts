/**
 * Reads NEXT_PUBLIC_SITE_URL defensively.
 *
 * A value like `folio.app` (no scheme) or `https://folio.app/` (trailing
 * slash) is easy to type by mistake. Passing it straight to `new URL()`
 * would crash the whole build, so it is normalised here and an unusable
 * value falls back to `null` instead of throwing.
 */
export function envOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;

  const hasScheme = /^https?:\/\//i.test(raw);
  const local = /^(localhost|127\.|\[::1\])/i.test(raw);
  const candidate = hasScheme ? raw : `${local ? "http" : "https"}://${raw}`;

  try {
    return new URL(candidate).origin;
  } catch {
    return null;
  }
}

import "server-only";
import { headers } from "next/headers";
import { envOrigin } from "@/lib/origin";

const HOST_RE = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i;

/**
 * Public origin of the site, used for QR codes, share links and Open Graph.
 *
 * 1. `NEXT_PUBLIC_SITE_URL` always wins — set it in production.
 * 2. Otherwise the origin is derived from the incoming request, so share
 *    links are still correct on preview deployments.
 *
 * The derived host is validated before use so a forged Host header can't
 * inject arbitrary markup or schemes into generated links.
 */
export async function getSiteUrl(): Promise<string> {
  const env = envOrigin();
  if (env) return env;

  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "")
    .split(",")[0]
    .trim();
  if (!host || !HOST_RE.test(host)) return "http://localhost:3000";

  const forwarded = h.get("x-forwarded-proto")?.split(",")[0].trim();
  const proto =
    forwarded === "http" || forwarded === "https"
      ? forwarded
      : /^(localhost|127\.|\[::1\])/.test(host)
        ? "http"
        : "https";
  return `${proto}://${host}`;
}

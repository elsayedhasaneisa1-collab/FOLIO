import type { Metadata } from "next";

export const SITE_NAME = "FOLIO";
export const SITE_TAGLINE = "مساحتك الرقمية، بطريقتك.";

/** The branded 1200×630 share card (public/images/og-cover.jpg). */
export const DEFAULT_OG = {
  url: "/images/og-cover.jpg",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
  type: "image/jpeg",
};

/**
 * One place that produces complete Open Graph + Twitter + canonical metadata,
 * so every page previews correctly in browsers and when shared on WhatsApp,
 * Facebook, X, Telegram and LinkedIn. Relative URLs are resolved against
 * `metadataBase` (see app/layout.tsx).
 */
export function pageMetadata({
  title,
  description,
  path,
  index = true,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
}): Metadata {
  const full = `${title} · ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: index
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "ar_AR",
      url: path,
      title: full,
      description,
      images: [DEFAULT_OG],
    },
    twitter: {
      card: "summary_large_image",
      title: full,
      description,
      images: [{ url: DEFAULT_OG.url, alt: DEFAULT_OG.alt }],
    },
  };
}

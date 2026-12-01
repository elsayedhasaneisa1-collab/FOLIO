import { getSetting } from "@/lib/ops";

type PlatformAd = { id: string; title: string; body?: string; imageUrl?: string; href?: string; placement: string; active: boolean; startAt?: string | null; endAt?: string | null };

export default async function PlatformAdSlot({ placement }: { placement: "profile_top" | "profile_bottom" | "home" }) {
  const config = await getSetting<{ ads?: PlatformAd[] }>("platform_ads", { ads: [] });
  const now = Date.now();
  const ad = (config.ads ?? []).find((item) => item.active && item.placement === placement && (!item.startAt || new Date(item.startAt).getTime() <= now) && (!item.endAt || new Date(`${item.endAt.slice(0, 10)}T23:59:59.999`).getTime() >= now));
  if (!ad) return null;
  const content = <div className="overflow-hidden border border-rule bg-surface p-4 sm:flex sm:items-center sm:gap-4">
    {ad.imageUrl ? <img src={ad.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="mb-3 max-h-28 w-full object-cover sm:mb-0 sm:w-36" /> : null}
    <div className="min-w-0 flex-1"><span className="label text-ink-3">إعلان</span><h2 className="mt-1 font-bold">{ad.title}</h2>{ad.body ? <p className="mt-1 text-sm leading-6 text-ink-2">{ad.body}</p> : null}</div>
    {ad.href ? <span className="mt-3 inline-block text-sm font-bold text-accent sm:mt-0">اعرف أكتر ←</span> : null}
  </div>;
  return <aside className="mx-auto my-6 w-full max-w-5xl px-6" aria-label="إعلان المنصة">{ad.href ? <a href={ad.href} target="_blank" rel="sponsored noopener noreferrer">{content}</a> : content}</aside>;
}

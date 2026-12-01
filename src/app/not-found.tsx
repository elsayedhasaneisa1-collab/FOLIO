import Link from "next/link";
import { FolioFooter } from "@/components/site-footer";
import { Icon } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-surface">
      <div className="flex flex-1 items-center justify-center px-6 py-20">
        <div className="w-full max-w-lg">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-accent" />
            <span className="label text-accent">خطأ ٤٠٤</span>
          </div>
          <p
            className="display mt-6 text-[6rem] font-bold leading-none text-ink"
            aria-hidden="true"
          >
            404
          </p>
          <h1 className="mt-6 text-[26px] font-bold leading-snug">
            لم نعثر على هذه الصفحة
          </h1>
          <p className="mt-4 text-[15.5px] leading-9 text-ink-2">
            إما أن الرابط غير صحيح، أو أن صفحة FOLIO المطلوبة غير منشورة أو
            حُذفت من قبل صاحبها.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="btn btn-primary">
              <Icon name="arrow" size={16} />
              العودة إلى الرئيسية
            </Link>
            <Link href="/signup" className="btn btn-ghost">
              أنشئ صفحتك أنت
            </Link>
          </div>
        </div>
      </div>
      <FolioFooter />
    </main>
  );
}

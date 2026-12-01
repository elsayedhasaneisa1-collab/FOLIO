import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "@/components/auth-forms";
import { getMaintenance } from "@/lib/ops";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "إنشاء حساب",
  description: "أنشئ حسابك في FOLIO وابدأ في بناء صفحتك الشخصية.",
};

export default async function SignupPage() {
  const maint = await getMaintenance();
  return (
    <AuthShell
      eyebrow="حساب جديد"
      title="أنشئ مساحتك الرقمية"
      lead="املأ البيانات التالية. يمكنك اختيار اسم مستخدم فريد، ثم تفعيل حسابك وبدء النشر."
    >
      {maint.enabled ? (
        <div role="status" className="border border-brass bg-brass/10 p-5 text-[14px] leading-8">
          التسجيل متوقف مؤقتًا. {maint.message}
        </div>
      ) : (
        <SignupForm />
      )}
    </AuthShell>
  );
}

import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "تسجيل الدخول",
  description: "سجّل الدخول إلى حسابك في FOLIO.",
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="مرحبًا بعودتك"
      title="سجّل الدخول إلى FOLIO"
      lead="أدخل اسم المستخدم وكلمة السر للوصول إلى لوحة التحكم ومحرر الصفحات."
    >
      <LoginForm />
    </AuthShell>
  );
}

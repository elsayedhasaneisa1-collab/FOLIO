import type { Metadata, Viewport } from "next";
import { Tajawal, Reem_Kufi, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaRegister } from "@/components/pwa-register";
import { envOrigin } from "@/lib/origin";

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "700", "800", "900"],
  variable: "--font-tajawal",
  display: "swap",
});

const reem = Reem_Kufi({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-reem",
  display: "swap",
});

const space = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(envOrigin() ?? "https://folio.example.com"),
  title: {
    default: "FOLIO — مساحتك الرقمية، بطريقتك",
    template: "%s · FOLIO",
  },
  description:
    "FOLIO منصة عربية تتيح للطلاب والشباب إنشاء صفحة شخصية مستقلة، تخصيصها بالكامل، ونشرها برابط خاص مثل @username — دون الحاجة إلى البرمجة أو التصميم.",
  openGraph: {
    type: "website",
    locale: "ar_AR",
    siteName: "FOLIO",
    title: "FOLIO — مساحتك الرقمية، بطريقتك",
    description:
      "أنشئ صفحتك الشخصية المستقلة وانشرها برابط خاص. قوالب حقيقية، محرر بصري، ورسائل من زوّارك.",
    images: [{ url: "/images/og-cover.jpg", width: 1536, height: 1024 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "FOLIO — مساحتك الرقمية، بطريقتك",
    description: "أنشئ صفحتك الشخصية المستقلة وانشرها برابط خاص.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#17130f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${tajawal.variable} ${reem.variable} ${space.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('folio-theme');var d=s? s==='dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;if(d){r.classList.add('dark')}r.style.colorScheme=d?'dark':'light'}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <ThemeProvider>{children}</ThemeProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
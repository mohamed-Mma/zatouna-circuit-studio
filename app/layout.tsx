import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import Pwa from "./components/ui/Pwa";

const cairo = Cairo({ variable: "--font-cairo", subsets: ["arabic", "latin"] });

export const metadata: Metadata = {
  manifest: "./manifest.webmanifest",
  themeColor: "#0e7490",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Zatouna" },
  title: "Zatouna Circuit Studio",
  description: "مختبر محاكاة الدوائر، لوحدك أو مع صحابك",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Pwa />
      </body>
    </html>
  );
}

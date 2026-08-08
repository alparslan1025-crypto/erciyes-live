import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ERCİYES LIVE — Sor. Cevapla. Tartış.",
  description: "Akademik sunumlar için canlı soru-cevap ve anket uygulaması.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Hebrew } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";

// Itay's summaries use Noto Sans Hebrew for text; self-hosted by Next.js at build time.
const hebrew = Noto_Sans_Hebrew({ variable: "--font-noto-hebrew", subsets: ["hebrew", "latin"] });
const latin = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "סיכומים",
  description: "Study Notes - דפי סיכום ומבחנים לכל קורס",
};

export const viewport: Viewport = {
  themeColor: "#1f3a5f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${hebrew.variable} ${latin.variable} h-full antialiased`}>
      <body className="min-h-full">
        <div className="app-shell mx-auto max-w-2xl px-4 pb-16">{children}</div>
      </body>
    </html>
  );
}

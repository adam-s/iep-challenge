import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Local records",
  description: "Students and assessments — stored locally.",
};

/**
 * Bare root: html + fonts + body + globals.css. App chrome (Radix
 * Theme, AppShell) lives in the `(desktop)` route group's layout so
 * `/print/*` routes render onto a clean canvas for PDF export.
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="h-full font-sans">{children}</body>
    </html>
  );
}

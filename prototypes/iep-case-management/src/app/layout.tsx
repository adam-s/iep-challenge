import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import { readClockOverrideMs } from "@/lib/clock/now";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const interDisplay = Inter({
  variable: "--font-inter-display",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "IEP Case Management",
  description:
    "Texas SPED case management — caseload dashboard, deadline calendar, evidence capture, ARD prep.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const initialClockOverrideMs = await readClockOverrideMs();
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${interDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-bg-canvas text-fg-default">
        <Providers initialClockOverrideMs={initialClockOverrideMs}>
          {children}
        </Providers>
      </body>
    </html>
  );
}

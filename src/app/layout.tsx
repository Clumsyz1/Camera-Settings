import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Exposure Suite Pro — ระบบคำนวณค่าแสงและตั้งค่ากล้อง",
  description:
    "เครื่องคำนวณค่าแสง รูรับแสง F-Stop ความเร็วชัตเตอร์ ISO ค่าความสว่าง LUX, Foot-Candles, EV และ Luminance (cd/m²)",
  keywords: [
    "Exposure Calculator",
    "เครื่องคำนวณค่าแสง",
    "F-Stop",
    "LUX",
    "Foot-Candles",
    "EV",
    "Luminance",
    "ตั้งค่ากล้อง",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="th"
      className={`${geistSans.variable} ${geistMono.variable} dark antialiased`}
    >
      <body className="min-h-screen bg-[#060709] text-zinc-100 selection:bg-amber-500 selection:text-black">
        {children}
      </body>
    </html>
  );
}

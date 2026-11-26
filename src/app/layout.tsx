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
  title: "Cinema Exposure & Gaffer Suite — คำนวณค่าแสง ระยะไฟ Kelvin และ HMI",
  description:
    "เครื่องคำนวณค่าแสงกองถ่ายครบวงจร: Exposure (F-Stop, Shutter Angle, EV, Lux, FC), ระยะไฟ Inverse Square Law, Dimmer %, FC เป็น Watts, สูตร Kelvin/Mired เจล CTO-CTB, เบส HMI Flicker-Free และโหลดกำลังไฟ",
  keywords: [
    "Exposure Calculator",
    "Shutter Angle",
    "Inverse Square Law",
    "Foot-Candles to Watts",
    "Kelvin Mired CTO CTB",
    "HMI Flicker-Free",
    "Electrical Load Calculator",
    "เครื่องคำนวณค่าแสง",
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

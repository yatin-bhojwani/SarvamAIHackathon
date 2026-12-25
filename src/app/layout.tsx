import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, Yatra_One } from "next/font/google";
import "./globals.css";

const yatra = Yatra_One({
  subsets: ["latin", "devanagari"],
  weight: ["400"],
  variable: "--font-display",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VyayamShala (व्यायामशाला) — Indian Classical Fitness & Thali Guru in 11 Languages",
  description:
    "Your vibrant Indian Akhada workout coach and Thali nutrition scanner powered by 6 Sarvam AI APIs across 10 Indian languages and English.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${yatra.variable} ${fraunces.variable} ${jakarta.variable}`}>
      <body className="antialiased selection:bg-amber-200 selection:text-[#24140d]">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "./fonts";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "Creator OS | Bylunalistudio",
  description: "Plan content, then write, design and export carousels and reels for Instagram.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}

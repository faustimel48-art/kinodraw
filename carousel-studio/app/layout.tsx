import type { Metadata } from "next";
import "./fonts";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "Creator OS | Bylunalistudio",
  description: "Carousel Studio and Reel Studio: plan, write and export Instagram posts.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}

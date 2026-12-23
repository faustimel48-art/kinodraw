import type { Metadata } from "next";
import "./fonts";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "Creator OS | Bylunalistudio",
  description: "Plan, write, design and reuse content for Instagram and LinkedIn.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}

"use client";
import { FolderOpen, LayoutDashboard, LayoutTemplate, Palette, Settings, SquarePlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStatus } from "@/lib/hooks";
import { Toasts } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/create", label: "Create Carousel", icon: SquarePlus },
  { href: "/projects", label: "My Projects", icon: FolderOpen },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/brand", label: "Brand Kit", icon: Palette },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const status = useStatus();
  if (/^\/projects\/.+/.test(path)) return <>{children}<Toasts /></>;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      {/* Same tone as the logo file's own background, so the mark sits in it without a box. */}
      <aside className="bg-[#f2d8d3] md:sticky md:top-0 md:h-screen flex md:flex-col items-center md:items-stretch gap-1 px-3 py-2 md:py-6 overflow-x-auto">
        <Link href="/" className="shrink-0 md:px-2 md:mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/bl-logo.png" alt="Bylunalistudio" className="w-14 md:w-32 md:-ml-5 md:-my-4" />
          <span className="hidden md:block font-semibold leading-tight">Carousel Studio</span>
        </Link>
        <nav className="flex md:flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = path === href;
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 whitespace-nowrap ${on ? "bg-white font-semibold" : "hover:bg-white/50"}`}>
                <Icon size={18} strokeWidth={1.8} />{label}
              </Link>
            );
          })}
        </nav>
        {status && status.mode !== "ai" && (
          <Link href="/settings" className="hidden md:block mt-auto rounded-lg border border-mocha/25 p-3 text-[13.5px] hover:bg-white/50">
            <strong className="block">{status.mode === "demo" ? "Demo mode" : "AI locked"}</strong>
            {status.mode === "demo" ? "Texts are samples until you connect the AI." : "Set a password to use the AI online."}
          </Link>
        )}
      </aside>
      <main className="min-w-0 px-5 md:px-12 py-8 md:py-11 max-w-[1320px] w-full">{children}</main>
      <Toasts />
    </div>
  );
}

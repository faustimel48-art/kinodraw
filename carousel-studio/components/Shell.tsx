"use client";
import { CalendarDays, FolderOpen, LayoutDashboard, LayoutTemplate, Lightbulb, Palette, Recycle, Settings, SquarePlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStatus } from "@/lib/hooks";
import { publicUrl } from "@/lib/platform";
import { Toasts } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/strategy", label: "Content Strategy", short: "Strategy", icon: CalendarDays },
  { href: "/ideas", label: "Hook & Ideas", short: "Ideas", icon: Lightbulb },
  { href: "/repurpose", label: "Content Repurposing", short: "Repurpose", icon: Recycle },
  { href: "/create", label: "Create Carousel", short: "Create", icon: SquarePlus },
  { href: "/projects", label: "My Projects", short: "Projects", icon: FolderOpen },
  { href: "/templates", label: "Templates", short: "Templates", icon: LayoutTemplate },
  { href: "/brand", label: "Brand Kit", short: "Brand", icon: Palette },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const status = useStatus();
  if (/^\/projects\/.+/.test(path)) return <>{children}<Toasts /></>;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      {/* Same tone as the logo file's own background, so the mark sits in it without a box. */}
      <aside className="bg-[#f2d8d3] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen flex md:flex-col md:items-stretch gap-1 px-1 md:px-3 md:py-6">
        <Link href="/" className="hidden md:block shrink-0 px-2 mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={publicUrl("/bl-logo.png")} alt="Bylunalistudio" className="w-14 md:w-32 md:-ml-5 md:-my-4" />
          <span className="hidden md:block font-semibold leading-tight">Creator OS</span>
        </Link>
        <nav className="max-md:grid max-md:grid-cols-7 max-md:w-full flex md:flex-col gap-1 max-md:py-1.5">
          {NAV.map(({ href, label, short, icon: Icon }) => {
            const on = path === href || (href === "/ideas" && path.startsWith("/ideas/"));
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`flex max-md:flex-col items-center gap-1 md:gap-3 rounded-lg max-md:text-[11px] md:px-3 py-1.5 md:py-2 whitespace-nowrap ${on ? "bg-white font-semibold" : "hover:bg-white/50"}`}>
                <Icon size={19} strokeWidth={1.8} /><span className="max-md:hidden">{label}</span><span className="md:hidden">{short}</span>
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
      <main className="min-w-0 px-5 md:px-12 pt-7 pb-28 md:py-11 max-w-[1320px] w-full">{children}</main>
      <Toasts />
    </div>
  );
}

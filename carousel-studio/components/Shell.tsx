"use client";
import { CalendarDays, Ellipsis, FolderOpen, LayoutDashboard, LayoutTemplate, Lightbulb, Palette, Settings, SquarePlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStatus } from "@/lib/hooks";
import { publicUrl } from "@/lib/platform";
import { Toasts } from "./ui";

/** `more`: on phones these sit behind the last button of the bar. */
const NAV: { href: string; label: string; short: string; icon: LucideIcon; more?: boolean }[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/ideas", label: "Hook & Ideas", short: "Ideas", icon: Lightbulb },
  { href: "/strategy", label: "Content Strategy", short: "Strategy", icon: CalendarDays },
  { href: "/create", label: "Create Carousel", short: "Create", icon: SquarePlus },
  { href: "/projects", label: "My Projects", short: "Projects", icon: FolderOpen, more: true },
  { href: "/templates", label: "Templates", short: "Templates", icon: LayoutTemplate, more: true },
  { href: "/brand", label: "Brand Kit", short: "Brand", icon: Palette, more: true },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings, more: true },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const status = useStatus();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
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
        {more && <button className="md:hidden fixed inset-0 -z-10 bg-mocha/30" aria-label="Close menu" onClick={() => setMore(false)} />}
        <nav className="max-md:w-full max-md:bg-[#f2d8d3] max-md:grid max-md:grid-flow-col max-md:auto-cols-fr flex md:flex-col gap-1 max-md:py-1.5">
          {NAV.filter((n) => !n.more).map((n) => <NavLink key={n.href} {...n} path={path} />)}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className={`md:hidden flex flex-col items-center gap-1 rounded-lg text-[12px] py-1.5 ${more || NAV.some((n) => n.more && n.href === path) ? "bg-white font-semibold" : ""}`}><Ellipsis size={19} strokeWidth={1.8} />More</button>
          <div className={`max-md:absolute max-md:inset-x-0 max-md:bottom-full max-md:bg-[#f2d8d3] max-md:rounded-t-2xl max-md:p-3 max-md:pb-1 max-md:grid-cols-4 gap-1 md:flex md:flex-col ${more ? "max-md:grid" : "max-md:hidden"}`}>
            {NAV.filter((n) => n.more).map((n) => <NavLink key={n.href} {...n} path={path} />)}
          </div>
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

function NavLink({ href, label, short, icon: Icon, path }: (typeof NAV)[number] & { path: string }) {
  const on = path === href || (href === "/ideas" && path.startsWith("/ideas/"));
  return (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={`flex max-md:flex-col items-center gap-1 md:gap-3 rounded-lg max-md:text-[12px] md:px-3 py-1.5 md:py-2 whitespace-nowrap ${on ? "bg-white font-semibold" : "hover:bg-white/50"}`}>
      <Icon size={19} strokeWidth={1.8} /><span className="max-md:hidden">{label}</span><span className="md:hidden">{short}</span>
    </Link>
  );
}

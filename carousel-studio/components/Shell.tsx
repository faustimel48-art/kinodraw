"use client";
import { Anchor, CalendarDays, Clapperboard, FolderOpen, LayoutDashboard, LayoutTemplate, Lightbulb, ListChecks, Menu, Palette, Recycle, Settings, SquarePlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useStatus } from "@/lib/hooks";
import { publicUrl } from "@/lib/platform";
import { Modal, Toasts } from "./ui";

type Item = { href: string; label: string; short: string; icon: LucideIcon };
const PLAN: Item[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/strategy", label: "Content Strategy", short: "Strategy", icon: CalendarDays },
  { href: "/ideas", label: "Hook & Ideas", short: "Ideas", icon: Lightbulb },
  { href: "/repurpose", label: "Content Repurposing", short: "Repurpose", icon: Recycle },
];
const CAROUSEL: Item[] = [
  { href: "/create", label: "Create Carousel", short: "Create", icon: SquarePlus },
  { href: "/projects", label: "My Projects", short: "Projects", icon: FolderOpen },
  { href: "/templates", label: "Templates", short: "Templates", icon: LayoutTemplate },
];
const REEL: Item[] = [
  { href: "/reels", label: "Reel Dashboard", short: "Reels", icon: Clapperboard },
  { href: "/reels/new", label: "Create Reel", short: "Create", icon: SquarePlus },
  { href: "/reels/library", label: "My Reels", short: "Projects", icon: FolderOpen },
  { href: "/reels/ideas", label: "Ideas", short: "Ideas", icon: Lightbulb },
  { href: "/reels/hooks", label: "Hooks", short: "Hooks", icon: Anchor },
  { href: "/reels/templates", label: "Reel Templates", short: "Templates", icon: LayoutTemplate },
  { href: "/reels/checklist", label: "Filming Checklist", short: "Checklist", icon: ListChecks },
];
const GENERAL: Item[] = [
  { href: "/brand", label: "Brand Kit", short: "Brand", icon: Palette },
  { href: "/settings", label: "Settings", short: "Settings", icon: Settings },
];
const GROUPS = [{ name: "Creator OS", items: PLAN }, { name: "Carousel Studio", items: CAROUSEL }, { name: "Reel Studio", items: REEL }, { name: "General", items: GENERAL }];

function Groups({ on, onGo }: { on: (href: string) => boolean; onGo?: () => void }) {
  return GROUPS.map((g) => (
    <div key={g.name} role="group" aria-label={g.name} className="mb-3">
      <p className="px-3 mb-0.5 text-[13px] text-mocha/75">{g.name}</p>
      {g.items.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={onGo} aria-current={on(href) ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-1.5 max-md:py-2.5 whitespace-nowrap ${on(href) ? "bg-white max-md:bg-blush font-semibold" : "hover:bg-white/50"}`}>
          <Icon size={18} strokeWidth={1.8} />{label}
        </Link>
      ))}
    </div>
  ));
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const status = useStatus();
  const [menu, setMenu] = useState(false);
  const on = (href: string) => path === href || (href === "/reels/library" && path.startsWith("/reels/p/")) || (["/ideas", "/repurpose"].includes(href) && path.startsWith(`${href}/`));
  if (/^\/projects\/.+/.test(path)) return <>{children}<Toasts /></>;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      {/* Same tone as the logo file's own background, so the mark sits in it without a box. */}
      <aside className="bg-[#f2d8d3] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen md:overflow-y-auto flex md:flex-col md:items-stretch gap-1 px-1 md:px-3 md:py-5">
        <Link href="/" className="hidden md:block shrink-0 px-2 mb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={publicUrl("/bl-logo.png")} alt="Bylunalistudio" className="w-14 md:w-32 md:-ml-5 md:-my-4" />
          <span className="hidden md:block font-semibold leading-tight">Creator OS</span>
        </Link>
        <nav className="hidden md:block">
          <Groups on={on} />
        </nav>
        <nav className="md:hidden grid grid-cols-6 w-full py-1.5">
          {(path.startsWith("/reels") ? REEL.slice(0, 5) : [...PLAN, REEL[0]]).map(({ href, short, icon: Icon }) => (
            <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={`flex flex-col items-center gap-1 rounded-lg text-[11.5px] py-1.5 whitespace-nowrap ${on(href) ? "bg-white font-semibold" : ""}`}>
              <Icon size={19} strokeWidth={1.8} />{short}
            </Link>
          ))}
          <button className="flex flex-col items-center gap-1 rounded-lg text-[11.5px] py-1.5" aria-haspopup="dialog" onClick={() => setMenu(true)}><Menu size={19} strokeWidth={1.8} />More</button>
        </nav>
        {status && status.mode !== "ai" && (
          <Link href="/settings" className="hidden md:block mt-auto shrink-0 rounded-lg border border-mocha/25 p-3 text-[13.5px] hover:bg-white/50">
            <strong className="block">{status.mode === "demo" ? "Demo mode" : "AI locked"}</strong>
            {status.mode === "demo" ? "Texts are samples until you connect the AI." : "Set a password to use the AI online."}
          </Link>
        )}
      </aside>
      <main className="min-w-0 px-5 md:px-12 pt-7 pb-28 md:py-11 max-w-[1320px] w-full">{children}</main>
      {menu && <Modal title="Creator OS" onClose={() => setMenu(false)}><nav><Groups on={on} onGo={() => setMenu(false)} /></nav></Modal>}
      <Toasts />
    </div>
  );
}

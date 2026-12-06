"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Clapperboard,
  CreditCard,
  Film,
  LayoutDashboard,
  Link2,
  LogOut,
  RotateCcw,
  Settings,
  UserRound,
  Users,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ReactNode } from "react";

const NAV_GROUPS: { label: string; items: { href: string; label: string; icon: typeof Film }[] }[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/queue", label: "Queue", icon: Film },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/dashboard/profiles", label: "TikTok profiles", icon: UserRound },
      { href: "/dashboard/connections", label: "Connections", icon: Link2 },
      { href: "/dashboard/logs", label: "Logs", icon: Activity },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/dashboard/team", label: "Team", icon: Users },
      { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
      { href: "/dashboard/docs", label: "Docs", icon: BookOpen },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

function NavItem({ item, active }: { item: (typeof ALL_ITEMS)[number]; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
        active ? "text-text" : "text-muted hover:text-text"
      }`}
    >
      {active ? (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-lg border border-accent/25 bg-accent/[0.08]"
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
        />
      ) : null}
      <Icon size={15} className={`relative z-10 transition-colors ${active ? "text-accent" : ""}`} />
      <span className="relative z-10">{item.label}</span>
      {active ? <span className="absolute right-2.5 h-1.5 w-1.5 rounded-full bg-accent" /> : null}
    </Link>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen">
      {/* ---------------------------------------------------- desktop sidebar -- */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col px-3 py-5 md:flex">
        <div className="glass-strong flex h-full flex-col rounded-xl px-3 py-4">
          <Link href="/" className="flex items-center gap-2 px-2 pb-6">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent-2 text-[#0d0d0f] shadow-lg shadow-accent/25">
              <Clapperboard size={15} />
            </span>
            <span className="text-sm font-semibold tracking-tight">ReelFlow</span>
          </Link>

          <nav className="flex-1 space-y-5 overflow-y-auto">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="kicker px-3 pb-2">{group.label}</p>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavItem key={item.href} item={item} active={isActive(pathname, item.href)} />
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-4 space-y-0.5 border-t border-white/[0.06] pt-3">
            <Link
              href="/onboarding"
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-muted transition-colors hover:bg-white/5 hover:text-text"
            >
              <RotateCcw size={13} />
              Run onboarding again
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-err/10 hover:text-err"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------- mobile topbar -- */}
      <div className="fixed inset-x-0 top-0 z-40 md:hidden">
        <div className="glass-strong mx-3 mt-3 rounded-xl px-3 py-2">
          <div className="flex items-center justify-between px-1 pb-2">
            <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent-2 text-[#0d0d0f]">
                <Clapperboard size={13} />
              </span>
              ReelFlow
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted transition-colors hover:bg-err/10 hover:text-err"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
          <nav className="flex gap-1 overflow-x-auto pb-1">
            {ALL_ITEMS.map((item) => (
              <NavItem key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </nav>
        </div>
      </div>

      <main className="min-w-0 flex-1 px-4 py-6 pt-32 md:px-8 md:py-8 md:pt-8">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="mx-auto max-w-4xl"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}

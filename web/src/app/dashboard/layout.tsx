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
  Menu,
  RotateCcw,
  Settings,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/theme-provider";
import { useState, type ReactNode } from "react";

const NAV_GROUPS: {
  label: string;
  items: { href: string; label: string; icon: typeof Film }[];
}[] = [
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
      { href: "/dashboard/profiles", label: "Brands & profiles", icon: UserRound },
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

function isActive(pathname: string, href: string) {
  return href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

function currentPage(pathname: string) {
  const hit = ALL_ITEMS.find((i) => isActive(pathname, i.href));
  return hit ?? ALL_ITEMS[0]!;
}

/* ------------------------------------------------------------------ rail -- */

function RailIcon({
  item,
  active,
}: {
  item: (typeof ALL_ITEMS)[number];
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className="group relative grid h-10 w-10 place-items-center rounded-xl"
      aria-label={item.label}
    >
      {active ? (
        <motion.span
          layoutId="rail-active"
          className="absolute inset-0 rounded-xl border border-accent/25 bg-accent/[0.1]"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      ) : null}
      <Icon
        size={17}
        className={`relative z-10 transition-colors ${active ? "text-accent" : "text-muted group-hover:text-text"}`}
      />
      {/* tooltip */}
      <span className="pointer-events-none absolute left-full z-50 ml-2 whitespace-nowrap rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-text opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
        {item.label}
      </span>
      {active ? (
        <span className="absolute -left-[9px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent" />
      ) : null}
    </Link>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const page = currentPage(pathname);
  const group = NAV_GROUPS.find((g) => g.items.some((i) => isActive(pathname, i.href)));
  const [menuOpen, setMenuOpen] = useState(false);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen">
      {/* -------------------------------------------------- desktop icon rail -- */}
      <aside className="sticky top-0 flex h-screen w-14 shrink-0 flex-col items-center gap-1 border-r border-border/60 bg-surface/60 py-4 max-md:hidden">
        <Link href="/" className="mb-4 grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-[#0d0d0f] shadow-lg shadow-accent/25" aria-label="ReelFlow home">
          <Clapperboard size={16} />
        </Link>
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.label} className="flex flex-col items-center gap-1">
            {gi > 0 ? <div className="my-2 h-px w-6 bg-muted/15" /> : null}
            {group.items.map((item) => (
              <RailIcon key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </div>
        ))}
        <div className="mt-auto flex flex-col items-center gap-1">
          <Link
            href="/onboarding"
            className="group relative grid h-10 w-10 place-items-center rounded-xl text-muted transition-colors hover:text-text"
            aria-label="Run onboarding again"
          >
            <RotateCcw size={16} />
            <span className="pointer-events-none absolute left-full z-50 ml-2 whitespace-nowrap rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs opacity-0 transition-opacity group-hover:opacity-100">
              Onboarding
            </span>
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="group relative grid h-10 w-10 place-items-center rounded-xl text-muted transition-colors hover:bg-err/10 hover:text-err"
            aria-label="Sign out"
          >
            <LogOut size={16} />
            <span className="pointer-events-none absolute left-full z-50 ml-2 whitespace-nowrap rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-xs opacity-0 transition-opacity group-hover:opacity-100">
              Sign out
            </span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ------------------------------------------------- breadcrumb topbar -- */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/60 bg-bg/80 px-4 backdrop-blur-md md:px-6">
          <div className="flex items-center gap-2 font-mono text-[11px] tracking-widest text-muted uppercase">
            <Link href="/" className="md:hidden">
              <Clapperboard size={15} className="text-accent" />
            </Link>
            {group ? <span>{group.label}</span> : null}
            <span className="text-faint">/</span>
            <span className="text-text">{page.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted transition-colors hover:text-text md:hidden"
              aria-label="Menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={15} /> : <Menu size={15} />}
            </button>
            <Link
              href="/dashboard/docs"
              className="hidden items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-text sm:flex"
            >
              <BookOpen size={12} />
              Docs
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-err/40 hover:text-err md:hidden"
            >
              <LogOut size={12} />
              Exit
            </button>
          </div>
        </header>

        {/* mobile nav panel */}
        {menuOpen ? (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-strong absolute inset-x-3 top-16 z-40 space-y-4 rounded-xl p-4 md:hidden"
          >
            {NAV_GROUPS.map((navGroup) => (
              <div key={navGroup.label}>
                <p className="kicker pb-1.5">{navGroup.label}</p>
                <div className="space-y-0.5">
                  {navGroup.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                          active ? "border border-accent/25 bg-accent/[0.08] text-text" : "text-muted hover:text-text"
                        }`}
                      >
                        <Icon size={15} className={active ? "text-accent" : ""} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            <Link
              href="/onboarding"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted hover:text-text"
            >
              <RotateCcw size={15} />
              Run onboarding again
            </Link>
          </motion.nav>
        ) : null}

        {/* ---------------------------------------------------------- content -- */}
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="mx-auto max-w-6xl"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

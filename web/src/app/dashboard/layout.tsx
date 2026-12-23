"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  CreditCard,
  Film,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Store,
  RotateCcw,
  Settings,
  UserRound,
  Users,
  X,
  Library,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/theme-provider";
import { useEffect, useState, type ReactNode } from "react";

const NAV_GROUPS: {
  label: string;
  items: { href: string; label: string; icon: typeof Film }[];
}[] = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/brands", label: "Brands", icon: Store },
      { href: "/dashboard/queue", label: "Queue", icon: Film },
      { href: "/dashboard/videos", label: "Videos", icon: Library },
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

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const page = currentPage(pathname);
  const group = NAV_GROUPS.find((g) => g.items.some((i) => isActive(pathname, i.href)));
  const [menuOpen, setMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabaseBrowser()
      .auth.getUser()
      .then(({ data }) => setUserEmail(data.user?.email ?? null))
      .catch(() => setUserEmail(null));
  }, []);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const navBody = (onNavigate?: () => void) => (
    <>
      {NAV_GROUPS.map((navGroup) => (
        <div key={navGroup.label}>
          <p className="kicker px-3 pb-1.5">{navGroup.label}</p>
          <nav aria-label={navGroup.label} className="space-y-0.5">
            {navGroup.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors ${
                    active
                      ? "border border-accent/25 bg-accent/[0.08] font-medium text-text"
                      : "text-muted hover:bg-muted/[0.06] hover:text-text"
                  }`}
                >
                  <Icon size={15} className={active ? "text-accent" : ""} aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      ))}
      <Link
        href="/onboarding"
        onClick={onNavigate}
        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:text-text"
      >
        <RotateCcw size={15} aria-hidden />
        Onboarding
      </Link>
    </>
  );

  return (
    <div className="flex min-h-dvh">
      {/* ------------------------------------------------- desktop sidebar -- */}
      <aside className="sticky top-0 flex h-dvh w-56 shrink-0 flex-col gap-5 border-r border-border/60 bg-surface/60 px-3 py-4 max-md:hidden">
        <Link href="/" className="flex items-center gap-2 px-1.5 text-sm font-semibold tracking-tight" aria-label="VELTRIX home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/veltrix-logo.png" alt="" className="h-8 w-8 rounded-xl object-cover" />
          VELTRIX
        </Link>
        <div className="flex-1 space-y-5 overflow-y-auto">{navBody()}</div>
        <button
          type="button"
          onClick={signOut}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-err/10 hover:text-err"
        >
          <LogOut size={15} aria-hidden />
          Sign out
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ------------------------------------------------- mobile topbar -- */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/60 bg-bg/80 px-4 backdrop-blur-md md:px-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted">
            <Link href="/" className="md:hidden" aria-label="VELTRIX home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/veltrix-logo.png" alt="" className="h-5 w-5 rounded object-cover" />
            </Link>
            {group ? <span>{group.label}</span> : null}
            <span className="text-faint">/</span>
            <span className="text-text">{page.label}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted transition-colors hover:text-text md:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={15} aria-hidden /> : <Menu size={15} aria-hidden />}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="hidden items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-err/40 hover:text-err md:flex"
            >
              <LogOut size={12} aria-hidden />
              Sign out
            </button>
          </div>
        </header>

        {/* mobile nav: full-screen overlay, works at any scroll position */}
        {menuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 overflow-y-auto bg-bg/95 px-4 pb-8 pt-3 backdrop-blur-md md:hidden"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/veltrix-logo.png" alt="" className="h-7 w-7 rounded-lg object-cover" />
                VELTRIX
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted transition-colors hover:text-text"
                aria-label="Close menu"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            {userEmail ? (
              <div className="mb-4 flex items-center gap-3 rounded-2xl border border-border/60 bg-surface/60 p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-sm font-semibold text-accent">
                  {userEmail.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{userEmail}</p>
                  <p className="text-[11px] text-muted">Signed in workspace</p>
                </div>
              </div>
            ) : null}

            {navBody(() => setMenuOpen(false))}

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void signOut();
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-err/30 px-3 py-2.5 text-sm text-err transition-colors hover:bg-err/10"
            >
              <LogOut size={15} aria-hidden /> Sign out
            </button>
          </motion.div>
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

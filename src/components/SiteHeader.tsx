"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Zap } from "lucide-react";

interface User {
  name: string;
  role: string;
}

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/all-tools", label: "All Tools" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated) setUser(data.user);
      })
      .catch(() => {});
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="border-b border-white/5 bg-slate-900/60 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lime-400/15 border border-lime-400/30">
            <Zap className="h-4 w-4 text-lime-400" fill="currentColor" />
          </span>
          <span className="text-xl font-black tracking-tight text-white">
            Design<span className="text-lime-400">Hub</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`text-sm font-semibold transition ${
                isActive(href)
                  ? "text-lime-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </Link>
          ))}
          {user && (
            <Link
              href="/orders"
              className={`text-sm font-semibold transition ${
                pathname.startsWith("/orders")
                  ? "text-lime-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              My Orders
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <>
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="hidden sm:inline text-sm font-semibold text-lime-400/80 hover:text-lime-400 transition"
                >
                  Admin
                </Link>
              )}
              <span className="hidden sm:inline text-sm text-slate-400">{user.name}</span>
              <button
                onClick={handleLogout}
                className="text-sm font-medium bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl transition border border-white/10"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-semibold text-slate-300 hover:text-white transition px-3 py-2"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="bg-lime-400 hover:bg-lime-300 text-slate-950 text-sm font-bold px-5 py-2.5 rounded-xl transition"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

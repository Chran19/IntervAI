'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  FileText,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { authApi, getToken, setToken } from '@/services/api';
import type { User } from '@/types';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/resume', label: 'Resumes', icon: FileText },
  { href: '/interview', label: 'New Interview', icon: MessageSquareText },
  { href: '/jobs', label: 'Live Jobs', icon: Briefcase },
  { href: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { href: '/history', label: 'History', icon: History },
  { href: '/knowledge', label: 'Knowledge Base', icon: BookOpen },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const savedCollapsed = typeof window !== 'undefined' && localStorage.getItem('intervai_sidebar_collapsed') === 'true';
    if (savedCollapsed) setCollapsed(true);

    const token = getToken();
    if (!token) {
      setChecking(false);
      router.replace('/login');
      return;
    }
    authApi
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        setToken(null);
        router.replace('/login');
      })
      .finally(() => setChecking(false));
  }, [router]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('intervai_sidebar_collapsed', String(next));
      }
      return next;
    });
  }

  function handleLogout() {
    setToken(null);
    router.replace('/login');
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-warmwhite flex items-center justify-center p-6">
        <div className="card-editorial px-6 py-4 flex items-center gap-3 text-sm text-slate">
          <span className="h-6 w-6 rounded bg-deepolive text-white text-[10px] font-semibold flex items-center justify-center animate-pulse">
            IA
          </span>
          <span>Loading your IntervAI workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'IA';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-warmwhite text-charcoal">
      {/* Mobile Header */}
      <div className="md:hidden border-b border-lightgrey bg-white px-4 py-3 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="h-7 w-7 rounded bg-deepolive text-white text-xs font-semibold flex items-center justify-center">
            IA
          </span>
          <span className="font-heading text-base font-semibold tracking-tight">IntervAI</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="btn-secondary p-1.5"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Collapsible Sticky Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } md:flex md:sticky md:top-0 md:h-screen flex-col justify-between border-b md:border-b-0 md:border-r border-lightgrey bg-white py-5 transition-all duration-200 ${
          collapsed ? 'md:w-16 px-2.5' : 'md:w-60 px-4'
        }`}
      >
        <div>
          <div className={`hidden md:flex items-center mb-7 ${collapsed ? 'justify-center' : 'justify-between'}`}>
            {!collapsed && (
              <Link href="/dashboard" className="flex items-center gap-2.5">
                <span className="h-7 w-7 rounded bg-deepolive text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  IA
                </span>
                <span className="font-heading text-lg font-semibold tracking-tight">IntervAI</span>
              </Link>
            )}
            <button
              type="button"
              onClick={toggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded text-slate hover:text-charcoal hover:bg-warmwhite transition-colors"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? label : undefined}
                  className={`flex items-center rounded text-sm font-medium transition-colors ${
                    collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
                  } ${
                    active
                      ? 'bg-softsage text-deepolive border border-mutedlime/50'
                      : 'text-slate hover:text-charcoal hover:bg-warmwhite'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-lightgrey mt-6 space-y-2">
          <Link
            href="/"
            title={collapsed ? 'Overview Home' : undefined}
            className={`w-full rounded text-xs font-medium text-slate hover:text-charcoal hover:bg-warmwhite flex items-center transition-colors ${
              collapsed ? 'justify-center p-2' : 'gap-2 px-3 py-1.5'
            }`}
          >
            <Home className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Public Home</span>}
          </Link>
          {!collapsed && (
            <div className="px-1 py-1.5 flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-full bg-softsage border border-mutedlime/70 text-deepolive text-[11px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-medium text-charcoal truncate">{user.name}</div>
                <div className="text-[11px] text-slate truncate">{user.email}</div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Sign out' : undefined}
            className={`w-full btn-secondary text-xs font-medium flex items-center ${
              collapsed ? 'justify-center p-2' : 'gap-2 px-3 py-1.5'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <main className="flex-1 px-5 py-7 sm:px-8 md:px-10 max-w-6xl w-full mx-auto">{children}</main>
    </div>
  );
}

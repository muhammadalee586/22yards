"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Moon,
  Sun,
  User,
  Menu,
  X,
  LogOut,
  ShoppingCart,
  ChevronDown,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuthStore } from '@/store/useAuthStore';
import { useCartStore } from '@/store/useCartStore';
import { toast } from '@/store/useToastStore';
import apiClient from '@/lib/apiClient';
import CartDrawer from '@/components/cart/CartDrawer';

const emptySubscribe = () => () => {};

interface NavLinkItem {
  href: string;
  label: string;
}

const Navbar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { user, refreshToken, hasHydrated, clearAuth } = useAuthStore();
  const {
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    getTotalItems,
    hasHydrated: cartHydrated,
  } = useCartStore();

  const isDark = resolvedTheme === 'dark';
  const authReady = mounted && hasHydrated;
  const totalCartItems = mounted && cartHydrated ? getTotalItems() : 0;

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isUserMenuOpen]);

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    setIsOpen(false);
    try {
      await apiClient
        .post('/auth/logout/', refreshToken ? { refresh: refreshToken } : {})
        .catch(() => {});
    } finally {
      clearAuth();
      toast.info('Signed out successfully.');
      router.push('/');
    }
  };

  const navLinks: NavLinkItem[] = [
    { href: '/', label: 'Home' },
    { href: '/courts', label: 'Arenas' },
    { href: '/shop', label: 'Shop' },
  ];

  if (authReady && user) {
    navLinks.push({ href: '/dashboard', label: 'Dashboard' });
    if (user.role === 'OWNER') {
      navLinks.push({ href: '/admin', label: 'Owner Portal' });
    } else if (user.role === 'ADMIN') {
      navLinks.push({ href: '/admin', label: 'Admin Portal' });
    }
  }

  const portalLabel = user?.role === 'ADMIN' ? 'Admin Portal' : 'Owner Portal';
  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  if (!mounted) {
    return (
      <nav className="sticky top-0 z-50 w-full bg-studio-surface border-b border-studio-border h-16" />
    );
  }

  return (
    <>
      <nav className="sticky top-0 z-50 h-16 w-full bg-studio-surface border-b border-studio-border shadow-xs">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-full items-center">
            <Link href="/" className="flex items-center gap-2 group">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-turf-lime text-turf-ink font-black text-xs tabular-nums tracking-tighter shadow-sm">
                22
              </span>
              <span className="text-lg font-extrabold text-studio-ink tracking-tight">
                YARDS
              </span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center space-x-6">
              {navLinks.map((link) => {
                const active =
                  link.href === '/'
                    ? pathname === '/'
                    : pathname?.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`relative py-1 text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'text-studio-ink'
                        : 'text-studio-secondary hover:text-studio-ink'
                    }`}
                  >
                    {link.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-turf-lime"
                      />
                    )}
                  </Link>
                );
              })}

              <div className="flex items-center space-x-2.5 pl-4 border-l border-studio-border">
                <button
                  type="button"
                  onClick={openDrawer}
                  aria-label={`Open shopping cart (${totalCartItems} items)`}
                  className="relative p-2 rounded-xl bg-studio-muted border border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer"
                >
                  <ShoppingCart size={17} aria-hidden="true" />
                  {totalCartItems > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-turf-lime text-turf-ink text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-sm">
                      {totalCartItems}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setTheme(isDark ? 'light' : 'dark')}
                  className="p-2 rounded-xl bg-studio-muted border border-studio-border text-studio-secondary hover:text-studio-ink hover:border-studio-border-strong transition-colors cursor-pointer"
                  aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
                </button>

                {!authReady ? (
                  <div className="w-28 h-9 rounded-xl bg-studio-muted animate-pulse" aria-hidden="true" />
                ) : user ? (
                  <div className="relative" ref={userMenuRef}>
                    <button
                      type="button"
                      onClick={() => setIsUserMenuOpen((o) => !o)}
                      aria-expanded={isUserMenuOpen}
                      aria-haspopup="menu"
                      className="flex items-center space-x-2 py-1.5 px-3 rounded-xl bg-studio-muted border border-studio-border text-studio-ink font-semibold text-sm hover:border-studio-border-strong transition-colors cursor-pointer"
                    >
                      <User size={15} className="text-turf-text" aria-hidden="true" />
                      <span className="max-w-[120px] truncate">{user.username}</span>
                      {user.role && user.role !== 'USER' && (
                        <span className="text-[10px] bg-turf-lime text-turf-ink px-1.5 py-0.5 rounded font-extrabold uppercase tracking-wider">
                          {user.role}
                        </span>
                      )}
                      <ChevronDown
                        size={14}
                        className={`text-studio-subtle transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {isUserMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 mt-2 w-60 rounded-2xl bg-studio-surface border border-studio-border shadow-xl p-2 space-y-1 z-50"
                      >
                        <div className="px-3 py-2 border-b border-studio-border mb-1">
                          <p className="text-xs font-extrabold text-studio-ink truncate">{user.username}</p>
                          <p className="text-[11px] text-studio-secondary truncate">{user.email}</p>
                        </div>

                        <Link
                          href="/dashboard"
                          role="menuitem"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-studio-ink hover:bg-studio-muted transition-colors"
                        >
                          <LayoutDashboard size={15} className="text-turf-text" aria-hidden="true" />
                          <span>My Dashboard</span>
                        </Link>

                        {isOwnerOrAdmin && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-studio-ink hover:bg-studio-muted transition-colors"
                          >
                            <ShieldCheck size={15} className="text-turf-text" aria-hidden="true" />
                            <span>{portalLabel}</span>
                          </Link>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-studio-danger hover:bg-studio-danger/10 transition-colors cursor-pointer text-left"
                        >
                          <LogOut size={15} aria-hidden="true" />
                          <span>Logout</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-studio-muted border border-studio-border text-studio-ink hover:border-studio-border-strong text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      <span>Sign In</span>
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold transition-colors whitespace-nowrap shadow-sm"
                    >
                      <span>Register</span>
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Controls */}
            <div className="md:hidden flex items-center gap-2">
              <button
                type="button"
                onClick={openDrawer}
                aria-label={`Open shopping cart (${totalCartItems} items)`}
                className="relative p-2 rounded-xl bg-studio-muted border border-studio-border text-studio-secondary hover:text-studio-ink transition-colors cursor-pointer"
              >
                <ShoppingCart size={17} aria-hidden="true" />
                {totalCartItems > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-turf-lime text-turf-ink text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {totalCartItems}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTheme(isDark ? 'light' : 'dark')}
                className="p-2 rounded-xl bg-studio-muted border border-studio-border text-studio-secondary hover:text-studio-ink transition-colors cursor-pointer"
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                aria-expanded={isOpen}
                aria-label="Toggle navigation menu"
                className="p-2 rounded-xl text-studio-ink hover:bg-studio-muted transition-colors cursor-pointer"
              >
                {isOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {isOpen && (
          <div className="md:hidden bg-studio-surface border-b border-studio-border px-4 py-4 space-y-2.5 shadow-lg">
            {navLinks.map((link) => {
              const active =
                link.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsOpen(false)}
                  className={`block py-1.5 px-2 rounded-lg text-base font-semibold transition-colors ${
                    active
                      ? 'text-turf-text bg-turf-lime/10'
                      : 'text-studio-secondary hover:text-studio-ink'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <div className="pt-3 border-t border-studio-border">
              {!authReady ? (
                <div className="h-10 rounded-xl bg-studio-muted/60 animate-pulse" aria-hidden="true" />
              ) : user ? (
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href="/dashboard"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <User size={16} className="text-turf-text shrink-0" aria-hidden="true" />
                    <span className="text-sm font-bold text-studio-ink truncate">
                      {user.username}
                    </span>
                    {user.role && user.role !== 'USER' && (
                      <span className="text-[10px] bg-turf-lime text-turf-ink px-1.5 py-0.5 rounded uppercase font-extrabold shrink-0">
                        {user.role}
                      </span>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex items-center space-x-1.5 py-1.5 px-3 rounded-lg bg-studio-danger/10 text-studio-danger text-xs font-bold cursor-pointer shrink-0"
                  >
                    <LogOut size={14} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => setIsOpen(false)}
                    className="block text-center py-2.5 bg-studio-muted border border-studio-border text-studio-ink font-bold rounded-xl transition-colors text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setIsOpen(false)}
                    className="block text-center py-2.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink font-extrabold rounded-xl transition-colors text-sm"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      <CartDrawer isOpen={isDrawerOpen} onClose={closeDrawer} />
    </>
  );
};

export default Navbar;

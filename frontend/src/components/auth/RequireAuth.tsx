"use client";

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, Lock } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { getSafeNextPath } from '@/lib/authRedirect';
import { toast } from '@/store/useToastStore';
import { SkeletonBlock } from '@/components/ui/StatePrimitives';
import { User } from '@/types';

interface RequireAuthProps {
  children: React.ReactNode;
  role?: User['role'];
  allowedRoles?: Array<User['role']>;
  redirectTo?: string;
  deniedMessage?: string;
}

export default function RequireAuth({
  children,
  role,
  allowedRoles,
  redirectTo = '/dashboard',
  deniedMessage = 'Owner or Admin access is required for that area.',
}: RequireAuthProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, hasHydrated } = useAuthStore();

  const permittedRoles = allowedRoles ?? (role ? [role] : null);
  const isAuthorized = Boolean(
    user && (!permittedRoles || permittedRoles.includes(user.role) || user.role === 'ADMIN')
  );

  useEffect(() => {
    if (!hasHydrated) return;

    if (!user) {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const safeNext = getSafeNextPath(`${pathname || '/'}${search}`);
      const target = safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';
      router.replace(target);
      return;
    }

    if (!isAuthorized) {
      toast.warning(deniedMessage);
      router.replace(redirectTo);
    }
  }, [hasHydrated, user, isAuthorized, pathname, router, redirectTo, deniedMessage]);

  if (!hasHydrated) {
    return (
      <div className="min-h-screen bg-studio-ground p-6 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <SkeletonBlock className="h-10 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <SkeletonBlock className="h-32 rounded-2xl" />
            <SkeletonBlock className="h-32 rounded-2xl" />
            <SkeletonBlock className="h-32 rounded-2xl" />
          </div>
          <SkeletonBlock className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center p-4 bg-studio-ground">
        <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-8 max-w-md w-full space-y-4">
          <div className="w-12 h-12 rounded-xl bg-studio-muted border border-studio-border text-turf-text flex items-center justify-center mx-auto">
            <Lock size={22} aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-extrabold text-studio-ink">Sign In Required</h2>
          <p className="text-sm text-studio-secondary">
            Redirecting you to sign in so you can access this page...
          </p>
          <Link
            href="/login"
            className="inline-block px-6 py-2.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink rounded-xl text-sm font-extrabold transition-colors"
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center text-center p-4 bg-studio-ground">
        <div className="bg-studio-surface border border-studio-border shadow-sm rounded-2xl p-8 max-w-md w-full space-y-4">
          <div className="w-12 h-12 rounded-xl bg-studio-danger/12 border border-studio-danger/30 text-studio-danger flex items-center justify-center mx-auto">
            <ShieldAlert size={22} aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-extrabold text-studio-ink">Access Denied</h2>
          <p className="text-sm text-studio-secondary">
            You do not have permission to view this management console. Redirecting to your dashboard...
          </p>
          <Link
            href="/dashboard"
            className="inline-block px-6 py-2.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink rounded-xl text-sm font-extrabold transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

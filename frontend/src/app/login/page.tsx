"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import apiClient from '@/lib/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import { getPostAuthRoute, getSafeNextPath } from '@/lib/authRedirect';
import { Eye, EyeOff, Lock, Mail, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get('next');
  const nextParam = getSafeNextPath(rawNext);
  const justRegistered = searchParams.get('message') === 'registered';

  const { user, hasHydrated, setAuth } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hasHydrated || !user) return;
    router.replace(getPostAuthRoute(user.role, rawNext));
  }, [hasHydrated, user, rawNext, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const response = await apiClient.post('/auth/login/', {
        username: formData.username.trim(),
        password: formData.password,
      });
      const { access, refresh, user: loggedInUser } = response.data;
      setAuth(loggedInUser, access, refresh);

      router.push(getPostAuthRoute(loggedInUser?.role, rawNext));
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string; non_field_errors?: string[] } } };
      const data = errorObj.response?.data;
      const errorMsg =
        data?.detail ||
        (data?.non_field_errors && data.non_field_errors[0]) ||
        'Invalid username/email or password';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const registerHref = nextParam
    ? `/register?next=${encodeURIComponent(nextParam)}`
    : '/register';

  return (
    <div className="max-w-md w-full bg-studio-surface border border-studio-border shadow-xl rounded-2xl p-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-studio-ink tracking-tight mb-1.5">
          Welcome Back
        </h1>
        <p className="text-sm text-studio-secondary">Sign in to manage your court bookings</p>
      </div>

      {justRegistered && (
        <div className="mb-6 p-3.5 bg-turf-lime/12 text-turf-text rounded-xl text-xs font-semibold border border-turf-lime/30 flex items-center gap-2">
          <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
          <span>Account created. Sign in below to continue.</span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 p-3.5 bg-studio-danger/10 text-studio-danger rounded-xl text-xs font-semibold border border-studio-danger/30">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="login-username" className="block text-sm font-semibold text-studio-ink mb-2">
            Username or Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
            <input
              id="login-username"
              type="text"
              required
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="login-password" className="text-sm font-semibold text-studio-ink">
              Password
            </label>
            <Link
              href="/reset-password"
              className="text-xs font-bold text-turf-text hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-studio-subtle hover:text-studio-ink transition-colors cursor-pointer"
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          aria-busy={isLoading}
          className="w-full py-3 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold rounded-xl transition-colors disabled:opacity-45 cursor-pointer"
        >
          {isLoading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="mt-7 text-center pt-5 border-t border-studio-border">
        <p className="text-studio-secondary text-xs">
          Don&apos;t have an account?{' '}
          <Link href={registerHref} className="text-turf-text font-bold hover:underline">
            Register here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-studio-ground px-4 py-12">
      <Suspense
        fallback={
          <div className="max-w-md w-full bg-studio-surface border border-studio-border shadow-xl rounded-2xl p-12 flex justify-center">
            <Loader2 className="animate-spin text-turf-text" size={28} aria-hidden="true" />
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}

"use client";

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import apiClient from '@/lib/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import { getPostAuthRoute, getSafeNextPath } from '@/lib/authRedirect';
import { User, Mail, Lock, Phone, Loader2 } from 'lucide-react';
import Link from 'next/link';

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get('next');
  const nextParam = getSafeNextPath(rawNext);

  const { user, hasHydrated, setAuth } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password1: '',
    password2: '',
    phone_number: '',
    role: 'USER' as 'USER' | 'OWNER',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hasHydrated || !user) return;
    router.replace(getPostAuthRoute(user.role, rawNext));
  }, [hasHydrated, user, rawNext, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password1 !== formData.password2) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.password1.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        username: formData.username.trim(),
        email: formData.email.trim().toLowerCase(),
        password1: formData.password1,
        password2: formData.password2,
        phone_number: formData.phone_number.trim(),
        role: formData.role,
      };

      const response = await apiClient.post('/auth/registration/', payload);
      if (response.data.access) {
        const { access, refresh, user: newUser } = response.data;
        setAuth(newUser, access, refresh);
        router.push(getPostAuthRoute(newUser?.role, rawNext));
      } else {
        const loginUrl = nextParam
          ? `/login?message=registered&next=${encodeURIComponent(nextParam)}`
          : '/login?message=registered';
        router.push(loginUrl);
      }
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: Record<string, unknown> } };
      const data = errorObj.response?.data;
      let message = 'Registration failed. Please check your details.';
      if (data) {
        if (typeof data === 'string') {
          message = data;
        } else if (typeof data.detail === 'string' && data.detail) {
          message = data.detail;
        } else if (Array.isArray(data.non_field_errors) && data.non_field_errors.length > 0) {
          message = String(data.non_field_errors[0]);
        } else {
          const errorList: string[] = [];
          Object.entries(data).forEach(([field, val]) => {
            const fieldText = Array.isArray(val) ? val.join(' ') : String(val);
            const label =
              field === 'password1'
                ? 'Password'
                : field === 'password2'
                ? 'Confirm password'
                : field.replace('_', ' ');
            errorList.push(`${label.charAt(0).toUpperCase() + label.slice(1)}: ${fieldText}`);
          });
          if (errorList.length > 0) {
            message = errorList.join(' · ');
          }
        }
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const loginHref = nextParam
    ? `/login?next=${encodeURIComponent(nextParam)}`
    : '/login';

  return (
    <div className="max-w-2xl w-full bg-studio-surface border border-studio-border shadow-xl rounded-2xl p-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-studio-ink tracking-tight mb-1.5">
          Join 22 Yards
        </h1>
        <p className="text-sm text-studio-secondary">Create your account to start booking courts</p>
      </div>

      {error && (
        <div role="alert" className="mb-6 p-3.5 bg-studio-danger/10 text-studio-danger rounded-xl text-xs font-semibold border border-studio-danger/30">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-5">
          <div>
            <label htmlFor="reg-username" className="block text-sm font-semibold text-studio-ink mb-2">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                id="reg-username"
                type="text"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-semibold text-studio-ink mb-2">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                id="reg-email"
                type="email"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-sm font-semibold text-studio-ink mb-2">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                id="reg-phone"
                type="text"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink tabular-nums hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={formData.phone_number}
                onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="reg-pass1" className="block text-sm font-semibold text-studio-ink mb-2">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                id="reg-pass1"
                type="password"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={formData.password1}
                onChange={(e) => setFormData({ ...formData, password1: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-pass2" className="block text-sm font-semibold text-studio-ink mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
              <input
                id="reg-pass2"
                type="password"
                required
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors"
                value={formData.password2}
                onChange={(e) => setFormData({ ...formData, password2: e.target.value })}
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-studio-ink mb-2">Account Type</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={formData.role === 'USER'}
                onClick={() => setFormData({ ...formData, role: 'USER' })}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                  formData.role === 'USER'
                    ? 'border-turf-lime bg-turf-lime text-turf-ink'
                    : 'border-studio-border bg-studio-muted text-studio-secondary hover:text-studio-ink'
                }`}
              >
                I want to play
              </button>
              <button
                type="button"
                aria-pressed={formData.role === 'OWNER'}
                onClick={() => setFormData({ ...formData, role: 'OWNER' })}
                className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                  formData.role === 'OWNER'
                    ? 'border-turf-lime bg-turf-lime text-turf-ink'
                    : 'border-studio-border bg-studio-muted text-studio-secondary hover:text-studio-ink'
                }`}
              >
                I own a court
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className="w-full py-3.5 bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold rounded-xl transition-colors disabled:opacity-45 cursor-pointer"
          >
            {isLoading ? 'Creating account...' : 'Register Now'}
          </button>
        </div>
      </form>

      <div className="mt-8 text-center pt-6 border-t border-studio-border">
        <p className="text-studio-secondary text-xs">
          Already have an account?{' '}
          <Link href={loginHref} className="text-turf-text font-bold hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-studio-ground px-4 py-12">
      <Suspense
        fallback={
          <div className="max-w-2xl w-full bg-studio-surface border border-studio-border shadow-xl rounded-2xl p-12 flex justify-center">
            <Loader2 className="animate-spin text-turf-text" size={28} aria-hidden="true" />
          </div>
        }
      >
        <RegisterFormContent />
      </Suspense>
    </div>
  );
}

"use client";

import React, { useState } from 'react';
import apiClient from '@/lib/apiClient';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';

export default function ResetPasswordRequestPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await apiClient.post('/auth/password/reset/', { email: email.trim() });
      setIsSubmitted(true);
    } catch (err: unknown) {
      const errorResponse = err as { response?: { data?: { detail?: string; email?: string[] } } };
      const detail = errorResponse.response?.data?.detail ||
                     (errorResponse.response?.data?.email && errorResponse.response.data.email[0]) ||
                     'Unable to send password reset email. Please try again.';
      setError(detail);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-studio-ground px-4 py-12">
      <div className="max-w-md w-full bg-studio-surface rounded-2xl shadow-xl p-8 border border-studio-border">
        {isSubmitted ? (
          <div className="text-center py-4 space-y-6">
            <div className="w-14 h-14 bg-turf-lime/15 border border-turf-lime/35 text-turf-text rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} aria-hidden="true" />
            </div>

            <div>
              <h2 className="text-2xl font-black text-studio-ink mb-2">Check Your Email</h2>
              <p className="text-sm text-studio-secondary leading-relaxed">
                If an account exists for <span className="font-semibold text-studio-ink">{email}</span>, you will receive an email with instructions to reset your password.
              </p>
            </div>

            <div className="p-4 bg-studio-muted rounded-xl border border-studio-border text-xs text-studio-secondary text-left">
              <p className="font-bold text-studio-ink mb-1">Didn&apos;t receive an email?</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Check your spam or junk folder</li>
                <li>Make sure you entered the correct email address</li>
              </ul>
            </div>

            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsSubmitted(false);
                  setEmail('');
                }}
                className="w-full py-2.5 bg-studio-muted hover:bg-studio-border text-studio-ink border border-studio-border font-bold rounded-xl transition-colors text-sm cursor-pointer"
              >
                Try another email
              </button>

              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 w-full text-sm font-bold text-turf-text hover:underline"
              >
                <ArrowLeft size={15} aria-hidden="true" /> Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center mb-8">
              <h1 className="text-3xl font-black text-studio-ink tracking-tight mb-2">
                Forgot Password?
              </h1>
              <p className="text-studio-secondary text-sm">
                Enter your registered email address and we&apos;ll send you a reset link.
              </p>
            </div>

            {error && (
              <div role="alert" className="mb-6 p-3.5 bg-studio-danger/10 text-studio-danger rounded-xl text-xs font-semibold border border-studio-danger/30 flex items-start gap-2">
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-studio-ink mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    placeholder="e.g. player@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink hover:border-studio-border-strong focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors placeholder:text-studio-subtle"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className="w-full py-3 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors disabled:opacity-45 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  'Send Reset Link'
                )}
              </button>
            </form>

            <div className="mt-7 text-center pt-5 border-t border-studio-border">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-studio-secondary hover:text-studio-ink transition-colors"
              >
                <ArrowLeft size={15} aria-hidden="true" /> Remember your password? Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

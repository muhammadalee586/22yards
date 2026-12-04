"use client";

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import apiClient from '@/lib/apiClient';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';

function ResetPasswordConfirmForm() {
  const searchParams = useSearchParams();
  const uid = searchParams.get('uid');
  const token = searchParams.get('token');

  const [isLoading, setIsLoading] = useState(false);
  const [showPass1, setShowPass1] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [newPassword1, setNewPassword1] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  if (!uid || !token) {
    return (
      <div className="text-center py-4 space-y-6">
        <div className="w-14 h-14 bg-studio-danger/10 border border-studio-danger/30 text-studio-danger rounded-2xl flex items-center justify-center mx-auto">
          <AlertCircle size={28} aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-2xl font-black text-studio-ink mb-2">
            Invalid Reset Link
          </h2>
          <p className="text-sm text-studio-secondary">
            This password reset link is invalid or incomplete. Please request a new password reset link.
          </p>
        </div>
        <Link
          href="/reset-password"
          className="inline-block w-full py-3 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors"
        >
          Request New Link
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword1.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (newPassword1 !== newPassword2) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);

    try {
      await apiClient.post('/auth/password/reset/confirm/', {
        uid,
        token,
        new_password1: newPassword1,
        new_password2: newPassword2,
      });

      setIsSuccess(true);
    } catch (err: unknown) {
      const errorResponse = err as {
        response?: {
          data?: {
            detail?: string;
            new_password1?: string[];
            new_password2?: string[];
            non_field_errors?: string[];
            token?: string[];
            uid?: string[];
          };
        };
      };

      const data = errorResponse.response?.data;
      const errorMsg =
        data?.detail ||
        (data?.new_password1 && data.new_password1[0]) ||
        (data?.new_password2 && data.new_password2[0]) ||
        (data?.non_field_errors && data.non_field_errors[0]) ||
        (data?.token && 'This reset token is invalid or has expired. Please request a new link.') ||
        'Failed to reset password. The link may have expired.';

      setError(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="text-center py-4 space-y-6">
        <div className="w-14 h-14 bg-turf-lime/15 border border-turf-lime/35 text-turf-text rounded-2xl flex items-center justify-center mx-auto">
          <CheckCircle2 size={28} aria-hidden="true" />
        </div>

        <div>
          <h2 className="text-2xl font-black text-studio-ink mb-2">
            Password Reset Complete
          </h2>
          <p className="text-sm text-studio-secondary leading-relaxed">
            Your password has been changed successfully. You can now use your new password to sign in.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-block w-full py-3 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors text-center"
        >
          Sign In Now
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-studio-ink tracking-tight mb-2">
          Set New Password
        </h1>
        <p className="text-studio-secondary text-sm">
          Please enter your new password below.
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
          <label htmlFor="new-pass-1" className="block text-sm font-semibold text-studio-ink mb-2">
            New Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
            <input
              id="new-pass-1"
              type={showPass1 ? 'text' : 'password'}
              required
              minLength={8}
              placeholder="Minimum 8 characters"
              className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors placeholder:text-studio-subtle"
              value={newPassword1}
              onChange={(e) => setNewPassword1(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPass1(!showPass1)}
              aria-label={showPass1 ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-studio-subtle hover:text-studio-ink transition-colors cursor-pointer"
            >
              {showPass1 ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="new-pass-2" className="block text-sm font-semibold text-studio-ink mb-2">
            Confirm New Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-studio-subtle" size={17} aria-hidden="true" />
            <input
              id="new-pass-2"
              type={showPass2 ? 'text' : 'password'}
              required
              minLength={8}
              placeholder="Re-enter your new password"
              className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-studio-border bg-studio-ground text-sm text-studio-ink focus-visible:border-studio-ink dark:focus-visible:border-turf-lime outline-none transition-colors placeholder:text-studio-subtle"
              value={newPassword2}
              onChange={(e) => setNewPassword2(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPass2(!showPass2)}
              aria-label={showPass2 ? 'Hide confirmation password' : 'Show confirmation password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-studio-subtle hover:text-studio-ink transition-colors cursor-pointer"
            >
              {showPass2 ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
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
              <span>Updating Password...</span>
            </>
          ) : (
            'Reset Password'
          )}
        </button>
      </form>

      <div className="mt-7 text-center pt-5 border-t border-studio-border">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-studio-secondary hover:text-studio-ink transition-colors"
        >
          <ArrowLeft size={15} aria-hidden="true" /> Back to Sign In
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordConfirmPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-studio-ground px-4 py-12">
      <div className="max-w-md w-full bg-studio-surface rounded-2xl shadow-xl p-8 border border-studio-border">
        <Suspense
          fallback={
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="animate-spin text-turf-text" size={28} />
              <p className="text-sm text-studio-secondary">Loading password reset...</p>
            </div>
          }
        >
          <ResetPasswordConfirmForm />
        </Suspense>
      </div>
    </div>
  );
}

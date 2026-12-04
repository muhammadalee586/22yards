"use client";

import React from 'react';
import Link from 'next/link';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-studio-muted rounded-lg animate-pulse ${className}`}
    />
  );
}

interface InlineErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function InlineErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
  retryLabel = 'Try Again',
  className = '',
}: InlineErrorStateProps) {
  return (
    <div
      role="alert"
      className={`bg-studio-surface border border-studio-danger/35 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-studio-danger/10 text-studio-danger shrink-0">
          <AlertCircle size={20} aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-studio-ink">{title}</h3>
          <p className="text-xs text-studio-secondary mt-0.5 leading-relaxed">
            {message}
          </p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-studio-muted hover:bg-studio-border text-studio-ink text-xs font-bold border border-studio-border transition-colors cursor-pointer shrink-0 active:scale-[0.98]"
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`bg-studio-surface border border-studio-border rounded-2xl p-10 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="w-14 h-14 rounded-2xl bg-studio-muted border border-studio-border text-studio-subtle flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-studio-ink mb-1.5">{title}</h3>
      <p className="text-sm text-studio-secondary max-w-md mb-6 leading-relaxed">
        {description}
      </p>

      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold transition-colors"
        >
          {actionLabel}
        </Link>
      )}

      {actionLabel && onAction && !actionHref && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-turf-lime hover:bg-turf-lime-hover active:bg-turf-lime-active text-turf-ink text-sm font-extrabold transition-colors cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

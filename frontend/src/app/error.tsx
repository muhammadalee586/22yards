"use client";

import React from 'react';
import { AlertCircle, Home, RefreshCcw } from 'lucide-react';
import Link from 'next/link';

export default function ErrorPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center bg-studio-ground">
      <div className="p-5 bg-studio-surface rounded-2xl border border-studio-border shadow-sm mb-6">
        <AlertCircle size={48} className="text-studio-danger" aria-hidden="true" />
      </div>
      <h1 className="text-3xl sm:text-4xl font-black text-studio-ink tracking-tight mb-2">
        Something went wrong
      </h1>
      <p className="text-sm text-studio-secondary max-w-md mb-8 leading-relaxed">
        An unexpected error occurred while rendering this view. Retry to reload the page cleanly.
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-studio-surface border border-studio-border text-studio-ink text-sm font-bold rounded-xl hover:bg-studio-muted transition-colors cursor-pointer"
        >
          <RefreshCcw size={16} aria-hidden="true" /> Try Again
        </button>
        <Link
          href="/"
          className="flex items-center justify-center gap-2 px-6 py-3 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors"
        >
          <Home size={16} aria-hidden="true" /> Back to Home
        </Link>
      </div>
    </div>
  );
}

"use client";

import React from 'react';
import { MapPin } from 'lucide-react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center bg-studio-ground">
      <div className="p-6 bg-studio-surface rounded-2xl border border-studio-border shadow-sm mb-6">
        <MapPin size={52} className="text-turf-text" aria-hidden="true" />
      </div>
      <h1 className="text-4xl sm:text-5xl font-black text-studio-ink tracking-tight mb-3 tabular-nums">
        404 — Lost on the Pitch
      </h1>
      <p className="text-sm sm:text-base text-studio-secondary max-w-md mb-8 leading-relaxed">
        The page you&apos;re looking for doesn&apos;t exist or has moved to another pavilion.
      </p>
      <Link
        href="/"
        className="px-7 py-3.5 bg-turf-lime hover:bg-turf-lime-hover text-turf-ink text-sm font-extrabold rounded-xl transition-colors"
      >
        Return to Home
      </Link>
    </div>
  );
}

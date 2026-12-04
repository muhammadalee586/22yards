"use client";

import React from 'react';

export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-studio-ground">
      <div className="w-12 h-12 border-2 border-studio-border border-t-turf-lime rounded-full animate-spin" />
      <p className="mt-5 text-xs font-bold text-studio-subtle uppercase tracking-widest">
        Loading...
      </p>
    </div>
  );
}

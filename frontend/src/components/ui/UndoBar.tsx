"use client";

import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useUndoStore } from '@/store/useUndoStore';

export default function UndoBar() {
  const { active, undo, commit } = useUndoStore();

  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[9998] w-[calc(100%-2rem)] max-w-md bg-[#12151C] text-[#F8FAFC] border border-white/10 shadow-2xl rounded-xl overflow-hidden"
    >
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#10B981] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{active.message}</p>
            {active.detail && (
              <p className="text-xs text-[#94A3B8] tabular-nums truncate">
                {active.detail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={undo}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] active:bg-[#D97706] text-[#090A0D] text-xs font-extrabold tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={() => commit()}
            aria-label="Dismiss and confirm"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div aria-hidden="true" className="h-[2px] w-full bg-white/15">
        <div
          key={active.id}
          className="h-full w-full bg-[#F59E0B] animate-undo-drain"
          style={{ animationDuration: `${active.durationMs}ms` }}
        />
      </div>
    </div>
  );
}

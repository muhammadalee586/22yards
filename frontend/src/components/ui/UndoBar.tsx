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
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[9998] w-[calc(100%-2rem)] max-w-md bg-[#16161A] text-[#F4F4F6] border border-[#2A2A32] shadow-2xl rounded-xl overflow-hidden"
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
              <p className="text-xs text-[#9CA3AF] tabular-nums truncate">
                {active.detail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={undo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] active:bg-[#059669] text-[#09090B] text-xs font-extrabold tracking-wide transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={() => commit()}
            aria-label="Dismiss and confirm"
            className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F4F4F6] hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div aria-hidden="true" className="h-[2px] w-full bg-white/15">
        <div
          key={active.id}
          className="h-full w-full bg-[#10B981] animate-undo-drain"
          style={{ animationDuration: `${active.durationMs}ms` }}
        />
      </div>
    </div>
  );
}

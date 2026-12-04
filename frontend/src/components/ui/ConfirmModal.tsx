"use client";

import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/60 transition-opacity"
        onClick={() => !loading && onCancel()}
      />
      <div className="relative max-w-md w-full bg-studio-surface border border-studio-border shadow-2xl rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl shrink-0 border ${
                variant === 'danger'
                  ? 'bg-studio-danger/12 border-studio-danger/30 text-studio-danger'
                  : 'bg-turf-lime/15 border-turf-lime/35 text-turf-text'
              }`}
            >
              <AlertTriangle size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id="confirm-modal-title" className="text-lg font-extrabold text-studio-ink tracking-tight">
                {title}
              </h2>
              <p className="text-xs sm:text-sm text-studio-secondary mt-1.5 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-studio-subtle hover:text-studio-ink hover:bg-studio-muted transition-colors cursor-pointer disabled:opacity-45"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-studio-border">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-studio-border bg-studio-muted hover:bg-studio-border text-studio-ink text-xs font-bold transition-colors cursor-pointer disabled:opacity-45"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            aria-busy={loading}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-45 ${
              variant === 'danger'
                ? 'bg-studio-danger hover:bg-red-700 text-white'
                : 'bg-turf-lime hover:bg-turf-lime-hover text-turf-ink'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

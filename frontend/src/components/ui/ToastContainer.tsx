"use client";

import React from 'react';
import { useToastStore, ToastType } from '@/store/useToastStore';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-turf-text flex-shrink-0" aria-hidden="true" />,
  error: <AlertCircle size={18} className="text-studio-danger flex-shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle size={18} className="text-floodlight-amber flex-shrink-0" aria-hidden="true" />,
  info: <Info size={18} className="text-studio-secondary flex-shrink-0" aria-hidden="true" />,
};

const borderStyles: Record<ToastType, string> = {
  success: 'border-studio-border border-l-4 border-l-turf-lime',
  error: 'border-studio-danger/40 border-l-4 border-l-studio-danger',
  warning: 'border-studio-warning/40 border-l-4 border-l-studio-warning',
  info: 'border-studio-border border-l-4 border-l-studio-ink',
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-2 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border bg-studio-surface text-studio-ink shadow-xl transition-all ${borderStyles[t.type]}`}
        >
          <div className="mt-0.5">{icons[t.type]}</div>
          <div className="flex-1 text-sm">
            {t.title && <p className="font-bold mb-0.5">{t.title}</p>}
            <p className="font-medium text-xs leading-relaxed text-studio-secondary">
              {t.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            className="p-1 rounded-lg text-studio-subtle hover:text-studio-ink hover:bg-studio-muted transition-colors cursor-pointer"
            aria-label="Close notification"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

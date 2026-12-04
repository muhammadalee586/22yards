import { create } from 'zustand';

export interface UndoEntry {
  id: string;
  message: string;
  detail?: string;
  durationMs: number;
  onUndo: () => void;
  onCommit?: () => void | Promise<void>;
}

interface UndoState {
  active: UndoEntry | null;
  scheduleUndo: (
    entry: Omit<UndoEntry, 'id' | 'durationMs'> & { durationMs?: number }
  ) => void;
  undo: () => void;
  commit: (expectedId?: string) => void;
}

let activeTimer: ReturnType<typeof setTimeout> | null = null;

const clearActiveTimer = () => {
  if (activeTimer !== null) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
};

export const useUndoStore = create<UndoState>((set, get) => ({
  active: null,
  scheduleUndo: (entry) => {
    const previous = get().active;
    clearActiveTimer();
    if (previous) {
      set({ active: null });
      void previous.onCommit?.();
    }

    const id = Math.random().toString(36).slice(2, 10);
    const durationMs = entry.durationMs ?? 6000;
    const nextEntry: UndoEntry = {
      ...entry,
      id,
      durationMs,
    };

    set({ active: nextEntry });
    activeTimer = setTimeout(() => {
      get().commit(id);
    }, durationMs);
  },
  undo: () => {
    const current = get().active;
    if (!current) return;
    clearActiveTimer();
    set({ active: null });
    current.onUndo();
  },
  commit: (expectedId) => {
    const current = get().active;
    if (!current) return;
    if (expectedId && current.id !== expectedId) return;
    clearActiveTimer();
    set({ active: null });
    void current.onCommit?.();
  },
}));

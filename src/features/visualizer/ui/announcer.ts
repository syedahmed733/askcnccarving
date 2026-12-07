import { create } from 'zustand';

/** Text for the visually hidden aria-live region, so screen readers hear what changed. */
export const useAnnouncer = create<{ message: string; announce(message: string): void }>((set) => ({
  message: '',
  announce: (message) => set({ message }),
}));

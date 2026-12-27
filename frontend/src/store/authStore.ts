import { create } from "zustand";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  csrfToken: string | null;
  isInitialized: boolean;
  setSession: (user: User, accessToken: string, csrfToken: string) => void;
  setUser: (user: User) => void;
  clearSession: () => void;
  markInitialized: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  csrfToken: null,
  isInitialized: false,
  setSession: (user, accessToken, csrfToken) =>
    set({ user, accessToken, csrfToken, isInitialized: true }),
  setUser: (user) => set({ user }),
  clearSession: () =>
    set({ user: null, accessToken: null, csrfToken: null, isInitialized: true }),
  markInitialized: () => set({ isInitialized: true }),
}));

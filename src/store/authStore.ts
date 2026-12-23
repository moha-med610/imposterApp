import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { SupportedLanguage } from '@/localization/i18n';
import { authService } from '@/services/supabase/authService';
import { isSupabaseConfigured, supabase } from '@/services/supabase/client';
import { UserProfile } from '@/types/auth';

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;

  initializeAuth: () => Promise<() => void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (params: {
    email: string;
    password: string;
    username: string;
    avatarUrl: string;
    preferredLanguage: SupportedLanguage;
  }) => Promise<void>;
  signInAsGuest: (params: {
    username: string;
    avatarUrl: string;
    preferredLanguage: SupportedLanguage;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  profile: null,
  initialized: false,
  loading: false,
  error: null,

  initializeAuth: async () => {
    if (!isSupabaseConfigured()) {
      set({ initialized: true });
      return () => {};
    }

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const profile = await authService.fetchProfile(session.user);
        set({
          session,
          user: session.user,
          profile,
          initialized: true,
        });
      } else {
        set({
          session: null,
          user: null,
          profile: null,
          initialized: true,
        });
      }
    } catch {
      set({ initialized: true });
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const profile = await authService.fetchProfile(session.user);
        set({ session, user: session.user, profile });
      } else {
        set({ session: null, user: null, profile: null });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  },

  signInWithEmail: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const result = await authService.signInWithEmail(email, password);
      set({
        session: result.session,
        user: result.user,
        profile: result.profile,
        loading: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Authentication failed';
      set({ loading: false, error: message });
      throw err;
    }
  },

  signUpWithEmail: async (params) => {
    set({ loading: true, error: null });
    try {
      const result = await authService.signUpWithEmail(params);
      set({
        session: result.session,
        user: result.user,
        profile: result.profile,
        loading: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Registration failed';
      set({ loading: false, error: message });
      throw err;
    }
  },

  signInAsGuest: async (params) => {
    set({ loading: true, error: null });
    try {
      const result = await authService.signInAsGuest(params);
      set({
        session: result.session,
        user: result.user,
        profile: result.profile,
        loading: false,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Guest sign-in failed';
      set({ loading: false, error: message });
      throw err;
    }
  },

  signOut: async () => {
    set({ loading: true, error: null });
    try {
      await authService.signOut();
      set({
        session: null,
        user: null,
        profile: null,
        loading: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign out failed';
      set({ loading: false, error: message });
    }
  },

  clearError: () => set({ error: null }),
}));

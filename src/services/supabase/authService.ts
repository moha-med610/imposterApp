import { User } from '@supabase/supabase-js';
import { SupportedLanguage } from '@/localization/i18n';
import { UserProfile } from '@/types/auth';
import { isSupabaseConfigured, supabase } from './client';

interface SignUpParams {
  email: string;
  password: string;
  username: string;
  avatarUrl: string;
  preferredLanguage: SupportedLanguage;
}

interface GuestSignInParams {
  username: string;
  avatarUrl: string;
  preferredLanguage: SupportedLanguage;
}

function buildFallbackProfile(user: User): UserProfile {
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    username:
      typeof meta.username === 'string' && meta.username.trim().length > 0
        ? meta.username
        : `Agent_${user.id.slice(0, 4)}`,
    avatar_url:
      typeof meta.avatar_url === 'string' ? meta.avatar_url : 'spy_purple',
    is_guest: Boolean(user.is_anonymous || meta.is_guest),
    preferred_language:
      meta.preferred_language === 'ar-EG' ? 'ar-EG' : 'en',
  };
}

async function syncProfileRecord(profile: UserProfile): Promise<UserProfile> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(
        {
          id: profile.id,
          username: profile.username,
          avatar_url: profile.avatar_url,
          is_guest: profile.is_guest,
          preferred_language: profile.preferred_language,
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (!error && data) {
      return data as UserProfile;
    }
  } catch {
    // Profiles table may not be migrated yet in Phase 1; fallback safely to metadata profile
  }
  return profile;
}

export const authService = {
  async fetchProfile(user: User): Promise<UserProfile> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (!error && data) {
        return data as UserProfile;
      }
    } catch {
      // Fallback to user metadata if profiles table isn't ready
    }
    return buildFallbackProfile(user);
  },

  async signInWithEmail(email: string, password: string) {
    if (!isSupabaseConfigured()) {
      throw new Error('MISSING_CONFIG');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) throw error;
    if (!data.user) throw new Error('Authentication failed');

    const profile = await this.fetchProfile(data.user);
    return { session: data.session, user: data.user, profile };
  },

  async signUpWithEmail(params: SignUpParams) {
    if (!isSupabaseConfigured()) {
      throw new Error('MISSING_CONFIG');
    }

    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        data: {
          username: params.username.trim(),
          avatar_url: params.avatarUrl,
          is_guest: false,
          preferred_language: params.preferredLanguage,
        },
      },
    });

    if (error) throw error;
    if (!data.user) throw new Error('Registration failed');

    const profile = await syncProfileRecord({
      id: data.user.id,
      username: params.username.trim(),
      avatar_url: params.avatarUrl,
      is_guest: false,
      preferred_language: params.preferredLanguage,
    });

    return { session: data.session, user: data.user, profile };
  },

  async signInAsGuest(params: GuestSignInParams) {
    if (!isSupabaseConfigured()) {
      throw new Error('MISSING_CONFIG');
    }

    const { data, error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          username: params.username.trim(),
          avatar_url: params.avatarUrl,
          is_guest: true,
          preferred_language: params.preferredLanguage,
        },
      },
    });

    if (error) throw error;
    if (!data.user) throw new Error('Guest sign-in failed');

    const profile = await syncProfileRecord({
      id: data.user.id,
      username: params.username.trim(),
      avatar_url: params.avatarUrl,
      is_guest: true,
      preferred_language: params.preferredLanguage,
    });

    return { session: data.session, user: data.user, profile };
  },

  async updateLanguagePreference(userId: string, lang: SupportedLanguage) {
    if (!isSupabaseConfigured()) return;

    await supabase.auth
      .updateUser({ data: { preferred_language: lang } })
      .catch(() => {});

    await supabase
      .from('profiles')
      .update({ preferred_language: lang })
      .eq('id', userId)
      .then(() => {}, () => {});
  },

  async signOut() {
    if (!isSupabaseConfigured()) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },
};

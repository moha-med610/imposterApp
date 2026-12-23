import { SupportedLanguage } from '@/localization/i18n';

export interface UserProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  is_guest: boolean;
  preferred_language: SupportedLanguage;
  created_at?: string;
}

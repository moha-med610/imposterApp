import { isSupabaseConfigured, supabase } from './client';
import { Category } from '@/types/database';

export const categoryService = {
  async getActiveCategories(): Promise<Category[]> {
    if (!isSupabaseConfigured()) {
      return [];
    }

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) {
      throw error;
    }

    return (data ?? []) as Category[];
  },
};

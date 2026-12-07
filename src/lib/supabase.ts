import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseUrl.trim() !== '' && supabasePublishableKey && supabasePublishableKey.trim() !== '',
);

// Gunakan placeholder aman hanya jika env belum diisi agar UI dapat menampilkan panduan konfigurasi yang jelas.
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured ? supabaseUrl!.trim() : 'https://placeholder.invalid',
  isSupabaseConfigured ? supabasePublishableKey!.trim() : 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);

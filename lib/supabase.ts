import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// Si estas dos variables no están definidas, la app corre en "modo demo"
// con datos de prueba en memoria (como antes). Ver supabase/README.md.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // En web la sesión vive en localStorage; en nativo, en AsyncStorage.
          storage: Platform.OS === 'web' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: typeof window !== 'undefined' || Platform.OS !== 'web',
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

export const isLive = supabase !== null;

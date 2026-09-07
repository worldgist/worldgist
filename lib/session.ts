import { supabase } from '@/lib/supabase';

export async function requireSession() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) {
    throw new Error('Sign in to continue.');
  }
  return data.user.id;
}

export async function sessionUserId() {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

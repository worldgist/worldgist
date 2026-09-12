import { supabase } from '@/lib/supabase';

export async function requireSession() {
  // Prefer local session (no network). Fall back to getUser only when missing.
  const { data: local } = await supabase.auth.getSession();
  if (local.session?.user?.id) return local.session.user.id;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) {
    throw new Error('Sign in to continue.');
  }
  return data.user.id;
}

export async function sessionUserId() {
  const { data: local } = await supabase.auth.getSession();
  if (local.session?.user?.id) return local.session.user.id;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

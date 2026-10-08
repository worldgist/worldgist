import { useAppSettings } from '@/context/app-settings-context';
import { useProfile } from '@/context/profile-context';
import { warmConversationCache } from '@/lib/conversation-cache';
import { warmFeedCache } from '@/lib/feed-cache';
import { fetchProfileCard } from '@/lib/profile-api';
import { peekProfileCache, readProfileCache, writeProfileCache } from '@/lib/profile-cache';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type AuthValue = {
  session: Session | null;
  user: User | null;
  ready: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

function warmLocalCaches(userId: string) {
  void warmFeedCache(userId, 'for-you');
  void warmConversationCache(userId);
  void readProfileCache(userId);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { updateProfile, applyRemoteProfile } = useProfile();
  const { patchSettings } = useAppSettings();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const hydrateGen = useRef(0);

  const applyUser = useCallback(
    (user: User | null) => {
      const token = ++hydrateGen.current;
      if (!user) return;
      warmLocalCaches(user.id);
      const cached = peekProfileCache(user.id);
      if (cached?.name) {
        applyRemoteProfile({ ...cached, id: 'me' });
      }
      const meta = user.user_metadata ?? {};
      const name = String(meta.full_name ?? '').trim();
      const username = String(meta.username ?? '').trim();
      const phone = String(meta.phone ?? '').trim();
      if (name || username) {
        updateProfile({
          ...(name ? { name } : {}),
          ...(username ? { handle: username } : {}),
        });
      }
      patchSettings({
        email: user.email ?? '',
        ...(phone ? { phone } : {}),
      });
      void fetchProfileCard().then((account) => {
        if (token !== hydrateGen.current || !account) return;
        applyRemoteProfile(account);
        void writeProfileCache(user.id, { ...account, id: 'me' });
      });
    },
    [applyRemoteProfile, patchSettings, updateProfile],
  );

  useEffect(() => {
    let alive = true;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!alive) return;
        setSession(data.session);
        applyUser(data.session?.user ?? null);
        setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      applyUser(next?.user ?? null);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [applyUser]);

  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Ensure the UI still leaves the session even if both calls fail.
      }
    } finally {
      setSession(null);
    }
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, ready, signOut }),
    [ready, session, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}

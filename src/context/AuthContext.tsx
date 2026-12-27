import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { queryClient } from '../lib/queryClient';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearStoredTabs } from '../lib/tabStorage';
import type { Profile } from '../types/database';

interface AuthResult {
  error?: string;
}

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  oauthError: string | null;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readOAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const message =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');

  if (message) {
    window.history.replaceState({}, document.title, window.location.pathname);
    return decodeURIComponent(message.replace(/\+/g, ' '));
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [oauthError, setOauthError] = useState<string | null>(() => readOAuthErrorFromUrl());
  const loadedUserIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      loadedUserIdRef.current = null;
      setProfile(null);
      return;
    }

    if (data) {
      loadedUserIdRef.current = userId;
      setProfile(data as Profile);
      return;
    }

    // First-time Google sign-in for AshtarLions: provision profile via RPC
    const { data: createdProfile, error: rpcError } = await supabase.rpc('ensure_oauth_profile');
    if (rpcError) {
      console.error('Failed to provision OAuth profile:', rpcError.message);
      loadedUserIdRef.current = null;
      setProfile(null);
      return;
    }

    loadedUserIdRef.current = userId;
    setProfile(createdProfile as Profile);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await loadProfile(session.user.id);
    }
  }, [session?.user?.id, loadProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    let initResolved = false;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await loadProfile(data.session.user.id);
      } else {
        loadedUserIdRef.current = null;
        setProfile(null);
      }
      initResolved = true;
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      const nextUid = nextSession?.user?.id ?? null;
      if (!initResolved || (nextUid && nextUid !== loadedUserIdRef.current)) {
        setLoading(true);
      }
      setSession(nextSession);
      if (nextUid) {
        await loadProfile(nextUid);
      } else {
        loadedUserIdRef.current = null;
        setProfile(null);
      }
      initResolved = true;
      if (active) setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = async (): Promise<AuthResult> => {
    setOauthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      return { error: error.message };
    }
    return {};
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } finally {
      queryClient.clear();
      clearStoredTabs();
      loadedUserIdRef.current = null;
      setSession(null);
      setProfile(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, oauthError, signInWithGoogle, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

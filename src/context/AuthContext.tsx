import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  normalizeUsername,
  supabase,
  usernameToInternalEmail,
  validateUsername,
} from '../lib/supabase';
import type { Profile } from '../types/database';

interface AuthResult {
  error?: string;
}

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (username: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, username: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      setProfile(null);
      return;
    }

    setProfile(data as Profile | null);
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

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (data.session?.user?.id) {
        await loadProfile(data.session.user.id);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user?.id) {
        await loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (username: string, password: string): Promise<AuthResult> => {
    const normalized = normalizeUsername(username);
    const usernameError = validateUsername(normalized);
    if (usernameError) return { error: usernameError };
    if (!password) return { error: 'Please enter your password.' };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: usernameToInternalEmail(normalized),
      password,
    });

    if (error) {
      if (error.message.toLowerCase().includes('invalid login credentials')) {
        return { error: 'Invalid username or password.' };
      }
      if (error.message.toLowerCase().includes('email not confirmed')) {
        return {
          error:
            'Account pending confirmation. Ask Super Admin to disable "Confirm email" in Supabase Auth → Providers → Email.',
        };
      }
      return { error: error.message };
    }

    if (data.user) {
      await loadProfile(data.user.id);
    }
    return {};
  };

  const signUp = async (name: string, username: string, password: string): Promise<AuthResult> => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      return { error: 'Please enter your full name (at least 2 characters).' };
    }

    const normalized = normalizeUsername(username);
    const usernameError = validateUsername(normalized);
    if (usernameError) return { error: usernameError };

    if (password.length < 6) {
      return { error: 'Password must be at least 6 characters.' };
    }

    // Check username availability first
    const { data: available, error: rpcError } = await supabase.rpc('is_username_available', {
      check_username: normalized,
    });

    if (rpcError) {
      return {
        error: `Database not ready (${rpcError.message}). Make sure supabase/schema.sql has been executed.`,
      };
    }

    if (available === false) {
      return { error: 'This username is already taken. Please choose another one.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: usernameToInternalEmail(normalized),
      password,
      options: {
        data: {
          app: 'ashtar_lions',
          name: trimmedName,
          username: normalized,
        },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        return { error: 'This username is already registered. Try signing in.' };
      }
      if (
        error.message.toLowerCase().includes('rate limit') ||
        error.message.toLowerCase().includes('email')
      ) {
        return {
          error: `${error.message} — Make sure "Confirm email" is turned OFF in Supabase → Authentication → Providers → Email.`,
        };
      }
      return { error: error.message };
    }

    if (!data.session) {
      return {
        error:
          'Account created, but email confirmation is enabled in Supabase. Turn OFF "Confirm email" in Supabase → Authentication → Providers → Email, then sign in.',
      };
    }

    if (data.user) {
      await loadProfile(data.user.id);
    }

    return {};
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, signIn, signUp, signOut, refreshProfile }}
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

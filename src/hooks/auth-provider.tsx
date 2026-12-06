import { useState, useEffect, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthContext } from '@/hooks/useAuth';
import { WEB_ORIGIN } from '@/lib/webOrigin';
import type { ConfirmRequest } from '@/lib/authConfirm';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAnonymous, setIsAnonymous] = useState(false);

  useEffect(() => {
    // Set up auth state listener first
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        setIsAnonymous(false);
        setLoading(false);
      }
    );

    // Then check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, username?: string) => {
    const redirectUrl = `${WEB_ORIGIN}/`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: username ? { username } : undefined
      }
    });
    return { error };
  };

  // Spends the token from a confirmation email; the link lands on /auth with it.
  const confirmEmail = async ({ tokenHash, type }: ConfirmRequest) => {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    return { error };
  };

  // Sends the reset-link email. GoTrue does not say whether the address exists, so
  // success only means the request was accepted.
  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${WEB_ORIGIN}/`,
    });
    return { error };
  };

  // Sets the new password while the recovery session from the reset link is open.
  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAnonymous(false);
  };

  const switchToAnonymous = () => {
    setIsAnonymous(true);
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      isAnonymous,
      loading,
      signUp,
      confirmEmail,
      resetPassword,
      updatePassword,
      signIn,
      signOut,
      switchToAnonymous
    }}>
      {children}
    </AuthContext.Provider>
  );
};

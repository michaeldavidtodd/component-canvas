import { createContext, useContext } from 'react';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import type { ConfirmRequest } from '@/lib/authConfirm';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAnonymous: boolean;
  loading: boolean;
  signUp: (email: string, password: string, username?: string) => Promise<{ error: AuthError | null }>;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  confirmEmail: (request: ConfirmRequest) => Promise<{ error: AuthError | null }>;
  /** Sends the reset-link email; GoTrue answers the same way for unknown addresses. */
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  /** Sets a new password while the recovery session from a reset link is open. */
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  switchToAnonymous: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

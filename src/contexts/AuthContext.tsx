import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

interface AuthContextValue {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  // Google's own button hands us an ID token; Supabase turns it into a session without a redirect.
  signInWithGoogleIdToken: (token: string, nonce: string) => Promise<void>
  signOut: () => Promise<void>
  updateEmail?: (email: string) => Promise<void>
  updatePassword?: (password: string) => Promise<void>
  resetPassword?: (email: string) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  signIn: async () => {},
  signUp: async () => {},
  signInWithGoogle: async () => {},
  signInWithGoogleIdToken: async () => {},
  signOut: async () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}

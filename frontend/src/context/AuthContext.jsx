import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { PREVIEW_PROFILES } from '../data/mockData';

const AuthContext = createContext(null);
const PREVIEW_STORAGE_KEY = 'ai_slarp_preview_role';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('none'); // 'supabase' | 'preview' | 'none'
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      // 1. Check live Supabase session if configured
      if (isSupabaseConfigured && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          const session = data?.session;
          if (session?.user) {
            const { data: profile } = await supabase
              .from('user_profiles')
              .select('id, username, email, full_name, role, department, register_number')
              .eq('id', session.user.id)
              .maybeSingle();

            if (profile && active) {
              const normalizedRole = profile.role === 'staff' ? 'faculty' : profile.role;
              const fallback = PREVIEW_PROFILES[normalizedRole] || PREVIEW_PROFILES.student;
              setUser({
                ...fallback,
                id: profile.id,
                username: profile.username,
                email: profile.email || session.user.email,
                fullName: profile.full_name || profile.username,
                role: normalizedRole,
                department: profile.department || fallback.department,
                registerNumber: profile.register_number || fallback.registerNumber,
              });
              setAuthMode('supabase');
              setLoading(false);
              return;
            }
          }
        } catch {
          // Fall through cleanly to preview/login state
        }
      }

      // 2. Restore UI Preview session if user selected one during Phase 2 testing
      const savedPreviewRole = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
      if (savedPreviewRole && PREVIEW_PROFILES[savedPreviewRole] && active) {
        setUser(PREVIEW_PROFILES[savedPreviewRole]);
        setAuthMode('preview');
      }

      if (active) setLoading(false);
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  async function signInWithCredentials({ identifier, password }) {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Live authentication backend is pending Phase 3/4 & .env configuration. Use the UI Preview buttons below to explore the Student, Faculty, or HOD dashboards.'
      );
    }

    let email = identifier.trim();
    if (!email.includes('@')) {
      const { data: resolvedEmail, error: lookupError } = await supabase.rpc('lookup_login_email', {
        input_username: email,
      });
      if (lookupError || !resolvedEmail) {
        throw new Error('Invalid username/email or password.');
      }
      email = resolvedEmail;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) {
      throw new Error('Invalid username/email or password.');
    }

    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('id, username, email, full_name, role, department, register_number')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      throw new Error('Authorized user profile not found.');
    }

    const normalizedRole = profile.role === 'staff' ? 'faculty' : profile.role;
    const base = PREVIEW_PROFILES[normalizedRole] || PREVIEW_PROFILES.student;
    const authenticatedUser = {
      ...base,
      id: profile.id,
      username: profile.username,
      email: profile.email || data.user.email,
      fullName: profile.full_name || profile.username,
      role: normalizedRole,
      department: profile.department || base.department,
      registerNumber: profile.register_number || base.registerNumber,
    };

    sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    setUser(authenticatedUser);
    setAuthMode('supabase');
    return authenticatedUser;
  }

  function enterPreviewRole(role) {
    const profile = PREVIEW_PROFILES[role];
    if (!profile) return null;
    sessionStorage.setItem(PREVIEW_STORAGE_KEY, role);
    setUser(profile);
    setAuthMode('preview');
    return profile;
  }

  async function requestPasswordReset(email) {
    if (!isSupabaseConfigured || !supabase) {
      return {
        mode: 'preview',
        message: `Password reset flow verified for ${email}. Live reset emails will activate once Supabase Auth (.env) is connected.`,
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message || 'Unable to send reset email.');
    return {
      mode: 'live',
      message: `Password reset instructions sent to ${email}.`,
    };
  }

  async function signOut() {
    if (supabase && authMode === 'supabase') {
      await supabase.auth.signOut().catch(() => {});
    }
    sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    setUser(null);
    setAuthMode('none');
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        authMode,
        loading,
        isSupabaseConfigured,
        signInWithCredentials,
        enterPreviewRole,
        requestPasswordReset,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

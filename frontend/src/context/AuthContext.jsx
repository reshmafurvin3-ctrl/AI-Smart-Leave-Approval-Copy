import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { PREVIEW_PROFILES } from '../data/mockData';

const AuthContext = createContext(null);
const PREVIEW_KEY = 'ai_slarp_preview_role';
async function readProfile(account) {
  const { data, error } = await supabase.from('user_profiles')
    .select('id, username, email, full_name, role, department, register_number')
    .eq('id', account.id).maybeSingle();
  if (error || !data) throw new Error('Authorized user profile not found.');
  const role = data.role === 'staff' ? 'faculty' : data.role;
  if (!['student','faculty','hod','admin'].includes(role)) throw new Error('Unsupported account role.');
  return { id:data.id, username:data.username, email:data.email || account.email,
    fullName:data.full_name || data.username, role, department:data.department, registerNumber:data.register_number };
}
export function AuthProvider({ children }) {
  const [user,setUser] = useState(null);
  const [authMode,setAuthMode] = useState('none');
  const [loading,setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.user) {
            const profile = await readProfile(data.session.user);
            if (active) { setUser(profile); setAuthMode('supabase'); }
            return;
          }
        }
        const role = sessionStorage.getItem(PREVIEW_KEY);
        if (active && PREVIEW_PROFILES[role]) { setUser(PREVIEW_PROFILES[role]); setAuthMode('preview'); }
      } catch { /* An unavailable profile requires sign-in again. */ }
      finally { if (active) setLoading(false); }
    }
    restore();
    return () => { active = false; };
  }, []);
  async function signInWithCredentials({ identifier, password }) {
    if (!supabase) throw new Error('Supabase authentication is not configured. Use a UI preview below.');
    let email = identifier.trim();
    if (!email.includes('@')) {
      const { data, error } = await supabase.rpc('lookup_login_email', { input_username:email });
      if (error || !data) throw new Error('Invalid username or password.');
      email = data;
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) throw new Error('Invalid username/email or password.');
    let profile;
    try { profile = await readProfile(data.user); }
    catch (err) { await supabase.auth.signOut(); throw err; }
    sessionStorage.removeItem(PREVIEW_KEY);
    setUser(profile); setAuthMode('supabase');
    return profile;
  }
  function enterPreviewRole(role) {
    if (!PREVIEW_PROFILES[role]) return null;
    sessionStorage.setItem(PREVIEW_KEY, role);
    setUser(PREVIEW_PROFILES[role]); setAuthMode('preview');
    return PREVIEW_PROFILES[role];
  }
  async function requestPasswordReset(email) {
    if (!supabase) throw new Error('Password reset is unavailable until Supabase is configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo:window.location.origin + '/login' });
    if (error) throw new Error(error.message);
    return { mode:'live', message:'Password reset instructions requested for ' + email + '.' };
  }
  async function signOut() {
    if (supabase && authMode === 'supabase') await supabase.auth.signOut();
    sessionStorage.removeItem(PREVIEW_KEY); setUser(null); setAuthMode('none');
  }
  return <AuthContext.Provider value={{user,authMode,loading,isSupabaseConfigured,signInWithCredentials,enterPreviewRole,requestPasswordReset,signOut}}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

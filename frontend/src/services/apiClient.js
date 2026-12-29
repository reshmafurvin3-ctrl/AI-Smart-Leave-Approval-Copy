import { supabase } from '../lib/supabaseClient';

const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.access_token) headers.set('Authorization', 'Bearer ' + data.session.access_token);
  }
  const response = await fetch(API_BASE + path, { ...options, headers });
  const body = await response.text();
  let payload = null;
  try { payload = body ? JSON.parse(body) : null; }
  catch { payload = { message: body }; }
  if (!response.ok) {
    const detail = payload?.detail || payload?.message;
    throw new Error(typeof detail === 'string' ? detail : 'Request failed (' + response.status + ')');
  }
  return payload;
}

export const backendEndpoints = { health: '/health' };

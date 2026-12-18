import { supabase } from '../lib/supabaseClient';

const API_BASE = import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

/**
 * Shared HTTP client ready for Phase 3/9 FastAPI endpoints.
 * Attaches Supabase Bearer JWT when an authenticated session exists.
 */
export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const rawText = await response.text();
  let payload = {};
  try {
    payload = rawText ? JSON.parse(rawText) : {};
  } catch {
    payload = { message: rawText };
  }

  if (!response.ok) {
    throw new Error(payload?.detail || payload?.message || `Request failed (${response.status})`);
  }
  return payload;
}

export const backendEndpoints = {
  health: '/health',
  studentDashboard: '/student/dashboard',
  applyLeave: '/leaves/apply',
  facultyDashboard: '/faculty/dashboard',
  reviewLeave: (id) => `/leaves/${id}/review`,
  hodDashboard: '/hod/dashboard',
  auditLogs: '/audit-logs',
};

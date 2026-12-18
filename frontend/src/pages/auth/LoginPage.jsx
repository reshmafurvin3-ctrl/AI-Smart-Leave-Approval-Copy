import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/common/Modal';

export default function LoginPage() {
  const { signInWithCredentials, enterPreviewRole, requestPasswordReset, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [resetSending, setResetSending] = useState(false);

  function validateLogin() {
    const next = {};
    if (!identifier.trim()) next.identifier = 'Username or institutional email is required.';
    if (!password) next.password = 'Password is required.';
    else if (password.length < 6) next.password = 'Password must be at least 6 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!validateLogin()) return;

    setSubmitting(true);
    try {
      const authenticated = await signInWithCredentials({ identifier, password });
      const routeMap = { student: '/student', faculty: '/faculty', hod: '/hod', admin: '/hod' };
      navigate(routeMap[authenticated.role] || '/student', { replace: true });
    } catch (err) {
      setFormError(err.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  function handlePreviewPortal(role) {
    enterPreviewRole(role);
    const routeMap = { student: '/student', faculty: '/faculty', hod: '/hod' };
    navigate(routeMap[role], { replace: true });
  }

  async function handleForgotSubmit(e) {
    e.preventDefault();
    setResetError('');
    setResetFeedback('');
    const trimmed = resetEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setResetError('Enter a valid institutional email address.');
      return;
    }
    setResetSending(true);
    try {
      const res = await requestPasswordReset(trimmed);
      setResetFeedback(res.message);
    } catch (err) {
      setResetError(err.message || 'Unable to process password reset.');
    } finally {
      setResetSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 lg:grid lg:grid-cols-12">
      {/* Left Institutional Showcase Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-10 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">AI Smart Leave System</p>
            <p className="text-xs text-indigo-200">Campus Leave &amp; Attendance Intelligence</p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-200">
            <BrainCircuit className="h-3.5 w-3.5" />
            AI-Assisted Leave Approval &amp; Risk Prediction
          </span>
          <h1 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
            Paperless institutional leave governance with proactive attendance protection.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Designed for Students, Faculty Advisors, and Heads of Department — uniting half-day and emergency workflows, document verification, and explainable risk insights under human-in-the-loop control.
          </p>

          <div className="grid gap-4 pt-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <CalendarCheck className="h-5 w-5 text-indigo-300" />
              <p className="mt-2.5 text-sm font-semibold">Session Attendance</p>
              <p className="mt-1 text-xs text-slate-400">Morning &amp; afternoon leave sync without duplicates.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <BrainCircuit className="h-5 w-5 text-emerald-300" />
              <p className="mt-2.5 text-sm font-semibold">Advisory AI Insights</p>
              <p className="mt-1 text-xs text-slate-400">Approval confidence &amp; shortage risk explanations.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <ShieldCheck className="h-5 w-5 text-sky-300" />
              <p className="mt-2.5 text-sm font-semibold">Role-Based Security</p>
              <p className="mt-1 text-xs text-slate-400">Scoped access &amp; immutable audit logging.</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          AI Smart Leave Approval &amp; Student Risk Prediction System • Enterprise Campus ERP Edition
        </p>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-5 py-10 sm:px-8 lg:col-span-6 xl:col-span-5">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">AI Smart Leave System</p>
              <p className="text-xs text-slate-500">Student Risk &amp; Leave Portal</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to your account</h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your institutional username or email and password.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-identifier" className="block text-sm font-semibold text-slate-700">
                  Username or Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (errors.identifier) setErrors((p) => ({ ...p, identifier: undefined }));
                    }}
                    placeholder="e.g. aarav.sharma or user@college.edu"
                    aria-invalid={Boolean(errors.identifier)}
                    className={`w-full rounded-xl border py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.identifier
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                </div>
                {errors.identifier && <p className="mt-1 text-xs font-medium text-rose-600">{errors.identifier}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(identifier.includes('@') ? identifier : '');
                      setResetError('');
                      setResetFeedback('');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(errors.password)}
                    className={`w-full rounded-xl border py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                      errors.password
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs font-medium text-rose-600">{errors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-60"
              >
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Phase 2 Transparent UI Preview Mode (No hardcoded credentials) */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Phase 2 UI Preview Mode
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {isSupabaseConfigured ? 'Auth Ready' : 'Mock Session'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Inspect each role dashboard directly while Phase 3/4 backend authentication is pending:
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handlePreviewPortal('student')}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePreviewPortal('faculty')}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <UserCheck className="h-4 w-4 text-sky-600" />
                  <span>Faculty</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePreviewPortal('hod')}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  <span>HOD</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Your Password"
        subtitle="Enter your registered institutional email to receive reset instructions."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
          {resetError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
              {resetError}
            </div>
          )}
          {resetFeedback && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{resetFeedback}</span>
            </div>
          )}

          <div>
            <label htmlFor="reset-email" className="block text-sm font-semibold text-slate-700">
              Institutional Email
            </label>
            <input
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="name@college.edu"
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={resetSending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {resetSending ? 'Sending...' : 'Send Reset Link'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

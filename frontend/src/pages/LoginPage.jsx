import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getRoleHomePath } from '../utils/constants.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your UTG email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      const fromPath = location.state?.from?.pathname;
      const target =
        fromPath && fromPath !== '/login' ? fromPath : getRoleHomePath(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-fade-in-up mx-auto max-w-md py-6 sm:py-10">
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md">
        <div className="border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white px-6 py-6 text-center sm:px-8">
          <UtgLogo size="xl" className="mx-auto shadow-sm" />
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-teal-700">
            University of The Gambia
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Sign In to Portal
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Use your verified <span className="font-semibold text-slate-800">@utg.edu.gm</span>{' '}
            account.
          </p>
        </div>

        <div className="p-6 sm:p-8">
          <AlertBanner type="error" message={error} onDismiss={() => setError('')} />

          {error.toLowerCase().includes('verify') && (
            <p className="mt-2.5 text-xs text-slate-600">
              Need a new verification link?{' '}
              <Link to="/verify-email" className="font-semibold text-[#0F2744] hover:underline">
                Verify or resend email
              </Link>
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800">
                UTG Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@utg.edu.gm"
                className="utg-input mt-1.5"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-800"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="utg-input mt-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#163963] active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <span>New student at UTG?</span>
            <Link to="/register" className="font-semibold text-[#0F2744] hover:underline">
              Create Student Account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

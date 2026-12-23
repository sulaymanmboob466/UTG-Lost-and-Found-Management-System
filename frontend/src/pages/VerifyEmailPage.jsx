import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { authApi } from '../services/api.js';
import { isValidUtgEmail } from '../utils/constants.js';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifyError, setVerifyError] = useState('');

  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

  useEffect(() => {
    if (!initialToken) return;
    let active = true;

    async function autoVerify() {
      setVerifying(true);
      setVerifyError('');
      try {
        const res = await authApi.verifyEmail(initialToken);
        if (active) {
          setVerifyMessage(res.message || 'Email verified successfully. You can now log in.');
        }
      } catch (err) {
        if (active) {
          setVerifyError(err.message || 'Verification link is invalid or has expired.');
        }
      } finally {
        if (active) setVerifying(false);
      }
    }

    autoVerify();
    return () => {
      active = false;
    };
  }, [initialToken]);

  async function handleManualVerify(e) {
    e.preventDefault();
    setVerifyError('');
    setVerifyMessage('');

    if (!token.trim()) {
      setVerifyError('Please enter your verification token.');
      return;
    }

    setVerifying(true);
    try {
      const res = await authApi.verifyEmail(token.trim());
      setVerifyMessage(res.message || 'Email verified successfully. You can now log in.');
    } catch (err) {
      setVerifyError(err.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend(e) {
    e.preventDefault();
    setResendError('');
    setResendMessage('');

    if (!isValidUtgEmail(resendEmail)) {
      setResendError('Please enter a valid @utg.edu.gm email address.');
      return;
    }

    setResending(true);
    try {
      const res = await authApi.resendVerification(resendEmail.trim().toLowerCase());
      setResendMessage(res.message);
    } catch (err) {
      setResendError(err.message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="animate-fade-in-up mx-auto max-w-lg space-y-6 py-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md">
        <div className="flex items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5 sm:px-8">
          <UtgLogo size="lg" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Account Activation
            </p>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Verify Your UTG Email
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Student accounts must verify their UTG email before signing in.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="space-y-3">
            <AlertBanner type="error" message={verifyError} onDismiss={() => setVerifyError('')} />
            <AlertBanner type="success" message={verifyMessage} />
          </div>

          {verifyMessage ? (
            <div className="mt-5">
              <Link
                to="/login"
                className="inline-flex rounded-xl bg-[#0F2744] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163963]"
              >
                Proceed to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleManualVerify} className="mt-2 space-y-4">
              <div>
                <label
                  htmlFor="verify-token"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Verification Token
                </label>
                <input
                  id="verify-token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste token from your verification email"
                  className="utg-input mt-1.5"
                />
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163963] disabled:opacity-60"
              >
                {verifying ? 'Verifying...' : 'Verify Email'}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-lg font-bold text-slate-900">Need a New Verification Link?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Enter your <span className="font-semibold">@utg.edu.gm</span> email to receive a fresh
          verification email.
        </p>

        <div className="mt-4 space-y-3">
          <AlertBanner type="error" message={resendError} onDismiss={() => setResendError('')} />
          <AlertBanner type="info" message={resendMessage} />
        </div>

        <form onSubmit={handleResend} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            required
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            placeholder="name@utg.edu.gm"
            className="utg-input flex-1"
          />
          <button
            type="submit"
            disabled={resending}
            className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-60"
          >
            {resending ? 'Sending...' : 'Resend Email'}
          </button>
        </form>
      </div>
    </div>
  );
}

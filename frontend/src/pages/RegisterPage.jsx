import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { authApi, lookupApi } from '../services/api.js';
import { isValidUtgEmail } from '../utils/constants.js';

export default function RegisterPage() {
  const [campuses, setCampuses] = useState([]);
  const [faculties, setFaculties] = useState([]);
  const [loadingLookups, setLoadingLookups] = useState(true);

  const [form, setForm] = useState({
    name: '',
    email: '',
    studentOrStaffId: '',
    password: '',
    confirmPassword: '',
    campus: '',
    faculty: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function fetchCampuses() {
      try {
        const res = await lookupApi.getCampuses();
        if (!active) return;
        const list = res.campuses || [];
        setCampuses(list);
        if (list.length === 1) {
          setForm((prev) => ({ ...prev, campus: list[0]._id }));
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load UTG campuses.');
      } finally {
        if (active) setLoadingLookups(false);
      }
    }
    fetchCampuses();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!form.campus) {
      setFaculties([]);
      return;
    }
    async function fetchFaculties() {
      try {
        const res = await lookupApi.getFaculties(form.campus);
        if (!active) return;
        const list = res.faculties || [];
        setFaculties(list);
        setForm((prev) => ({
          ...prev,
          faculty: list.some((f) => f._id === prev.faculty) ? prev.faculty : list[0]?._id || '',
        }));
      } catch (err) {
        if (active) setError(err.message || 'Could not load UTG faculties.');
      }
    }
    fetchFaculties();
    return () => {
      active = false;
    };
  }, [form.campus]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (form.name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidUtgEmail(form.email)) {
      setError('Only official @utg.edu.gm email addresses are allowed for student registration.');
      return;
    }
    if (!form.studentOrStaffId.trim()) {
      setError('Please enter your UTG Student ID.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.campus || !form.faculty) {
      setError('Please select your campus and faculty/school.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await authApi.register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        studentOrStaffId: form.studentOrStaffId.trim().toUpperCase(),
        password: form.password,
        campus: form.campus,
        faculty: form.faculty,
      });
      setSuccessMessage(
        data.message ||
          'Registration successful. Check your @utg.edu.gm email to verify your account.'
      );
      setForm((prev) => ({
        ...prev,
        name: '',
        email: '',
        studentOrStaffId: '',
        password: '',
        confirmPassword: '',
      }));
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="animate-fade-in-up mx-auto max-w-lg py-4 sm:py-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-md">
        <div className="flex items-center gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-teal-50/40 px-6 py-5 sm:px-8">
          <UtgLogo size="lg" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              University of The Gambia · Student Account
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Create UTG Student Account
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Requires an official <span className="font-semibold">@utg.edu.gm</span> email and
              verification before sign in.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="space-y-4">
            <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
            <AlertBanner type="success" message={successMessage} />
          </div>

          {successMessage ? (
            <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
              <p>
                Once you click the verification link sent to your UTG email, you can sign in to
                your student portal.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/login"
                  className="rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163963]"
                >
                  Go to Sign In
                </Link>
                <Link
                  to="/verify-email"
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Verify or Resend Link
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-2 space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-sm font-semibold text-slate-800">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g., Mariama Bah"
                  className="utg-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-sm font-semibold text-slate-800">
                  UTG Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="name@utg.edu.gm"
                  className="utg-input mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="reg-id" className="block text-sm font-semibold text-slate-800">
                  Student ID Number
                </label>
                <input
                  id="reg-id"
                  type="text"
                  required
                  value={form.studentOrStaffId}
                  onChange={(e) => updateField('studentOrStaffId', e.target.value)}
                  placeholder="e.g., UTG2026001"
                  className="utg-input mt-1.5 uppercase"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-campus"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Campus
                  </label>
                  <select
                    id="reg-campus"
                    required
                    disabled={loadingLookups}
                    value={form.campus}
                    onChange={(e) => updateField('campus', e.target.value)}
                    className="utg-input mt-1.5 disabled:bg-slate-100"
                  >
                    <option value="">Select campus</option>
                    {campuses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reg-faculty"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    School / Faculty
                  </label>
                  <select
                    id="reg-faculty"
                    required
                    disabled={!form.campus || faculties.length === 0}
                    value={form.faculty}
                    onChange={(e) => updateField('faculty', e.target.value)}
                    className="utg-input mt-1.5 disabled:bg-slate-100"
                  >
                    <option value="">Select faculty</option>
                    {faculties.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    className="utg-input mt-1.5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={(e) => updateField('confirmPassword', e.target.value)}
                    className="utg-input mt-1.5"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || loadingLookups}
                className="mt-2 w-full rounded-xl bg-[#0F2744] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#163963] active:scale-[0.99] disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Register Student Account'}
              </button>
            </form>
          )}

          <p className="mt-6 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
            Already verified?{' '}
            <Link to="/login" className="font-semibold text-[#0F2744] hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

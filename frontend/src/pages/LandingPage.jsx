import { Link } from 'react-router-dom';
import {
  ArrowRightIcon,
  ClipboardCheckIcon,
  SearchIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../components/Icons.jsx';
import UtgLogo from '../components/UtgLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getRoleHomePath } from '../utils/constants.js';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Report Lost or Found Items',
    description:
      'Verified UTG students log missing belongings or found items with campus, faculty, location, and up to 3 photos.',
    Icon: ClipboardCheckIcon,
  },
  {
    step: '02',
    title: 'Finder Handover to Faculty Office',
    description:
      'Finders drop off found items at the designated faculty office, where a Faculty Officer logs physical custody.',
    Icon: ShieldCheckIcon,
  },
  {
    step: '03',
    title: 'Ownership Claims & Verification',
    description:
      'Students search listings, submit proof of ownership, and have their claim reviewed by the faculty officer.',
    Icon: SearchIcon,
  },
  {
    step: '04',
    title: 'ID Check & Final Collection',
    description:
      'Once approved, the owner collects the item at the faculty office after identity verification.',
    Icon: UsersIcon,
  },
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="animate-fade-in-up space-y-12 py-2 sm:py-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1E36] via-[#123057] to-teal-800 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-blue-400/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-teal-200 ring-1 ring-white/20 backdrop-blur-xs">
              <span>University of The Gambia</span>
              <span className="text-white/40">•</span>
              <span className="text-slate-200">Official Campus Portal</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              UTG Lost &amp; Found Management System
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              A centralized portal for students, faculty officers, and university administrators to
              report misplaced belongings, verify ownership claims, and manage secure item recovery
              across UTG campuses and faculties.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isAuthenticated && user ? (
                <Link
                  to={getRoleHomePath(user.role)}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-teal-400 active:scale-[0.98]"
                >
                  <span>Open My Dashboard</span>
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-teal-400 active:scale-[0.98]"
                  >
                    <span>Sign In</span>
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
                  >
                    Student Registration (@utg.edu.gm)
                  </Link>
                  <Link
                    to="/verify-email"
                    className="rounded-xl px-4 py-3 text-sm font-semibold text-teal-200 underline-offset-4 hover:text-white hover:underline"
                  >
                    Verify Email
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="hidden shrink-0 flex-col items-center rounded-2xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-sm lg:flex">
            <UtgLogo size="xl" className="h-24 w-24 rounded-2xl p-2 shadow-lg" />
            <p className="mt-3 text-xs font-bold uppercase tracking-widest text-teal-200">
              Established 1999
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-200">
              Knowledge · Truth · Development
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="workflow-heading">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Recovery Lifecycle
          </p>
          <h2 id="workflow-heading" className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
            How Recovery Works
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Clear accountability from initial report to verified owner collection.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const StepIcon = item.Icon;
            return (
              <div
                key={item.step}
                className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#0F2744]">
                    Step {item.step}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0F2744] transition-colors group-hover:bg-teal-50 group-hover:text-teal-700">
                    <StepIcon className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs md:grid-cols-3">
        <div className="border-l-4 border-[#0F2744] pl-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F2744]">
            For Students
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Register with your official <span className="font-semibold">@utg.edu.gm</span> email,
            report lost or found items, search listings, and track your ownership claims.
          </p>
        </div>
        <div className="border-l-4 border-teal-700 pl-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800">
            For Faculty Officers
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Manage items for your assigned campus and faculty, log physical intake, review proof of
            ownership, and record verified handovers.
          </p>
        </div>
        <div className="border-l-4 border-slate-700 pl-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            For Administrators
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Monitor university-wide recovery metrics and provision or assign faculty officer
            accounts across UTG campuses and schools.
          </p>
        </div>
      </section>
    </div>
  );
}

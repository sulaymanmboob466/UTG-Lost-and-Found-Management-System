import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getRoleHomePath, ROLE_LABELS } from '../utils/constants.js';
import UtgLogo from './UtgLogo.jsx';

function navLinkClass({ isActive }) {
  return `rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-150 ${
    isActive
      ? 'bg-white/15 text-white shadow-xs ring-1 ring-white/20'
      : 'text-slate-200 hover:bg-white/10 hover:text-white'
  }`;
}

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    await logout();
    setMenuOpen(false);
    navigate('/login');
  }

  const navItems = isAuthenticated
    ? [
        ...(user?.role === 'student'
          ? [
              { to: '/student', label: 'Student Portal' },
              { to: '/items/new?type=lost', label: 'Report Lost' },
              { to: '/items/new?type=found', label: 'Report Found' },
            ]
          : []),
        ...(user?.role === 'faculty_officer'
          ? [
              { to: '/officer', label: 'Officer Dashboard' },
              { to: '/items/new?type=found', label: 'Log Found Item' },
            ]
          : []),
        ...(user?.role === 'admin'
          ? [
              { to: '/admin', label: 'Admin Console' },
              { to: '/items/new', label: 'New Item Report' },
            ]
          : []),
      ]
    : [
        { to: '/', label: 'Home' },
        { to: '/verify-email', label: 'Verify Email' },
        { to: '/login', label: 'Sign In' },
        { to: '/register', label: 'Register' },
      ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1E36]/95 text-white shadow-md backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated && user ? getRoleHomePath(user.role) : '/'}
          className="group flex items-center gap-3"
        >
          <UtgLogo
            size="md"
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <div>
            <p className="text-sm font-bold leading-tight tracking-tight text-white sm:text-base">
              UTG Lost &amp; Found
            </p>
            <p className="text-[11px] font-medium tracking-wide text-teal-200/90">
              University of The Gambia
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={navLinkClass} end={item.to === '/'}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated && user && (
            <>
              <div className="rounded-xl bg-white/5 px-3 py-1.5 text-right ring-1 ring-white/10">
                <p className="text-xs font-semibold leading-tight text-white">{user.name}</p>
                <p className="text-[11px] font-medium text-teal-300">
                  {ROLE_LABELS[user.role] || user.role}
                  {user.faculty?.code ? ` · ${user.faculty.code}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-[0.98]"
              >
                Sign Out
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 md:hidden"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
        >
          <span>{menuOpen ? 'Close' : 'Menu'}</span>
        </button>
      </div>

      {menuOpen && (
        <div className="animate-fade-in-up border-t border-white/10 bg-[#081729] px-4 py-3.5 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className={navLinkClass}
                end={item.to === '/'}
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          {isAuthenticated && user && (
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
              <div>
                <p className="text-xs font-semibold text-white">{user.name}</p>
                <p className="text-[11px] text-teal-300">
                  {ROLE_LABELS[user.role] || user.role}
                  {user.faculty?.code ? ` · ${user.faculty.code}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

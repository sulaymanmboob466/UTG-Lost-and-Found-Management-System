import Navbar from './Navbar.jsx';
import UtgLogo from './UtgLogo.jsx';

export default function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
      <footer className="border-t border-slate-200/80 bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <UtgLogo size="xs" />
            <span className="font-semibold text-slate-700">
              UTG Lost &amp; Found Management System
            </span>
          </div>
          <p className="text-slate-500">
            University of The Gambia · Knowledge · Truth · Development
          </p>
        </div>
      </footer>
    </div>
  );
}

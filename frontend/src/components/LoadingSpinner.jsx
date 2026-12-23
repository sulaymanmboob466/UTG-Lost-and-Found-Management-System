import UtgLogo from './UtgLogo.jsx';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4'
    : 'py-14 flex flex-col items-center justify-center';

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div className="relative flex items-center justify-center">
        <div className="h-14 w-14 animate-spin rounded-full border-[3px] border-slate-200 border-t-[#0F2744]" />
        {fullScreen && <UtgLogo size="xs" framed={false} className="absolute" />}
      </div>
      <p className="mt-3.5 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

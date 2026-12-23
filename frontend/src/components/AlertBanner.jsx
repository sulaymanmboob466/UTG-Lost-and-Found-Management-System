import { CheckCircleIcon, ExclamationIcon } from './Icons.jsx';

const VARIANT_CLASSES = {
  success: 'border-emerald-200 bg-emerald-50/90 text-emerald-950',
  error: 'border-rose-200 bg-rose-50/90 text-rose-950',
  info: 'border-sky-200 bg-sky-50/90 text-sky-950',
  warning: 'border-amber-200 bg-amber-50/90 text-amber-950',
};

export default function AlertBanner({ type = 'info', message, onDismiss }) {
  if (!message) return null;

  const isSuccess = type === 'success';
  const Icon = isSuccess ? CheckCircleIcon : ExclamationIcon;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`animate-fade-in-up flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xs ${
        VARIANT_CLASSES[type] || VARIANT_CLASSES.info
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 opacity-85" />
        <p className="font-medium leading-relaxed">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold opacity-75 transition hover:bg-black/5 hover:opacity-100"
          aria-label="Dismiss message"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

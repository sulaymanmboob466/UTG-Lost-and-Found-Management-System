import { getClaimStatusMeta, getStatusMeta } from '../utils/constants.js';

export function ItemStatusBadge({ status }) {
  const meta = getStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {meta.label}
    </span>
  );
}

export function ClaimStatusBadge({ status }) {
  const meta = getClaimStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.badgeClass}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {meta.label}
    </span>
  );
}

export function ReportTypeBadge({ reportType }) {
  const isLost = reportType === 'lost';
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider shadow-xs ${
        isLost ? 'bg-rose-600 text-white' : 'bg-teal-700 text-white'
      }`}
    >
      {isLost ? 'Lost' : 'Found'}
    </span>
  );
}

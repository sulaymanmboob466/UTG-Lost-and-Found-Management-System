export const ITEM_CATEGORIES = [
  'ID Card',
  'Electronics',
  'Books & Stationery',
  'Keys',
  'Clothing & Accessories',
  'Bags & Wallets',
  'Documents',
  'Other',
];

export const ITEM_REPORT_TYPES = [
  { value: 'lost', label: 'Lost Item' },
  { value: 'found', label: 'Found Item' },
];

export const ITEM_STATUSES = [
  'lost',
  'reported_found',
  'awaiting_handover',
  'received',
  'claim_pending',
  'ready_for_collection',
  'returned',
  'closed',
];

export const ITEM_STATUS_META = {
  lost: {
    label: 'Lost',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  },
  reported_found: {
    label: 'Reported Found',
    badgeClass: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  },
  awaiting_handover: {
    label: 'Awaiting Office Drop-off',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  received: {
    label: 'Received by Faculty Office',
    badgeClass: 'bg-teal-50 text-teal-800 ring-teal-600/20',
  },
  claim_pending: {
    label: 'Claim Pending Review',
    badgeClass: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
  },
  ready_for_collection: {
    label: 'Ready for Collection',
    badgeClass: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  },
  returned: {
    label: 'Returned to Owner',
    badgeClass: 'bg-green-100 text-green-900 ring-green-700/20',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  },
};

export const CLAIM_STATUS_META = {
  pending: {
    label: 'Pending Review',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  },
};

export const ROLE_LABELS = {
  student: 'Student',
  faculty_officer: 'Faculty Officer',
  admin: 'Administrator',
};

export const MAX_IMAGE_COUNT = 3;
export const MAX_IMAGE_SIZE_BYTES = 3 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function getStatusMeta(status) {
  return (
    ITEM_STATUS_META[status] || {
      label: status || 'Unknown',
      badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    }
  );
}

export function getClaimStatusMeta(status) {
  return (
    CLAIM_STATUS_META[status] || {
      label: status || 'Unknown',
      badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    }
  );
}

export function getRoleHomePath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'faculty_officer') return '/officer';
  return '/student';
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isValidUtgEmail(email) {
  return /^[^\s@]+@utg\.edu\.gm$/i.test(String(email || '').trim());
}

export function validateImageFiles(files, existingCount = 0) {
  const list = Array.from(files || []);
  if (existingCount + list.length > MAX_IMAGE_COUNT) {
    return `You can upload at most ${MAX_IMAGE_COUNT} images per item.`;
  }

  for (const file of list) {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      return `Unsupported file "${file.name}". Only JPEG, PNG, and WebP images are allowed.`;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return `"${file.name}" exceeds the 3MB maximum image size.`;
    }
  }

  return null;
}

export function resolveAssetUrl(relativeOrAbsoluteUrl) {
  if (!relativeOrAbsoluteUrl) return '';
  if (/^https?:\/\//i.test(relativeOrAbsoluteUrl)) return relativeOrAbsoluteUrl;
  const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
  return `${apiBase}${relativeOrAbsoluteUrl}`;
}

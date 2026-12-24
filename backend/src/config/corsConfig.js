/**
 * CORS configuration supporting comma-separated origins in CLIENT_ORIGIN.
 * Preserves strict origin matching (no wildcard "*") and normalizes trailing slashes.
 */

export const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'https://utg-lost-and-found.vercel.app',
  'https://utg-lost-and-found-management-system.netlify.app',
];

export function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

/**
 * Parses a comma-separated CLIENT_ORIGIN string into a deduplicated array of allowed origins.
 * Falls back to DEFAULT_ALLOWED_ORIGINS if CLIENT_ORIGIN is empty or unset.
 */
export function getAllowedOrigins(rawClientOrigin = process.env.CLIENT_ORIGIN) {
  if (typeof rawClientOrigin !== 'string' || !rawClientOrigin.trim()) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }

  const parsed = rawClientOrigin
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => Boolean(origin) && origin !== '*');

  if (!parsed.length) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }

  return [...new Set(parsed)];
}

export function createCorsOptions() {
  return {
    origin(requestOrigin, callback) {
      // Allow non-browser requests that do not send an Origin header
      if (!requestOrigin) {
        return callback(null, true);
      }

      const normalizedRequestOrigin = normalizeOrigin(requestOrigin);
      const allowedOrigins = getAllowedOrigins();

      if (allowedOrigins.includes(normalizedRequestOrigin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
  };
}

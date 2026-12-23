/**
 * Central application settings loaded from environment variables.
 * Confirmed UTG student email domain defaults to "utg.edu.gm" and remains configurable via UTG_EMAIL_DOMAIN.
 */

export const DEFAULT_UTG_EMAIL_DOMAIN = 'utg.edu.gm';

/**
 * Returns the configured UTG email domain (normalized without a leading "@").
 */
export function getUtgEmailDomain() {
  const raw = (process.env.UTG_EMAIL_DOMAIN || DEFAULT_UTG_EMAIL_DOMAIN)
    .trim()
    .toLowerCase();

  return raw.startsWith('@') ? raw.slice(1) : raw;
}

/**
 * Validates whether an email address belongs to the configured UTG domain (@utg.edu.gm).
 */
export function isAllowedUtgEmail(email) {
  if (typeof email !== 'string') {
    return false;
  }

  const domain = getUtgEmailDomain();
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');

  if (atIndex <= 0) {
    return false;
  }

  return normalized.slice(atIndex + 1) === domain;
}

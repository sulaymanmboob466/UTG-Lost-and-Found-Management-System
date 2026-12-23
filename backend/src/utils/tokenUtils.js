import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in backend/.env.');
  }
  return secret;
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function createVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  };
}

export function signAuthToken(user) {
  const jti = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || '1d';

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      jti,
    },
    getJwtSecret(),
    { expiresIn }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

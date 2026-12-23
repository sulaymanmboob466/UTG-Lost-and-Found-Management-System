import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { hashToken, verifyAuthToken } from '../utils/tokenUtils.js';

/**
 * Verifies the Bearer JWT, checks that it has not been logged out/revoked,
 * and confirms the user account is active and email-verified.
 */
export async function protect(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }

  if (!decoded?.sub || !decoded?.jti) {
    return res.status(401).json({ message: 'Invalid authentication token payload' });
  }

  const isRevoked = await RevokedToken.exists({ tokenHash: hashToken(decoded.jti) });
  if (isRevoked) {
    return res.status(401).json({ message: 'Session has been logged out. Please log in again.' });
  }

  const user = await User.findById(decoded.sub)
    .populate('campus', 'name code')
    .populate('faculty', 'name code');

  if (!user) {
    return res.status(401).json({ message: 'User account no longer exists' });
  }

  if (!user.isActive) {
    return res.status(403).json({ message: 'Account is deactivated. Contact an administrator.' });
  }

  if (!user.isVerified) {
    return res.status(403).json({
      message: 'Please verify your @utg.edu.gm email address before accessing this resource.',
    });
  }

  req.user = user;
  req.auth = decoded;
  return next();
}

/**
 * Restricts route access to users matching one of the allowed roles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action',
      });
    }
    return next();
  };
}

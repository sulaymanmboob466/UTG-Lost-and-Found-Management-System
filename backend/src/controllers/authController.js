import User from '../models/User.js';
import RevokedToken from '../models/RevokedToken.js';
import { getUtgEmailDomain, isAllowedUtgEmail } from '../config/utgConfig.js';
import { sendVerificationEmail } from '../services/emailService.js';
import {
  createVerificationToken,
  hashToken,
  signAuthToken,
} from '../utils/tokenUtils.js';
import { validateCampusAndFaculty } from '../utils/validateCampusFaculty.js';

function buildVerificationUrl(rawToken) {
  const clientOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  return `${clientOrigin}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

/**
 * POST /api/auth/register
 * Student-only self-registration using a verified @utg.edu.gm email address.
 */
export async function registerStudent(req, res) {
  if (req.body.role && req.body.role !== 'student') {
    return res.status(403).json({
      message: 'Self-registration is restricted to student accounts only',
    });
  }

  const { name, email, studentOrStaffId, password, campus, faculty } = req.body;

  if (!name || !email || !studentOrStaffId || !password || !campus || !faculty) {
    return res.status(400).json({
      message: 'Name, UTG email, student ID, password, campus, and faculty are required',
    });
  }

  if (String(password).length < 6) {
    return res.status(400).json({
      message: 'Password must be at least 6 characters long',
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (!isAllowedUtgEmail(normalizedEmail)) {
    return res.status(400).json({
      message: `Registration requires an official @${getUtgEmailDomain()} email address`,
    });
  }

  const campusFacultyCheck = await validateCampusAndFaculty(campus, faculty);
  if (!campusFacultyCheck.valid) {
    return res.status(400).json({ message: campusFacultyCheck.message });
  }

  const normalizedId = String(studentOrStaffId).trim().toUpperCase();
  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { studentOrStaffId: normalizedId }],
  });

  if (existingUser) {
    return res.status(409).json({
      message: 'An account with this UTG email or student ID already exists',
    });
  }

  const { rawToken, tokenHash, expiresAt } = createVerificationToken();

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    studentOrStaffId: normalizedId,
    password: String(password),
    role: 'student',
    campus: campusFacultyCheck.campus._id,
    faculty: campusFacultyCheck.faculty._id,
    isVerified: false,
    verificationTokenHash: tokenHash,
    verificationExpiresAt: expiresAt,
    isActive: true,
  });

  try {
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationUrl: buildVerificationUrl(rawToken),
    });
  } catch (error) {
    // Roll back unverified user if email delivery fails so they are not stranded
    await User.findByIdAndDelete(user._id);
    return res.status(502).json({
      message: `Could not send verification email: ${error.message}`,
    });
  }

  return res.status(201).json({
    message:
      'Registration successful. Please verify your @utg.edu.gm email using the link sent to your inbox before logging in.',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
    },
  });
}

/**
 * GET /api/auth/verify-email?token=...
 * POST /api/auth/verify-email { token }
 * Activates a user account when given a valid, unexpired email verification token.
 */
export async function verifyEmail(req, res) {
  const rawToken = req.query.token || req.body?.token;
  if (!rawToken || typeof rawToken !== 'string') {
    return res.status(400).json({ message: 'Verification token is required' });
  }

  const tokenHash = hashToken(rawToken.trim());
  const user = await User.findOne({
    verificationTokenHash: tokenHash,
    verificationExpiresAt: { $gt: new Date() },
  }).select('+verificationTokenHash +verificationExpiresAt');

  if (!user) {
    return res.status(400).json({
      message: 'Verification link is invalid or has expired',
    });
  }

  user.isVerified = true;
  user.verificationTokenHash = undefined;
  user.verificationExpiresAt = undefined;
  await user.save();

  return res.status(200).json({
    message: 'Email verified successfully. You can now log in.',
  });
}

/**
 * POST /api/auth/resend-verification
 * Issues a new verification email if the account exists and is still unverified.
 */
export async function resendVerification(req, res) {
  const email = req.body?.email;
  if (!email || !isAllowedUtgEmail(email)) {
    return res.status(400).json({
      message: `Please provide a valid @${getUtgEmailDomain()} email address`,
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (user && user.isActive && !user.isVerified) {
    const { rawToken, tokenHash, expiresAt } = createVerificationToken();
    user.verificationTokenHash = tokenHash;
    user.verificationExpiresAt = expiresAt;
    await user.save();

    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationUrl: buildVerificationUrl(rawToken),
    });
  }

  return res.status(200).json({
    message:
      'If an unverified account exists for that email address, a new verification link has been sent.',
  });
}

/**
 * POST /api/auth/login
 * Authenticates verified, active users and issues a JWT.
 */
export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail })
    .select('+password')
    .populate('campus', 'name code')
    .populate('faculty', 'name code');

  if (!user || !(await user.comparePassword(String(password)))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  if (!user.isActive) {
    return res.status(403).json({
      message: 'Account is deactivated. Contact an administrator.',
    });
  }

  if (!user.isVerified) {
    return res.status(403).json({
      message: 'Please verify your @utg.edu.gm email address before logging in.',
    });
  }

  const token = signAuthToken(user);

  return res.status(200).json({
    token,
    user: user.toJSON(),
  });
}

/**
 * POST /api/auth/logout
 * Revokes the current JWT so it cannot be reused after logout.
 */
export async function logout(req, res) {
  const { jti, exp } = req.auth;
  const expiresAt = exp ? new Date(exp * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);

  await RevokedToken.findOneAndUpdate(
    { tokenHash: hashToken(jti) },
    { $setOnInsert: { tokenHash: hashToken(jti), expiresAt } },
    { upsert: true }
  );

  return res.status(200).json({ message: 'Logged out successfully' });
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
export async function getMe(req, res) {
  return res.status(200).json({ user: req.user.toJSON() });
}

import mongoose from 'mongoose';
import User from '../models/User.js';
import { getUtgEmailDomain, isAllowedUtgEmail } from '../config/utgConfig.js';
import { validateCampusAndFaculty } from '../utils/validateCampusFaculty.js';

/**
 * POST /api/admin/officers
 * Admin-only endpoint to create and assign a faculty_officer account.
 */
export async function createFacultyOfficer(req, res) {
  const { name, email, studentOrStaffId, password, campus, faculty } = req.body;

  if (!name || !email || !studentOrStaffId || !password || !campus || !faculty) {
    return res.status(400).json({
      message: 'Name, UTG email, staff ID, password, campus, and faculty are required',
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
      message: `Officer email must use the @${getUtgEmailDomain()} domain`,
    });
  }

  const campusFacultyCheck = await validateCampusAndFaculty(campus, faculty);
  if (!campusFacultyCheck.valid) {
    return res.status(400).json({ message: campusFacultyCheck.message });
  }

  const normalizedId = String(studentOrStaffId).trim().toUpperCase();
  const existing = await User.findOne({
    $or: [{ email: normalizedEmail }, { studentOrStaffId: normalizedId }],
  });

  if (existing) {
    return res.status(409).json({
      message: 'An account with this email or staff ID already exists',
    });
  }

  const officer = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    studentOrStaffId: normalizedId,
    password: String(password),
    role: 'faculty_officer',
    campus: campusFacultyCheck.campus._id,
    faculty: campusFacultyCheck.faculty._id,
    isVerified: true,
    isActive: true,
  });

  await officer.populate([
    { path: 'campus', select: 'name code' },
    { path: 'faculty', select: 'name code' },
  ]);

  return res.status(201).json({
    message: 'Faculty officer account created successfully',
    officer: officer.toJSON(),
  });
}

/**
 * GET /api/admin/officers
 * Admin-only endpoint to list faculty officer accounts with optional filters.
 */
export async function listFacultyOfficers(req, res) {
  const filter = { role: 'faculty_officer' };

  if (req.query.campus) {
    if (!mongoose.Types.ObjectId.isValid(req.query.campus)) {
      return res.status(400).json({ message: 'Invalid campus ID filter' });
    }
    filter.campus = req.query.campus;
  }

  if (req.query.faculty) {
    if (!mongoose.Types.ObjectId.isValid(req.query.faculty)) {
      return res.status(400).json({ message: 'Invalid faculty ID filter' });
    }
    filter.faculty = req.query.faculty;
  }

  if (req.query.isActive === 'true' || req.query.isActive === 'false') {
    filter.isActive = req.query.isActive === 'true';
  }

  const officers = await User.find(filter)
    .populate('campus', 'name code')
    .populate('faculty', 'name code')
    .sort({ name: 1 });

  return res.status(200).json({
    count: officers.length,
    officers: officers.map((officer) => officer.toJSON()),
  });
}

/**
 * PATCH /api/admin/officers/:id
 * Admin-only endpoint to update a faculty officer's assignment or active status.
 */
export async function updateFacultyOfficer(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid officer ID' });
  }

  const officer = await User.findById(id);
  if (!officer || officer.role !== 'faculty_officer') {
    return res.status(404).json({ message: 'Faculty officer not found' });
  }

  const nextCampus = req.body.campus ?? officer.campus;
  const nextFaculty = req.body.faculty ?? officer.faculty;

  if (req.body.campus !== undefined || req.body.faculty !== undefined) {
    const campusFacultyCheck = await validateCampusAndFaculty(nextCampus, nextFaculty);
    if (!campusFacultyCheck.valid) {
      return res.status(400).json({ message: campusFacultyCheck.message });
    }
    officer.campus = campusFacultyCheck.campus._id;
    officer.faculty = campusFacultyCheck.faculty._id;
  }

  if (typeof req.body.name === 'string' && req.body.name.trim()) {
    officer.name = req.body.name.trim();
  }

  if (typeof req.body.isActive === 'boolean') {
    officer.isActive = req.body.isActive;
  }

  await officer.save();
  await officer.populate([
    { path: 'campus', select: 'name code' },
    { path: 'faculty', select: 'name code' },
  ]);

  return res.status(200).json({
    message: 'Faculty officer updated successfully',
    officer: officer.toJSON(),
  });
}

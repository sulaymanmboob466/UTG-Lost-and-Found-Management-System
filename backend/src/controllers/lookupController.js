import mongoose from 'mongoose';
import Campus from '../models/Campus.js';
import Faculty from '../models/Faculty.js';

/**
 * GET /api/campuses
 * Returns all active UTG campuses ordered alphabetically.
 */
export async function getCampuses(_req, res) {
  const campuses = await Campus.find({ isActive: true })
    .select('name code address')
    .sort({ name: 1 })
    .lean();

  res.status(200).json({
    count: campuses.length,
    campuses,
  });
}

/**
 * GET /api/faculties
 * Returns all active UTG faculties with linked campuses.
 * Supports optional ?campus=<campusId> filtering.
 */
export async function getFaculties(req, res) {
  const filter = { isActive: true };

  if (req.query.campus) {
    if (!mongoose.Types.ObjectId.isValid(req.query.campus)) {
      return res.status(400).json({ message: 'Invalid campus ID filter' });
    }
    filter.campuses = req.query.campus;
  }

  const faculties = await Faculty.find(filter)
    .select('name code officeLocation campuses')
    .populate({
      path: 'campuses',
      match: { isActive: true },
      select: 'name code',
    })
    .sort({ name: 1 })
    .lean();

  res.status(200).json({
    count: faculties.length,
    faculties,
  });
}

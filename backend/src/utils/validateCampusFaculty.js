import mongoose from 'mongoose';
import Campus from '../models/Campus.js';
import Faculty from '../models/Faculty.js';

/**
 * Verifies that campusId and facultyId are valid, active records
 * and that the selected faculty is linked to the selected campus.
 */
export async function validateCampusAndFaculty(campusId, facultyId) {
  if (!mongoose.Types.ObjectId.isValid(campusId) || !mongoose.Types.ObjectId.isValid(facultyId)) {
    return { valid: false, message: 'Valid campus and faculty IDs are required' };
  }

  const [campus, faculty] = await Promise.all([
    Campus.findOne({ _id: campusId, isActive: true }),
    Faculty.findOne({ _id: facultyId, isActive: true }),
  ]);

  if (!campus) {
    return { valid: false, message: 'Selected campus was not found or is inactive' };
  }

  if (!faculty) {
    return { valid: false, message: 'Selected faculty was not found or is inactive' };
  }

  const isLinked = faculty.campuses.some(
    (linkedCampusId) => linkedCampusId.toString() === campus._id.toString()
  );

  if (!isLinked) {
    return {
      valid: false,
      message: 'Selected faculty is not linked to the selected campus',
    };
  }

  return { valid: true, campus, faculty };
}

import mongoose from 'mongoose';
import Campus from '../models/Campus.js';
import Claim from '../models/Claim.js';
import Faculty from '../models/Faculty.js';
import Item from '../models/Item.js';
import User from '../models/User.js';

async function buildWorkflowSummary(itemScope = {}) {
  const scopedItemIdsPromise =
    Object.keys(itemScope).length > 0
      ? Item.find(itemScope).distinct('_id')
      : Promise.resolve(null);

  const [
    pendingHandovers,
    awaitingHandover,
    receivedItems,
    readyForCollection,
    returnedItems,
    openLostItems,
    closedItems,
    totalItems,
    scopedItemIds,
  ] = await Promise.all([
    Item.countDocuments({
      ...itemScope,
      reportType: 'found',
      status: { $in: ['reported_found', 'awaiting_handover'] },
    }),
    Item.countDocuments({ ...itemScope, status: 'awaiting_handover' }),
    Item.countDocuments({ ...itemScope, status: 'received' }),
    Item.countDocuments({ ...itemScope, status: 'ready_for_collection' }),
    Item.countDocuments({ ...itemScope, status: 'returned' }),
    Item.countDocuments({ ...itemScope, status: 'lost' }),
    Item.countDocuments({ ...itemScope, status: 'closed' }),
    Item.countDocuments(itemScope),
    scopedItemIdsPromise,
  ]);

  const claimFilter =
    scopedItemIds === null
      ? { status: 'pending' }
      : { status: 'pending', item: { $in: scopedItemIds } };

  const pendingClaims = await Claim.countDocuments(claimFilter);

  return {
    pendingHandovers,
    awaitingHandover,
    receivedItems,
    pendingClaims,
    readyForCollection,
    returnedItems,
    openLostItems,
    closedItems,
    totalItems,
  };
}

/**
 * GET /api/officer/summary
 * Returns workflow summary counts scoped to the faculty officer's assigned campus & faculty
 * (or optional campus/faculty filters when requested by an admin).
 */
export async function getOfficerSummary(req, res) {
  const itemScope = {};

  if (req.user.role === 'faculty_officer') {
    itemScope.campus = req.user.campus?._id || req.user.campus;
    itemScope.faculty = req.user.faculty?._id || req.user.faculty;
  } else {
    if (req.query.campus) {
      if (!mongoose.Types.ObjectId.isValid(req.query.campus)) {
        return res.status(400).json({ message: 'Invalid campus filter' });
      }
      itemScope.campus = req.query.campus;
    }
    if (req.query.faculty) {
      if (!mongoose.Types.ObjectId.isValid(req.query.faculty)) {
        return res.status(400).json({ message: 'Invalid faculty filter' });
      }
      itemScope.faculty = req.query.faculty;
    }
  }

  const summary = await buildWorkflowSummary(itemScope);

  return res.status(200).json({
    scope:
      req.user.role === 'faculty_officer'
        ? {
            campus: req.user.campus,
            faculty: req.user.faculty,
          }
        : itemScope,
    summary,
  });
}

/**
 * GET /api/admin/summary
 * Returns system-wide workflow and user/campus/faculty oversight counts for administrators.
 */
export async function getAdminSummary(req, res) {
  const itemScope = {};

  if (req.query.campus) {
    if (!mongoose.Types.ObjectId.isValid(req.query.campus)) {
      return res.status(400).json({ message: 'Invalid campus filter' });
    }
    itemScope.campus = req.query.campus;
  }

  if (req.query.faculty) {
    if (!mongoose.Types.ObjectId.isValid(req.query.faculty)) {
      return res.status(400).json({ message: 'Invalid faculty filter' });
    }
    itemScope.faculty = req.query.faculty;
  }

  const [workflow, totalCampuses, totalFaculties, totalStudents, totalOfficers, activeOfficers] =
    await Promise.all([
      buildWorkflowSummary(itemScope),
      Campus.countDocuments({ isActive: true }),
      Faculty.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'faculty_officer' }),
      User.countDocuments({ role: 'faculty_officer', isActive: true }),
    ]);

  return res.status(200).json({
    summary: {
      ...workflow,
      totalCampuses,
      totalFaculties,
      totalStudents,
      totalOfficers,
      activeOfficers,
    },
  });
}

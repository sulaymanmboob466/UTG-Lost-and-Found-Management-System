import mongoose from 'mongoose';
import Claim, { CLAIM_STATUSES } from '../models/Claim.js';
import Item from '../models/Item.js';
import { isAssignedToItemFaculty, isSameId } from '../utils/scopeUtils.js';

const CLAIMABLE_FOUND_STATUSES = new Set([
  'reported_found',
  'awaiting_handover',
  'received',
  'claim_pending',
]);

function buildClaimPopulate() {
  return [
    {
      path: 'item',
      select: 'title category reportType status campus faculty locationDetails dateOccurred images finderHandover',
      populate: [
        { path: 'campus', select: 'name code' },
        { path: 'faculty', select: 'name code officeLocation' },
      ],
    },
    { path: 'claimant', select: 'name email studentOrStaffId campus faculty' },
    { path: 'reviewedBy', select: 'name studentOrStaffId role' },
  ];
}

/**
 * POST /api/claims
 * Allows a verified student to submit an ownership claim with proof description.
 */
export async function submitClaim(req, res) {
  const itemId = req.body.itemId || req.body.item;
  const proofDescription = req.body.proofDescription;

  if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
    return res.status(400).json({ message: 'Valid itemId is required' });
  }

  if (typeof proofDescription !== 'string' || proofDescription.trim().length < 10) {
    return res.status(400).json({
      message: 'Please provide an ownership proof description of at least 10 characters',
    });
  }

  const item = await Item.findById(itemId);
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  if (item.status === 'returned' || item.status === 'closed') {
    return res.status(400).json({
      message: 'Cannot submit a claim for an item that has already been returned or closed',
    });
  }

  if (item.reportType !== 'found') {
    return res.status(400).json({
      message: 'Ownership claims can only be submitted for found item reports',
    });
  }

  if (item.status === 'ready_for_collection') {
    return res.status(400).json({
      message: 'An ownership claim has already been approved for this item',
    });
  }

  if (!CLAIMABLE_FOUND_STATUSES.has(item.status)) {
    return res.status(400).json({
      message: `Item with status "${item.status}" is not open for claims`,
    });
  }

  if (isSameId(item.reportedBy, req.user._id)) {
    return res.status(400).json({
      message: 'You cannot submit an ownership claim for an item you reported as found',
    });
  }

  const existingPending = await Claim.findOne({
    item: item._id,
    claimant: req.user._id,
    status: 'pending',
  });

  if (existingPending) {
    return res.status(409).json({
      message: 'You already have a pending ownership claim for this item',
    });
  }

  const claim = await Claim.create({
    item: item._id,
    claimant: req.user._id,
    proofDescription: proofDescription.trim(),
    status: 'pending',
  });

  if (item.status !== 'claim_pending') {
    item.status = 'claim_pending';
    await item.save();
  }

  await claim.populate(buildClaimPopulate());

  return res.status(201).json({
    message: 'Ownership claim submitted successfully',
    claim,
  });
}

/**
 * GET /api/claims/my
 * Returns all ownership claims submitted by the authenticated student.
 */
export async function getMyClaims(req, res) {
  const claims = await Claim.find({ claimant: req.user._id })
    .populate(buildClaimPopulate())
    .sort({ createdAt: -1 });

  return res.status(200).json({
    count: claims.length,
    claims,
  });
}

/**
 * GET /api/claims
 * Lists ownership claims for faculty officers (scoped to their campus/faculty) and admins.
 */
export async function listClaims(req, res) {
  const filter = {};

  if (req.query.status) {
    if (!CLAIM_STATUSES.includes(req.query.status)) {
      return res.status(400).json({ message: 'Invalid claim status filter' });
    }
    filter.status = req.query.status;
  }

  if (req.query.itemId) {
    if (!mongoose.Types.ObjectId.isValid(req.query.itemId)) {
      return res.status(400).json({ message: 'Invalid itemId filter' });
    }
    filter.item = req.query.itemId;
  }

  if (req.user.role === 'faculty_officer') {
    const facultyItems = await Item.find({
      campus: req.user.campus?._id || req.user.campus,
      faculty: req.user.faculty?._id || req.user.faculty,
    }).select('_id');

    const facultyItemIds = facultyItems.map((doc) => doc._id);
    if (filter.item) {
      const allowed = facultyItemIds.some((id) => isSameId(id, filter.item));
      if (!allowed) {
        return res.status(403).json({
          message: 'You can only view claims for items within your assigned campus and faculty',
        });
      }
    } else {
      filter.item = { $in: facultyItemIds };
    }
  }

  const claims = await Claim.find(filter)
    .populate(buildClaimPopulate())
    .sort({ createdAt: -1 });

  return res.status(200).json({
    count: claims.length,
    claims,
  });
}

/**
 * GET /api/items/:id/claims
 * Lists all claims for a specific item (officer in same faculty or admin).
 */
export async function getItemClaims(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id);
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  if (req.user.role === 'faculty_officer' && !isAssignedToItemFaculty(req.user, item)) {
    return res.status(403).json({
      message: 'You can only view claims for items within your assigned campus and faculty',
    });
  }

  const claims = await Claim.find({ item: item._id })
    .populate(buildClaimPopulate())
    .sort({ createdAt: -1 });

  return res.status(200).json({
    count: claims.length,
    claims,
  });
}

/**
 * PATCH /api/claims/:id/review
 * Allows authorized faculty officers (assigned faculty) or admins to approve or reject a pending claim.
 */
export async function reviewClaim(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid claim ID' });
  }

  const decision = req.body.decision || req.body.status;
  if (decision !== 'approved' && decision !== 'rejected') {
    return res.status(400).json({
      message: 'Review decision must be either "approved" or "rejected"',
    });
  }

  const reviewNotes =
    typeof req.body.reviewNotes === 'string' ? req.body.reviewNotes.trim() : '';

  const claim = await Claim.findById(id);
  if (!claim) {
    return res.status(404).json({ message: 'Ownership claim not found' });
  }

  if (claim.status !== 'pending') {
    return res.status(400).json({
      message: 'Only pending claims can be reviewed',
    });
  }

  const item = await Item.findById(claim.item);
  if (!item) {
    return res.status(404).json({ message: 'Associated item report not found' });
  }

  if (req.user.role === 'faculty_officer' && !isAssignedToItemFaculty(req.user, item)) {
    return res.status(403).json({
      message: 'You can only review claims for items within your assigned campus and faculty',
    });
  }

  if (item.status === 'returned' || item.status === 'closed') {
    return res.status(400).json({
      message: 'Cannot review claims for an item that has already been returned or closed',
    });
  }

  if (decision === 'approved' && item.status === 'ready_for_collection') {
    return res.status(400).json({
      message: 'Another claim has already been approved for this item',
    });
  }

  const now = new Date();
  claim.status = decision;
  claim.reviewedBy = req.user._id;
  claim.reviewNotes = reviewNotes;
  claim.reviewedAt = now;
  await claim.save();

  if (decision === 'approved') {
    await Claim.updateMany(
      {
        item: item._id,
        _id: { $ne: claim._id },
        status: 'pending',
      },
      {
        $set: {
          status: 'rejected',
          reviewedBy: req.user._id,
          reviewNotes: 'Another ownership claim was approved for this item',
          reviewedAt: now,
        },
      }
    );

    item.status = 'ready_for_collection';
    item.ownerHandover = {
      ...(item.ownerHandover?.toObject ? item.ownerHandover.toObject() : item.ownerHandover || {}),
      approvedClaim: claim._id,
    };
    await item.save();
  } else {
    const remainingPending = await Claim.countDocuments({
      item: item._id,
      status: 'pending',
    });

    if (remainingPending === 0 && item.status === 'claim_pending') {
      item.status = item.finderHandover?.receivedAt ? 'received' : 'reported_found';
      await item.save();
    }
  }

  await claim.populate(buildClaimPopulate());

  return res.status(200).json({
    message: `Claim ${decision} successfully`,
    claim,
  });
}

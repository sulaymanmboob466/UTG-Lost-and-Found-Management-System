import mongoose from 'mongoose';
import Claim from '../models/Claim.js';
import Item from '../models/Item.js';
import { canTransitionItemStatus } from '../utils/itemTransitions.js';
import { isAssignedToItemFaculty, isSameId } from '../utils/scopeUtils.js';

const ITEM_POPULATE = [
  { path: 'campus', select: 'name code' },
  { path: 'faculty', select: 'name code officeLocation' },
  { path: 'reportedBy', select: 'name studentOrStaffId role' },
  { path: 'finderHandover.handedOverBy', select: 'name studentOrStaffId role' },
  { path: 'finderHandover.receivedByOfficer', select: 'name studentOrStaffId role' },
  { path: 'ownerHandover.approvedClaim', select: 'status proofDescription reviewedAt' },
  { path: 'ownerHandover.handedOverByOfficer', select: 'name studentOrStaffId role' },
  { path: 'ownerHandover.collectedBy', select: 'name studentOrStaffId role' },
];

const CLOSABLE_STATUSES = new Set([
  'lost',
  'reported_found',
  'awaiting_handover',
  'received',
  'returned',
]);

function checkOfficerScope(user, item) {
  if (user.role === 'faculty_officer' && !isAssignedToItemFaculty(user, item)) {
    return {
      allowed: false,
      message: 'You can only manage handovers for items within your assigned campus and faculty',
    };
  }
  return { allowed: true };
}

/**
 * PATCH /api/items/:id/await-handover
 * Marks a reported found item as awaiting physical drop-off at the faculty office.
 */
export async function markAwaitingHandover(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id).populate('faculty', 'officeLocation');
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const isOwner = isSameId(item.reportedBy, req.user._id);
  if (req.user.role === 'student' && !isOwner) {
    return res.status(403).json({
      message: 'Students can only schedule handover for their own found reports',
    });
  }

  const scope = checkOfficerScope(req.user, item);
  if (!scope.allowed) {
    return res.status(403).json({ message: scope.message });
  }

  if (item.reportType !== 'found') {
    return res.status(400).json({
      message: 'Only found item reports can enter the finder handover workflow',
    });
  }

  if (!canTransitionItemStatus(item.status, 'awaiting_handover')) {
    return res.status(400).json({
      message: `Cannot move item from "${item.status}" to "awaiting_handover"`,
    });
  }

  const expectedOffice =
    typeof req.body?.expectedOffice === 'string' && req.body.expectedOffice.trim()
      ? req.body.expectedOffice.trim()
      : item.finderHandover?.expectedOffice || item.faculty?.officeLocation || '';

  item.status = 'awaiting_handover';
  item.finderHandover = {
    ...(item.finderHandover?.toObject ? item.finderHandover.toObject() : item.finderHandover || {}),
    expectedOffice,
    handedOverBy: item.reportedBy,
  };

  await item.save();
  await item.populate(ITEM_POPULATE);

  return res.status(200).json({
    message: 'Item marked as awaiting handover to the faculty office',
    item,
  });
}

/**
 * PATCH /api/items/:id/receive
 * Stage 1 Handover: Faculty officer (or admin) confirms physical receipt of a found item from the finder.
 */
export async function receiveFoundItem(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id).populate('faculty', 'officeLocation');
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const scope = checkOfficerScope(req.user, item);
  if (!scope.allowed) {
    return res.status(403).json({ message: scope.message });
  }

  if (item.reportType !== 'found') {
    return res.status(400).json({
      message: 'Only found item reports can be received at the faculty office',
    });
  }

  if (item.finderHandover?.receivedAt) {
    return res.status(400).json({
      message: 'Physical receipt has already been recorded for this item',
    });
  }

  const canReceiveDirectly = canTransitionItemStatus(item.status, 'received');
  const canRecordReceiptWhileClaimPending = item.status === 'claim_pending';

  if (!canReceiveDirectly && !canRecordReceiptWhileClaimPending) {
    return res.status(400).json({
      message: `Cannot confirm physical receipt for an item in "${item.status}" status`,
    });
  }

  const intakeNotes =
    typeof req.body?.intakeNotes === 'string' ? req.body.intakeNotes.trim() : '';

  if (canReceiveDirectly) {
    item.status = 'received';
  }

  item.finderHandover = {
    ...(item.finderHandover?.toObject ? item.finderHandover.toObject() : item.finderHandover || {}),
    expectedOffice: item.finderHandover?.expectedOffice || item.faculty?.officeLocation || '',
    handedOverBy: item.finderHandover?.handedOverBy || item.reportedBy,
    receivedByOfficer: req.user._id,
    receivedAt: new Date(),
    intakeNotes,
  };

  await item.save();
  await item.populate(ITEM_POPULATE);

  return res.status(200).json({
    message: 'Found item physically received and logged at faculty office',
    item,
  });
}

/**
 * PATCH /api/items/:id/release
 * Stage 2 Handover: Faculty officer (or admin) verifies the approved claimant's ID and hands over the item.
 */
export async function releaseItemToOwner(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id);
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const scope = checkOfficerScope(req.user, item);
  if (!scope.allowed) {
    return res.status(403).json({ message: scope.message });
  }

  if (!canTransitionItemStatus(item.status, 'returned')) {
    return res.status(400).json({
      message: `Item must be in "ready_for_collection" status before final handover (current status: "${item.status}")`,
    });
  }

  const verifiedIdNumber = req.body?.verifiedIdNumber;
  if (typeof verifiedIdNumber !== 'string' || !verifiedIdNumber.trim()) {
    return res.status(400).json({
      message: 'Claimant student or staff ID (verifiedIdNumber) is required to verify identity before release',
    });
  }

  const approvedClaimId = item.ownerHandover?.approvedClaim;
  if (!approvedClaimId) {
    return res.status(400).json({
      message: 'No approved ownership claim is linked to this item',
    });
  }

  const approvedClaim = await Claim.findById(approvedClaimId).populate(
    'claimant',
    'name email studentOrStaffId'
  );

  if (!approvedClaim || approvedClaim.status !== 'approved' || !approvedClaim.claimant) {
    return res.status(400).json({
      message: 'Linked ownership claim is not approved or claimant record is missing',
    });
  }

  const normalizedPresentedId = verifiedIdNumber.trim().toUpperCase();
  const expectedId = String(approvedClaim.claimant.studentOrStaffId || '').trim().toUpperCase();

  if (normalizedPresentedId !== expectedId) {
    return res.status(400).json({
      message: 'Provided ID number does not match the approved claimant identity',
    });
  }

  const handoverNotes =
    typeof req.body?.handoverNotes === 'string' ? req.body.handoverNotes.trim() : '';

  item.status = 'returned';
  item.ownerHandover = {
    approvedClaim: approvedClaim._id,
    handedOverByOfficer: req.user._id,
    collectedBy: approvedClaim.claimant._id,
    verifiedIdNumber: normalizedPresentedId,
    returnedAt: new Date(),
    handoverNotes,
  };

  await item.save();
  await item.populate(ITEM_POPULATE);

  return res.status(200).json({
    message: 'Item handed over to verified owner and marked as returned',
    item,
  });
}

/**
 * PATCH /api/items/:id/close
 * Closes an eligible item report (student for own lost item, officer for assigned faculty, or admin).
 */
export async function closeItem(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id);
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const isOwner = isSameId(item.reportedBy, req.user._id);
  if (req.user.role === 'student') {
    if (!isOwner) {
      return res.status(403).json({ message: 'Students can only close their own item reports' });
    }
    if (item.status !== 'lost') {
      return res.status(400).json({
        message: 'Students can only close their own open lost item reports',
      });
    }
  } else {
    const scope = checkOfficerScope(req.user, item);
    if (!scope.allowed) {
      return res.status(403).json({ message: scope.message });
    }
  }

  if (!CLOSABLE_STATUSES.has(item.status) || !canTransitionItemStatus(item.status, 'closed')) {
    return res.status(400).json({
      message: `Cannot close an item in "${item.status}" status`,
    });
  }

  item.status = 'closed';
  await item.save();
  await item.populate(ITEM_POPULATE);

  return res.status(200).json({
    message: 'Item report closed successfully',
    item,
  });
}

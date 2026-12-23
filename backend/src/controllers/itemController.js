import mongoose from 'mongoose';
import Claim from '../models/Claim.js';
import Item, { ITEM_CATEGORIES, ITEM_REPORT_TYPES, ITEM_STATUSES } from '../models/Item.js';
import { MAX_IMAGE_COUNT, removeUploadedFiles } from '../middleware/uploadMiddleware.js';
import { isAssignedToItemFaculty, isSameId } from '../utils/scopeUtils.js';
import { validateCampusAndFaculty } from '../utils/validateCampusFaculty.js';

const STUDENT_EDITABLE_STATUSES = new Set(['lost', 'reported_found', 'awaiting_handover']);
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePositiveInt(raw, fallback, max) {
  if (raw === undefined || raw === '') return { valid: true, value: fallback };
  if (!/^\d+$/.test(String(raw).trim())) {
    return { valid: false };
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || (max && num > max)) {
    return { valid: false };
  }
  return { valid: true, value: num };
}

function parseDateBoundary(raw, endOfDayIfDateOnly = false) {
  const str = String(raw).trim();
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  if (endOfDayIfDateOnly && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

function checkModifyPermission(user, item, actionWord) {
  const isOwner = isSameId(item.reportedBy, user._id);

  if (user.role === 'student') {
    if (!isOwner) {
      return {
        allowed: false,
        statusCode: 403,
        message: `Students can only ${actionWord} their own reports`,
      };
    }
    if (!STUDENT_EDITABLE_STATUSES.has(item.status)) {
      return {
        allowed: false,
        statusCode: 400,
        message: `Cannot ${actionWord} an item once it has entered faculty custody or claims`,
      };
    }
  } else if (
    user.role === 'faculty_officer' &&
    !isOwner &&
    !isAssignedToItemFaculty(user, item)
  ) {
    return {
      allowed: false,
      statusCode: 403,
      message: `You can only ${actionWord} reports within your assigned campus and faculty`,
    };
  }

  return { allowed: true };
}

function sanitizeItemForViewer(itemDoc, user) {
  const item = itemDoc.toObject ? itemDoc.toObject() : { ...itemDoc };
  const isOwner = isSameId(item.reportedBy?._id || item.reportedBy, user._id);

  if (user.role === 'student' && !isOwner) {
    if (item.finderHandover) {
      delete item.finderHandover.intakeNotes;
    }
    delete item.ownerHandover;
  }

  return item;
}

function parseDateOccurred(rawDate) {
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, message: 'Invalid dateOccurred value' };
  }
  const oneDayAhead = Date.now() + 24 * 60 * 60 * 1000;
  if (parsed.getTime() > oneDayAhead) {
    return { valid: false, message: 'dateOccurred cannot be in the future' };
  }
  return { valid: true, date: parsed };
}

function parseRemoveImagesList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/**
 * POST /api/items
 * Creates a new lost or found item report with up to 3 validated images.
 */
export async function createItem(req, res) {
  const uploadedImages = req.uploadedImages || [];

  try {
    const {
      title,
      description,
      category,
      reportType,
      campus,
      faculty,
      locationDetails,
      dateOccurred,
    } = req.body;

    if (
      !title ||
      !description ||
      !category ||
      !reportType ||
      !campus ||
      !faculty ||
      !locationDetails ||
      !dateOccurred
    ) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({
        message:
          'title, description, category, reportType, campus, faculty, locationDetails, and dateOccurred are required',
      });
    }

    if (!ITEM_REPORT_TYPES.includes(reportType)) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({ message: 'reportType must be lost or found' });
    }

    if (!ITEM_CATEGORIES.includes(category)) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({ message: 'Invalid item category' });
    }

    const dateCheck = parseDateOccurred(dateOccurred);
    if (!dateCheck.valid) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({ message: dateCheck.message });
    }

    const campusFacultyCheck = await validateCampusAndFaculty(campus, faculty);
    if (!campusFacultyCheck.valid) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({ message: campusFacultyCheck.message });
    }

    const initialStatus = reportType === 'found' ? 'reported_found' : 'lost';
    const finderHandover =
      reportType === 'found' && campusFacultyCheck.faculty.officeLocation
        ? { expectedOffice: campusFacultyCheck.faculty.officeLocation }
        : {};

    const item = await Item.create({
      title: String(title).trim(),
      description: String(description).trim(),
      category,
      reportType,
      status: initialStatus,
      campus: campusFacultyCheck.campus._id,
      faculty: campusFacultyCheck.faculty._id,
      locationDetails: String(locationDetails).trim(),
      dateOccurred: dateCheck.date,
      images: uploadedImages,
      reportedBy: req.user._id,
      finderHandover,
    });

    await item.populate([
      { path: 'campus', select: 'name code' },
      { path: 'faculty', select: 'name code officeLocation' },
      { path: 'reportedBy', select: 'name studentOrStaffId role' },
    ]);

    return res.status(201).json({
      message: 'Item report created successfully',
      item: sanitizeItemForViewer(item, req.user),
    });
  } catch (error) {
    await removeUploadedFiles(uploadedImages);
    throw error;
  }
}

/**
 * GET /api/items
 * Lists item reports scoped by role with search, filters, and pagination.
 */
export async function listItems(req, res) {
  const andConditions = [];

  if (req.user.role === 'faculty_officer') {
    andConditions.push({
      $or: [
        {
          campus: req.user.campus?._id || req.user.campus,
          faculty: req.user.faculty?._id || req.user.faculty,
        },
        { reportedBy: req.user._id },
      ],
    });
  } else if (req.user.role === 'student') {
    andConditions.push({
      $or: [{ status: { $ne: 'closed' } }, { reportedBy: req.user._id }],
    });
  }

  const { q, reportType, category, status, campus, faculty, from, to } = req.query;

  if (typeof q === 'string' && q.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), 'i');
    andConditions.push({
      $or: [{ title: regex }, { description: regex }, { locationDetails: regex }],
    });
  }

  if (reportType) {
    if (!ITEM_REPORT_TYPES.includes(reportType)) {
      return res.status(400).json({ message: 'Invalid reportType filter' });
    }
    andConditions.push({ reportType });
  }

  if (category) {
    if (!ITEM_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid category filter' });
    }
    andConditions.push({ category });
  }

  if (status) {
    if (!ITEM_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status filter' });
    }
    andConditions.push({ status });
  }

  if (campus) {
    if (!mongoose.Types.ObjectId.isValid(campus)) {
      return res.status(400).json({ message: 'Invalid campus filter' });
    }
    andConditions.push({ campus });
  }

  if (faculty) {
    if (!mongoose.Types.ObjectId.isValid(faculty)) {
      return res.status(400).json({ message: 'Invalid faculty filter' });
    }
    andConditions.push({ faculty });
  }

  if (from || to) {
    const dateFilter = {};
    if (from) {
      const fromDate = parseDateBoundary(from, false);
      if (!fromDate) {
        return res.status(400).json({ message: 'Invalid from date filter' });
      }
      dateFilter.$gte = fromDate;
    }
    if (to) {
      const toDate = parseDateBoundary(to, true);
      if (!toDate) {
        return res.status(400).json({ message: 'Invalid to date filter' });
      }
      dateFilter.$lte = toDate;
    }
    if (dateFilter.$gte && dateFilter.$lte && dateFilter.$gte > dateFilter.$lte) {
      return res.status(400).json({ message: 'from date cannot be after to date' });
    }
    andConditions.push({ dateOccurred: dateFilter });
  }

  const pageCheck = parsePositiveInt(req.query.page, DEFAULT_PAGE);
  if (!pageCheck.valid) {
    return res.status(400).json({ message: 'page must be a positive integer' });
  }

  const limitCheck = parsePositiveInt(req.query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  if (!limitCheck.valid) {
    return res.status(400).json({
      message: `limit must be an integer between 1 and ${MAX_LIMIT}`,
    });
  }

  const page = pageCheck.value;
  const limit = limitCheck.value;
  const skip = (page - 1) * limit;

  const filter = andConditions.length ? { $and: andConditions } : {};

  const [total, items] = await Promise.all([
    Item.countDocuments(filter),
    Item.find(filter)
      .populate('campus', 'name code')
      .populate('faculty', 'name code officeLocation')
      .populate('reportedBy', 'name studentOrStaffId role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return res.status(200).json({
    count: items.length,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
    items: items.map((item) => sanitizeItemForViewer(item, req.user)),
  });
}

/**
 * GET /api/items/my
 * Lists all item reports created by the authenticated user.
 */
export async function getMyItems(req, res) {
  const items = await Item.find({ reportedBy: req.user._id })
    .populate('campus', 'name code')
    .populate('faculty', 'name code officeLocation')
    .populate('reportedBy', 'name studentOrStaffId role')
    .sort({ createdAt: -1 });

  return res.status(200).json({
    count: items.length,
    items: items.map((item) => sanitizeItemForViewer(item, req.user)),
  });
}

/**
 * GET /api/items/:id
 * Retrieves a single item report if permitted for the user's role.
 */
export async function getItemById(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id)
    .populate('campus', 'name code')
    .populate('faculty', 'name code officeLocation')
    .populate('reportedBy', 'name studentOrStaffId role');

  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const isOwner = isSameId(item.reportedBy?._id || item.reportedBy, req.user._id);
  if (
    req.user.role === 'faculty_officer' &&
    !isOwner &&
    !isAssignedToItemFaculty(req.user, item)
  ) {
    return res.status(403).json({
      message: 'You can only access reports within your assigned campus and faculty',
    });
  }

  if (req.user.role === 'student' && item.status === 'closed' && !isOwner) {
    return res.status(403).json({ message: 'You do not have permission to view this report' });
  }

  return res.status(200).json({ item: sanitizeItemForViewer(item, req.user) });
}

/**
 * PATCH /api/items/:id
 * Updates an item report (owner before custody, faculty_officer for own faculty, or admin).
 */
export async function updateItem(req, res) {
  const uploadedImages = req.uploadedImages || [];

  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({ message: 'Invalid item ID' });
    }

    const item = await Item.findById(id);
    if (!item) {
      await removeUploadedFiles(uploadedImages);
      return res.status(404).json({ message: 'Item report not found' });
    }

    const permission = checkModifyPermission(req.user, item, 'edit');
    if (!permission.allowed) {
      await removeUploadedFiles(uploadedImages);
      return res.status(permission.statusCode).json({ message: permission.message });
    }

    if (req.body.status !== undefined || req.body.reportType !== undefined) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({
        message: 'reportType and workflow status cannot be changed through this endpoint',
      });
    }

    const nextCampus = req.body.campus ?? item.campus;
    const nextFaculty = req.body.faculty ?? item.faculty;
    if (req.body.campus !== undefined || req.body.faculty !== undefined) {
      const campusFacultyCheck = await validateCampusAndFaculty(nextCampus, nextFaculty);
      if (!campusFacultyCheck.valid) {
        await removeUploadedFiles(uploadedImages);
        return res.status(400).json({ message: campusFacultyCheck.message });
      }
      item.campus = campusFacultyCheck.campus._id;
      item.faculty = campusFacultyCheck.faculty._id;
    }

    if (req.body.category !== undefined) {
      if (!ITEM_CATEGORIES.includes(req.body.category)) {
        await removeUploadedFiles(uploadedImages);
        return res.status(400).json({ message: 'Invalid item category' });
      }
      item.category = req.body.category;
    }

    if (req.body.dateOccurred !== undefined) {
      const dateCheck = parseDateOccurred(req.body.dateOccurred);
      if (!dateCheck.valid) {
        await removeUploadedFiles(uploadedImages);
        return res.status(400).json({ message: dateCheck.message });
      }
      item.dateOccurred = dateCheck.date;
    }

    if (typeof req.body.title === 'string') {
      item.title = req.body.title.trim();
    }
    if (typeof req.body.description === 'string') {
      item.description = req.body.description.trim();
    }
    if (typeof req.body.locationDetails === 'string') {
      item.locationDetails = req.body.locationDetails.trim();
    }

    const removeNames = new Set(parseRemoveImagesList(req.body.removeImages));
    const removedImages = item.images.filter((img) => removeNames.has(img.filename));
    const keptImages = item.images.filter((img) => !removeNames.has(img.filename));

    if (keptImages.length + uploadedImages.length > MAX_IMAGE_COUNT) {
      await removeUploadedFiles(uploadedImages);
      return res.status(400).json({
        message: `An item can have at most ${MAX_IMAGE_COUNT} images`,
      });
    }

    item.images = [...keptImages, ...uploadedImages];
    await item.save();

    if (removedImages.length) {
      await removeUploadedFiles(removedImages);
    }

    await item.populate([
      { path: 'campus', select: 'name code' },
      { path: 'faculty', select: 'name code officeLocation' },
      { path: 'reportedBy', select: 'name studentOrStaffId role' },
    ]);

    return res.status(200).json({
      message: 'Item report updated successfully',
      item: sanitizeItemForViewer(item, req.user),
    });
  } catch (error) {
    await removeUploadedFiles(uploadedImages);
    throw error;
  }
}

/**
 * DELETE /api/items/:id
 * Deletes an item report and removes any uploaded images from disk.
 */
export async function deleteItem(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid item ID' });
  }

  const item = await Item.findById(id);
  if (!item) {
    return res.status(404).json({ message: 'Item report not found' });
  }

  const permission = checkModifyPermission(req.user, item, 'delete');
  if (!permission.allowed) {
    return res.status(permission.statusCode).json({ message: permission.message });
  }

  const imagesToRemove = item.images || [];
  await Claim.deleteMany({ item: item._id });
  await item.deleteOne();
  await removeUploadedFiles(imagesToRemove);

  return res.status(200).json({ message: 'Item report deleted successfully' });
}

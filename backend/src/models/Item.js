import mongoose from 'mongoose';

export const ITEM_REPORT_TYPES = ['lost', 'found'];

export const ITEM_STATUSES = [
  'lost',
  'reported_found',
  'awaiting_handover',
  'received',
  'claim_pending',
  'ready_for_collection',
  'returned',
  'closed',
];

export const ITEM_CATEGORIES = [
  'ID Card',
  'Electronics',
  'Books & Stationery',
  'Keys',
  'Clothing & Accessories',
  'Bags & Wallets',
  'Documents',
  'Other',
];

const itemImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
    },
    filename: {
      type: String,
      required: [true, 'Image filename is required'],
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      enum: {
        values: ['image/jpeg', 'image/png', 'image/webp'],
        message: 'Only JPEG, PNG, and WebP images are supported',
      },
    },
    size: {
      type: Number,
      required: true,
      max: [3 * 1024 * 1024, 'Image size cannot exceed 3MB'],
    },
  },
  { _id: false }
);

const finderHandoverSchema = new mongoose.Schema(
  {
    expectedOffice: {
      type: String,
      trim: true,
      maxlength: [200, 'Expected office cannot exceed 200 characters'],
    },
    handedOverBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    receivedByOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    receivedAt: {
      type: Date,
    },
    intakeNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Intake notes cannot exceed 500 characters'],
    },
  },
  { _id: false }
);

const ownerHandoverSchema = new mongoose.Schema(
  {
    approvedClaim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
    },
    handedOverByOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedIdNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [30, 'Verified ID number cannot exceed 30 characters'],
    },
    returnedAt: {
      type: Date,
    },
    handoverNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Handover notes cannot exceed 500 characters'],
    },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Item title is required'],
      trim: true,
      minlength: [3, 'Item title must be at least 3 characters'],
      maxlength: [120, 'Item title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Item description is required'],
      trim: true,
      minlength: [10, 'Item description must be at least 10 characters'],
      maxlength: [2000, 'Item description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Item category is required'],
      enum: {
        values: ITEM_CATEGORIES,
        message: 'Invalid item category',
      },
    },
    reportType: {
      type: String,
      required: [true, 'Report type (lost or found) is required'],
      enum: {
        values: ITEM_REPORT_TYPES,
        message: 'Report type must be lost or found',
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ITEM_STATUSES,
        message: 'Invalid item status',
      },
      default: function () {
        return this.reportType === 'found' ? 'reported_found' : 'lost';
      },
    },
    campus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campus',
      required: [true, 'Campus is required'],
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [true, 'Faculty is required'],
    },
    locationDetails: {
      type: String,
      required: [true, 'Location details are required'],
      trim: true,
      maxlength: [250, 'Location details cannot exceed 250 characters'],
    },
    dateOccurred: {
      type: Date,
      required: [true, 'Date lost or found is required'],
    },
    images: {
      type: [itemImageSchema],
      default: [],
      validate: {
        validator: (value) => value.length <= 3,
        message: 'An item can have at most 3 images',
      },
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
    },
    finderHandover: {
      type: finderHandoverSchema,
      default: () => ({}),
    },
    ownerHandover: {
      type: ownerHandoverSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

itemSchema.index({ reportType: 1, status: 1 });
itemSchema.index({ campus: 1, faculty: 1 });
itemSchema.index({ category: 1 });
itemSchema.index({ reportedBy: 1 });
itemSchema.index({ title: 'text', description: 'text', locationDetails: 'text' });

const Item = mongoose.model('Item', itemSchema);

export default Item;

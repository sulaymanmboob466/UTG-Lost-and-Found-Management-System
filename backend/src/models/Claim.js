import mongoose from 'mongoose';

export const CLAIM_STATUSES = ['pending', 'approved', 'rejected'];

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Claimed item is required'],
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claimant user is required'],
    },
    proofDescription: {
      type: String,
      required: [true, 'Ownership proof description is required'],
      trim: true,
      minlength: [10, 'Proof description must be at least 10 characters'],
      maxlength: [1000, 'Proof description cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: CLAIM_STATUSES,
        message: 'Claim status must be pending, approved, or rejected',
      },
      default: 'pending',
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Review notes cannot exceed 500 characters'],
    },
    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

claimSchema.index({ item: 1, status: 1 });
claimSchema.index({ claimant: 1, status: 1 });
claimSchema.index(
  { item: 1, claimant: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
  }
);

const Claim = mongoose.model('Claim', claimSchema);

export default Claim;

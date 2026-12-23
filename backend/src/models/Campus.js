import mongoose from 'mongoose';

const campusSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Campus name is required'],
      trim: true,
      unique: true,
      maxlength: [100, 'Campus name cannot exceed 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Campus code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: [20, 'Campus code cannot exceed 20 characters'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [200, 'Campus address cannot exceed 200 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Campus = mongoose.model('Campus', campusSchema);

export default Campus;

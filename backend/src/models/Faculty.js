import mongoose from 'mongoose';

const facultySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Faculty name is required'],
      trim: true,
      unique: true,
      maxlength: [120, 'Faculty name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Faculty code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: [20, 'Faculty code cannot exceed 20 characters'],
    },
    campuses: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Campus',
        },
      ],
      validate: {
        validator: (value) => Array.isArray(value) && value.length > 0,
        message: 'A faculty must be linked to at least one campus',
      },
    },
    officeLocation: {
      type: String,
      trim: true,
      maxlength: [200, 'Office location cannot exceed 200 characters'],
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

const Faculty = mongoose.model('Faculty', facultySchema);

export default Faculty;

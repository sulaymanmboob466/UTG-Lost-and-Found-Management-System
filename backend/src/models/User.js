import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { getUtgEmailDomain, isAllowedUtgEmail } from '../config/utgConfig.js';

export const USER_ROLES = ['student', 'faculty_officer', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      validate: {
        validator: (value) => isAllowedUtgEmail(value),
        message: () => `Email must use the @${getUtgEmailDomain()} domain`,
      },
    },
    studentOrStaffId: {
      type: String,
      required: [true, 'Student or staff ID is required'],
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: [30, 'ID number cannot exceed 30 characters'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be student, faculty_officer, or admin',
      },
      default: 'student',
      required: true,
    },
    campus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campus',
      required: [
        function () {
          return this.role !== 'admin';
        },
        'Campus is required for students and faculty officers',
      ],
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: [
        function () {
          return this.role !== 'admin';
        },
        'Faculty is required for students and faculty officers',
      ],
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationTokenHash: {
      type: String,
      select: false,
    },
    verificationExpiresAt: {
      type: Date,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.verificationTokenHash;
        delete ret.verificationExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.index({ role: 1, campus: 1, faculty: 1 });

const User = mongoose.model('User', userSchema);

export default User;

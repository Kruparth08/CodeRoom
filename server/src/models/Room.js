import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    title: {
      type: String,
      default: 'Technical Interview Room',
      trim: true,
      maxlength: 120,
    },
    language: {
      type: String,
      default: 'javascript',
      enum: ['javascript', 'typescript', 'python', 'cpp', 'java'],
    },
    code: {
      type: String,
      default: '',
    },
    createdBy: {
      type: String,
      default: 'Host',
      trim: true,
      maxlength: 60,
    },
    ownerId: {
      type: String,
      default: null,
      index: true,
    },
    hostToken: {
      type: String,
      default: null,
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Room = mongoose.model('Room', roomSchema);

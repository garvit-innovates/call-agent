import mongoose from 'mongoose';

const callSchema = new mongoose.Schema(
  {
    customerPhone: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    customerName: {
      type: String,
      default: null,
      trim: true,
    },
    customerAge: {
      type: String,
      default: null,
      trim: true,
    },
    customerLocation: {
      type: String,
      default: null,
      trim: true,
    },
    callMode: {
      type: String,
      enum: ['mock', 'exotel'],
      default: 'mock',
    },
    callStatus: {
      type: String,
      enum: ['Connecting', 'Active', 'Completed', 'Failed'],
      default: 'Connecting',
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    endTime: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number,
      default: 0,
    },
    leadStatus: {
      type: String,
      enum: ['INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    summary: {
      type: String,
      default: '',
    },
    externalCallSid: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Call = mongoose.model('Call', callSchema);

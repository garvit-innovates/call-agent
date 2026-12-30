import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    audioReference: {
      type: String,
      default: null,
    },
  },
  { _id: false }
);

const aiSummarySchema = new mongoose.Schema(
  {
    customerInterest: { type: String, default: '' },
    mainRequirements: { type: [String], default: [] },
    questionsAsked: { type: [String], default: [] },
    objectionsRaised: { type: [String], default: [] },
    importantInformation: { type: String, default: '' },
    finalLeadStatus: {
      type: String,
      enum: ['INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    suggestedNextAction: { type: String, default: '' },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    callId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Call',
      required: true,
      unique: true,
      index: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
    language: {
      type: String,
      default: 'English',
    },
    collectedDetails: {
      name: { type: String, default: null },
      age: { type: String, default: null },
      location: { type: String, default: null },
    },
    aiSummary: {
      type: aiSummarySchema,
      default: () => ({}),
    },
    leadQualification: {
      type: String,
      enum: ['INTERESTED', 'NOT_INTERESTED', 'CALLBACK_REQUESTED', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
  },
  {
    timestamps: true,
  }
);

export const Conversation = mongoose.model('Conversation', conversationSchema);

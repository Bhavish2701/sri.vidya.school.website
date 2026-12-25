const mongoose = require('mongoose');

const CHANNEL_TYPES = [
  'PARENT_ENQUIRY',
  'TEACHER_COMM',
  'STAFF_COMM',
  'OFFICE_COMM',
  'TRANSPORT_HELPDESK',
  'INTERNAL_ADMIN',
  'GENERAL',
];

const COMMUNICATION_STATUSES = ['SENT', 'DELIVERED', 'READ', 'REPLIED', 'ARCHIVED'];
const PRIORITY_LEVELS = ['NORMAL', 'IMPORTANT', 'URGENT'];

const messageReplySchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderName: { type: String, trim: true, default: 'School Staff' },
    senderRole: { type: String, trim: true, default: 'OFFICE' },
    body: { type: String, required: true, trim: true },
    sentAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      index: true,
    },
    channelType: {
      type: String,
      enum: CHANNEL_TYPES,
      default: 'GENERAL',
      index: true,
    },
    priority: {
      type: String,
      enum: PRIORITY_LEVELS,
      default: 'NORMAL',
    },
    categoryTag: {
      type: String,
      trim: true,
      default: '',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: COMMUNICATION_STATUSES,
      default: 'SENT',
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    repliedAt: {
      type: Date,
      default: null,
    },
    replies: {
      type: [messageReplySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Message = mongoose.model('Message', messageSchema);
Message.CHANNEL_TYPES = CHANNEL_TYPES;
Message.COMMUNICATION_STATUSES = COMMUNICATION_STATUSES;
Message.PRIORITY_LEVELS = PRIORITY_LEVELS;

module.exports = Message;

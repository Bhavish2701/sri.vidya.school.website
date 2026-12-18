const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'CIRCULAR',
  'NOTICE',
  'ANNOUNCEMENT',
  'GENERAL',
  'EVENT',
  'ALERT',
  'WARNING',
  'LEAVE_STATUS',
  'CLASS_UPDATE',
  'PARENT_MESSAGE',
  'ADMISSION_UPDATE',
];

const NOTIFICATION_SCOPES = ['INSTITUTIONAL', 'PRIVATE'];

const notificationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: 'ANNOUNCEMENT',
    },
    scope: {
      type: String,
      enum: NOTIFICATION_SCOPES,
      default: 'INSTITUTIONAL',
      index: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    recipientRole: {
      type: String,
      default: 'TEACHER',
      index: true,
    },
    recipientPhone: {
      type: String,
      trim: true,
    },
    recipientEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    applicationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    senderUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    metadata: {
      type: Map,
      of: String,
    },
  },
  {
    timestamps: true,
  }
);

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = {
  Notification,
  NOTIFICATION_TYPES,
  NOTIFICATION_SCOPES,
};

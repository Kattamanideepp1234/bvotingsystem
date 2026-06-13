import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Voter',
      default: null,
      index: true,
    },
    audience: {
      type: String,
      enum: ['global', 'admins', 'voter'],
      default: 'voter',
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    level: {
      type: String,
      enum: ['info', 'success', 'warning'],
      default: 'info',
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Voter',
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const Notification = mongoose.model('Notification', notificationSchema);

export function toPublicNotification(notification, viewerId) {
  const readBy = Array.isArray(notification.readBy) ? notification.readBy : [];

  return {
    id: String(notification._id),
    title: notification.title,
    message: notification.message,
    level: notification.level,
    audience: notification.audience,
    read: readBy.some((entry) => String(entry) === String(viewerId)),
    createdAt: notification.createdAt,
  };
}

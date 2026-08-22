import Notification from '../models/Notification.js';
import { AppError } from '../middleware/errorHandler.js';
import { actorUserId } from '../utils/assignment.js';
import { transformNotification } from '../services/notifications.js';

export async function listNotifications(req, res, next) {
  try {
    const recipientId = actorUserId(req.user);
    const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);

    const [items, unreadCount] = await Promise.all([
      Notification.find({ recipient_id: recipientId }).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ recipient_id: recipientId, read: false }),
    ]);

    res.json({
      notifications: items.map(transformNotification),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const recipientId = actorUserId(req.user);
    const note = await Notification.findById(req.params.id);
    if (!note) throw new AppError('Notification not found', 404);
    if (note.recipient_id !== recipientId) {
      throw new AppError('You are not authorized to update this notification', 403);
    }
    note.read = true;
    await note.save();
    res.json(transformNotification(note.toObject()));
  } catch (err) {
    if (err.name === 'CastError') return next(new AppError('Notification not found', 404));
    next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const recipientId = actorUserId(req.user);
    const result = await Notification.updateMany(
      { recipient_id: recipientId, read: false },
      { $set: { read: true } }
    );
    res.json({ updated: result.modifiedCount || 0 });
  } catch (err) {
    next(err);
  }
}

export async function deleteNotification(req, res, next) {
  try {
    const recipientId = actorUserId(req.user);
    const note = await Notification.findById(req.params.id);
    if (!note) throw new AppError('Notification not found', 404);
    if (note.recipient_id !== recipientId) {
      throw new AppError('You are not authorized to delete this notification', 403);
    }
    await note.deleteOne();
    res.status(204).end();
  } catch (err) {
    if (err.name === 'CastError') return next(new AppError('Notification not found', 404));
    next(err);
  }
}

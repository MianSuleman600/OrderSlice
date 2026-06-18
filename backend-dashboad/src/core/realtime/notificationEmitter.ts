import { getIO } from './socketServer.js';

interface NotificationPayload {
  id: string;
  title: string;
  message: string;
  type: string;
  referenceId: string | null;
  referenceType: string | null;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

export function emitNewNotification(shopId: string | null, customerId: string | null, notification: NotificationPayload) {
  const io = getIO();

  const payload = {
    type: 'notification:new',
    notification,
  };

  if (shopId) {
    io.to(`shop:${shopId}`).emit('notification:new', payload);
    // Admin sees all shop events in real-time
    io.to('admin').emit('notification:new', payload);
  }

  if (customerId) {
    io.to(`customer:${customerId}`).emit('notification:new', payload);
  }
}

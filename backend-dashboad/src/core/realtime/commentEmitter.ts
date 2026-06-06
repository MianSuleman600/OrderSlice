import { getIO } from './socketServer.js';

export function emitNewComment(shopId: string, customerId: string | null, comment: {
  id: string;
  shopId: string;
  orderId: string;
  authorType: 'shop' | 'customer';
  authorName: string | null;
  message: string;
  createdAt: string;
}) {
  const io = getIO();

  const payload = {
    type: 'comment:new',
    comment,
  };

  io.to(`shop:${shopId}`).emit('comment:new', payload);

  if (customerId) {
    io.to(`customer:${customerId}`).emit('comment:new', payload);
  }
}

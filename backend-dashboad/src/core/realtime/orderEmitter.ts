import { getIO } from './socketServer.js';

export function emitOrderStatus(shopId: string, customerId: string | null, order: any) {
  const io = getIO();

  io.to(`shop:${shopId}`).emit('order:status', {
    type: 'order:status',
    orderId: order.id,
    status: order.status,
    order,
  });

  if (customerId) {
    io.to(`customer:${customerId}`).emit('order:status', {
      type: 'order:status',
      orderId: order.id,
      status: order.status,
      order,
    });
  }
}

export function emitNewOrder(shopId: string, order: any) {
  const io = getIO();

  io.to(`shop:${shopId}`).emit('order:new', {
    type: 'order:new',
    order,
  });
}

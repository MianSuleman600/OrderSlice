import { Server as HTTPServer } from 'http';
import { Server } from 'socket.io';
import { supabaseAdmin } from '../../config/supabaseClient.js';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { getRedisClient } from '../../config/redis.js';

const log = logger.child({ module: 'socket.io' });

let io: Server | null = null;

export function initSocketServer(httpServer: HTTPServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.cors.origins.length > 0
        ? env.cors.origins
        : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002', 'http://localhost:3003'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Redis pub/sub adapter — required for multi-instance deployments.
  // Without this, events emitted on instance A are invisible to clients on instance B.
  const redisClient = getRedisClient();
  if (redisClient) {
    import('@socket.io/redis-adapter')
      .then(async ({ createAdapter }) => {
        const subClient = redisClient.duplicate();
        await subClient.connect();
        io!.adapter(createAdapter(redisClient, subClient));
        log.info('Socket.io Redis adapter enabled (multi-instance ready)');
      })
      .catch((err: unknown) => {
        log.warn({ err }, 'Socket.io Redis adapter setup failed — using in-memory adapter');
      });
  } else {
    log.warn('Socket.io using in-memory adapter — configure Redis for multi-instance support');
  }

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.cookie?.match(/customer_access_token=([^;]+)/)?.[1] ||
        socket.handshake.headers?.cookie?.match(/owner_access_token=([^;]+)/)?.[1];

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !data.user) {
        return next(new Error('Invalid token'));
      }

      const user = data.user;
      const metaRole: unknown = user.user_metadata?.role;
      const role = typeof metaRole === 'string' && ['admin', 'owner', 'customer'].includes(metaRole) ? metaRole : null;

      const socketUser: any = {
        id: user.id,
        email: user.email,
        role,
        shopId: user.user_metadata?.shopId as string | undefined,
        shopName: user.user_metadata?.shopName as string | undefined,
        customerId: user.user_metadata?.customerId as string | undefined,
      };

      // Owners: look up shopId from DB if not in metadata
      if (role === 'owner' && !socketUser.shopId) {
        try {
          const shop = await prisma.shop.findFirst({
            where: { owner: { userId: user.id }, status: 'active' },
            select: { id: true },
          });
          if (shop) {
            socketUser.shopId = shop.id;
          }
        } catch {
          // DB lookup failed — proceed without shopId (some features may degrade)
        }
      }

      (socket as any).user = socketUser;

      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as any).user;

    if (user.role === 'admin') {
      socket.join('admin');
    }

    if (user.shopId) {
      socket.join(`shop:${user.shopId}`);
    }

    if (user.customerId) {
      socket.join(`customer:${user.customerId}`);
    } else if (user.id && user.role === 'customer') {
      socket.join(`customer:${user.id}`);
    }

    socket.on('disconnect', () => {
      // cleanup
    });
  });

  log.info('Socket.io server initialized');

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

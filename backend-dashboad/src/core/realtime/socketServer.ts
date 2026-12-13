import { Server as HTTPServer } from 'http';
import { Server } from 'socket.io';
import { ACCESS_COOKIE_BY_ROLE, findCustomerAccess, isUserRole, resolveAccessPrincipal } from '../auth/auth.principal.js';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { getRedisClient } from '../../config/redis.js';
import { checkAdminSession, verifiedAdminSessionId } from '../auth/admin.session.js';

const log = logger.child({ module: 'socket.io' });

let io: Server | null = null;

export function initSocketServer(httpServer: HTTPServer) {
  const allowedOrigins = env.cors.origins.length > 0
    ? env.cors.origins
    : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002', 'http://localhost:3003'];
  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    // Browser WebSocket handshakes do not use the CORS preflight.
    allowRequest: (request, next) => {
      const origin = request.headers.origin;
      next(null, !origin || allowedOrigins.includes(origin));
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
        if (subClient.status === 'wait') {
          await subClient.connect();
        }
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
      const cookies = new Map<string, string>();
      for (const cookie of (socket.handshake.headers.cookie ?? '').split(';')) {
        const separator = cookie.indexOf('=');
        if (separator < 1) continue;
        const name = cookie.slice(0, separator).trim();
        if (!cookies.has(name)) cookies.set(name, cookie.slice(separator + 1).trim());
      }
      const audience: unknown = socket.handshake.auth?.audience;
      const cookieRoles = (['admin', 'owner', 'customer'] as const)
        .filter(role => cookies.has(ACCESS_COOKIE_BY_ROLE[role]));
      // Older clients can reconnect when the cookie identifies a single role.
      const role = audience === undefined && cookieRoles.length === 1 ? cookieRoles[0] : audience;
      if (!isUserRole(role)) {
        return next(new Error('Socket audience required'));
      }
      const explicitToken: unknown = socket.handshake.auth?.token;
      const cookieToken = cookies.get(ACCESS_COOKIE_BY_ROLE[role]);
      const token = typeof explicitToken === 'string' && explicitToken
        ? explicitToken
        : cookieToken && decodeURIComponent(cookieToken);
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const user = await resolveAccessPrincipal(token, role);
      if (role === 'admin' && user.adminAccess === 'platform') {
        socket.data.authorizedRoom = 'admin';
        socket.data.adminId = user.id;
        socket.data.adminSessionId = verifiedAdminSessionId(token);
      } else if (role === 'owner' && user.shopId) {
        socket.data.authorizedRoom = `shop:${user.shopId}`;
      } else if (role === 'customer' && user.isGuest && user.customerId) {
        socket.data.authorizedRoom = `customer:${user.customerId}`;
      } else if (role === 'customer' && user.emailVerified) {
        const customer = await findCustomerAccess(user.id);
        if (customer?.status === 'active') {
          socket.data.authorizedRoom = `customer:${customer.id}`;
        }
      }

      if (!socket.data.authorizedRoom) {
        return next(new Error('Socket access denied'));
      }
      next();
    } catch {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', socket => {
    void socket.join(socket.data.authorizedRoom);
    if (socket.data.adminId) {
      void socket.join(`admin-user:${socket.data.adminId}`);
      const { adminId, adminSessionId } = socket.data;
      const check = setInterval(() => {
        void checkAdminSession(adminSessionId, adminId).catch(() => socket.disconnect(true));
      }, 15_000);
      socket.once('disconnect', () => {
        clearInterval(check);
      });
    }
  });

  log.info('Socket.io server initialized');

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

export function disconnectAdminSockets(userId: string): void {
  io?.in(`admin-user:${userId}`).disconnectSockets(true);
}

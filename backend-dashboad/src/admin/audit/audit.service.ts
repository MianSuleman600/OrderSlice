import { prisma } from "../../config/prisma.js";

class AdminAuditService {
  async listLogs(params: {
    page: number;
    limit: number;
    action?: string;
    userId?: string;
  }) {
    const where: Record<string, unknown> = {};
    if (params.action) where.action = params.action;
    if (params.userId) where.userId = params.userId;

    const skip = (params.page - 1) * params.limit;

    const [logs, total] = await Promise.all([
      (prisma as any).authAuditLog.findMany({
        skip,
        take: params.limit,
        where,
        orderBy: { createdAt: "desc" },
      }),
      (prisma as any).authAuditLog.count({ where }),
    ]);

    return {
      logs: logs.map((log: any) => ({
        id: log.id,
        action: log.action,
        userId: log.userId,
        shopId: log.shopId,
        email: log.email,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        metadata: log.metadata,
        createdAt: log.createdAt.toISOString(),
      })),
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  }
}

export default new AdminAuditService();
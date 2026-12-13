import { AdminOrdersRepository } from "./orders.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import type { AdminOrdersQueryDTO } from "./orders.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const orderFilters = (cutoff: Date) => ({
  new: { status: "new", createdAt: { gte: cutoff } },
  preparing: { status: { in: ["accepted", "preparing"] }, createdAt: { gte: cutoff } },
  "out-for-delivery": { status: { in: ["ready", "dispatched"] } },
  delayed: { status: { in: ["new", "accepted", "preparing"] }, createdAt: { lt: cutoff } },
  completed: { status: "delivered" },
  cancelled: { status: "cancelled" },
  rejected: { status: "rejected" },
} satisfies Record<Exclude<AdminOrdersQueryDTO["status"], "all">, Prisma.OrderWhereInput>);

function mapOrderStatus(status: string, createdAt: Date, cutoff: Date): Exclude<AdminOrdersQueryDTO["status"], "all"> {
  if (status === "rejected" || status === "cancelled") return status;
  if (status === "delivered") return "completed";
  if (status === "dispatched" || status === "ready") return "out-for-delivery";
  if (createdAt < cutoff) return "delayed";
  return status === "new" ? "new" : "preparing";
}

class AdminOrdersService {
  async listOrders(query: AdminOrdersQueryDTO) {
    const search = query.search?.toLowerCase();
    const where: Prisma.OrderWhereInput = { deletedAt: null };

    const cutoff = new Date(Date.now() - 90 * 60 * 1000);
    const filters = orderFilters(cutoff);

    if (query.shopId) {
      where.shopId = query.shopId;
    }

    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const end = new Date(query.dateTo);
        if (query.dateTo.length === 10) where.createdAt.lt = new Date(end.getTime() + 86_400_000);
        else where.createdAt.lte = end;
      }
    }

    if (search) {
      where.OR = [
        { id: { contains: search, mode: "insensitive" } },
        { shop: { profile: { shopName: { contains: search, mode: "insensitive" } } } },
        { customer: { profile: { fullName: { contains: search, mode: "insensitive" } } } },
      ];
    }

    const orderBy: Prisma.OrderOrderByWithRelationInput = {};
    if (query.sortBy === "placedAt") orderBy.createdAt = query.sortOrder;
    else if (query.sortBy === "total") orderBy.totalAmount = query.sortOrder;
    else orderBy.status = query.sortOrder;

    const skip = (query.page - 1) * query.limit;
    const visibleFilter = query.status === "all" ? where : { AND: [where, filters[query.status]] };
    const [{ orders, total }, statusCounts, completedGmv] = await Promise.all([
      AdminOrdersRepository.findManyPaginated({ skip, take: query.limit, where: visibleFilter, orderBy }),
      AdminOrdersRepository.countByStatus(where, filters),
      AdminOrdersRepository.sumCompleted(where),
    ]);

    const mapped = orders.map((order) => ({
      id: order.id,
      shopName: order.shop.profile?.shopName ?? "Unnamed shop",
      customer: order.customer?.profile?.fullName ?? "Guest customer",
      city: order.address?.city ?? order.shop.profile?.city ?? "N/A",
      status: mapOrderStatus(order.status, order.createdAt, cutoff),
      total: toNumber(order.totalAmount),
      placedAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: toNumber(item.unitPrice),
      })),
    }));

    return {
      orders: mapped,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
      statusCounts,
      completedGmv: toNumber(completedGmv),
    };
  }
}

export default new AdminOrdersService();

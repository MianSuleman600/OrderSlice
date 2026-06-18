import { AdminOrdersRepository } from "./orders.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import type { AdminOrdersQueryDTO } from "./orders.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type AdminOrderStatus = "new" | "preparing" | "out-for-delivery" | "delayed" | "completed" | "cancelled" | "rejected";

const mapOrderStatus = (status: string, createdAt: Date): AdminOrderStatus => {
  if (status === "rejected")  return "rejected";
  if (status === "cancelled") return "cancelled";
  if (status === "delivered") return "completed";
  if (status === "dispatched" || status === "ready") return "out-for-delivery";
  if (Date.now() - createdAt.getTime() > 90 * 60 * 1000 && status !== "delivered") return "delayed";
  if (status === "new") return "new";
  return "preparing";
};

class AdminOrdersService {
  async listOrders(query: AdminOrdersQueryDTO) {
    const search = query.search?.toLowerCase();
    const where: Prisma.OrderWhereInput = { deletedAt: null };

    if (query.status !== "all") {
      const statusMap: Record<string, string[]> = {
        "new":              ["new"],
        "preparing":        ["accepted", "preparing"],
        "out-for-delivery": ["ready", "dispatched"],
        "delayed":          ["new", "accepted", "preparing"],
        "completed":        ["delivered"],
        "cancelled":        ["cancelled"],
        "rejected":         ["rejected"],
      };
      where.status = { in: (statusMap[query.status] ?? [query.status]) as any };
    }

    if (query.shopId) {
      where.shopId = query.shopId;
    }

    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) where.createdAt.lte = new Date(query.dateTo);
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
    const { orders, total } = await AdminOrdersRepository.findManyPaginated({
      skip, take: query.limit, where, orderBy,
    });

    const mapped = orders.map((order) => ({
      id: order.id,
      shopName: order.shop.profile?.shopName ?? "Unnamed shop",
      customer: order.customer?.profile?.fullName ?? "Guest customer",
      city: order.address?.city ?? order.shop.profile?.city ?? "N/A",
      status: mapOrderStatus(order.status, order.createdAt),
      total: toNumber(order.totalAmount),
      placedAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: toNumber(item.unitPrice),
      })),
    }));

    const statusCounts = await AdminOrdersRepository.countByStatus();

    return {
      orders: mapped,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
      statusCounts,
    };
  }
}

export default new AdminOrdersService();
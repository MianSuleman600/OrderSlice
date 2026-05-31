import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import type {
  CreateTableDTO,
  BulkCreateTablesDTO,
  UpdateTableDTO,
  UpdateTableStatusDTO,
  ListTablesQueryDTO,
  CustomerTablesQueryDTO,
} from "./tables.schema.js";

const tableInclude = {
  _count: { select: { orders: { where: { status: { notIn: ["delivered", "cancelled"] } } } } },
} satisfies Prisma.ShopTableInclude;

export class TablesService {
  async listTables(shopId: string, query: ListTablesQueryDTO) {
    const { page, limit, status, section, isActive } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { shopId };
    if (status) where.status = status;
    if (section) where.section = section;
    if (isActive !== undefined) where.isActive = isActive;

    const [tables, total] = await Promise.all([
      prisma.shopTable.findMany({
        where: where as never,
        skip,
        take: limit,
        orderBy: [{ section: "asc" }, { tableNumber: "asc" }],
        include: tableInclude,
      }),
      prisma.shopTable.count({ where: where as never }),
    ]);

    return {
      tables: tables.map((t) => ({
        id: t.id,
        shopId: t.shopId,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        section: t.section,
        status: t.status,
        qrCode: t.qrCode,
        isActive: t.isActive,
        activeOrderCount: t._count.orders,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      total,
      page,
      limit,
    };
  }

  async createTable(shopId: string, data: CreateTableDTO) {
    const existing = await prisma.shopTable.findUnique({
      where: { shopId_section_tableNumber: { shopId, section: data.section, tableNumber: data.tableNumber } },
    });
    if (existing) {
      throw new AppError(`Table "${data.tableNumber}" already exists in ${data.section}`, 409);
    }

    const table = await prisma.shopTable.create({
      data: { shopId, ...data },
      include: tableInclude,
    });

    return this.mapTable(table);
  }

  async bulkCreateTables(shopId: string, data: BulkCreateTablesDTO) {
    const sections = [...new Set(data.tables.map((t) => t.section))];
    for (const section of sections) {
      const numbersInSection = data.tables.filter((t) => t.section === section).map((t) => t.tableNumber);
      const existing = await prisma.shopTable.findMany({
        where: { shopId, section, tableNumber: { in: numbersInSection } },
        select: { tableNumber: true },
      });
      if (existing.length > 0) {
        throw new AppError(
          `Tables already exist in ${section}: ${existing.map((t) => t.tableNumber).join(", ")}`,
          409,
        );
      }
    }
    const tables = await prisma.shopTable.createManyAndReturn({
      data: data.tables.map((t) => ({ shopId, ...t })),
    });

    return tables.map((t) => ({
      id: t.id,
      shopId: t.shopId,
      tableNumber: t.tableNumber,
      capacity: t.capacity,
      section: t.section,
      status: t.status,
      isActive: t.isActive,
    }));
  }

  async getTable(shopId: string, tableId: string) {
    const table = await prisma.shopTable.findFirst({
      where: { id: tableId, shopId },
      include: tableInclude,
    });
    if (!table) throw new AppError("Table not found", 404);
    return this.mapTable(table);
  }

  async updateTable(shopId: string, tableId: string, data: UpdateTableDTO) {
    const table = await prisma.shopTable.findFirst({ where: { id: tableId, shopId } });
    if (!table) throw new AppError("Table not found", 404);

    const targetSection = data.section ?? table.section;
    const targetNumber  = data.tableNumber ?? table.tableNumber;
    if (targetNumber !== table.tableNumber || targetSection !== table.section) {
      const conflict = await prisma.shopTable.findUnique({
        where: { shopId_section_tableNumber: { shopId, section: targetSection, tableNumber: targetNumber } },
      });
      if (conflict && conflict.id !== tableId) {
        throw new AppError(`Table "${targetNumber}" already exists in ${targetSection}`, 409);
      }
    }

    const updated = await prisma.shopTable.update({
      where: { id: tableId },
      data,
      include: tableInclude,
    });

    return this.mapTable(updated);
  }

  async updateStatus(shopId: string, tableId: string, data: UpdateTableStatusDTO) {
    const table = await prisma.shopTable.findFirst({ where: { id: tableId, shopId } });
    if (!table) throw new AppError("Table not found", 404);

    const updated = await prisma.shopTable.update({
      where: { id: tableId },
      data: { status: data.status },
      include: tableInclude,
    });

    return this.mapTable(updated);
  }

  async deleteTable(shopId: string, tableId: string) {
    const table = await prisma.shopTable.findFirst({ where: { id: tableId, shopId } });
    if (!table) throw new AppError("Table not found", 404);

    const activeOrders = await prisma.order.count({
      where: { tableId, status: { notIn: ["delivered", "cancelled"] } },
    });
    if (activeOrders > 0) {
      throw new AppError("Cannot delete table with active orders. Close orders first.", 409);
    }

    await prisma.shopTable.update({
      where: { id: tableId },
      data: { isActive: false },
    });

    return { message: `Table "${table.tableNumber}" deactivated` };
  }

  async getAvailableTables(shopId: string, query: CustomerTablesQueryDTO) {
    const where: Record<string, unknown> = {
      shopId,
      status: "available",
      isActive: true,
    };
    if (query.section) where.section = query.section;
    if (query.capacity) where.capacity = { gte: query.capacity };

    const tables = await prisma.shopTable.findMany({
      where: where as never,
      orderBy: [{ section: "asc" }, { tableNumber: "asc" }],
    });

    return tables.map((t) => ({
      id: t.id,
      tableNumber: t.tableNumber,
      capacity: t.capacity,
      section: t.section,
      status: t.status,
    }));
  }

  // ── Transactional table helpers (used by order services) ──────────────────

  /**
   * Resolve tableNumber → tableId, validate availability, occupy it.
   * MUST be called inside an interactive transaction (tx).
   * Returns the tableId to set on the Order FK.
   */
  async occupyTableInTx(
    tx: Prisma.TransactionClient,
    shopId: string,
    tableNumber: string,
  ): Promise<string> {
    // Optimistic lock — prevent concurrent seatings of the same table
    await tx.$executeRaw`
      SELECT 1 FROM "ShopTable"
      WHERE "shopId" = ${shopId} AND "tableNumber" = ${tableNumber}
      FOR UPDATE
    `;

    const table = await tx.shopTable.findFirst({
      where: { shopId, tableNumber },
    });

    if (!table) {
      throw new AppError(`Table "${tableNumber}" not found`, 404);
    }

    if (!table.isActive) {
      throw new AppError(`Table "${tableNumber}" is inactive`, 409);
    }

    if (table.status !== "available") {
      throw new AppError(
        `Table "${tableNumber}" is currently ${table.status}. Please choose another table.`,
        409,
      );
    }

    await tx.shopTable.update({
      where: { id: table.id },
      data:  { status: "occupied" },
    });

    return table.id;
  }

  /**
   * Release a table back to "available" status.
   * MUST be called inside an interactive transaction (tx).
   * Safe to call even if the table has already been released or deleted.
   */
  async releaseTableInTx(tx: Prisma.TransactionClient, tableId: string): Promise<void> {
    await tx.$executeRaw`
      SELECT 1 FROM "ShopTable"
      WHERE id = ${tableId}
      FOR UPDATE
    `;

    await tx.shopTable.updateMany({
      where: { id: tableId, status: "occupied" },
      data:  { status: "available" },
    });
  }

  private mapTable(table: Record<string, unknown>) {
    const t = table as unknown as {
      id: string; shopId: string; tableNumber: string; capacity: number;
      section: string; status: string; qrCode: string | null;
      isActive: boolean; createdAt: Date; updatedAt: Date;
      _count?: { orders: number };
    };
    return {
      id: t.id,
      shopId: t.shopId,
      tableNumber: t.tableNumber,
      capacity: t.capacity,
      section: t.section,
      status: t.status,
      qrCode: t.qrCode,
      isActive: t.isActive,
      activeOrderCount: t._count?.orders ?? 0,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }
}

export default new TablesService();

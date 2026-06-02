import { prisma } from "../../config/prisma.js";

export interface PlanRecord {
  id: string;
  name: string;
  description: string;
  popular: boolean;
  priority: number;
  monthlyPrice: number;
  yearlyPrice: number;
  lifetimePrice: number;
  currency: string;
  monthlyOrderLimit: number;
  maxBanners: number;
  maxMenuItems: number;
  maxCategories: number;
  maxInventoryItems: number;
  maxOrdersPerDay: number;
  maxTeamMembers: number;
  pushNotifications: boolean;
  onlinePayments: boolean;
  advancedReports: boolean;
  loyaltyProgram: boolean;
  displayFeatures: unknown;
  supportedGateways: unknown;
}

export const PlanRepository = {
  async findAll(): Promise<PlanRecord[]> {
    return prisma.plan.findMany({ orderBy: { priority: "asc" } }) as unknown as PlanRecord[];
  },

  async findById(id: string): Promise<PlanRecord | null> {
    return prisma.plan.findUnique({ where: { id } }) as unknown as PlanRecord | null;
  },

  async upsert(id: string, data: Record<string, unknown>): Promise<PlanRecord> {
    return prisma.plan.upsert({
      where: { id },
      create: { id, ...data } as any,
      update: data as any,
    }) as unknown as PlanRecord;
  },

  async remove(id: string): Promise<void> {
    await prisma.plan.delete({ where: { id } });
  },

  async count(): Promise<number> {
    return prisma.plan.count();
  },
};

import { prisma } from "../../config/prisma.js";
import type { PaymentGatewayProvider, PaymentTransactionStatus } from "../../../generated/prisma/client.js";
import type { Prisma } from "../../../generated/prisma/client.js";

export const PaymentRepository = {
  async upsertGatewayConfig(shopId: string, data: {
    provider: PaymentGatewayProvider;
    encryptedApiKey?: string | null;
    encryptedSecretKey?: string | null;
    encryptedMerchantId?: string | null;
    isActive: boolean;
    isTestMode?: boolean;
    encryptedWebhookSecret?: string | null;
  }) {
    return prisma.paymentGatewayConfig.upsert({
      where: { shopId_provider: { shopId, provider: data.provider } },
      update: data,
      create: { shopId, ...data },
    });
  },

  async getGatewayConfig(shopId: string, provider: PaymentGatewayProvider) {
    return prisma.paymentGatewayConfig.findUnique({
      where: { shopId_provider: { shopId, provider } },
    });
  },

  async listGatewayConfigs(shopId: string) {
    return prisma.paymentGatewayConfig.findMany({ where: { shopId } });
  },

  async updateGatewayConfig(id: string, data: {
    isActive?: boolean;
    isTestMode?: boolean;
  }) {
    return prisma.paymentGatewayConfig.update({ where: { id }, data: { ...data, updatedAt: new Date() } });
  },

  async deleteGatewayConfig(shopId: string, provider: PaymentGatewayProvider) {
    return prisma.paymentGatewayConfig.delete({
      where: { shopId_provider: { shopId, provider } },
    });
  },

  async createTransaction(data: {
    shopId: string;
    orderId?: string;
    customerId?: string;
    provider: PaymentGatewayProvider;
    transactionId?: string;
    amount: number;
    currency?: string;
    status?: PaymentTransactionStatus;
    metadata?: Prisma.InputJsonValue;
  }) {
    return prisma.paymentTransaction.create({
      data: {
        shopId: data.shopId,
        orderId: data.orderId,
        customerId: data.customerId,
        provider: data.provider,
        transactionId: data.transactionId,
        amount: data.amount,
        currency: data.currency ?? "PKR",
        status: data.status ?? "pending",
        metadata: (data.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  },

  async updateTransaction(id: string, data: {
    status?: PaymentTransactionStatus;
    transactionId?: string;
    gatewayResponse?: Prisma.InputJsonValue;
    errorMessage?: string;
    refundedAmount?: number;
    processedAt?: Date;
    metadata?: Prisma.InputJsonValue;
  }) {
    return prisma.paymentTransaction.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });
  },

  async updateTransactionByGatewayTxnId(transactionId: string, data: {
    status?: PaymentTransactionStatus;
    gatewayResponse?: Prisma.InputJsonValue;
    errorMessage?: string;
    processedAt?: Date;
  }) {
    return prisma.paymentTransaction.update({
      where: { transactionId },
      data: { ...data, updatedAt: new Date() },
    });
  },

  async getTransaction(id: string) {
    return prisma.paymentTransaction.findUnique({ where: { id } });
  },

  async getTransactionByGatewayId(transactionId: string) {
    return prisma.paymentTransaction.findUnique({ where: { transactionId } });
  },

  async listTransactions(shopId: string, options?: { status?: PaymentTransactionStatus; provider?: string; limit?: number; offset?: number }) {
    const where = {
      shopId,
      ...(options?.status   ? { status:   options.status as PaymentTransactionStatus } : {}),
      ...(options?.provider ? { provider: options.provider as any } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: options?.limit ?? 50,
        skip: options?.offset ?? 0,
      }),
      prisma.paymentTransaction.count({ where }),
    ]);
    return { items, total };
  },

  async listAllTransactions(options?: { status?: PaymentTransactionStatus; limit?: number; offset?: number }) {
    const where = options?.status ? { status: options.status } : {};
    const [items, total] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: options?.limit ?? 100,
        skip: options?.offset ?? 0,
        include: { shop: { include: { profile: true } } },
      }),
      prisma.paymentTransaction.count({ where }),
    ]);
    return { items, total };
  },

  async getWithdrawableBalance(shopId: string, db: Prisma.TransactionClient = prisma): Promise<number> {
    const [payments, payouts, fees] = await Promise.all([
      db.paymentTransaction.aggregate({
        where: { shopId, status: { in: ["succeeded", "partially_refunded", "refunded"] } },
        _sum: { amount: true, refundedAmount: true },
      }),
      db.payoutRequest.aggregate({
        where: { shopId, status: { in: ["completed", "pending", "processing"] } },
        _sum: { amount: true },
      }),
      db.order.aggregate({
        where: { shopId, paymentStatus: "paid" },
        _sum: { platformFee: true },
      }),
    ]);
    const amount = Number(payments._sum.amount ?? 0) - Number(payments._sum.refundedAmount ?? 0)
      - Number(payouts._sum.amount ?? 0) - Number(fees._sum.platformFee ?? 0);
    return Number(amount.toFixed(2));
  },

  async createPayoutRequest(data: {
    shopId: string;
    amount: number;
    bankAccountName: string;
    bankName: string;
    bankAccountNumber: string;
    bankCode?: string;
    notes?: string;
  }, db: Prisma.TransactionClient = prisma) {
    return db.payoutRequest.create({ data });
  },

  async listPayouts(shopId?: string, options?: { status?: string; limit?: number; offset?: number }) {
    const where: Record<string, unknown> = {};
    if (shopId) where.shopId = shopId;
    if (options?.status) where.status = options.status;
    const [items, total] = await Promise.all([
      prisma.payoutRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: options?.limit ?? 50,
        skip: options?.offset ?? 0,
      }),
      prisma.payoutRequest.count({ where }),
    ]);
    return { items, total };
  },

  /**
   * Admin payout dashboard: all payout requests joined with shop profile,
   * plus each shop's total succeeded revenue and total already-paid-out
   * so admin can see available balance context without a separate call.
   */
  async listPayoutsWithShopDetails(opts?: { status?: string; limit?: number; offset?: number }) {
    const where: Record<string, unknown> = {};
    if (opts?.status) where.status = opts.status;

    const payouts = await prisma.payoutRequest.findMany({
      where,
      orderBy: { createdAt: "asc" }, // oldest first — FIFO fairness
      take: opts?.limit ?? 50,
      skip: opts?.offset ?? 0,
      include: {
        shop: {
          select: {
            id: true,
            profile: { select: { shopName: true } },
          },
        },
      },
    });

    const shopIds = [...new Set(payouts.map(payout => payout.shopId))];
    const shopBalances = new Map(await Promise.all(shopIds.map(async shopId => [
      shopId, await PaymentRepository.getWithdrawableBalance(shopId),
    ] as const)));

    return payouts.map(payout => {
      const amount = Number(payout.amount);
      const pending = payout.status === "pending" || payout.status === "processing";
      const balance = (shopBalances.get(payout.shopId) ?? 0) + (pending ? amount : 0);
      const shopAvailableBalance = Number(balance.toFixed(2));
      return {
        ...payout,
        amount,
        shopName: payout.shop.profile?.shopName ?? "Unnamed shop",
        shopAvailableBalance,
        isOverBalance: pending && amount > shopAvailableBalance,
      };
    });
  },

  async getPlatformSettings() {
    const settings = await prisma.platformPaymentSettings.findFirst();
    return settings;
  },

  async upsertPlatformSettings(data: Record<string, unknown>) {
    const existing = await prisma.platformPaymentSettings.findFirst();
    if (existing) {
      return prisma.platformPaymentSettings.update({ where: { id: existing.id }, data });
    }
    return prisma.platformPaymentSettings.create({ data: data as any });
  },

  async createOrUpdateSubscription(shopId: string, data: Record<string, unknown>) {
    return prisma.subscription.upsert({
      where: { shopId },
      update: data as any,
      create: { shopId, ...data } as any,
    });
  },

  async getSubscription(shopId: string) {
    return prisma.subscription.findUnique({ where: { shopId } });
  },

  async listSubscriptions(options?: { status?: string; limit?: number }) {
    const where: Record<string, unknown> = {};
    if (options?.status) where.status = options.status;
    return prisma.subscription.findMany({
      where,
      orderBy: { currentPeriodEnd: "asc" },
      take: options?.limit ?? 100,
      include: { shop: { include: { profile: true } } },
    });
  },
};

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { normalizePakistaniMobile } from "../../customer/addresses/deliveryAddress.js";
import { AppError } from "../../utils/AppError.js";
import type { CreateBlockedPhoneDTO, ListBlockedPhonesQueryDTO } from "./phones.schema.js";

class AdminPhonesService {
  async listBlockedPhones(params: ListBlockedPhonesQueryDTO) {
    const where: Prisma.BlockedPhoneWhereInput = params.search
      ? {
          OR: [
            { phone: { contains: params.search } },
            { reason: { contains: params.search, mode: "insensitive" } },
          ],
        }
      : {};

    const skip = (params.page - 1) * params.limit;

    const [blockedPhones, total] = await Promise.all([
      prisma.blockedPhone.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: params.limit,
      }),
      prisma.blockedPhone.count({ where }),
    ]);

    return {
      blockedPhones,
      pagination: {
        page:       params.page,
        limit:      params.limit,
        total,
        totalPages: Math.ceil(total / params.limit),
      },
    };
  }

  async createBlockedPhone(data: CreateBlockedPhoneDTO, createdById?: string) {
    const phone = normalizePakistaniMobile(data.phone);
    if (!phone) {
      throw new AppError(
        "Enter a valid Pakistani mobile number in 03XXXXXXXXX format",
        422,
        "INVALID_PHONE",
      );
    }

    const existing = await prisma.blockedPhone.findUnique({
      where:  { phone },
      select: { id: true },
    });
    if (existing) {
      throw new AppError("This phone number is already blocked", 409, "PHONE_ALREADY_BLOCKED");
    }

    return prisma.blockedPhone.create({
      data: {
        phone,
        reason:      data.reason?.trim() || null,
        createdById: createdById ?? null,
      },
    });
  }

  async removeBlockedPhone(id: string) {
    const existing = await prisma.blockedPhone.findUnique({ where: { id } });
    if (!existing) throw new AppError("Blocked phone not found", 404);

    await prisma.blockedPhone.delete({ where: { id } });
    return { id, phone: existing.phone };
  }
}

export default new AdminPhonesService();

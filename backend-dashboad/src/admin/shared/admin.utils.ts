import { Prisma } from "../../../generated/prisma/client.js";
import { env } from "../../config/env.js";

export const toNumber = (value: Prisma.Decimal | number | string | null | undefined): number => {
  if (value == null) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return value.toNumber();
};

export const buildInviteUrl = (token: string): string => {
  const baseUrl = env.frontend.resolveBaseUrl();
  return `${baseUrl.replace(/\/+$/, "")}/register?invite=${token}`;
};

export const dateKey = (value: Date): string => value.toISOString().slice(0, 10);

export const startOfTodayUtc = (): Date => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};

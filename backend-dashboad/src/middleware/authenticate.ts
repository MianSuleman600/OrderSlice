import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../config/supabaseClient.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

export const authenticate = async (
    req: Request,
    _res: Response,
    next: NextFunction
) => {
    try {
        const token = req.cookies?.access_token as string | undefined;

        if (!token) {
            return next(new AppError("Unauthorized - please sign in", 401));
        }

        const { data, error } = await supabaseAdmin.auth.getUser(token);

        if (error || !data?.user) {
            return next(new AppError("Session expired - please sign in again", 401));
        }

        const supabaseUserId = data.user.id;

        const profile = await prisma.profile.findUnique({
            where: { userId: supabaseUserId },
            include: {
                shops: {
                    where: { status: "active" },
                    select: { id: true },
                    take: 1,
                },
            },
        });

        if (!profile || profile.shops.length === 0) {
            return next(
                new AppError("No active shop linked to this account", 403)
            );
        }

        const shopId = profile.shops[0]?.id;
        if (!shopId) {
            return next(new AppError("No active shop linked to this account", 403));
        }

        req.user = {
            id: supabaseUserId,
            email: data.user.email ?? null,
            role: "owner",
            fullName: profile.fullName,
            emailVerified: Boolean(data.user.email_confirmed_at),
            shopId,
        };

        return next();
    } catch {
        return next(new AppError("Authentication failed", 500));
    }
};

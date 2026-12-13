import { Router } from "express";
import alertsRouter from "./alerts/alerts.route.js";
import auditRouter from "./audit/audit.route.js";
import financeRouter from "./finance/finance.route.js";
import inviteRouter from "./invite/invite.route.js";
import leadsRouter from "./leads/lead.route.js";
import notificationsRouter from "./notifications/notifications.route.js";
import ordersRouter from "./orders/orders.route.js";
import overviewRouter from "./overview/overview.route.js";
import plansRouter from "./plans/plans.route.js";
import profileRouter from "./profile/profile.route.js";
import reportsRouter from "./reports/reports.route.js";
import settingsRouter from "./settings/settings.route.js";
import shopsRouter from "./shops/shops.route.js";
import supportRouter from "./support/support.route.js";
import phonesRouter from "./phones/phones.route.js";
import { adminRouter as paymentAdminRouter } from "../features/payments/payment.route.js";

import { adminMediaReports } from "../features/Upload/mediaReports.route.js";
import { requireAdminAccess } from "./shared/adminAccess.js";
import adminTeamRouter from "./shared/adminTeam.route.js";
import { adminHybridBillingRouter } from "../features/billing/billing.routes.js";

const router = Router();

router.use(requireAdminAccess);
router.use(adminHybridBillingRouter);
router.use(adminTeamRouter);
router.use(adminMediaReports);
router.use(overviewRouter);
router.use(alertsRouter);
router.use(auditRouter);
router.use(shopsRouter);
router.use(plansRouter);
router.use(leadsRouter);
router.use(inviteRouter);
router.use(profileRouter);
router.use(financeRouter);
router.use(notificationsRouter);
router.use(ordersRouter);
router.use(reportsRouter);
router.use(settingsRouter);
router.use(supportRouter);
router.use(phonesRouter);
router.use(paymentAdminRouter);

export default router;


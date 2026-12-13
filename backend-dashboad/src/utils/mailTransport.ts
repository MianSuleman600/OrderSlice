import nodemailer from "nodemailer";
import { env } from "../config/env.js";

export function createMailTransport() {
  if (!env.smtp.isConfigured) return null;
  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user!, pass: env.smtp.pass! },
  });
}

// src/services/firebase-admin.ts
// Firebase Admin SDK — sends push notifications via FCM.
// Gracefully disabled when env vars are missing (dev).

import admin from "firebase-admin";
import { env } from "../config/env.js";

let fcm: admin.app.App | null = null;

if (env.firebase.isConfigured) {
  fcm = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: env.firebase.projectId,
      clientEmail: env.firebase.clientEmail,
      privateKey: env.firebase.privateKey?.replace(/\\n/g, "\n"),
    }),
  });
} else {
  console.warn(
    "⚠ Firebase Admin not configured — set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, " +
    "and FIREBASE_PRIVATE_KEY in .env to enable push notifications.",
  );
}

export interface PushPayload {
  title: string;
  body: string;
  imageUrl?: string;
  data?: Record<string, string>;
}

export async function sendPushNotification(
  tokens: string[],
  payload: PushPayload,
): Promise<{ success: number; failure: number; invalidTokens: string[] }> {
  if (!fcm || tokens.length === 0) {
    return { success: 0, failure: 0, invalidTokens: [] };
  }

  const message: admin.messaging.MulticastMessage = {
    notification: {
      title: payload.title,
      body: payload.body,
      ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
    },
    data: payload.data,
    tokens,
  };

  const response = await admin.messaging().sendEachForMulticast(message);

  const invalidTokens: string[] = [];
  response.responses.forEach((resp, idx) => {
    if (
      resp.error?.code === "messaging/invalid-registration-token" ||
      resp.error?.code === "messaging/registration-token-not-registered"
    ) {
      if (tokens[idx]) invalidTokens.push(tokens[idx]);
    }
  });

  return {
    success: response.successCount,
    failure: response.failureCount,
    invalidTokens,
  };
}

export { admin };
export default fcm;

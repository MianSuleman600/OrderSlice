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

/** FCM hard limit per sendEachForMulticast call. */
const FCM_MULTICAST_LIMIT = 500;

export async function sendPushNotification(
  tokens: string[],
  payload: PushPayload,
): Promise<{ success: number; failure: number; invalidTokens: string[] }> {
  if (!fcm || tokens.length === 0) {
    return { success: 0, failure: 0, invalidTokens: [] };
  }

  // Deduplicate and split into ≤500-token batches (FCM multicast cap).
  const uniqueTokens = [...new Set(tokens)];
  let success = 0;
  let failure = 0;
  const invalidTokens: string[] = [];

  for (let i = 0; i < uniqueTokens.length; i += FCM_MULTICAST_LIMIT) {
    const batch = uniqueTokens.slice(i, i + FCM_MULTICAST_LIMIT);
    const message: admin.messaging.MulticastMessage = {
      notification: {
        title: payload.title,
        body: payload.body,
        ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
      },
      data: payload.data,
      tokens: batch,
    };

    try {
      const response = await admin.messaging().sendEachForMulticast(message);
      success += response.successCount;
      failure += response.failureCount;
      response.responses.forEach((resp, idx) => {
        if (
          resp.error?.code === "messaging/invalid-registration-token" ||
          resp.error?.code === "messaging/registration-token-not-registered"
        ) {
          const tok = batch[idx];
          if (tok) invalidTokens.push(tok);
        }
      });
    } catch (err) {
      // One failed batch must not abort the whole fan-out.
      console.error("[FCM] multicast batch failed:", err);
      failure += batch.length;
    }
  }

  return { success, failure, invalidTokens };
}

export { admin };
export default fcm;

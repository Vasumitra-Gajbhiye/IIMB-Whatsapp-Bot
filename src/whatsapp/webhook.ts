import { createHmac, timingSafeEqual } from "node:crypto";
import type { WebhookBody } from "./types.js";

/** A message from a student, reduced to what the bot needs. */
export type IncomingMessage =
  | { kind: "text"; from: string; id: string; text: string }
  | { kind: "reply"; from: string; id: string; replyId: string; title: string }
  | { kind: "other"; from: string; id: string; type: string };

/**
 * Meta signs every webhook POST with the app secret.
 * Header: X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the raw body>
 */
export function isValidSignature(rawBody: Buffer, signatureHeader: string | undefined, appSecret: string): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const received = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/**
 * Handles Meta's one-time webhook check (GET with hub.mode, hub.verify_token, hub.challenge).
 * Returns the challenge to echo back, or null if the request should be rejected.
 */
export function verifyWebhookChallenge(
  query: Record<string, unknown>,
  verifyToken: string,
): string | null {
  const mode = query["hub.mode"];
  const token = query["hub.verify_token"];
  const challenge = query["hub.challenge"];
  if (mode === "subscribe" && token === verifyToken && typeof challenge === "string") {
    return challenge;
  }
  return null;
}

/** Pulls every student message out of a webhook body. Delivery and read statuses are ignored. */
export function extractMessages(body: WebhookBody): IncomingMessage[] {
  if (body.object !== "whatsapp_business_account") return [];

  const messages: IncomingMessage[] = [];
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      for (const message of change.value.messages ?? []) {
        const { from, id } = message;
        if (message.type === "text" && message.text) {
          messages.push({ kind: "text", from, id, text: message.text.body });
          continue;
        }
        const reply = message.interactive?.button_reply ?? message.interactive?.list_reply;
        if (message.type === "interactive" && reply) {
          messages.push({ kind: "reply", from, id, replyId: reply.id, title: reply.title });
          continue;
        }
        messages.push({ kind: "other", from, id, type: message.type });
      }
    }
  }
  return messages;
}

import express, { type Express } from "express";
import type { MessageSender } from "./whatsapp/client.js";
import type { WebhookBody } from "./whatsapp/types.js";
import {
  extractMessages,
  isValidSignature,
  verifyWebhookChallenge,
  type IncomingMessage,
} from "./whatsapp/webhook.js";
import { handleMessage } from "./bot/handle-message.js";

export interface AppOptions {
  verifyToken: string;
  appSecret: string;
  sender: MessageSender;
  /** Swappable for tests. */
  onMessage?: (message: IncomingMessage, sender: MessageSender) => Promise<void>;
  logger?: Pick<Console, "info" | "warn" | "error">;
}

/** Meta can deliver the same webhook more than once. Remember recent ids to skip repeats. */
class RecentIds {
  private readonly ids = new Set<string>();
  constructor(private readonly max = 1000) {}

  /** Returns true the first time an id is seen. */
  add(id: string): boolean {
    if (this.ids.has(id)) return false;
    this.ids.add(id);
    if (this.ids.size > this.max) {
      const oldest = this.ids.values().next().value;
      if (oldest !== undefined) this.ids.delete(oldest);
    }
    return true;
  }
}

export function createApp(options: AppOptions): Express {
  const { verifyToken, appSecret, sender, onMessage = handleMessage, logger = console } = options;
  const app = express();
  const seen = new RecentIds();

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Meta calls this once when you save the webhook URL in the dashboard.
  app.get("/webhook", (req, res) => {
    const challenge = verifyWebhookChallenge(req.query, verifyToken);
    if (challenge === null) {
      logger.warn("Webhook verification failed: check WHATSAPP_VERIFY_TOKEN");
      res.sendStatus(403);
      return;
    }
    res.status(200).type("text/plain").send(challenge);
  });

  // Every incoming message (and delivery status) arrives here.
  // The raw body is needed to check Meta's signature, so JSON is parsed by hand.
  app.post("/webhook", express.raw({ type: "*/*", limit: "1mb" }), (req, res) => {
    const rawBody: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!isValidSignature(rawBody, req.get("x-hub-signature-256"), appSecret)) {
      logger.warn("Rejected webhook with a bad signature: check WHATSAPP_APP_SECRET");
      res.sendStatus(401);
      return;
    }

    let body: WebhookBody;
    try {
      body = JSON.parse(rawBody.toString("utf8")) as WebhookBody;
    } catch {
      res.sendStatus(400);
      return;
    }

    // Answer Meta straight away, then reply to students in the background.
    res.sendStatus(200);

    for (const message of extractMessages(body)) {
      if (!seen.add(message.id)) continue;
      logger.info(`Message ${message.id} from ${maskNumber(message.from)} (${message.kind})`);
      onMessage(message, sender).catch((error: unknown) => {
        logger.error(`Failed to handle message ${message.id}:`, error);
      });
    }
  });

  return app;
}

/** Keeps phone numbers out of logs: 919876543210 -> 91******3210 */
export function maskNumber(number: string): string {
  if (number.length <= 6) return "***";
  return `${number.slice(0, 2)}${"*".repeat(number.length - 6)}${number.slice(-4)}`;
}

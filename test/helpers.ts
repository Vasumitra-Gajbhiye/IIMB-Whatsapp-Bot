import { createHmac } from "node:crypto";
import type { MessageSender, ButtonsMessage } from "../src/whatsapp/client.js";
import type { ContactCard, WebhookBody, WebhookMessage } from "../src/whatsapp/types.js";

export type SentMessage =
  | { type: "text"; to: string; body: string }
  | { type: "buttons"; to: string; message: ButtonsMessage }
  | { type: "contacts"; to: string; contacts: ContactCard[] };

/** Records what the bot would have sent instead of calling WhatsApp. */
export class FakeSender implements MessageSender {
  readonly sent: SentMessage[] = [];
  async sendText(to: string, body: string) {
    this.sent.push({ type: "text", to, body });
  }
  async sendButtons(to: string, message: ButtonsMessage) {
    this.sent.push({ type: "buttons", to, message });
  }
  async sendContacts(to: string, contacts: ContactCard[]) {
    this.sent.push({ type: "contacts", to, contacts });
  }
}

export function webhookBody(messages: WebhookMessage[], statuses: unknown[] = []): WebhookBody {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "WABA_ID",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550000000", phone_number_id: "PHONE_ID" },
              messages,
              statuses,
            },
          },
        ],
      },
    ],
  };
}

export function textMessage(text: string, id = "wamid.text", from = "919999999999"): WebhookMessage {
  return { from, id, timestamp: "1765450000", type: "text", text: { body: text } };
}

export function buttonTap(buttonId: string, id = "wamid.button", from = "919999999999"): WebhookMessage {
  return {
    from,
    id,
    timestamp: "1765450000",
    type: "interactive",
    interactive: { type: "button_reply", button_reply: { id: buttonId, title: "Emergency contacts" } },
  };
}

export function sign(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

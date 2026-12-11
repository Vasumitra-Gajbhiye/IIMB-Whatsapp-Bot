import type {
  ButtonsPayload,
  ContactCard,
  ContactsPayload,
  OutgoingPayload,
  ReplyButton,
  TextPayload,
} from "./types.js";

export const LIMITS = {
  textBody: 4096,
  buttonBody: 1024,
  buttonHeader: 60,
  buttonFooter: 60,
  buttonTitle: 20,
  buttonId: 256,
  maxButtons: 3,
} as const;

export class WhatsAppApiError extends Error {
  constructor(
    readonly status: number,
    readonly responseBody: string,
  ) {
    super(`WhatsApp API request failed with ${status}: ${responseBody}`);
    this.name = "WhatsAppApiError";
  }
}

export interface WhatsAppClientOptions {
  accessToken: string;
  phoneNumberId: string;
  graphApiVersion: string;
}

/** Anything that can send messages. The bot depends on this, so tests can pass a fake. */
export interface MessageSender {
  sendText(to: string, body: string): Promise<void>;
  sendButtons(to: string, message: ButtonsMessage): Promise<void>;
  sendContacts(to: string, contacts: ContactCard[]): Promise<void>;
}

export interface ButtonsMessage {
  body: string;
  header?: string;
  footer?: string;
  buttons: ReplyButton[];
}

export function textPayload(to: string, body: string): TextPayload {
  if (body.length > LIMITS.textBody) {
    throw new Error(`Text body is ${body.length} characters, the limit is ${LIMITS.textBody}`);
  }
  return { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { body } };
}

export function buttonsPayload(to: string, message: ButtonsMessage): ButtonsPayload {
  const { body, header, footer, buttons } = message;
  if (buttons.length < 1 || buttons.length > LIMITS.maxButtons) {
    throw new Error(`A buttons message needs 1 to ${LIMITS.maxButtons} buttons, got ${buttons.length}`);
  }
  if (body.length > LIMITS.buttonBody) throw new Error(`Button body is over ${LIMITS.buttonBody} characters`);
  if (header && header.length > LIMITS.buttonHeader) throw new Error(`Header is over ${LIMITS.buttonHeader} characters`);
  if (footer && footer.length > LIMITS.buttonFooter) throw new Error(`Footer is over ${LIMITS.buttonFooter} characters`);
  const titles = new Set<string>();
  for (const button of buttons) {
    if (button.title.length > LIMITS.buttonTitle) {
      throw new Error(`Button title "${button.title}" is over ${LIMITS.buttonTitle} characters`);
    }
    if (button.id.length > LIMITS.buttonId) throw new Error(`Button id "${button.id}" is too long`);
    if (titles.has(button.title)) throw new Error(`Button titles must be unique, "${button.title}" repeats`);
    titles.add(button.title);
  }

  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "interactive",
    interactive: {
      type: "button",
      ...(header ? { header: { type: "text" as const, text: header } } : {}),
      body: { text: body },
      ...(footer ? { footer: { text: footer } } : {}),
      action: { buttons: buttons.map((reply) => ({ type: "reply" as const, reply })) },
    },
  };
}

export function contactsPayload(to: string, contacts: ContactCard[]): ContactsPayload {
  if (contacts.length === 0) throw new Error("A contacts message needs at least one contact");
  return { messaging_product: "whatsapp", recipient_type: "individual", to, type: "contacts", contacts };
}

export class WhatsAppClient implements MessageSender {
  private readonly url: string;

  constructor(
    private readonly options: WhatsAppClientOptions,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.url = `https://graph.facebook.com/${options.graphApiVersion}/${options.phoneNumberId}/messages`;
  }

  async sendText(to: string, body: string): Promise<void> {
    await this.send(textPayload(to, body));
  }

  async sendButtons(to: string, message: ButtonsMessage): Promise<void> {
    await this.send(buttonsPayload(to, message));
  }

  async sendContacts(to: string, contacts: ContactCard[]): Promise<void> {
    await this.send(contactsPayload(to, contacts));
  }

  async send(payload: OutgoingPayload): Promise<void> {
    const response = await this.fetchFn(this.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.options.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new WhatsAppApiError(response.status, await response.text());
    }
  }
}

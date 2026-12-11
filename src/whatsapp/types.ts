// Outgoing message payloads for POST /{phone-number-id}/messages
// Docs: https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages

export interface ReplyButton {
  id: string;
  /** Max 20 characters, must be unique within the message. */
  title: string;
}

export interface ContactCard {
  name: { formatted_name: string; first_name?: string; last_name?: string };
  phones?: { phone: string; type?: string; wa_id?: string }[];
  org?: { company?: string; department?: string; title?: string };
  emails?: { email: string; type?: string }[];
}

interface BasePayload {
  messaging_product: "whatsapp";
  recipient_type: "individual";
  to: string;
}

export interface TextPayload extends BasePayload {
  type: "text";
  text: { body: string; preview_url?: boolean };
}

export interface ButtonsPayload extends BasePayload {
  type: "interactive";
  interactive: {
    type: "button";
    header?: { type: "text"; text: string };
    body: { text: string };
    footer?: { text: string };
    action: { buttons: { type: "reply"; reply: ReplyButton }[] };
  };
}

export interface ContactsPayload extends BasePayload {
  type: "contacts";
  contacts: ContactCard[];
}

export type OutgoingPayload = TextPayload | ButtonsPayload | ContactsPayload;

// Incoming webhook payloads (only the parts this bot reads)
// Docs: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/interactive

export interface WebhookMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: { body: string };
  interactive?: {
    type: "button_reply" | "list_reply" | string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string; description?: string };
  };
}

export interface WebhookBody {
  object?: string;
  entry?: {
    id: string;
    changes?: {
      field: string;
      value: {
        messaging_product?: string;
        metadata?: { display_phone_number: string; phone_number_id: string };
        contacts?: { profile?: { name?: string }; wa_id: string }[];
        messages?: WebhookMessage[];
        statuses?: unknown[];
      };
    }[];
  }[];
}

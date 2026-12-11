import type { MessageSender } from "../whatsapp/client.js";
import type { IncomingMessage } from "../whatsapp/webhook.js";
import { BUTTON_IDS, emergencyContactCards, emergencyContactsText, mainMenu } from "./messages.js";

/** Typing any of these words skips the menu and sends the contacts straight away. */
const EMERGENCY_KEYWORDS = new Set(["emergency", "emergency contacts", "sos", "contacts"]);

export async function handleMessage(message: IncomingMessage, sender: MessageSender): Promise<void> {
  if (wantsEmergencyContacts(message)) {
    await sendEmergencyContacts(message.from, sender);
    return;
  }
  // Anything else ("hi", a sticker, a photo) gets the main menu.
  await sender.sendButtons(message.from, mainMenu());
}

function wantsEmergencyContacts(message: IncomingMessage): boolean {
  if (message.kind === "reply") return message.replyId === BUTTON_IDS.emergencyContacts;
  if (message.kind === "text") return EMERGENCY_KEYWORDS.has(normalise(message.text));
  return false;
}

async function sendEmergencyContacts(to: string, sender: MessageSender): Promise<void> {
  // Text first so the numbers show even if contact cards fail to render, then the cards to save.
  await sender.sendText(to, emergencyContactsText());
  await sender.sendContacts(to, emergencyContactCards());
}

function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ");
}

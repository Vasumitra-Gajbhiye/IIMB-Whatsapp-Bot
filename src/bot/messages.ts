import {
  CONTACTS_ARE_PLACEHOLDERS,
  EMERGENCY_CONTACTS,
  type EmergencyContact,
} from "../data/emergency-contacts.js";
import type { ButtonsMessage } from "../whatsapp/client.js";
import type { ContactCard } from "../whatsapp/types.js";

/** Ids of the buttons the bot sends. A tap comes back to us with this id. */
export const BUTTON_IDS = {
  emergencyContacts: "EMERGENCY_CONTACTS",
} as const;

export function mainMenu(): ButtonsMessage {
  return {
    header: "IIMB Campus Bot",
    body: "Hi! Tap a button below.\n\nIn an emergency, tap *Emergency contacts* to get every number you need.",
    footer: CONTACTS_ARE_PLACEHOLDERS ? "Dev build: numbers are placeholders" : undefined,
    buttons: [{ id: BUTTON_IDS.emergencyContacts, title: "Emergency contacts" }],
  };
}

/** "+910000000001" -> "+91 00000 00001" for Indian numbers, unchanged otherwise. */
export function formatPhone(phone: string): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return match ? `+91 ${match[1]} ${match[2]}` : phone;
}

export function emergencyContactsText(contacts: EmergencyContact[] = EMERGENCY_CONTACTS): string {
  const lines = contacts.map((c) => `${c.emoji} *${c.name}* (${c.hours})\n${formatPhone(c.phone)}`);
  const warning = CONTACTS_ARE_PLACEHOLDERS
    ? "\n\n_These are placeholder numbers for testing, not real contacts yet._"
    : "";
  return `🚨 *Emergency contacts*\n\nTap a number to call.\n\n${lines.join("\n\n")}${warning}`;
}

export function emergencyContactCards(contacts: EmergencyContact[] = EMERGENCY_CONTACTS): ContactCard[] {
  return contacts.map((c) => ({
    name: { formatted_name: `IIMB ${c.name}`, first_name: `IIMB ${c.name}` },
    phones: [{ phone: c.phone, type: "WORK" }],
    org: { company: "IIM Bangalore" },
  }));
}

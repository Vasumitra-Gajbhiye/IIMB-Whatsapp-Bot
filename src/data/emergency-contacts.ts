/**
 * DUMMY DATA for V1. These numbers are placeholders, not real campus contacts.
 * Replace them with verified numbers before anyone relies on the bot.
 */
export const CONTACTS_ARE_PLACEHOLDERS = true;

export interface EmergencyContact {
  id: string;
  name: string;
  /** Shown next to the name, e.g. "24x7". */
  hours: string;
  /** E.164 format, e.g. +919876543210 */
  phone: string;
  emoji: string;
}

export const EMERGENCY_CONTACTS: EmergencyContact[] = [
  { id: "security", name: "Campus Security", hours: "24x7", phone: "+910000000001", emoji: "🛡️" },
  { id: "medical", name: "Medical Room", hours: "24x7", phone: "+910000000002", emoji: "🏥" },
  { id: "ambulance", name: "Ambulance", hours: "24x7", phone: "+910000000003", emoji: "🚑" },
  { id: "warden", name: "Hostel Warden", hours: "24x7", phone: "+910000000004", emoji: "🏠" },
  { id: "counsellor", name: "Student Counsellor", hours: "9am to 6pm", phone: "+910000000005", emoji: "💬" },
  { id: "ug-office", name: "UG Office", hours: "9am to 5:30pm, weekdays", phone: "+910000000006", emoji: "🏫" },
];

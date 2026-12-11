import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleMessage } from "../src/bot/handle-message.js";
import { BUTTON_IDS, emergencyContactCards, emergencyContactsText, formatPhone, mainMenu } from "../src/bot/messages.js";
import { buttonsPayload, contactsPayload, textPayload } from "../src/whatsapp/client.js";
import { EMERGENCY_CONTACTS } from "../src/data/emergency-contacts.js";
import { FakeSender } from "./helpers.js";

const FROM = "919999999999";

describe("handleMessage", () => {
  it("answers a greeting with the main menu", async () => {
    const sender = new FakeSender();
    await handleMessage({ kind: "text", from: FROM, id: "1", text: "Hi" }, sender);

    assert.equal(sender.sent.length, 1);
    const [sent] = sender.sent;
    assert.equal(sent?.type, "buttons");
    assert.equal(sent?.to, FROM);
    if (sent?.type === "buttons") {
      assert.deepEqual(sent.message.buttons, [{ id: BUTTON_IDS.emergencyContacts, title: "Emergency contacts" }]);
    }
  });

  it("sends the contact list and contact cards when the button is tapped", async () => {
    const sender = new FakeSender();
    await handleMessage(
      { kind: "reply", from: FROM, id: "2", replyId: BUTTON_IDS.emergencyContacts, title: "Emergency contacts" },
      sender,
    );

    assert.deepEqual(
      sender.sent.map((m) => m.type),
      ["text", "contacts"],
    );
    const [text, cards] = sender.sent;
    if (text?.type === "text") {
      for (const contact of EMERGENCY_CONTACTS) assert.ok(text.body.includes(contact.name));
    }
    if (cards?.type === "contacts") assert.equal(cards.contacts.length, EMERGENCY_CONTACTS.length);
  });

  it("skips the menu when someone types an emergency keyword", async () => {
    for (const text of ["SOS", "emergency", " Emergency contacts! ", "contacts"]) {
      const sender = new FakeSender();
      await handleMessage({ kind: "text", from: FROM, id: text, text }, sender);
      assert.deepEqual(
        sender.sent.map((m) => m.type),
        ["text", "contacts"],
        `"${text}" should send the contacts`,
      );
    }
  });

  it("answers unknown buttons and other message types with the menu", async () => {
    for (const message of [
      { kind: "reply" as const, from: FROM, id: "3", replyId: "UNKNOWN", title: "?" },
      { kind: "other" as const, from: FROM, id: "4", type: "sticker" },
    ]) {
      const sender = new FakeSender();
      await handleMessage(message, sender);
      assert.deepEqual(
        sender.sent.map((m) => m.type),
        ["buttons"],
      );
    }
  });
});

describe("bot messages", () => {
  it("fit within WhatsApp's limits", () => {
    assert.doesNotThrow(() => buttonsPayload(FROM, mainMenu()));
    assert.doesNotThrow(() => textPayload(FROM, emergencyContactsText()));
    assert.doesNotThrow(() => contactsPayload(FROM, emergencyContactCards()));
  });

  it("flags placeholder numbers in the contact list", () => {
    assert.match(emergencyContactsText(), /placeholder numbers/);
  });

  it("formats Indian numbers for reading", () => {
    assert.equal(formatPhone("+919876543210"), "+91 98765 43210");
    assert.equal(formatPhone("+15551234567"), "+15551234567");
  });
});

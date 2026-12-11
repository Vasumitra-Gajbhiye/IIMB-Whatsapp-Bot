import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractMessages, isValidSignature, verifyWebhookChallenge } from "../src/whatsapp/webhook.js";
import { buttonTap, sign, textMessage, webhookBody } from "./helpers.js";

describe("isValidSignature", () => {
  const secret = "app-secret";
  const body = Buffer.from('{"hello":"world"}');

  it("accepts a correct signature", () => {
    assert.equal(isValidSignature(body, sign(body.toString(), secret), secret), true);
  });

  it("rejects a wrong secret, a missing header and a malformed header", () => {
    assert.equal(isValidSignature(body, sign(body.toString(), "other"), secret), false);
    assert.equal(isValidSignature(body, undefined, secret), false);
    assert.equal(isValidSignature(body, "sha256=abc", secret), false);
    assert.equal(isValidSignature(body, "nonsense", secret), false);
  });
});

describe("verifyWebhookChallenge", () => {
  it("returns the challenge when the token matches", () => {
    const query = { "hub.mode": "subscribe", "hub.verify_token": "tok", "hub.challenge": "123" };
    assert.equal(verifyWebhookChallenge(query, "tok"), "123");
  });

  it("returns null when the token or mode is wrong", () => {
    assert.equal(
      verifyWebhookChallenge({ "hub.mode": "subscribe", "hub.verify_token": "bad", "hub.challenge": "1" }, "tok"),
      null,
    );
    assert.equal(
      verifyWebhookChallenge({ "hub.mode": "unsubscribe", "hub.verify_token": "tok", "hub.challenge": "1" }, "tok"),
      null,
    );
  });
});

describe("extractMessages", () => {
  it("reads text messages", () => {
    assert.deepEqual(extractMessages(webhookBody([textMessage("hi", "m1", "911")])), [
      { kind: "text", from: "911", id: "m1", text: "hi" },
    ]);
  });

  it("reads button and list replies", () => {
    const list = {
      from: "911",
      id: "m3",
      timestamp: "1",
      type: "interactive",
      interactive: { type: "list_reply", list_reply: { id: "ROW", title: "Row" } },
    };
    assert.deepEqual(extractMessages(webhookBody([buttonTap("BTN", "m2", "911"), list])), [
      { kind: "reply", from: "911", id: "m2", replyId: "BTN", title: "Emergency contacts" },
      { kind: "reply", from: "911", id: "m3", replyId: "ROW", title: "Row" },
    ]);
  });

  it("marks other message types as other", () => {
    const image = { from: "911", id: "m4", timestamp: "1", type: "image" };
    assert.deepEqual(extractMessages(webhookBody([image])), [{ kind: "other", from: "911", id: "m4", type: "image" }]);
  });

  it("ignores delivery statuses and non-WhatsApp payloads", () => {
    assert.deepEqual(extractMessages(webhookBody([], [{ status: "delivered" }])), []);
    assert.deepEqual(extractMessages({ object: "page" }), []);
  });
});

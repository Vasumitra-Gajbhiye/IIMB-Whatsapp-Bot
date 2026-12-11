import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { createApp, maskNumber } from "../src/app.js";
import type { IncomingMessage } from "../src/whatsapp/webhook.js";
import { FakeSender, sign, textMessage, webhookBody } from "./helpers.js";

const SECRET = "app-secret";
const silent = { info() {}, warn() {}, error() {} };

describe("HTTP app", () => {
  const received: IncomingMessage[] = [];
  let server: Server;
  let base: string;

  before(async () => {
    const app = createApp({
      verifyToken: "verify-me",
      appSecret: SECRET,
      sender: new FakeSender(),
      onMessage: async (message) => {
        received.push(message);
      },
      logger: silent,
    });
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => {
    server.close();
  });

  async function post(body: string, signature?: string) {
    return fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(signature ? { "X-Hub-Signature-256": signature } : {}) },
      body,
    });
  }

  it("answers health checks", async () => {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 200);
  });

  it("echoes the challenge for the right verify token", async () => {
    const ok = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42`);
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), "42");

    const bad = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42`);
    assert.equal(bad.status, 403);
  });

  it("rejects posts without a valid signature", async () => {
    const body = JSON.stringify(webhookBody([textMessage("hi")]));
    assert.equal((await post(body)).status, 401);
    assert.equal((await post(body, sign(body, "wrong"))).status, 401);
  });

  it("handles signed messages once, even if Meta sends them twice", async () => {
    received.length = 0;
    const body = JSON.stringify(webhookBody([textMessage("hi", "wamid.dup")]));
    assert.equal((await post(body, sign(body, SECRET))).status, 200);
    assert.equal((await post(body, sign(body, SECRET))).status, 200);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(
      received.map((m) => m.id),
      ["wamid.dup"],
    );
  });

  it("returns 400 for a signed body that is not JSON", async () => {
    assert.equal((await post("not json", sign("not json", SECRET))).status, 400);
  });
});

describe("maskNumber", () => {
  it("hides the middle of a phone number", () => {
    assert.equal(maskNumber("919876543210"), "91******3210");
    assert.equal(maskNumber("123"), "***");
  });
});

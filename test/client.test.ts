import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buttonsPayload, WhatsAppApiError, WhatsAppClient } from "../src/whatsapp/client.js";

function fakeFetch(status = 200, responseBody = '{"messages":[{"id":"wamid.x"}]}') {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(responseBody, { status });
  }) as typeof fetch;
  return { fn, calls };
}

const options = { accessToken: "TOKEN", phoneNumberId: "PHONE_ID", graphApiVersion: "v26.0" };

describe("WhatsAppClient", () => {
  it("posts to the messages endpoint with the bearer token", async () => {
    const { fn, calls } = fakeFetch();
    await new WhatsAppClient(options, fn).sendText("919999999999", "hello");

    assert.equal(calls.length, 1);
    const call = calls[0]!;
    assert.equal(call.url, "https://graph.facebook.com/v26.0/PHONE_ID/messages");
    assert.equal(call.init.method, "POST");
    const headers = call.init.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer TOKEN");
    assert.deepEqual(JSON.parse(call.init.body as string), {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "919999999999",
      type: "text",
      text: { body: "hello" },
    });
  });

  it("throws WhatsAppApiError with the response when the API fails", async () => {
    const { fn } = fakeFetch(400, '{"error":{"message":"bad"}}');
    await assert.rejects(new WhatsAppClient(options, fn).sendText("91", "hi"), (error: unknown) => {
      assert.ok(error instanceof WhatsAppApiError);
      assert.equal(error.status, 400);
      assert.match(error.responseBody, /bad/);
      return true;
    });
  });
});

describe("buttonsPayload", () => {
  it("builds an interactive button message", () => {
    const payload = buttonsPayload("91", { body: "Pick one", footer: "f", buttons: [{ id: "A", title: "Alpha" }] });
    assert.deepEqual(payload.interactive.action.buttons, [{ type: "reply", reply: { id: "A", title: "Alpha" } }]);
    assert.deepEqual(payload.interactive.footer, { text: "f" });
    assert.equal(payload.interactive.header, undefined);
  });

  it("enforces WhatsApp's limits", () => {
    const four = ["A", "B", "C", "D"].map((id) => ({ id, title: id }));
    assert.throws(() => buttonsPayload("91", { body: "x", buttons: four }), /1 to 3 buttons/);
    assert.throws(() => buttonsPayload("91", { body: "x", buttons: [] }), /1 to 3 buttons/);
    assert.throws(
      () => buttonsPayload("91", { body: "x", buttons: [{ id: "A", title: "This title is far too long" }] }),
      /over 20 characters/,
    );
    assert.throws(
      () =>
        buttonsPayload("91", {
          body: "x",
          buttons: [
            { id: "A", title: "Same" },
            { id: "B", title: "Same" },
          ],
        }),
      /unique/,
    );
  });
});

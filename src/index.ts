import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { WhatsAppClient } from "./whatsapp/client.js";

const config = loadConfig();

const sender = new WhatsAppClient({
  accessToken: config.accessToken,
  phoneNumberId: config.phoneNumberId,
  graphApiVersion: config.graphApiVersion,
});

const app = createApp({
  verifyToken: config.verifyToken,
  appSecret: config.appSecret,
  sender,
});

app.listen(config.port, () => {
  console.info(`IIMB WhatsApp bot listening on port ${config.port} (webhook: /webhook)`);
});

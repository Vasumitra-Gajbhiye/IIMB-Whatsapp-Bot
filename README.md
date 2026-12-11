# IIMB WhatsApp Bot

A WhatsApp bot for IIM Bangalore students, built on the official WhatsApp Cloud API.

**V1:** message the bot, tap **Emergency contacts**, and it replies with every emergency number as a list you can tap to call, plus contact cards you can save. Typing `sos`, `emergency` or `contacts` skips the button.

> The numbers in V1 are **placeholders** (`+91 00000 0000x`). Replace them with verified numbers in `src/data/emergency-contacts.ts` before anyone relies on the bot.

## How it works

```
Student's WhatsApp ──> Meta ──POST /webhook──> this server ──> Graph API /messages ──> Student
```

- `GET /webhook` answers Meta's one-time verification check.
- `POST /webhook` checks Meta's `X-Hub-Signature-256` signature, replies `200` straight away, then handles each message.
- `GET /health` is for uptime checks (Coolify, Docker).

| Path | What it does |
| --- | --- |
| `src/index.ts` | Reads config and starts the server |
| `src/app.ts` | Express routes, signature check, duplicate filtering |
| `src/config.ts` | Loads and validates environment variables |
| `src/whatsapp/` | Cloud API client, webhook parsing, payload types |
| `src/bot/` | What the bot says and how it decides |
| `src/data/emergency-contacts.ts` | The contact list (placeholders for now) |
| `test/` | Tests (Node's built-in test runner) |

## Run it in Meta's dev mode (test number)

You need Node 22.9 or newer.

### 1. Get your values from the Meta App Dashboard

In your app on [developers.facebook.com](https://developers.facebook.com/apps):

1. **WhatsApp > API Setup**
   - Copy the **Phone number ID** of the test number.
   - Generate an **access token**. The temporary one expires quickly; for longer testing, create a system user token in Business Settings.
   - Under **To**, add your own WhatsApp number and confirm it with the code Meta sends. The test number can only message numbers on this list.
2. **App settings > Basic**: copy the **App secret**.
3. Make up any random string to use as the **verify token**.

### 2. Configure and start the server

```bash
npm install
cp .env.example .env   # then fill in the four WHATSAPP_ values
npm run dev
```

### 3. Give Meta a public URL

Meta needs an HTTPS URL that reaches your machine. Either tunnel your local server:

```bash
cloudflared tunnel --url http://localhost:3000
# or: ngrok http 3000
```

or deploy it (see below) and use that domain.

### 4. Connect the webhook

In **WhatsApp > Configuration**:

1. **Callback URL**: `https://<your-public-url>/webhook`
2. **Verify token**: the same string as `WHATSAPP_VERIFY_TOKEN`
3. Click **Verify and save**.
4. Under **Webhook fields**, subscribe to **messages**.

### 5. Try it

Send `hi` to the test number from your phone. You should get the menu with an **Emergency contacts** button.

If nothing comes back, check the server logs:

- `Rejected webhook with a bad signature`: `WHATSAPP_APP_SECRET` is wrong.
- `WhatsApp API request failed with 401`: the access token expired or is wrong.
- `WhatsApp API request failed with 400` mentioning the recipient: your number isn't on the test number's **To** list.

## Deploy on Coolify

1. Create a new resource from this repo and pick the **Dockerfile** build pack.
2. Set the environment variables from `.env.example` in Coolify (not in the repo).
3. Expose port `3000`. The image has a health check on `/health`.
4. Use `https://<your-domain>/webhook` as the callback URL in step 4 above.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start with auto-reload, reading `.env` |
| `npm test` | Run the tests |
| `npm run typecheck` | Type-check source and tests |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled server |

## Updating the contacts

Edit `src/data/emergency-contacts.ts`. Phone numbers go in E.164 format (`+919876543210`). Once every number is verified, set `CONTACTS_ARE_PLACEHOLDERS` to `false` to remove the placeholder warnings.

## Planned

- Room cleaning booking, with a portal for the cleaning staff
- Mess menu, shared by students
- Mess meal ratings, asked when a student messages the bot

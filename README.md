# NOVA AI — starter project

A lightweight bilingual (English/Arabic) AI image website starter with:
- Responsive UI
- Email/password sign-up and sign-in
- Server-side password hashing and sessions
- Starter credits and saved generation history
- Demo mode when no image API key is configured
- Optional OpenAI image-generation API connection through a server-side environment variable
- Premium and rewarded-ad areas clearly marked as not configured

## 1. Run it on your computer

Install Node.js 18 or newer. Open a terminal in this folder and run:

```bash
npm install
```

Copy `.env.example` to `.env`, then set a long random `SESSION_SECRET`. Leave `OPENAI_API_KEY` blank for demo mode.

```bash
npm start
```

Open `http://localhost:3000`.

## 2. Demo mode vs real image generation

Without `OPENAI_API_KEY`, the app runs in demo mode. It stores the prompt and uses a demo preview card; it does NOT generate an actual image.

To enable real image generation, an adult account owner should review the image provider's current terms, pricing, safety requirements and account eligibility, then place the API key in the server-side `.env` file:

```env
OPENAI_API_KEY=your_key_here
OPENAI_IMAGE_MODEL=gpt-image-1
```

Never put API keys in `public/app.js`, HTML, or any browser code. Never commit `.env` to source control. API usage may incur charges.

## 3. What is intentionally not live yet

- **Rewarded ads:** The `/api/reward` endpoint refuses to grant credits. Connect an ad provider that supports rewarded web placements, then verify its signed/server-side reward callback before adding credits. Do not trust a browser-only “ad watched” button.
- **Premium payments:** No payment provider is connected, and the Premium button is disabled. A real integration needs server-side checkout creation, verified payment webhooks, subscription state, cancellation handling and legal review.
- **Production database:** This starter uses a local JSON file for simplicity. Before public deployment, replace it with a managed database and add rate limiting, CSRF protection, email verification, password reset, account deletion, moderation, backups and monitoring.
- **Sessions:** The default Express memory session store is for local development only. Use a persistent production session store and HTTPS in deployment.

Any account, billing, ad payout or API provider setup that requires an adult account holder or payment method should be handled by a parent/guardian. Do not bypass provider age or eligibility rules.

## 4. Deploying

Deploy the Node app to a Node.js host that supports environment variables and persistent storage (or migrate the JSON store to a database first). Configure:
- `NODE_ENV=production`
- `SESSION_SECRET` with a strong random value
- `OPENAI_API_KEY` only if real image generation is enabled

Use HTTPS. Do not use a static-only host such as GitHub Pages for this full-stack version because authentication and generation routes run on the server.

## Project structure

```text
nova-ai/
  server.js
  package.json
  .env.example
  public/
    index.html
    style.css
    app.js
  data/              # created automatically; contains local user data
```

This is a working starter/MVP, not a production-audited service. Review and harden it before making it public.

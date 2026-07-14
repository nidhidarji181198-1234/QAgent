# AI QA OS

The AI-powered Quality Engineering platform — requirements to release, orchestrated by
AI you control. Bring your own OpenAI, Claude, Gemini, Grok, DeepSeek, Mistral,
OpenRouter, Ollama, or LM Studio key; this app never bills you for AI usage.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · shadcn/ui primitives ·
Framer Motion · Zustand · TanStack Query · Prisma · PostgreSQL · NextAuth (Auth.js v5)

## Getting Started

1. Copy the environment template and fill in real values:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL` — a PostgreSQL connection string.
   - `AUTH_SECRET` — `openssl rand -base64 32`.
   - `ENCRYPTION_KEY` — `openssl rand -base64 32`. Encrypts customer AI provider API
     keys at rest; without it, provider connections in Settings will fail.

2. Install dependencies and generate the Prisma client:

   ```bash
   npm install
   ```

3. Push the schema to your database and seed a demo workspace:

   ```bash
   npm run db:push
   npm run db:seed
   ```

4. Run the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Architecture

```
src/
  app/
    (auth)/            # login, register
    (dashboard)/        # every QA module, behind the app shell
    api/                # route handlers (auth, AI)
  components/
    ui/                 # shadcn-style primitives (button, card, dialog, ...)
    layout/              # sidebar, topbar, AI assistant panel, command palette
    dashboard/           # the animated QA workflow orbit
    shared/              # cross-feature reusable components
  lib/
    ai/                  # the AI provider abstraction layer (see below)
    auth/                # NextAuth config
    db/                  # Prisma client singleton
    crypto/              # AES-256-GCM encryption for stored API keys
  stores/                # Zustand stores (UI state, AI assistant)
prisma/
  schema.prisma          # full v1 data model
  seed.ts
```

## The AI Provider Layer (BYO-AI)

Every AI-touching feature calls `resolveModuleAI({ orgId, projectId, module })` in
`src/lib/ai/ai-service.ts`. That function looks up which provider/model an org or
project has assigned to a given QA module (`Settings → AI Providers`), decrypts the
stored key, and hands back a live adapter conforming to:

```ts
interface AIProviderAdapter {
  validateApiKey(): Promise<boolean>;
  listModels(): Promise<ModelInfo[]>;
  chat(params): Promise<GenerateResult>;
  stream(params): AsyncGenerator<StreamChunk>;
  generate(params): Promise<GenerateResult>;
  embeddings(params): Promise<EmbeddingResult>;
  vision(params): Promise<GenerateResult>;
}
```

Nine adapters implement this contract today (`src/lib/ai/adapters/`): OpenAI,
Anthropic (Claude), Gemini, Grok, DeepSeek, Mistral, OpenRouter, Ollama, and LM
Studio. The OpenAI-compatible ones (OpenAI, Grok, DeepSeek, Mistral, OpenRouter,
Ollama, LM Studio) share one base class since they speak the same wire format;
Anthropic and Gemini get dedicated adapters because their request/response shapes
differ. Adding a 10th provider means one new adapter file plus one line in
`src/lib/ai/registry.ts` — no other code changes.

No feature may assume a specific provider's capabilities. Every adapter exposes a
`capabilities` flag set (`chat`, `streaming`, `vision`, `embeddings`, `jsonMode`) so
callers can degrade gracefully instead of hardcoding what a given vendor supports.

## Status

This is the v1 scaffold: project structure, database schema, auth, the full AI
provider layer, and the application shell (sidebar, command palette, persistent AI
assistant, animated dashboard) are in place. Module pages beyond the dashboard are
currently placeholders ready to be filled in with real generation flows, wired
through the AI provider layer above.

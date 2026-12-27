# AI Disclosure

This document records the exact AI tooling, runtime models, and third-party packages used to build and run **BriefReady**.

## 1. AI Assistance Used During Development

- **Assistant:** Antigravity (Google DeepMind) — used for architecture design, code generation, test authoring, and documentation drafting across the monorepo.
- **Model:** Gemini Helium (High) (human-readable name selected in the Antigravity workspace).
- **Verification performed:** All generated code was verified locally via `npm run build`, `npm run typecheck`, `vitest` unit/integration tests, and Express API smoke checks.

## 2. AI / Model Usage Inside the Running Application

- **Default runtime mode:** `deterministic_fallback` (no live LLM API calls are made; no external API keys are required or shipped).
- **Built-in extractor identifier:**
  - `provider`: `briefready-local`
  - `model`: `deterministic-rules-v1`
  - `promptTokens` / `completionTokens` / `totalTokens`: `0`
  - `estimatedCostUsd`: `0`
- **Pluggable interface:** `ExtractorProvider` (`packages/analyzer/src/extractionService.ts`) supports plugging in a live LLM provider later; all candidate outputs still pass through the deterministic vague-word lexicon and hard anti-hallucination substring guard (`applyAntiHallucinationGuard`).
- **Response transparency:** Every `ReviewPayload` returned by `extractBriefReview` and `POST /api/extract` includes a `modelUsage` object recording `mode`, `provider`, `model`, `usedFallback`, `fallbackReason`, token counts, estimated cost, and `latencyMs`.

## 3. Third-Party Packages (Exact Installed Versions)

Versions verified directly from `package-lock.json`:

### Runtime Dependencies
| Package | Version | Purpose |
| --- | --- | --- |
| `zod` | `3.25.76` | Strict schema validation for models, API requests, and review payloads |
| `express` | `4.22.3` | Lightweight HTTP server for `@briefready/api` |
| `cors` | `2.8.6` | Cross-origin middleware for local API access |
| `react` | `19.3.1` | Frontend UI library |
| `react-dom` | `19.3.1` | React DOM renderer |
| `lucide-react` | `0.483.0` | Accessible SVG UI icons |

### Build, Styling & Development Dependencies
| Package | Version | Purpose |
| --- | --- | --- |
| `vite` | `6.4.6` | Frontend bundler and dev server with `/api` proxy |
| `@vitejs/plugin-react` | `4.7.0` | React Fast Refresh / JSX transform for Vite |
| `tailwindcss` | `4.3.5` | Utility-first styling with custom high-contrast design tokens |
| `@tailwindcss/vite` | `4.3.5` | Tailwind CSS v4 Vite integration |
| `typescript` | `5.9.3` | Strict static typechecking across all workspaces |
| `vitest` | `3.2.7` | Unit and HTTP integration test runner |
| `tsx` | `4.23.16` | TypeScript execution and watch mode for `@briefready/api` |
| `@types/express` | `4.17.25` | TypeScript definitions for Express |
| `@types/cors` | `2.8.19` | TypeScript definitions for CORS |
| `@types/node` | `22.20.8` | TypeScript definitions for Node.js |
| `@types/react` | `19.3.4` | TypeScript definitions for React |
| `@types/react-dom` | `19.3.0` | TypeScript definitions for React DOM |

### External Services & Data Transfers
- **None.** BriefReady does not call external LLMs, analytics trackers, authentication services, databases, or billing APIs.

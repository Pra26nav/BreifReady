# AI Disclosure

This document records the exact AI tooling, runtime models, local mock scaffolding, and third-party packages used to build and run **BriefReady**.

## 1. AI Assistance Used During Development

- **Assistant:** Antigravity (Google DeepMind) — used for architecture design, UI implementation, test authoring, state/keyboard audits, and documentation drafting across the monorepo.
- **Model:** Gemini Helium (High) (human-readable name selected in the Antigravity workspace).
- **Verification performed:** Verified locally via `npm run build`, `npm run typecheck`, and `vitest` unit/integration tests across `@briefready/analyzer`, `@briefready/api`, and `@briefready/web`.

## 2. AI / Model Usage Inside the Running Application

- **Default runtime mode:** `deterministic_fallback` (no live LLM API calls are made; no external API keys are required or shipped).
- **Built-in extractor identifier:**
  - `provider`: `briefready-local`
  - `model`: `deterministic-rules-v1`
  - `promptTokens` / `completionTokens` / `totalTokens`: `0`
  - `estimatedCostUsd`: `0`
- **Pluggable interface:** `ExtractorProvider` (`packages/analyzer/src/extractionService.ts`) supports plugging in a live LLM provider later; all candidate outputs still pass through the deterministic vague-word lexicon and hard anti-hallucination substring guard (`applyAntiHallucinationGuard`).
- **Response transparency:** Every `ReviewPayload` returned by `extractBriefReview` and `POST /api/extract` includes a `modelUsage` object recording `mode`, `provider`, `model`, `usedFallback`, `fallbackReason`, token counts, estimated cost, and `latencyMs`.

## 3. Auth, Multi-Organization & Onboarding UI Scaffolding (Local Demo State)

All authentication, multi-organization, invitation, settings, and tour features added in `apps/web` are **client-side local mocks** with **zero external auth providers, databases, emails, or billing integrations**:

| Module | File | Scope & Storage |
| --- | --- | --- |
| Full-Screen Auth Gate & Demo User | `apps/web/src/components/AuthGate.tsx`, `apps/web/src/lib/auth.ts` | Centered-card Login / Sign Up gate rendered before sidebar/header/workspace mount when signed out; includes role-lock selector (`Freelancer / Developer` vs `Client / Reviewer`), one-click Demo User Sign-In (`Pranav Sharma`, `USR-PRANAV-046`, `24sharmap_2@rbunagpur.in`, `Acme Studio`, `Owner` role), and simulated local `Google`, `Meta`, and `Microsoft` OAuth buttons persisted in `localStorage` (`briefready.auth.v1`). |
| Collapsible Sidebar & Project Details | `apps/web/src/components/Sidebar.tsx`, `apps/web/src/components/ProjectDetailsPage.tsx`, `apps/web/src/lib/projectsStore.ts` | Collapsible left rail (`240px` ↔ `64px`), `/projects/:projectId` History API route, and typed mock projects store persisted in `localStorage` (`briefready.projects.v1`, `briefready.sidebarCollapsed.v1`). |
| Printable Service Agreement | `apps/web/src/components/ServiceAgreementCard.tsx` | Template-generated draft Freelance Service Agreement & SOW with sample draft values on `Northside Clinic Patient Intake Portal` and `"To be confirmed"` defaults elsewhere. Not legal advice — review with qualified counsel before signing. |
| Auth Modal & Onboarding | `apps/web/src/lib/auth.ts`, `apps/web/src/components/AuthModal.tsx` | Mock Email/Password, Magic Link, Google & GitHub SSO buttons + 1-step Role & Default Preset selector; persisted in `localStorage` (`briefready.auth.v1`, `briefready.defaultPreset.v1`, `briefready.savedBriefs.v1`). |
| Multi-Org State & Custom Lexicon | `apps/web/src/lib/organizations.ts` | Seeded orgs (`Personal (Freelance)`, `Acme Studio`), brief records with `REV 1.x` tracking, `Owner | Reviewer | Viewer` invites, and custom org vague-term scanner; persisted in `localStorage` (`briefready.workspaces.v1`). |
| Breadcrumb Switchers | `apps/web/src/components/BreadcrumbSwitchers.tsx` | Interactive Organization and Project/Brief dropdowns + `BriefReady` → Workspace Hub navigation. |
| Workspace Hub & Empty State | `apps/web/src/components/WorkspaceHub.tsx`, `apps/web/src/components/EmptyOrgState.tsx` | Org brief listing with verified/Missing/Unclear pills, preset badges, timestamps, and 3-action empty-org onboarding view. |
| Create Org & Settings Modals | `apps/web/src/components/CreateOrgModal.tsx`, `apps/web/src/components/WorkspaceSettingsModal.tsx` | 2-step Create Organization modal (badge, default preset, optional invites + Skip) and Workspace Settings (default preset, custom vague terms, team invites). |
| Avatar Menu, Export & Tour | `apps/web/src/components/UserAvatarMenu.tsx`, `apps/web/src/components/ShareExportMenu.tsx`, `apps/web/src/components/FirstBriefTour.tsx` | Role/settings/org/sign-out menu, Markdown/Plain Text/JSON export popover, and dismissible 3-step tooltip tour (`briefready.tourDismissed.v1`). |
| Design Alignment | `apps/web/src/index.css`, `apps/web/src/App.tsx` | Warm parchment (`#F5F4EF`) + forest-green (`#1E3D1C`) editorial workspace styled from the user-provided `BriefReady — Audit Workspace` Stitch screenshot reference (`6683167153550823339`). Remote Stitch HTML was not fetched because `@google/stitch` was unauthenticated. |

## 4. Third-Party Packages (Exact Installed Versions)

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
- **Fonts only:** `apps/web/index.html` requests `Inter`, `JetBrains Mono`, and `Newsreader` from Google Fonts (`fonts.googleapis.com`) with local system fallbacks.
- **No backend external calls:** BriefReady does not call external LLMs, analytics trackers, OAuth providers, databases, or billing APIs.

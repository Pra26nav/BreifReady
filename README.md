# BriefReady

BriefReady turns messy client project requests (emails, Slack messages, meeting notes) into a **grounded, editable brief review**. Every extracted claim carries a verbatim quote with exact UTF-16 character offsets verified against the unmodified input, vague words are flagged deterministically, ungrounded fields default explicitly to **`To be confirmed`**, and client replies can be merged back in without wiping manual edits or shifting prior offsets.

No external APIs, live LLM keys, auth, or billing are required.

---

## Setup

### Prerequisites
- Node.js `>= 20.0.0` (verified on `v22.18.0`)
- npm `>= 10` (uses native npm workspaces; no `pnpm` required)

### Install & Verify
```bash
npm install
npm run build
npm run typecheck
npm test
```

### Run Locally
```bash
# Run Express API (http://localhost:3001) + Vite frontend (http://localhost:5173)
npm run dev:all

# Or run frontend standalone (uses local deterministic @briefready/analyzer fallback)
npm run dev

# Or run API only
npm run dev:api
```

### API Endpoints
- `GET /api/health` — returns service status, engine version, and `extractionMode` (`deterministic_fallback` when `LLM_API_KEY` is unset).
- `GET /api/presets` — returns metadata and sample inputs for `web_app`, `landing_page`, and `design_sprint`.
- `POST /api/extract` — accepts `{ "rawRequest": string, "preset"?: "web_app" | "landing_page" | "design_sprint" }` and returns a Zod-validated `ReviewPayload`.
- `POST /api/reingest` — accepts `{ currentPayload, currentSourceText, replyText, replyNumber, preset? }`, appends the reply cleanly without shifting prior offsets, flips resolved `Unclear`/`Missing` items to `Confirmed`, and emits an `AuditEntry`.
- `POST /api/analyze` — legacy deterministic analyzer endpoint (`{ rawText, preset }`).

---

## Architecture

```text
packages/
  analyzer/   @briefready/analyzer — shared strict Zod schemas, TypeScript types,
              RolePreset configs, vague-word lexicon, substring verifier,
              confidence/ambiguity scoring, deterministic extractor,
              anti-hallucination guard, and client-reply re-ingestion
apps/
  api/        @briefready/api — lightweight Express + TypeScript backend
              exposing /api/health, /api/presets, /api/extract, /api/reingest,
              and /api/analyze
  web/        @briefready/web — React 19 + TypeScript + Vite 6 + Tailwind CSS v4
              accessible split workspace with inline editing, jump-to-span
              highlights, Paste Client Reply drawer, audit log, and exports
```

### Core Data Models (`packages/analyzer/src/schemas.ts`, `reviewSchemas.ts`)
- **`ExtractedItem`**: `id`, `category` (`deliverable | feature | constraint | date | responsibility`), `status` (`Confirmed | Unclear | Missing`), `label`, `quote`, `startOffset`, `endOffset`, `rationale`.
- **`VagueFlag`**: `term`, `quote`, `startOffset`, `endOffset`, `whyRisky`.
- **`BriefDraft`**: `projectTitle`, `summary`, `scopeItems`, `deliverablesChecklist`, `clientQuestions`, `unresolvedFields` (ungrounded fields default strictly to `"To be confirmed"`).
- **`RolePreset`**: `web_app | landing_page | design_sprint` — each defines expected deliverables, required slots, sample inputs, and explicit decision priority weights (`pages`, `features`, `content_owner`, `deadline`, `definition_of_done`).
- **`ReviewPayload`**: separates `confirmedItems`, `unclearItems`, and `missingItems`, plus `missingDecisions`, `vagueFlags`, `prioritizedQuestions`, `guardReport`, `verification`, `briefDraft`, and `modelUsage`.

### Extraction & Verification Pipeline
1. **Deterministic vague-word lexicon pass (`lexicon.ts`)** — unconditionally flags every word-boundary occurrence of `modern`, `simple`, `ASAP`, `clean`, `scalable`, and `user-friendly` (including `user friendly`), preserving original casing and UTF-16 offsets directly against the unmodified string.
2. **Pluggable extractor / deterministic fallback (`extractionService.ts`)** — calls a configured `ExtractorProvider` if provided; otherwise (or if the provider throws) runs `createDeterministicExtractor()` and records exact `modelUsage` metadata (`mode`, `provider`, `model`, `usedFallback`, `fallbackReason`, tokens, cost, latency).
3. **Hard anti-hallucination guard (`applyAntiHallucinationGuard`)** — verifies `rawRequest.slice(startOffset, endOffset) === quote` on every non-`Missing` candidate:
   - Quotes not found verbatim anywhere in `rawRequest` (or matching multiple ambiguous locations when span drifted) are **hard-dropped** so fabricated text never enters the brief.
   - Quotes found verbatim at a unique shifted span are **downgraded to `Unclear`** with the repaired exact offset (or dropped if `onSpanMismatch: 'drop'`).
4. **Canonical missing decisions & preset prioritization** — evaluates `pages`, `features`, `content_owner`, `deadline`, and `definition_of_done` and orders client questions using the active `RolePreset`'s priority weights.
5. **Confidence & ambiguity scoring (`scoring.ts`)** — produces deterministic 0–100 `confidence` and `ambiguity` scores per item plus overall brief scores.
6. **Client-reply re-ingestion (`reingest.ts`)** — appends `\n\n--- Client Reply #N ---\n<reply>` so prior character offsets never shift, flips resolved `Unclear`/`Missing` items to `Confirmed`, keeps vague replies `Unclear`, preserves all manual UI edits, and appends an `AuditEntry`.

---

## Trade-Offs

- **Deterministic rules by default vs. live LLM API**: A deterministic local extractor guarantees reproducibility, zero latency/cost, offline reliability, and easy testing without requiring API keys. The `ExtractorProvider` interface lets a live LLM adapter plug into the exact same guard and schema pipeline later.
- **Append-only combined transcript for client replies**: Appending replies after a labeled separator slightly grows `analyzedText`, but guarantees 100% offset stability for every previously verified quote and lets users jump straight to quotes in both the original request and any follow-up reply.
- **Hard-drop vs. unique-span downgrade**: Fabricated or duplicate ambiguous quotes are dropped completely rather than guessed; only uniquely locatable verbatim quotes with drifted offsets are downgraded to `Unclear` with repaired offsets.
- **Client-side fallback transport**: The web app tries `POST /api/extract` and `POST /api/reingest` first and silently falls back to the identical local `@briefready/analyzer` module so the workspace remains usable even without starting the Express server. The header pill explicitly shows which transport ran (`Express API` vs. `Local deterministic`).
- **Coarse-grained manual-edit preservation**: Manual edit flags are tracked per section (`title`, `summary`, `scopeItems`, `deliverablesChecklist`, `questions`) rather than per cell. This guarantees zero unexpected overwrites during reply merges or preset switches, at the cost of holding back auto-updates to an entire section once a user edits it.

---

## Known Limitations

- **English-only pattern rules**: The deterministic vague-word lexicon and extraction regex rules only match English phrasing and may miss nuanced domain terms or indirect phrasing.
- **No live LLM provider wired yet**: `LLM_API_KEY` is detected in `/api/health`, but no OpenAI/Anthropic/Gemini adapter is bundled; the service intentionally uses `deterministic-rules-v1`.
- **Single-session in-memory state**: Edits, audit logs, and merged replies live in React state and reset on page reload (no database, localStorage persistence, or multi-user collaboration).
- **No auth, billing, or external integrations**: Deliberately out of scope.
- **UTF-16 offsets**: Character offsets are JavaScript UTF-16 code unit indices (`String.prototype.slice`), matching browser `<mark>` slicing and Node.js directly. Callers in other languages (e.g., Python code-point indexing) must account for surrogate pairs when emoji appear.
- **Single highlight layer for `Confirmed`/`Unclear` spans**: The source pane highlights all vague words persistently and highlights one active `Confirmed`/`Unclear` span at a time on jump to keep dense documents readable.

---

## Roadmap

1. **Optional live LLM adapter** implementing `ExtractorProvider` with structured JSON output, token/cost tracking, and automatic fallback to `deterministic-rules-v1` (reusing the existing anti-hallucination guard unchanged).
2. **Row-level edit tracking & undo/redo** so auto-resolved deliverables update individual untouched rows even when another row in the same section was edited.
3. **Browser persistence (`localStorage`) & JSON import/export** for resuming reviews and audit logs across reloads.
4. **Customizable vague-word lexicon** per agency or role preset (with team-specific risk rationales).
5. **Diff view for client replies** highlighting side-by-side status transitions (`Missing → Confirmed`, `Unclear → Confirmed`) per reply turn.
6. **Playwright browser smoke suite** automating keyboard tab navigation, drawer focus traps, scroll-to-span assertions, and zero-console-error checks in CI.

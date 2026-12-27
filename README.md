# BriefReady

BriefReady turns messy client project requests (emails, Slack threads, meeting notes) into a **grounded, editable brief review**. Every extracted claim carries a verbatim quote with exact UTF-16 character offsets verified against the untouched `rawRequest`, vague words are flagged deterministically offline, prompt-injection phrases are neutralized into inert data, unverified claims are quarantined into `rejectedClaims`, and unresolved fields default strictly to **`To be confirmed`**.

Works **100% offline** with zero API keys required (`LIVE_API` ↔ `OFFLINE_RULE_MODE` fallback).

---

## Local Setup (< 2 Minutes)

### Prerequisites
- Node.js `>= 20.0.0` (verified on `v22.18.0`)
- npm `>= 10` (native npm workspaces)

### Commands
```bash
npm install          # install all workspaces (analyzer, api, web)
npm run dev:all      # run API (:3001) + web app (:5173) together
# or run web standalone (auto-falls back to OFFLINE_RULE_MODE):
npm run dev
# verify everything:
npm run build && npm run typecheck && npm test
```

### Key API Endpoints (`apps/api`)
- `GET /api/health` — self-check returning `LIVE_API` (200) or `API_OFFLINE` / `OFFLINE_RULE_MODE` (503 when `API_OFFLINE=true` or `x-simulate-api-off: true`).
- `GET /api/presets` — role presets (`web_app`, `landing_page`, `design_sprint`).
- `GET /api/industry-presets` — industry presets (`web_dev`, `mobile_app`, `data_pipeline`) with tailored required-decisions checklists.
- `POST /api/extract` — sanitizes input, scans vague terms offline, runs quote-verified extraction, emits `rejectedClaims` + `hallucinationsCaught` + `sanitization`, and sets `X-Prompt-Injection-Neutralized` / `X-Hallucinations-Caught` headers.
- `POST /api/reingest` — appends client replies without shifting prior offsets, flips resolved items to `Confirmed`, preserves manual edits, and emits an immutable `AuditEntry`.
- `POST /api/analyze` — deterministic offline analyzer endpoint with sanitization and exact offset verification.

---

## Architecture

```mermaid
flowchart LR
  Raw["Untouched rawRequest"] --> Sanitize["Prompt-Injection Sanitizer\n(prompt_injection_neutralized)"]
  Raw --> Lexicon["Offline Vague-Term Scanner\n(modern, ASAP, quickly, clean, user-friendly)"]
  Sanitize --> Extract["Extractor / Deterministic Fallback\n(LIVE_API <-> OFFLINE_RULE_MODE)"]
  Extract --> Guard["Quote-Verification Guardrail\n(case-sensitive / normalized check)"]
  Raw --> Guard
  Guard -->|verified| Triage["Confirmed / Unclear / Missing"]
  Guard -->|failed| Quarantined["rejectedClaims + hallucinationsCaught"]
  Triage --> Critic["Adversarial Self-Check Critic\n(Disagreements sub-panel)"]
  Triage --> Readiness["Readiness Meter (0-100)\n+ Cost of Ambiguity"]
  Triage --> Diff["Client Reply Loop & Brief Diff\n(v1 vs v2 + Audit Log)"]
```

```text
packages/analyzer/   Zod schemas, offline vague lexicon, prompt-injection sanitizer,
                     quote verifier, anti-hallucination guard, adversarial critic,
                     readiness & Cost of Ambiguity calculator, diff engine,
                     role presets + 3 industry presets (web_dev, mobile_app, data_pipeline)
apps/api/            Express API with API_OFFLINE fallback & self-check headers
apps/web/            React 19 + Vite + Tailwind split workspace, Demo Recipe bar,
                     click-to-highlight pulse anchors, Disagreements sub-panel,
                     Brief Diff (v1 vs v2), Simulate API Off toggle, .md exports
```

---

## User Validation (Interview Quotes Placeholder)

> Replace the placeholders below with real discovery interview quotes before final submission.

- **Participant 1 — [Name / Role, e.g., Freelance Product Designer]**
  - *"Placeholder quote describing how vague client emails cause scope creep or unpaid revisions."*
  - **Takeaway:** `[What validated or changed in BriefReady]`
- **Participant 2 — [Name / Role, e.g., Agency Account Manager]**
  - *"Placeholder quote on verifying claims back to original email lines before sending a SOW."*
  - **Takeaway:** `[What validated or changed in BriefReady]`
- **Participant 3 — [Name / Role, e.g., Independent Full-Stack Developer]**
  - *"Placeholder quote on client reply follow-ups and tracking v1 vs v2 scope drift."*
  - **Takeaway:** `[What validated or changed in BriefReady]`

---

## Honest Limitations

- **Deterministic rule extractor by default**: No external LLM provider is bundled by default; `ExtractorProvider` and `AdversarialCriticProvider` are clean plug-in interfaces with deterministic local fallbacks.
- **English-only lexicon and regex rules**: Indirect phrasing, sarcasm, or non-English requests can bypass deterministic detectors.
- **Client-side workspace state**: Organizations, brief revisions, and audit logs persist in browser memory / `localStorage` rather than a multi-user backend database.
- **Heuristic Cost of Ambiguity ranges**: Hours are explicit `baseHours * presetMultiplier` estimates shown in the **Show math** popover — not contractual quotes or billing rates.
- **UTF-16 offsets**: Character indices match JavaScript `String.prototype.slice`; non-JS consumers must account for surrogate pairs around emoji.

---

## 2-Minute Backup Demo Recording Checklist

Use the **Demo Recipe Fixtures** bar at the top of the workspace so every step runs deterministically offline:

1. **0:00–0:20 — Messy brief (`(a) Messy brief`)**: Click **`(a) Messy brief`** (`"Build a modern website quickly, ASAP, budget TBD."`). Point out vague-term highlights on the left, `Confirmed / Unclear / Missing` triage tags with offsets on the right, and the initial **Readiness Meter** + **Cost of Ambiguity** (`Show math` popover).
2. **0:20–0:45 — Click-to-highlight & Industry Preset**: Click an offset badge to show scroll + pulse animation on the left pane. Switch **Industry** to **`mobile_app`** or **`data_pipeline`** to watch readiness, multiplier, and missing-question ordering update live.
3. **0:45–1:10 — Client reply loop & Brief Diff (`(b) Sample client reply`)**: Click **`(b) Sample client reply`**. Show the **`Brief Diff`** tab (`v1 vs v2`), status flips (`Missing → Confirmed`), readiness delta badge (`before → after`), and frozen audit entry in **`Audit`**.
4. **1:10–1:30 — Security & Anti-Hallucination (`(c)` & `(d)`)**:
   - Click **`(c) Injection payload`** to show instruction overrides neutralized into inert data (`prompt_injection_neutralized`).
   - Click **`(d) Hallucination test`** to show fabricated and case-mismatched quotes quarantined in red under **`rejectedClaims`** and incrementing **`hallucinationsCaught`**.
5. **1:30–1:50 — Adversarial Critic & Offline Mode**: Scroll to the **`Disagreements`** sub-panel inside **`Findings`**. Toggle **`Simulate API Off: ON`** and show the **`OFFLINE_RULE_MODE`** pill continuing to run with zero network calls.
6. **1:50–2:00 — Export**: Open **`Draft Brief & Checklist`** (unresolved slots default to `To be confirmed`) and click **`Copy Markdown`** or **`Download .md`**.

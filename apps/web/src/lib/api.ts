import {
  ReviewPayloadSchema,
  extractBriefReview,
  mergeClientReply,
  type ReingestResult,
  type ReviewPayload,
  type RolePreset,
} from '@briefready/analyzer';

export type TransportMode = 'api' | 'local';

export interface RunExtractionResponse {
  payload: ReviewPayload;
  transport: TransportMode;
}

export interface RunReingestResponse {
  result: ReingestResult;
  transport: TransportMode;
}

/**
 * Calls `POST /api/extract` when the Express API is reachable, and falls back
 * seamlessly to the local deterministic `extractBriefReview` service otherwise.
 */
export async function runExtraction(
  rawRequest: string,
  preset?: RolePreset,
): Promise<RunExtractionResponse> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    const response = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawRequest, preset }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (response.ok) {
      const json: unknown = await response.json();
      const validated = ReviewPayloadSchema.parse(json);
      return { payload: validated, transport: 'api' };
    }
  } catch {
    // Backend unavailable — fall back to local extraction service.
  }

  const localPayload = await extractBriefReview(
    { rawRequest, preset },
    {
      fallbackReason:
        'API unavailable — executed local deterministic fallback extractor (no live LLM API key required).',
    },
  );
  return { payload: localPayload, transport: 'local' };
}

/**
 * Calls `POST /api/reingest` when the Express API is reachable, and falls back
 * cleanly to the local `mergeClientReply` function otherwise.
 */
export async function runReingest(args: {
  currentPayload: ReviewPayload;
  currentSourceText: string;
  replyText: string;
  replyNumber: number;
  preset: RolePreset;
}): Promise<RunReingestResponse> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    const response = await fetch('/api/reingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (response.ok) {
      const json = (await response.json()) as ReingestResult;
      const validatedPayload = ReviewPayloadSchema.parse(json.payload);
      return {
        result: { ...json, payload: validatedPayload },
        transport: 'api',
      };
    }
  } catch {
    // Backend unavailable — fall back to local re-ingestion engine.
  }

  return {
    result: mergeClientReply(args),
    transport: 'local',
  };
}

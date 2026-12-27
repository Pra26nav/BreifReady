import {
  ENGINE_VERSION,
  ReviewPayloadSchema,
  extractBriefReview,
  mergeClientReply,
  type ReingestResult,
  type ReviewPayload,
  type RolePreset,
} from '@briefready/analyzer';

export type TransportMode = 'api' | 'local';
export type ExecutionMode = 'LIVE_API' | 'OFFLINE_RULE_MODE';

export const SIMULATE_API_OFF_STORAGE_KEY = 'briefready.simulateApiOff.v1';
const DEFAULT_TIMEOUT_MS = 3000;

export interface ApiClientOptions {
  simulateApiOff?: boolean;
  timeoutMs?: number;
}

export interface RunExtractionResponse {
  payload: ReviewPayload;
  transport: TransportMode;
  mode: ExecutionMode;
  fallbackReason: string | null;
}

export interface RunReingestResponse {
  result: ReingestResult;
  transport: TransportMode;
  mode: ExecutionMode;
  fallbackReason: string | null;
}

export interface SelfCheckResponse {
  ok: boolean;
  mode: ExecutionMode;
  transport: TransportMode;
  apiOffline: boolean;
  engineVersion: string;
  reason: string | null;
}

export function loadSimulateApiOff(): boolean {
  try {
    return window.localStorage.getItem(SIMULATE_API_OFF_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSimulateApiOff(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(SIMULATE_API_OFF_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(SIMULATE_API_OFF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in private/sandboxed browser sessions.
  }
}

function classifyFailureReason(err: unknown, context: string): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: unknown }).name);
    if (name === 'AbortError' || name === 'TimeoutError') {
      return `API timeout during ${context} — seamlessly fell back to deterministic rule-based analyzer.`;
    }
  }
  const message = err instanceof Error ? err.message : String(err ?? '');
  if (message.includes('API_OFFLINE')) {
    return `API_OFFLINE during ${context} — seamlessly fell back to deterministic rule-based analyzer.`;
  }
  return `Network/API error during ${context} — seamlessly fell back to deterministic rule-based analyzer.`;
}

function isOfflineResponse(
  response: Response,
  body?: Record<string, unknown> | null,
): boolean {
  if (response.headers.get('x-api-offline') === 'true') return true;
  if (response.headers.get('x-briefready-mode') === 'OFFLINE_RULE_MODE') {
    return true;
  }
  if (body && (body.code === 'API_OFFLINE' || body.status === 'API_OFFLINE')) {
    return true;
  }
  if (body && body.mode === 'OFFLINE_RULE_MODE') {
    return true;
  }
  return false;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Self-check against `GET /api/health`. Catches timeouts, network failures,
 * and `API_OFFLINE` states so the UI cleanly switches to `OFFLINE_RULE_MODE`.
 */
export async function runSelfCheck(
  options: ApiClientOptions = {},
): Promise<SelfCheckResponse> {
  if (options.simulateApiOff) {
    return {
      ok: true,
      mode: 'OFFLINE_RULE_MODE',
      transport: 'local',
      apiOffline: true,
      engineVersion: ENGINE_VERSION,
      reason: 'Simulate API Off enabled — running deterministic rule-based analyzer offline.',
    };
  }

  try {
    const response = await fetchWithTimeout(
      '/api/health',
      { method: 'GET' },
      options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    );
    const json = (await response.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    if (!response.ok || isOfflineResponse(response, json)) {
      return {
        ok: true,
        mode: 'OFFLINE_RULE_MODE',
        transport: 'local',
        apiOffline: true,
        engineVersion:
          typeof json?.engineVersion === 'string'
            ? json.engineVersion
            : ENGINE_VERSION,
        reason:
          json?.code === 'API_OFFLINE' || json?.status === 'API_OFFLINE'
            ? 'API_OFFLINE — running deterministic rule-based analyzer.'
            : `Self-check returned HTTP ${response.status} — falling back to deterministic rule-based analyzer.`,
      };
    }

    return {
      ok: true,
      mode: 'LIVE_API',
      transport: 'api',
      apiOffline: false,
      engineVersion:
        typeof json?.engineVersion === 'string'
          ? json.engineVersion
          : ENGINE_VERSION,
      reason: null,
    };
  } catch (err) {
    return {
      ok: true,
      mode: 'OFFLINE_RULE_MODE',
      transport: 'local',
      apiOffline: true,
      engineVersion: ENGINE_VERSION,
      reason: classifyFailureReason(err, 'self-check'),
    };
  }
}

/**
 * Calls `POST /api/extract` when the Express API is reachable, and catches
 * timeouts, network errors, `API_OFFLINE` states, or manual "Simulate API Off"
 * mode to fall back seamlessly to the local deterministic rule-based analyzer.
 */
export async function runExtraction(
  rawRequest: string,
  preset?: RolePreset,
  options: ApiClientOptions = {},
): Promise<RunExtractionResponse> {
  let fallbackReason: string | null = null;

  if (options.simulateApiOff) {
    fallbackReason =
      'Simulate API Off enabled — executed local deterministic rule-based analyzer.';
  } else {
    try {
      const response = await fetchWithTimeout(
        '/api/extract',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawRequest, preset }),
        },
        options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      );

      if (response.ok) {
        const json = (await response.json()) as Record<string, unknown>;
        const validated = ReviewPayloadSchema.parse(json);
        if (isOfflineResponse(response, json)) {
          return {
            payload: validated,
            transport: 'api',
            mode: 'OFFLINE_RULE_MODE',
            fallbackReason:
              'API_OFFLINE — server executed deterministic rule-based fallback.',
          };
        }
        return {
          payload: validated,
          transport: 'api',
          mode: 'LIVE_API',
          fallbackReason: null,
        };
      }

      const errJson = (await response.json().catch(() => null)) as
        | Record<string, unknown>
        | null;
      fallbackReason = isOfflineResponse(response, errJson)
        ? 'API_OFFLINE — seamlessly fell back to deterministic rule-based analyzer.'
        : `API returned HTTP ${response.status} — seamlessly fell back to deterministic rule-based analyzer.`;
    } catch (err) {
      fallbackReason = classifyFailureReason(err, 'extraction');
    }
  }

  const localPayload = await extractBriefReview(
    { rawRequest, preset },
    { fallbackReason: fallbackReason ?? 'API unavailable — offline deterministic fallback.' },
  );
  return {
    payload: localPayload,
    transport: 'local',
    mode: 'OFFLINE_RULE_MODE',
    fallbackReason,
  };
}

/**
 * Calls `POST /api/reingest` when the Express API is reachable, and catches
 * timeouts, network errors, `API_OFFLINE` states, or manual "Simulate API Off"
 * mode to fall back cleanly to the local `mergeClientReply` rule-based engine.
 */
export async function runReingest(
  args: {
    currentPayload: ReviewPayload;
    currentSourceText: string;
    replyText: string;
    replyNumber: number;
    preset: RolePreset;
  },
  options: ApiClientOptions = {},
): Promise<RunReingestResponse> {
  let fallbackReason: string | null = null;

  if (options.simulateApiOff) {
    fallbackReason =
      'Simulate API Off enabled — merged client reply locally with deterministic rules.';
  } else {
    try {
      const response = await fetchWithTimeout(
        '/api/reingest',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(args),
        },
        options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      );

      if (response.ok) {
        const json = (await response.json()) as ReingestResult & Record<string, unknown>;
        const validatedPayload = ReviewPayloadSchema.parse(json.payload);
        if (isOfflineResponse(response, json)) {
          return {
            result: { ...json, payload: validatedPayload },
            transport: 'api',
            mode: 'OFFLINE_RULE_MODE',
            fallbackReason:
              'API_OFFLINE — server merged reply using deterministic rule-based fallback.',
          };
        }
        return {
          result: { ...json, payload: validatedPayload },
          transport: 'api',
          mode: 'LIVE_API',
          fallbackReason: null,
        };
      }

      const errJson = (await response.json().catch(() => null)) as
        | Record<string, unknown>
        | null;
      fallbackReason = isOfflineResponse(response, errJson)
        ? 'API_OFFLINE during re-ingestion — seamlessly fell back to local deterministic rules.'
        : `API returned HTTP ${response.status} during re-ingestion — seamlessly fell back to local deterministic rules.`;
    } catch (err) {
      fallbackReason = classifyFailureReason(err, 're-ingestion');
    }
  }

  return {
    result: mergeClientReply(args),
    transport: 'local',
    mode: 'OFFLINE_RULE_MODE',
    fallbackReason,
  };
}

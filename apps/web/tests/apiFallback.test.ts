import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  runExtraction,
  runReingest,
  runSelfCheck,
} from '../src/lib/api.js';

describe('offline fallback & API_OFFLINE handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns LIVE_API on healthy /api/health self-check', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 'ok',
            mode: 'LIVE_API',
            engineVersion: '0.1.0-deterministic',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    const check = await runSelfCheck();
    expect(check.mode).toBe('LIVE_API');
    expect(check.transport).toBe('api');
    expect(check.apiOffline).toBe(false);
  });

  it('falls back to OFFLINE_RULE_MODE on self-check timeout or API_OFFLINE', async () => {
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw abortErr;
      }),
    );

    const timedOut = await runSelfCheck({ timeoutMs: 25 });
    expect(timedOut.mode).toBe('OFFLINE_RULE_MODE');
    expect(timedOut.transport).toBe('local');
    expect(timedOut.apiOffline).toBe(true);
    expect(timedOut.reason).toMatch(/timeout/i);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: 'API_OFFLINE',
            code: 'API_OFFLINE',
            mode: 'OFFLINE_RULE_MODE',
          }),
          {
            status: 503,
            headers: {
              'Content-Type': 'application/json',
              'X-BriefReady-Mode': 'OFFLINE_RULE_MODE',
              'X-Api-Offline': 'true',
            },
          },
        ),
      ),
    );

    const offline = await runSelfCheck();
    expect(offline.mode).toBe('OFFLINE_RULE_MODE');
    expect(offline.apiOffline).toBe(true);
    expect(offline.reason).toContain('API_OFFLINE');
  });

  it('skips network and executes deterministic analyzer when simulateApiOff is true', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const rawRequest = 'Need a modern, clean dashboard quickly ASAP.';
    const extracted = await runExtraction(rawRequest, 'web_app', {
      simulateApiOff: true,
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(extracted.mode).toBe('OFFLINE_RULE_MODE');
    expect(extracted.transport).toBe('local');
    expect(extracted.payload.verification.allValid).toBe(true);
    expect(extracted.payload.vagueFlags.map((f) => f.term)).toEqual([
      'modern',
      'clean',
      'quickly',
      'ASAP',
    ]);

    const reingested = await runReingest(
      {
        currentPayload: extracted.payload,
        currentSourceText: rawRequest,
        replyText: 'Deadline is 2027-07-15.',
        replyNumber: 1,
        preset: 'web_app',
      },
      { simulateApiOff: true },
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(reingested.mode).toBe('OFFLINE_RULE_MODE');
    expect(reingested.transport).toBe('local');
    expect(reingested.result.payload.verification.allValid).toBe(true);
  });

  it('catches network errors on extraction and re-ingestion and falls back seamlessly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    const rawRequest = 'Build a user-friendly portal by 2027-08-01.';
    const extracted = await runExtraction(rawRequest, 'web_app');
    expect(extracted.mode).toBe('OFFLINE_RULE_MODE');
    expect(extracted.transport).toBe('local');
    expect(extracted.payload.verification.allValid).toBe(true);
    expect(extracted.fallbackReason).toMatch(/network|api/i);

    const reingested = await runReingest({
      currentPayload: extracted.payload,
      currentSourceText: rawRequest,
      replyText: 'Content owner: Alex provides copy.',
      replyNumber: 1,
      preset: 'web_app',
    });
    expect(reingested.mode).toBe('OFFLINE_RULE_MODE');
    expect(reingested.transport).toBe('local');
    expect(reingested.result.payload.verification.allValid).toBe(true);
  });
});

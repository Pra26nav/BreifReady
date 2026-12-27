import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('BriefReady API end-to-end integration', () => {
  const app = createApp();
  let server: ReturnType<typeof app.listen>;
  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('completes health -> extract -> reply #1 -> reply #2 with zero broken citations', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);

    const rawRequest = 'Please build a modern, clean site ASAP.';
    const extractRes = await fetch(`${baseUrl}/api/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawRequest, preset: 'landing_page' }),
    });
    expect(extractRes.status).toBe(200);
    const initial = (await extractRes.json()) as {
      vagueFlags: Array<{ term: string; quote: string; startOffset: number; endOffset: number }>;
      verification: { allValid: boolean };
      missingDecisions: string[];
      briefDraft: { projectTitle: string; summary: string };
    };

    expect(initial.verification.allValid).toBe(true);
    expect(initial.vagueFlags.map((f) => f.term)).toEqual(['modern', 'clean', 'ASAP']);
    expect(initial.briefDraft.projectTitle).toBe('To be confirmed');
    expect(initial.missingDecisions.length).toBe(5);

    const re1Res = await fetch(`${baseUrl}/api/reingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPayload: initial,
        currentSourceText: rawRequest,
        replyText: 'Pages: Home, Pricing, and FAQ pages.\nDeadline: 2027-05-20.',
        replyNumber: 1,
        preset: 'landing_page',
      }),
    });
    expect(re1Res.status).toBe(200);
    const re1 = (await re1Res.json()) as {
      combinedSourceText: string;
      payload: {
        verification: { allValid: boolean };
        confirmedItems: Array<{ quote: string; startOffset: number; endOffset: number }>;
      };
      resolvedDecisionKeys: string[];
    };
    expect(re1.payload.verification.allValid).toBe(true);
    expect(re1.resolvedDecisionKeys).toContain('pages');
    expect(re1.resolvedDecisionKeys).toContain('deadline');

    const re2Res = await fetch(`${baseUrl}/api/reingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPayload: re1.payload,
        currentSourceText: re1.combinedSourceText,
        replyText:
          'Content owner: Sam Lee delivers final copy.\nDefinition of done: staging sign-off and WCAG AA audit complete.',
        replyNumber: 2,
        preset: 'landing_page',
      }),
    });
    expect(re2Res.status).toBe(200);
    const re2 = (await re2Res.json()) as {
      combinedSourceText: string;
      payload: {
        verification: { allValid: boolean };
        confirmedItems: Array<{ quote: string; startOffset: number; endOffset: number }>;
        unclearItems: Array<{ quote: string; startOffset: number; endOffset: number }>;
      };
    };

    expect(re2.payload.verification.allValid).toBe(true);
    for (const item of [...re2.payload.confirmedItems, ...re2.payload.unclearItems]) {
      expect(re2.combinedSourceText.slice(item.startOffset, item.endOffset)).toBe(item.quote);
    }
  });

  it('returns 400 on invalid /api/reingest payloads and 404 on unknown routes', async () => {
    const bad = await fetch(`${baseUrl}/api/reingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText: '' }),
    });
    expect(bad.status).toBe(400);

    const missing = await fetch(`${baseUrl}/api/does-not-exist`);
    expect(missing.status).toBe(404);
  });
});

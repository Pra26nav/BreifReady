import {
  AnalyzeRequestSchema,
  ENGINE_VERSION,
  ExtractRequestSchema,
  INDUSTRY_PRESET_LIST,
  PROMPT_INJECTION_NEUTRALIZED_FLAG,
  ROLE_PRESET_LIST,
  ReingestRequestSchema,
  analyzeBrief,
  extractBriefReview,
  mergeClientReply,
} from '@briefready/analyzer';
import cors from 'cors';
import express, { type Request, type Response } from 'express';

export function isApiOffline(req?: Request): boolean {
  const envFlag = process.env.API_OFFLINE?.trim().toLowerCase();
  if (envFlag === 'true' || envFlag === '1') {
    return true;
  }
  const header = req?.headers['x-simulate-api-off'];
  return header === 'true' || header === '1';
}

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (req: Request, res: Response) => {
    const offline = isApiOffline(req);
    const hasLiveLlmKey = Boolean(process.env.LLM_API_KEY?.trim());
    if (offline) {
      res.setHeader('X-BriefReady-Mode', 'OFFLINE_RULE_MODE');
      res.setHeader('X-Api-Offline', 'true');
      res.status(503).json({
        status: 'API_OFFLINE',
        code: 'API_OFFLINE',
        mode: 'OFFLINE_RULE_MODE',
        service: '@briefready/api',
        engineVersion: ENGINE_VERSION,
        extractionMode: 'deterministic_fallback',
        fallbackAvailable: true,
      });
      return;
    }
    res.setHeader('X-BriefReady-Mode', 'LIVE_API');
    res.json({
      status: 'ok',
      mode: 'LIVE_API',
      service: '@briefready/api',
      engineVersion: ENGINE_VERSION,
      extractionMode: hasLiveLlmKey ? 'llm_configured' : 'deterministic_fallback',
    });
  });

  app.get('/api/presets', (_req: Request, res: Response) => {
    res.json({
      presets: ROLE_PRESET_LIST.map((preset) => ({
        id: preset.id,
        name: preset.name,
        shortLabel: preset.shortLabel,
        description: preset.description,
        expectedDeliverables: preset.expectedDeliverables.map((d) => ({
          id: d.id,
          label: d.label,
          required: d.required,
        })),
        sampleInput: preset.sampleInput,
      })),
    });
  });

  app.get('/api/industry-presets', (_req: Request, res: Response) => {
    res.json({
      industryPresets: INDUSTRY_PRESET_LIST.map((preset) => ({
        id: preset.id,
        name: preset.name,
        shortLabel: preset.shortLabel,
        description: preset.description,
        multiplier: preset.multiplier,
        requiredDecisions: preset.requiredDecisions.map((d) => ({
          key: d.key,
          label: d.label,
          priority: d.priority,
          questionIfMissing: d.questionIfMissing,
        })),
      })),
    });
  });

  /**
   * Core extraction endpoint: accepts `{ rawRequest, preset? }` and returns a
   * validated ReviewPayload separating Confirmed, Unclear, and Missing items,
   * enforcing the anti-hallucination guard, listing missing canonical decisions,
   * prioritizing client questions, and recording AI/model usage metadata.
   */
  app.post('/api/extract', async (req: Request, res: Response) => {
    const parsed = ExtractRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request body',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
      return;
    }

    const offline = isApiOffline(req);
    const fallbackReason = offline
      ? 'API_OFFLINE — automatically fell back to deterministic rule-based analyzer.'
      : process.env.LLM_API_KEY?.trim()
        ? 'Live LLM adapter is not wired yet; using deterministic fallback extractor.'
        : 'No live LLM API key configured (LLM_API_KEY not set); using deterministic fallback extractor.';

    res.setHeader(
      'X-BriefReady-Mode',
      offline ? 'OFFLINE_RULE_MODE' : 'LIVE_API',
    );
    if (offline) {
      res.setHeader('X-Api-Offline', 'true');
    }

    try {
      const payload = await extractBriefReview(
        {
          rawRequest: parsed.data.rawRequest,
          preset: parsed.data.preset,
        },
        { fallbackReason },
      );
      if (payload.sanitization?.prompt_injection_neutralized) {
        console.warn(
          JSON.stringify({
            event: PROMPT_INJECTION_NEUTRALIZED_FLAG,
            route: '/api/extract',
            neutralizedCount: payload.sanitization.neutralizedCount,
            flags: payload.sanitization.flags,
          }),
        );
        res.setHeader('X-Prompt-Injection-Neutralized', 'true');
      }
      if (payload.hallucinationsCaught > 0) {
        res.setHeader(
          'X-Hallucinations-Caught',
          String(payload.hallucinationsCaught),
        );
      }
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Extraction failed.';
      res.status(500).json({ error: message });
    }
  });

  /**
   * Re-ingestion endpoint: merges a pasted client reply into an existing review
   * without shifting prior character offsets, flips resolved Unclear/Missing items
   * to Confirmed, and appends an audit entry.
   */
  app.post('/api/reingest', (req: Request, res: Response) => {
    const parsed = ReingestRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request body',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
      return;
    }

    const offline = isApiOffline(req);
    res.setHeader(
      'X-BriefReady-Mode',
      offline ? 'OFFLINE_RULE_MODE' : 'LIVE_API',
    );
    if (offline) {
      res.setHeader('X-Api-Offline', 'true');
    }

    try {
      const result = mergeClientReply(parsed.data);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Re-ingestion failed.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/analyze', (req: Request, res: Response) => {
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request body',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
      return;
    }

    const { rawText, preset } = parsed.data;
    const offline = isApiOffline(req);
    res.setHeader(
      'X-BriefReady-Mode',
      offline ? 'OFFLINE_RULE_MODE' : 'LIVE_API',
    );
    if (offline) {
      res.setHeader('X-Api-Offline', 'true');
    }

    try {
      const result = analyzeBrief(rawText, preset);
      if (result.sanitization?.prompt_injection_neutralized) {
        console.warn(
          JSON.stringify({
            event: PROMPT_INJECTION_NEUTRALIZED_FLAG,
            route: '/api/analyze',
            neutralizedCount: result.sanitization.neutralizedCount,
            flags: result.sanitization.flags,
          }),
        );
        res.setHeader('X-Prompt-Injection-Neutralized', 'true');
      }
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Analysis failed.';
      res.status(500).json({ error: message });
    }
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const IS_COMPILED = __filename.includes('dist-server');

const ALLOWED_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-helium',
]);

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_HTML_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 8_000;
const MISSING_OR_INVALID_KEY_MSG =
  'GEMINI_API_KEY is not configured or invalid. Set it in your host Environment Variables.';

function getApiKey(): string | undefined {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  const trimmed = apiKey?.trim();
  return trimmed || undefined;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase();

  // Strip IPv4-mapped IPv6 prefix
  const mappedPrefix = '::ffff:';
  if (ip.startsWith(mappedPrefix)) {
    const v4 = ip.slice(mappedPrefix.length);
    if (net.isIPv4(v4)) {
      return isPrivateOrReservedIp(v4);
    }
  }

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA
    if (ip.startsWith('fe80') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local
    }
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === 'metadata.google.internal' ||
    h === 'metadata' ||
    h.endsWith('.local') ||
    h.endsWith('.localhost') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIP(h) && isPrivateOrReservedIp(h)) {
    return true;
  }
  return false;
}

async function assertSafeUrl(urlString: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new Error('Please enter a valid web address starting with https:// or http://.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// web addresses can be inspected.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Web addresses containing login credentials are not allowed.');
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Private, local, or internal network addresses cannot be inspected.');
  }

  const normalizedHost = parsed.hostname.replace(/^\[|\]$/g, '');
  // Verify DNS does not resolve to private/loopback/metadata IP addresses
  if (!net.isIP(normalizedHost)) {
    const records = await dns.lookup(normalizedHost, { all: true });
    if (records.length === 0) {
      throw new Error('Could not resolve that web address.');
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        throw new Error('This address resolves to a private network and cannot be inspected.');
      }
    }
  }

  return parsed;
}

function mapGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
  retryable: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      code: 'KEY_ERROR',
      message: MISSING_OR_INVALID_KEY_MSG,
      retryable: false,
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message:
        'The AI service reached its rate or quota limit. Please wait a moment and retry, or switch to gemini-3.5-flash-lite in Settings.',
      retryable: true,
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'The selected model is currently unavailable. Switch to gemini-3.5-flash-lite in Settings and try again.',
      retryable: false,
    };
  }
  if (lower.includes('abort')) {
    return {
      status: 499,
      code: 'ABORTED',
      message: 'Analysis stopped.',
      retryable: false,
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Could not reach the AI service right now. Please try again in a moment.',
    retryable: true,
  };
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));
  app.use((err: unknown, _req: Request, res: Response, next: (e?: unknown) => void) => {
    if (err instanceof SyntaxError && 'body' in (err as object)) {
      res.status(400).json({ code: 'INVALID_JSON', error: 'Invalid JSON request body.', message: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  // Minimal health check (never exposes secret values)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      keyConfigured: Boolean(getApiKey()),
      model: DEFAULT_MODEL,
    });
  });

  // Stateless Gemini Interactions API proxy for one autonomous agent loop step
  app.post('/api/agent/step', async (req: Request, res: Response) => {
    const client = getGeminiClient();
    if (!client) {
      res.status(503).json({
        code: 'MISSING_KEY',
        error: MISSING_OR_INVALID_KEY_MSG,
        message: MISSING_OR_INVALID_KEY_MSG,
        retryable: false,
      });
      return;
    }

    const body = req.body as {
      model?: unknown;
      system_instruction?: unknown;
      input?: unknown;
      tools?: unknown;
    };

    const requestedModel = typeof body?.model === 'string' ? body.model.trim() : DEFAULT_MODEL;
    if (!ALLOWED_MODELS.has(requestedModel)) {
      res.status(400).json({
        code: 'INVALID_MODEL',
        message: 'Unsupported model selected. Choose gemini-3.5-flash-lite or gemini-helium.',
        retryable: false,
      });
      return;
    }

    if (
      body?.input === undefined ||
      body?.input === null ||
      (typeof body.input === 'string' && body.input.trim().length === 0) ||
      (Array.isArray(body.input) && body.input.length === 0)
    ) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        message: 'Request input cannot be empty.',
        retryable: false,
      });
      return;
    }

    const systemInstruction =
      typeof body.system_instruction === 'string' ? body.system_instruction : undefined;
    const tools = Array.isArray(body.tools) ? body.tools : undefined;

    try {
      // Type assertion needed because request payload is validated dynamically at runtime
      const payload = {
        model: requestedModel,
        input: body.input,
        store: false,
        ...(systemInstruction ? { system_instruction: systemInstruction } : {}),
        ...(tools && tools.length > 0 ? { tools } : {}),
      } as Parameters<typeof client.interactions.create>[0];

      const interaction = (await client.interactions.create(payload)) as {
        id?: string;
        status?: string;
        steps?: unknown[];
        output_text?: string;
      };

      res.json({
        id: interaction.id ?? '',
        status: interaction.status ?? 'completed',
        steps: Array.isArray(interaction.steps) ? interaction.steps : [],
        output_text: typeof interaction.output_text === 'string' ? interaction.output_text : '',
        model: requestedModel,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({
        code: mapped.code,
        error: mapped.message,
        message: mapped.message,
        retryable: mapped.retryable,
      });
    }
  });

  // Safe SSRF-protected HTML fetcher when a user pastes a public URL
  app.post('/api/fetch-url', async (req: Request, res: Response) => {
    const body = req.body as { url?: unknown };
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';

    if (!rawUrl) {
      res.status(400).json({ message: 'Please enter a web address to inspect.' });
      return;
    }

    try {
      let currentUrl = await assertSafeUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

      try {
        let response: globalThis.Response | null = null;
        for (let hop = 0; hop < 4; hop++) {
          response = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent': 'WaymarkAccessibilityAgent/1.0',
              Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
            },
          });

          if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get('location');
            if (!location) {
              throw new Error('The website returned an invalid redirect.');
            }
            const nextUrl = new URL(location, currentUrl);
            currentUrl = await assertSafeUrl(nextUrl.toString());
            continue;
          }
          break;
        }

        if (!response || !response.ok) {
          throw new Error(
            `Could not fetch page (${response ? response.status : 'no response'}). You can paste the page HTML directly instead.`
          );
        }

        const contentType = response.headers.get('content-type') || '';
        const allowedType =
          contentType.includes('text/html') ||
          contentType.includes('application/xhtml+xml') ||
          contentType.includes('text/plain');
        if (!allowedType) {
          throw new Error('That address did not return HTML or text content.');
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Could not read the page response.');
        }

        const chunks: Uint8Array[] = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          total += value.byteLength;
          if (total > MAX_HTML_BYTES) {
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }

        const html = new TextDecoder('utf-8', { fatal: false }).decode(
          Buffer.concat(chunks.map((c) => Buffer.from(c)))
        );

        res.json({
          url: currentUrl.toString(),
          contentType,
          html,
          truncated: total > MAX_HTML_BYTES,
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'AbortError'
          ? 'Fetching that page timed out. You can paste its HTML directly instead.'
          : err instanceof Error
            ? err.message
            : 'Could not inspect that web address.';
      res.status(400).json({ message: msg });
    }
  });

  // Return JSON 404 for unknown API routes before SPA fallback
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.', message: 'API route not found.' });
  });

  if (!IS_PROD && !IS_COMPILED) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = fs.existsSync(path.resolve(__dirname, 'dist'))
      ? path.resolve(__dirname, 'dist')
      : path.resolve(__dirname, '..', 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Waymark server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start Waymark server:', err);
  process.exit(1);
});

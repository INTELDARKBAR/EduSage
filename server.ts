import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  createCaptchaChallenge,
  verifyCaptchaAnswer,
  verifyCaptchaPassToken,
  type CaptchaMode,
} from './server/captcha.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

let cachedGeminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

const captchaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many verification attempts. Please wait a moment and try again.' },
});

const thinkingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many Deep Reasoning requests. Please pause briefly and try again.' },
});

const verifyCaptchaBodySchema = z.object({
  challengeToken: z.string().min(10).max(2000),
  answer: z.string().min(1).max(24),
  website: z.string().max(200).optional(),
});

function requireCaptchaPass(req: Request, res: Response, next: NextFunction) {
  const passToken = req.header('X-Captcha-Pass');
  if (!verifyCaptchaPassToken(passToken)) {
    res.status(403).json({
      error: 'Human verification required. Please refresh and complete the security check.',
    });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Production security headers tuned for Vite SPA + embedded preview iframe
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      thinkingConfigured: Boolean(process.env.GEMINI_API_KEY),
      captchaEnabled: true,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // Built-in server-verified SVG CAPTCHA endpoints for anti-bot / anti-scrape protection
  app.get('/api/captcha/challenge', captchaLimiter, (req: Request, res: Response) => {
    const modeParam = typeof req.query.mode === 'string' ? req.query.mode : 'code';
    const mode: CaptchaMode = modeParam === 'math' ? 'math' : 'code';
    const challenge = createCaptchaChallenge(mode);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      challengeToken: challenge.challengeToken,
      svg: challenge.svg,
      mode: challenge.mode,
      expiresInSeconds: challenge.expiresInSeconds,
    });
  });

  app.post('/api/captcha/verify', captchaLimiter, (req: Request, res: Response) => {
    const parsed = verifyCaptchaBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter the verification code shown in the image.' });
      return;
    }

    const result = verifyCaptchaAnswer({
      challengeToken: parsed.data.challengeToken,
      answer: parsed.data.answer,
      honeypot: parsed.data.website,
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      passToken: result.passToken,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/captcha/status', (req: Request, res: Response) => {
    const passToken = req.header('X-Captcha-Pass');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ verified: verifyCaptchaPassToken(passToken) });
  });

  // Optional Deep Reasoning endpoint backed by gemini-4-carbon (ThinkingLevel.HIGH).
  // Protected by both rate limiting and a verified built-in CAPTCHA pass token.
  // Primary classroom teaching, board commands, quizzes, notes, and images use
  // the user's Pollinations endpoints directly from src/ai/AIClient.ts.
  app.post('/api/thinking', thinkingLimiter, requireCaptchaPass, async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Deep Reasoning requires GEMINI_API_KEY configured in Settings > Secrets. Pollinations teaching remains active.',
      });
      return;
    }

    const { prompt, systemInstruction } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 12000) {
      res.status(400).json({ error: 'A valid non-empty prompt (up to 12,000 chars) is required.' });
      return;
    }

    try {
      const response = await getGeminiClient().models.generateContent({
        model: 'gemini-4-carbon',
        contents: prompt.trim(),
        config: {
          systemInstruction:
            typeof systemInstruction === 'string' && systemInstruction.trim()
              ? systemInstruction.trim().slice(0, 6000)
              : 'You are Professor EduSage, a university educator providing deep, rigorous step-by-step academic reasoning.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });

      res.json({
        text: response.text ?? '',
        model: 'gemini-4-carbon',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Deep reasoning request failed.';
      res.status(500).json({ error: message });
    }
  });

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  // Centralized error handler (never expose internal stack traces)
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const isJsonParseError = err instanceof SyntaxError && 'body' in err;
    if (isJsonParseError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduSage server running on http://localhost:${PORT}`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received — shutting down EduSage cleanly.`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

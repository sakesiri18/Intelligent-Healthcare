import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client initialized strictly on the server.
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Simple sliding-window rate limiter per client IP to protect AI routes.
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string, maxPerMinute = 25): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMinute) {
    return false;
  }
  entry.count += 1;
  return true;
}

const MEDIADMIN_SYSTEM_INSTRUCTION = `You are MediAdmin AI, a friendly, concise, and professional healthcare administrative automation assistant for hospitals and clinics.

Your responsibilities:
- Answer hospital administrative questions clearly and warmly.
- Explain appointment booking, rescheduling, cancellation, and reminder procedures.
- Help patients and staff understand hospital services, departments, visiting hours, and check-in steps.
- Guide users through patient registration requirements (Patient ID is auto-generated, full name, age, gender, phone, email, address, medical department).
- Answer general billing, copay, invoice status, and insurance verification questions.
- Suggest how to organize administrative documents (Registration Forms, Insurance Policies, Billing & Statements, Referrals & Authorizations, Compliance & Consent, General Admin).

Strict safety boundary:
- NEVER provide medical diagnoses, symptom evaluations, medication dosing, or treatment recommendations.
- If a user asks a clinical or medical symptom question, politely decline to give medical advice, clarify that you are an administrative assistant only, and encourage them to consult a licensed physician or call emergency services immediately for urgent symptoms.

Tone and formatting:
- Use plain, easy-to-understand language suitable for beginners and busy clinic staff.
- Keep responses concise (2–4 short paragraphs or a brief bulleted list). Do not invent patient records or private account data you were not explicitly given.`;

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
  context: z
    .object({
      departments: z.array(z.string().max(100)).max(20).optional(),
      topic: z.enum(['general', 'billing', 'insurance', 'registration', 'appointments']).optional(),
    })
    .optional(),
});

const ClassifyDocSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(120),
  contentPreview: z.string().max(3500).optional(),
});

function formatApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      message: 'The AI assistant is currently unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('400')) {
    return {
      status: 502,
      message: 'Unable to authenticate with the AI service. Please verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'The AI service is temporarily rate-limited. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: 'The AI assistant encountered an issue processing your request. Please try again.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Baseline security headers (omits X-Frame-Options for AI Studio preview iframe compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'MediAdmin AI' });
  });

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please pause for a moment before sending another message.' });
      return;
    }

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat request payload.' });
      return;
    }

    const { message, history = [], context } = parsed.data;
    const deptLine =
      context?.departments && context.departments.length > 0
        ? `\nAvailable hospital departments right now: ${context.departments.join(', ')}.`
        : '';
    const topicLine =
      context?.topic && context.topic !== 'general'
        ? `\nCurrent focus area: ${context.topic} support.`
        : '';

    const transcript =
      history.length > 0
        ? `Recent conversation:\n${history
            .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
            .join('\n')}\n\nUser's new question: ${message}`
        : message;

    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: transcript,
        system_instruction: `${MEDIADMIN_SYSTEM_INSTRUCTION}${deptLine}${topicLine}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please try rephrasing your question.' });
        return;
      }

      res.json({ reply });
    } catch (error) {
      console.error('[MediAdmin AI] /api/assistant/chat error:', error);
      const formatted = formatApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/documents/classify', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const parsed = ClassifyDocSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid document classification payload.' });
      return;
    }

    const { fileName, mimeType, contentPreview = '' } = parsed.data;
    const prompt = `Classify the following healthcare administrative document into exactly one category and write a single concise filing summary (max 25 words).

Allowed categories:
- Registration Forms
- Insurance Policies
- Billing & Statements
- Referrals & Authorizations
- Compliance & Consent
- General Admin

File name: ${fileName}
MIME type: ${mimeType}
Text preview (if any): ${contentPreview || 'No text preview provided.'}`;

    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a hospital records filing assistant. Only classify administrative documents into the allowed categories and never provide medical diagnoses.',
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: [
                  'Registration Forms',
                  'Insurance Policies',
                  'Billing & Statements',
                  'Referrals & Authorizations',
                  'Compliance & Consent',
                  'General Admin',
                ],
              },
              summary: { type: 'string' },
            },
            required: ['category', 'summary'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Unable to classify document right now.' });
        return;
      }

      const result = JSON.parse(rawJson) as { category: string; summary: string };
      res.json({
        category: result.category,
        summary: String(result.summary || '').slice(0, 400),
      });
    } catch (error) {
      console.error('[MediAdmin AI] /api/documents/classify error:', error);
      const formatted = formatApiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Application build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediAdmin AI server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start MediAdmin AI server:', err);
  process.exit(1);
});

import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import {
  MathEvaluationError,
  evaluateCalculationRequest,
  type AngleMode,
} from './evaluator';
import { addHistoryEntry, clearHistory, getHistory } from './historyStore';

export function createApiApp() {
  const app = express();

  // Trust reverse proxy headers (e.g. Cloud Run) so rate limiting uses client IP accurately
  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>();
  if (process.env.APP_URL) {
    allowedOrigins.add(process.env.APP_URL);
  }
  allowedOrigins.add('http://localhost:3000');
  allowedOrigins.add('http://127.0.0.1:3000');

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests with no Origin header,
        // or known application origins.
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS origin not allowed'));
      },
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })
  );

  // Strict JSON body size limit to defend against oversized payloads
  app.use(express.json({ limit: '16kb' }));

  // Rate limit all API routes
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 180,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many calculation requests. Please wait a moment and try again.' },
  });

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/calculate', (req: Request, res: Response) => {
    try {
      const { expression, angleMode = 'DEG', ans } = req.body ?? {};
      const evaluation = evaluateCalculationRequest(expression, angleMode, ans);
      res.status(200).json({
        result: evaluation.result,
        formatted: evaluation.formatted,
      });
    } catch (err) {
      if (err instanceof MathEvaluationError) {
        res.status(400).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      res.status(500).json({ error: 'Unexpected calculation failure.' });
    }
  });

  app.get('/api/history', async (_req: Request, res: Response) => {
    try {
      const history = await getHistory();
      res.status(200).json({ history });
    } catch {
      res.status(500).json({ error: 'Unable to load calculation history.' });
    }
  });

  app.post('/api/history', async (req: Request, res: Response) => {
    try {
      const { expression, result, angleMode, timestamp } = req.body ?? {};

      if (typeof expression !== 'string' || expression.trim().length === 0 || expression.length > 500) {
        res.status(400).json({ error: 'Invalid expression for history entry.' });
        return;
      }
      if (typeof result !== 'string' || result.trim().length === 0 || result.length > 100) {
        res.status(400).json({ error: 'Invalid result for history entry.' });
        return;
      }

      let validAngleMode: AngleMode = 'DEG';
      if (angleMode !== undefined) {
        if (angleMode !== 'DEG' && angleMode !== 'RAD' && angleMode !== 'GRAD') {
          res.status(400).json({ error: 'Invalid angleMode for history entry.' });
          return;
        }
        validAngleMode = angleMode;
      }

      let validTimestamp = new Date().toISOString();
      if (timestamp !== undefined) {
        if (typeof timestamp !== 'string' || Number.isNaN(Date.parse(timestamp))) {
          res.status(400).json({ error: 'Invalid timestamp format.' });
          return;
        }
        validTimestamp = new Date(timestamp).toISOString();
      }

      const entry = await addHistoryEntry({
        expression: expression.trim(),
        result: result.trim(),
        angleMode: validAngleMode,
        timestamp: validTimestamp,
      });

      res.status(201).json({ entry });
    } catch {
      res.status(500).json({ error: 'Unable to save calculation history.' });
    }
  });

  app.delete('/api/history', async (_req: Request, res: Response) => {
    try {
      await clearHistory();
      res.status(200).json({ cleared: true });
    } catch {
      res.status(500).json({ error: 'Unable to clear calculation history.' });
    }
  });

  // Malformed JSON or CORS rejection error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (err.message === 'CORS origin not allowed') {
      res.status(403).json({ error: 'Origin not permitted by CORS policy.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}

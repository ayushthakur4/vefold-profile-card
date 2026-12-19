import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();
const MESSAGES_PATH = path.join(env.dataDir, 'messages.json');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const contactLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });

function validateContactPayload(body) {
  const errors = [];
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (name.length < 2 || name.length > 80) {
    errors.push('Name must be between 2 and 80 characters.');
  }
  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.push('Please provide a valid email address.');
  }
  if (message.length < 5 || message.length > 1200) {
    errors.push('Message must be between 5 and 1200 characters.');
  }

  return { errors, clean: { name, email, message } };
}

router.post('/', contactLimiter, async (req, res, next) => {
  try {
    const { errors, clean } = validateContactPayload(req.body);
    if (errors.length > 0) {
      throw new HttpError(400, 'Validation failed', errors);
    }

    let existing = [];
    try {
      const raw = await fs.readFile(MESSAGES_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    } catch {
      existing = [];
    }

    const entry = {
      id: crypto.randomUUID(),
      ...clean,
      createdAt: new Date().toISOString(),
    };

    existing.push(entry);
    await fs.mkdir(env.dataDir, { recursive: true });
    await fs.writeFile(MESSAGES_PATH, JSON.stringify(existing.slice(-200), null, 2), 'utf8');

    res.status(201).json({
      ok: true,
      id: entry.id,
      createdAt: entry.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

export default router;

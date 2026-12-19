import fs from 'fs/promises';
import path from 'path';
import { Router } from 'express';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';

const router = Router();
const PROFILE_PATH = path.join(env.dataDir, 'profile.json');

async function readProfile() {
  try {
    const raw = await fs.readFile(PROFILE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    throw new HttpError(500, 'Unable to load profile data', err.message);
  }
}

router.get('/', async (req, res, next) => {
  try {
    const profile = await readProfile();
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

router.get('/vcard', async (req, res, next) => {
  try {
    const profile = await readProfile();
    const safeName = String(profile.name || 'Profile').replace(/[\r\n;]/g, '');
    const parts = safeName.split(/\s+/);
    const first = parts[0] || safeName;
    const last = parts.slice(1).join(' ');

    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${safeName}`,
      `N:${last};${first};;;`,
      `TITLE:${String(profile.role || '').replace(/[\r\n;]/g, '')}`,
      profile.links?.email ? `EMAIL;TYPE=INTERNET:${profile.links.email}` : '',
      profile.links?.phone ? `TEL;TYPE=CELL:${profile.links.phone}` : '',
      profile.links?.github ? `URL:${profile.links.github}` : '',
      profile.links?.linkedin ? `URL:${profile.links.linkedin}` : '',
      'END:VCARD',
    ].filter(Boolean);

    const filename = `${safeName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'contact'}.vcf`;
    res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(lines.join('\r\n'));
  } catch (err) {
    next(err);
  }
});

export default router;

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BACKEND_ROOT = path.resolve(__dirname, '../..');
const PROJECT_ROOT = path.resolve(BACKEND_ROOT, '..');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(BACKEND_ROOT, '.env'));

export const env = {
  nodeEnv: process.env.NODE_ENV || 'production',
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  backendRoot: BACKEND_ROOT,
  projectRoot: PROJECT_ROOT,
  frontendDistDir: path.join(PROJECT_ROOT, 'frontend', 'dist'),
  dataDir: path.join(BACKEND_ROOT, 'src', 'data'),
};

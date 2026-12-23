import crypto from 'node:crypto';
import path from 'node:path';

export const APP_NAME = 'DeepSeek WebtoHarness';
export const APP_VERSION = '4.1.0';
export const DEFAULT_PORT = 39999;

function positiveInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseOrigins(value) {
  const raw = value || 'https://chat.deepseek.com,https://yuanbao.tencent.com';
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );
}

export function readConfig(env = process.env) {
  const port = positiveInt(env.DSH_BRIDGE_PORT, DEFAULT_PORT);
  const token = env.DSH_BRIDGE_TOKEN || crypto.randomBytes(24).toString('hex');
  const initialWorkspace = path.resolve(env.DSH_WORKSPACE || process.cwd());
  const pluginDir = path.resolve(env.DSH_PLUGIN_DIR || path.join(initialWorkspace, 'plugins'));
  const allowedOrigins = parseOrigins(env.DSH_ALLOWED_ORIGINS);
  return {
    appName: APP_NAME,
    version: APP_VERSION,
    host: '127.0.0.1',
    port,
    token,
    initialWorkspace,
    pluginDir,
    allowedOrigins,
    maxBodyBytes: 4 * 1024 * 1024,
    maxToolOutput: 256 * 1024,
    execTimeoutMs: 30_000,
    fetchTimeoutMs: 30_000,
    maxFetchBytes: 5 * 1024 * 1024,
  };
}

export const config = readConfig();

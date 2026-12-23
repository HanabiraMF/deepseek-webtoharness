import crypto from 'node:crypto';
import { BridgeError, badRequest, forbidden, serializeError } from './errors.js';

export function originAllowed(req, allowedOrigins) {
  const origin = req.headers.origin;
  return !origin || allowedOrigins.has(origin);
}

export function applyCors(req, res, allowedOrigins) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
}

export function sendJson(res, status, payload) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function ok(res, data) {
  sendJson(res, 200, { ok: true, data });
}

export function fail(res, error, statusOverride) {
  const status = statusOverride || (error instanceof BridgeError ? error.status : 500);
  sendJson(res, status, { ok: false, error: serializeError(error) });
}

export function sendUnexpected(res, error) {
  console.error('[bridge]', error);
  fail(res, error);
}

export async function readJsonBody(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new BridgeError('BODY_TOO_LARGE', `请求体超过 ${Math.round(maxBytes / 1024)} KB 限制`, {
        status: 413,
      });
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('JSON 顶层必须是对象');
    }
    return value;
  } catch (error) {
    throw badRequest('请求体不是合法 JSON: ' + error.message);
  }
}

function equalSecret(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function isAuthorized(req, token) {
  return equalSecret(req.headers['x-dsh-token'], token);
}

export function requireOrigin(req, allowedOrigins) {
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins.has(origin)) {
    throw forbidden('该操作必须从已授权的网页端发起');
  }
}

export function parseMethod(req) {
  const method = String(req.method || '').toUpperCase();
  if (method === 'OPTIONS') return 'OPTIONS';
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  return `${method} ${pathname}`;
}

export function contentTypeFor(filePath) {
  const ext = filePath.toLowerCase().split('.').pop();
  const types = {
    txt: 'text/plain; charset=utf-8',
    md: 'text/markdown; charset=utf-8',
    json: 'application/json; charset=utf-8',
    js: 'text/javascript; charset=utf-8',
    mjs: 'text/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    html: 'text/html; charset=utf-8',
    svg: 'image/svg+xml',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    pdf: 'application/pdf',
  };
  return types[ext] || 'application/octet-stream';
}

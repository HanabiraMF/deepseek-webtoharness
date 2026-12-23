import fs from 'node:fs';
import path from 'node:path';

function looksTextual(contentType, buffer) {
  if (/^(text\/|application\/(json|xml|javascript|x-www-form-urlencoded|graphql))/i.test(contentType)) return true;
  if (!buffer?.length) return true;
  const sample = buffer.subarray(0, Math.min(2048, buffer.length));
  if (sample.includes(0)) return false;
  let control = 0;
  for (const byte of sample) {
    if (byte < 9 || (byte > 13 && byte < 32)) control++;
  }
  return control / sample.length < 0.08;
}

export function createNetTools({ workspace, backups, options = {} }) {
  const maxBytes = options.maxFetchBytes || 5 * 1024 * 1024;
  const defaultTimeout = options.fetchTimeoutMs || 30_000;

  async function fetchTool({ url, method = 'GET', headers, body, saveTo, force = false, timeout } = {}) {
    if (!url) throw new Error('url 必填');
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error('url 无效');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('只允许 http/https URL');
    }
    let headerObject = {};
    if (headers) {
      if (typeof headers === 'string') {
        try {
          headerObject = JSON.parse(headers);
        } catch {
          throw new Error('headers 必须是 JSON 对象');
        }
      } else if (typeof headers === 'object') {
        headerObject = headers;
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error('请求超时')),
      Math.max(1000, Math.min(Number(timeout) || defaultTimeout, 120_000)),
    );
    try {
      const response = await fetch(parsed, {
        method: String(method || 'GET').toUpperCase(),
        headers: headerObject,
        body: body === undefined || body === null ? undefined : String(body),
        redirect: 'follow',
        signal: controller.signal,
      });
      const chunks = [];
      let total = 0;
      const reader = response.body?.getReader();
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.length;
          if (total > maxBytes) {
            await reader.cancel();
            throw new Error(`响应超过 ${Math.round(maxBytes / 1024)} KB 限制`);
          }
          chunks.push(Buffer.from(value));
        }
      }
      const buffer = Buffer.concat(chunks);
      const contentType = response.headers.get('content-type') || '';
      let savedTo;
      if (saveTo) {
        const abs = workspace.resolve(saveTo, { write: true, force });
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        backups.backupFile(abs);
        fs.writeFileSync(abs, buffer);
        backups.audit('fetch', abs, url);
        savedTo = path.relative(workspace.root, abs).split(path.sep).join('/');
      }
      if (looksTextual(contentType, buffer)) {
        const text = buffer.toString('utf8');
        return {
          status: response.status,
          contentType,
          bytes: buffer.length,
          text: text.length > 200_000 ? text.slice(0, 200_000) + '\n... (文本已截断)' : text,
          ...(savedTo ? { savedTo } : {}),
        };
      }
      return {
        status: response.status,
        contentType,
        bytes: buffer.length,
        binary: true,
        base64: buffer.toString('base64'),
        ...(savedTo ? { savedTo } : {}),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return { fetch: fetchTool };
}

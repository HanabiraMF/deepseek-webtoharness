export class BridgeRpcError extends Error {
  constructor(code, message, status, detail) {
    super(message);
    this.name = 'BridgeRpcError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export class BridgeClient {
  constructor(store) {
    this.store = store;
  }

  headers(extra = {}) {
    return {
      'Content-Type': 'application/json',
      'x-dsh-token': this.store.token,
      ...extra,
    };
  }

  async call(method, params = {}, options = {}) {
    const timeout = options.timeoutMs || 30_000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('请求超时')), timeout);
    let response;
    try {
      response = await fetch(`${this.store.baseUrl}/api/rpc`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ method, params }),
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timer);
      if (error?.name === 'AbortError') {
        throw new BridgeRpcError('TIMEOUT', `本地服务响应超时（${timeout} ms）`, 0);
      }
      throw new BridgeRpcError(
        'BRIDGE_UNREACHABLE',
        '无法连接本地桥接服务，请确认 start.bat 正在运行，并且端口与 Token 正确。',
        0,
      );
    }
    clearTimeout(timer);

    let payload = null;
    try {
      payload = await response.json();
    } catch {}
    if (!response.ok || !payload?.ok) {
      const error = payload?.error || {};
      throw new BridgeRpcError(
        error.code || `HTTP_${response.status}`,
        error.message || `本地服务返回 HTTP ${response.status}`,
        response.status,
        error.detail,
      );
    }
    return payload.data;
  }

  async fetchFile(relativePath) {
    const query = new URLSearchParams({ path: relativePath });
    let response;
    try {
      response = await fetch(`${this.store.baseUrl}/api/file?${query}`, {
        method: 'GET',
        headers: { 'x-dsh-token': this.store.token },
      });
    } catch {
      throw new BridgeRpcError('BRIDGE_UNREACHABLE', '无法连接本地桥接服务', 0);
    }
    if (!response.ok) {
      let message = `文件获取失败（HTTP ${response.status}）`;
      try {
        const payload = await response.json();
        message = payload?.error?.message || message;
      } catch {}
      throw new BridgeRpcError('FILE_FETCH_FAILED', message, response.status);
    }
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const filename = match ? decodeURIComponent(match[1]) : relativePath.split('/').pop();
    return { blob, filename };
  }
}

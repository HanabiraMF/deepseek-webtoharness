// ==UserScript==
// @name         DeepSeek WebtoHarness Bootstrap
// @namespace    https://github.com/HanabiraMF/deepseek-webtoharness
// @version      1.1.0
// @description  Loads and caches DeepSeek WebtoHarness, checks client/server updates, and prompts server downloads.
// @match        https://chat.deepseek.com/*
// @run-at       document-idle
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_download
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @connect      127.0.0.1
// @connect      localhost
// @updateURL    https://raw.githubusercontent.com/HanabiraMF/deepseek-webtoharness/main/deepseek-webtoharness-bootstrap.user.js
// @downloadURL  https://raw.githubusercontent.com/HanabiraMF/deepseek-webtoharness/main/deepseek-webtoharness-bootstrap.user.js
// ==/UserScript==

(function () {
  'use strict';

  const REPO = 'HanabiraMF/deepseek-webtoharness';
  const BRANCH = 'main';
  const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;
  const MANIFEST_URL = `${RAW_BASE}/version.json`;
  const CLIENT_URL = `${RAW_BASE}/deepseek-webtoharness.user.js`;
  const SERVER_URL = `${RAW_BASE}/server.js`;
  const CLIENT_CACHE_KEY = 'deepseek-webtoharness.client.cache.v1';
  const SERVER_IGNORE_KEY = 'deepseek-webtoharness.server.ignore.v1';
  const UPDATE_API_KEY = '__DSH_WEBTOHARNESS_UPDATE__';
  const BOOT_FLAG = '__DSH_WEBTOHARNESS_BOOTED__';
  let lastManifest = null;

  function readStore(key) {
    try {
      if (typeof GM_getValue === 'function') return GM_getValue(key, null);
    } catch {}
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, value);
        return;
      }
    } catch {}
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }

  function request(url, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET',
          url,
          timeout: timeoutMs,
          onload: (response) => {
            if (response.status >= 200 && response.status < 300) resolve(response.responseText || '');
            else reject(new Error(`HTTP ${response.status}`));
          },
          onerror: () => reject(new Error('网络请求失败')),
          ontimeout: () => reject(new Error('网络请求超时')),
          onabort: () => reject(new Error('网络请求被中止')),
        });
        return;
      }
      fetch(url, { cache: 'no-store' })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        })
        .then(resolve, reject);
    });
  }

  function isBooted() {
    try {
      if (window[BOOT_FLAG]) return true;
    } catch {}
    try {
      if (typeof unsafeWindow !== 'undefined' && unsafeWindow[BOOT_FLAG]) return true;
    } catch {}
    return false;
  }

  function runClient(code) {
    if (isBooted()) return true;
    try {
      if (
        typeof unsafeWindow !== 'undefined' &&
        unsafeWindow !== window &&
        typeof unsafeWindow.eval === 'function'
      ) {
        unsafeWindow.eval(code);
        if (isBooted()) return true;
      }
    } catch (error) {
      if (isBooted()) return true;
      console.warn('[DeepSeek WebtoHarness Bootstrap] page-context execution failed:', error);
    }
    try {
      (0, eval)(code);
      if (!isBooted()) return false;
      try {
        if (typeof unsafeWindow !== 'undefined') unsafeWindow[BOOT_FLAG] = true;
      } catch {}
      return true;
    } catch (error) {
      console.error('[DeepSeek WebtoHarness Bootstrap] failed to execute client script:', error);
      return false;
    }
  }

  async function sha256(text) {
    try {
      if (!globalThis.crypto?.subtle) return '';
      const bytes = new TextEncoder().encode(text);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    } catch {
      return '';
    }
  }

  function compareVersions(left, right) {
    const a = String(left || '0').split('.').map((part) => Number.parseInt(part, 10) || 0);
    const b = String(right || '0').split('.').map((part) => Number.parseInt(part, 10) || 0);
    const length = Math.max(a.length, b.length);
    for (let index = 0; index < length; index += 1) {
      const av = a[index] || 0;
      const bv = b[index] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }

  function readClientCache() {
    const value = readStore(CLIENT_CACHE_KEY);
    if (!value || typeof value.text !== 'string' || value.text.length < 1000) return null;
    return value;
  }

  function writeClientCache(version, hash, text) {
    writeStore(CLIENT_CACHE_KEY, { version: String(version || ''), hash: String(hash || ''), text, savedAt: Date.now() });
  }

  function clientNeedsUpdate(cache, remote) {
    if (!cache) return true;
    const versionOrder = compareVersions(remote.version, cache.version);
    if (versionOrder > 0) return true;
    if (versionOrder < 0) return false;
    if (remote.sha256 && String(cache.hash || '') !== String(remote.sha256)) return true;
    return false;
  }

  async function fetchManifest() {
    const text = await request(`${MANIFEST_URL}?t=${Date.now()}`, 15000);
    const manifest = JSON.parse(text);
    if (!manifest || !manifest.client || !manifest.client.version || !manifest.client.url) {
      throw new Error('版本清单格式无效');
    }
    if (!manifest.server || !manifest.server.version) throw new Error('版本清单缺少服务端版本');
    return manifest;
  }

  async function fetchClient(manifest) {
    const url = manifest.client.url || CLIENT_URL;
    const text = await request(`${url}?t=${Date.now()}`, 30000);
    if (text.length < 1000 || !text.includes(BOOT_FLAG)) throw new Error('客户端脚本内容无效');
    const hash = await sha256(text);
    if (manifest.client.sha256 && hash && hash !== manifest.client.sha256) {
      throw new Error('客户端脚本完整性校验失败');
    }
    return { text, hash: hash || manifest.client.sha256 || '' };
  }

  function getBaseCandidates() {
    const candidates = new Set();
    try {
      const saved = localStorage.getItem('dsh.baseUrl');
      if (saved) candidates.add(String(saved).trim());
    } catch {}
    candidates.add('http://127.0.0.1:39999');
    candidates.add('http://localhost:39999');
    return [...candidates]
      .filter((url) => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(url))
      .map((url) => url.replace(/\/+$/, ''));
  }

  async function getLocalServerVersion() {
    for (const base of getBaseCandidates()) {
      try {
        const text = await request(`${base}/api/health?t=${Date.now()}`, 5000);
        const payload = JSON.parse(text);
        if (payload?.ok && payload?.data?.version) {
          return String(payload.data.version);
        }
      } catch {}
    }
    return '';
  }

  async function checkServer(manifest) {
    const remote = manifest?.server?.version;
    if (!remote) return;
    const local = await getLocalServerVersion();
    if (!local || compareVersions(local, remote) >= 0) return;
    const ignored = readStore(SERVER_IGNORE_KEY);
    if (ignored && String(ignored.version || '') === String(remote)) return;
    showServerNotice(local, String(remote), manifest);
  }

  async function fetchServerText(manifest) {
    const url = manifest?.server?.url || SERVER_URL;
    const text = await request(`${url}?t=${Date.now()}`, 30000);
    if (text.length < 1000 || !text.includes('createApp')) throw new Error('server.js 内容无效');
    const hash = await sha256(text);
    if (manifest?.server?.sha256 && hash && hash !== manifest.server.sha256) {
      throw new Error('server.js 完整性校验失败');
    }
    return text;
  }

  function downloadBlob(text, filename) {
    const blob = new Blob([text], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function gmDownload(url) {
    return new Promise((resolve) => {
      if (typeof GM_download !== 'function') {
        resolve({ saved: false, unavailable: true });
        return;
      }
      try {
        GM_download({
          url: `${url}?t=${Date.now()}`,
          name: 'server.js',
          saveAs: true,
          onload: () => resolve({ saved: true, via: 'gm' }),
          onerror: (error) => resolve({ saved: false, error: String(error?.error || error || '下载失败') }),
          ontimeout: () => resolve({ saved: false, error: '下载超时' }),
        });
      } catch (error) {
        resolve({ saved: false, error: String(error?.message || error || '下载失败') });
      }
    });
  }

  async function downloadServer(manifest) {
    const url = manifest?.server?.url || SERVER_URL;
    const targetWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const picker =
      typeof targetWindow.showSaveFilePicker === 'function'
        ? targetWindow.showSaveFilePicker.bind(targetWindow)
        : null;
    if (picker) {
      let handle = null;
      try {
        handle = await picker({ suggestedName: 'server.js' });
      } catch (error) {
        if (error?.name === 'AbortError') return { saved: false, cancelled: true };
      }
      if (handle) {
        try {
          const text = await fetchServerText(manifest);
          const writable = await handle.createWritable();
          await writable.write(text);
          await writable.close();
          return { saved: true, via: 'picker' };
        } catch (error) {
          return { saved: false, error: String(error?.message || error || '保存失败') };
        }
      }
    }
    const viaGm = await gmDownload(url);
    if (viaGm.saved) return viaGm;
    if (!viaGm.unavailable) {
      try {
        downloadBlob(await fetchServerText(manifest), 'server.js');
        return { saved: true, via: 'blob' };
      } catch (error) {
        return { saved: false, error: String(error?.message || error || '下载失败') };
      }
    }
    try {
      downloadBlob(await fetchServerText(manifest), 'server.js');
      return { saved: true, via: 'blob' };
    } catch (error) {
      return { saved: false, error: String(error?.message || error || '下载失败') };
    }
  }

  function reloadPage() {
    try {
      location.reload();
    } catch {
      try {
        unsafeWindow.location.reload();
      } catch {}
    }
  }

  function ensureNoticeStyles() {
    if (document.getElementById('dsh-bootstrap-style')) return;
    const style = document.createElement('style');
    style.id = 'dsh-bootstrap-style';
    style.textContent = `
      #dsh-bootstrap-notices {
        position: fixed;
        top: 16px;
        right: 16px;
        z-index: 2147483000;
        display: flex;
        flex-direction: column;
        gap: 10px;
        width: min(420px, calc(100vw - 32px));
        font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        pointer-events: none;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-card {
        position: relative;
        box-sizing: border-box;
        padding: 14px 38px 12px 14px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 14px;
        background: #1e1f22;
        color: #f2f3f5;
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.34);
        font-size: 13px;
        line-height: 1.55;
        pointer-events: auto;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-title {
        margin: 0 0 4px;
        color: #ffffff;
        font-size: 14px;
        font-weight: 600;
        line-height: 1.4;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-body {
        margin: 0;
        color: #c9ccd3;
        white-space: pre-line;
        word-break: break-word;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-action {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 30px;
        padding: 5px 10px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 9px;
        background: #2b2d31;
        color: #f2f3f5;
        font: inherit;
        font-size: 12px;
        line-height: 1.4;
        text-decoration: none;
        cursor: pointer;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-action:hover {
        background: #36393f;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-action--primary {
        border-color: #4d7cff;
        background: #3567ff;
        color: #ffffff;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-action--primary:hover {
        background: #4d7cff;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-close {
        position: absolute;
        top: 7px;
        right: 8px;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: #8d919a;
        font: inherit;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      #dsh-bootstrap-notices .dsh-bootstrap-close:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
      }
    `;
    (document.head || document.documentElement).append(style);
  }

  function showNotice({ id, title, body, actions = [] }) {
    if (!document.body) return null;
    ensureNoticeStyles();
    let root = document.getElementById('dsh-bootstrap-notices');
    if (!root) {
      root = document.createElement('div');
      root.id = 'dsh-bootstrap-notices';
      root.setAttribute('data-dsh-ui', '1');
      document.body.append(root);
    }
    const noticeId = `dsh-bootstrap-${id}`;
    document.getElementById(noticeId)?.remove();

    const card = document.createElement('div');
    card.id = noticeId;
    card.className = 'dsh-bootstrap-card';
    card.setAttribute('role', 'status');

    const titleEl = document.createElement('div');
    titleEl.className = 'dsh-bootstrap-title';
    titleEl.textContent = title;

    const bodyEl = document.createElement('div');
    bodyEl.className = 'dsh-bootstrap-body';
    bodyEl.textContent = body;

    const actionsEl = document.createElement('div');
    actionsEl.className = 'dsh-bootstrap-actions';
    for (const action of actions) {
      const className = `dsh-bootstrap-action${action.primary ? ' dsh-bootstrap-action--primary' : ''}`;
      if (action.href) {
        const link = document.createElement('a');
        link.className = className;
        link.href = action.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = action.label;
        actionsEl.append(link);
      } else {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        button.textContent = action.label;
        button.addEventListener('click', () => {
          try {
            Promise.resolve(action.onClick?.()).catch((error) => console.warn(error));
          } catch (error) {
            console.warn(error);
          }
        });
        actionsEl.append(button);
      }
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'dsh-bootstrap-close';
    close.setAttribute('aria-label', '关闭提示');
    close.textContent = '×';
    close.addEventListener('click', () => card.remove());

    card.append(titleEl, bodyEl, actionsEl, close);
    root.append(card);
    return card;
  }

  function showClientUpdatedNotice(version) {
    showNotice({
      id: 'client-update',
      title: '用户端脚本已更新',
      body: `已缓存 v${version}。刷新页面后生效。`,
      actions: [
        { label: '刷新页面', primary: true, onClick: reloadPage },
        {
          label: '稍后',
          onClick: () => {
            document.getElementById('dsh-bootstrap-client-update')?.remove();
          },
        },
      ],
    });
  }

  function showServerNotice(local, remote, manifest) {
    showNotice({
      id: 'server-update',
      title: '服务端有更新',
      body: `本地服务端 v${local}，远程 v${remote}。\n请下载新的 server.js 并替换当前文件，然后重启桥接。`,
      actions: [
        { label: '下载 server.js', primary: true, onClick: () => downloadServer(manifest) },
        {
          label: '稍后',
          onClick: () => {
            writeStore(SERVER_IGNORE_KEY, { version: String(remote) });
            document.getElementById('dsh-bootstrap-server-update')?.remove();
          },
        },
      ],
    });
  }

  function showLoadError(error) {
    showNotice({
      id: 'load-error',
      title: '无法加载用户端脚本',
      body: `${String(error?.message || error || '未知错误')}\n请检查网络，或手动安装 deepseek-webtoharness.user.js。`,
      actions: [
        { label: '打开仓库', href: `https://github.com/${REPO}`, primary: true },
        { label: '重试', onClick: reloadPage },
      ],
    });
  }

  async function main() {
    if (isBooted()) return;
    const cache = readClientCache();
    if (cache) runClient(cache.text);

    let manifest;
    try {
      manifest = await fetchManifest();
      lastManifest = manifest;
    } catch (error) {
      if (!isBooted()) showLoadError(error);
      return;
    }

    if (!isBooted()) {
      try {
        const client = await fetchClient(manifest);
        writeClientCache(manifest.client.version, client.hash, client.text);
        if (!runClient(client.text)) throw new Error('脚本已下载但没有启动');
      } catch (error) {
        showLoadError(error);
        return;
      }
    } else if (clientNeedsUpdate(cache, manifest.client)) {
      try {
        const client = await fetchClient(manifest);
        writeClientCache(manifest.client.version, client.hash, client.text);
        showClientUpdatedNotice(manifest.client.version);
      } catch (error) {
        console.warn('[DeepSeek WebtoHarness Bootstrap] client update check failed:', error);
      }
    }

    try {
      await checkServer(manifest);
    } catch (error) {
      console.warn('[DeepSeek WebtoHarness Bootstrap] server update check failed:', error);
    }
  }

  const updateApi = {
    async check() {
      const manifest = await fetchManifest();
      lastManifest = manifest;
      const localServerVersion = await getLocalServerVersion();
      const cache = readClientCache();
      return {
        latestClientVersion: manifest.client.version,
        latestServerVersion: manifest.server.version,
        cachedClientVersion: cache?.version || '',
        localServerVersion,
        manifest,
      };
    },
    async cacheClientUpdate(manifest) {
      const current = manifest || lastManifest || (await fetchManifest());
      lastManifest = current;
      const client = await fetchClient(current);
      writeClientCache(current.client.version, client.hash, client.text);
      return { version: current.client.version };
    },
    async downloadServer(manifest) {
      const current = manifest || lastManifest || { server: { url: SERVER_URL } };
      return downloadServer(current);
    },
  };

  window[UPDATE_API_KEY] = updateApi;
  try {
    if (typeof unsafeWindow !== 'undefined') unsafeWindow[UPDATE_API_KEY] = updateApi;
  } catch {}

  main().catch((error) => {
    console.error('[DeepSeek WebtoHarness Bootstrap] unexpected error:', error);
  });
})();

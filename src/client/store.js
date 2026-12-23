const KEY = {
  settings: 'dsh.settings',
  token: 'dsh.token',
  workspace: 'dsh.workspace',
  recents: 'dsh.recents',
  baseUrl: 'dsh.baseUrl',
};

export const DEFAULT_SETTINGS = {
  permissionMode: 'confirm',
  autoMode: false,
  readOnly: false,
  autoThrottle: true,
  batchLimit: 25,
  cooldownSec: 20,
  preReturnWaitSec: 3,
  endlessExplore: false,
  endlessGapSec: 5,
  maxToolCalls: 100,
  maxMinutes: 30,
  commandAllowlist: [],
  commandDenylist: [
    'format ',
    'shutdown',
    'restart-computer',
    'stop-computer',
    'rm -rf /',
    'del /f /s /q c:\\',
    'rd /s /q c:\\',
  ],
  activeTab: 'connection',
};

function normalizeSettings(value) {
  const settings = { ...DEFAULT_SETTINGS, ...(value || {}) };
  let mode = ['readOnly', 'confirm', 'full'].includes(settings.permissionMode)
    ? settings.permissionMode
    : '';
  if (!mode) {
    if (settings.readOnly) mode = 'readOnly';
    else if (settings.autoMode) mode = 'full';
    else mode = 'confirm';
  }
  settings.permissionMode = mode;
  settings.readOnly = mode === 'readOnly';
  settings.autoMode = mode === 'full';
  return settings;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export class Store {
  constructor() {
    this.settings = normalizeSettings(readJson(KEY.settings, {}));
    writeJson(KEY.settings, this.settings);
  }

  get token() {
    try {
      return localStorage.getItem(KEY.token) || '';
    } catch {
      return '';
    }
  }

  set token(value) {
    try {
      if (value) localStorage.setItem(KEY.token, value);
      else localStorage.removeItem(KEY.token);
    } catch {}
  }

  get workspace() {
    try {
      return localStorage.getItem(KEY.workspace) || '';
    } catch {
      return '';
    }
  }

  set workspace(value) {
    try {
      if (value) localStorage.setItem(KEY.workspace, value);
      else localStorage.removeItem(KEY.workspace);
    } catch {}
  }

  get recents() {
    const list = readJson(KEY.recents, []);
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
  }

  addRecent(path) {
    if (!path) return;
    const next = [path, ...this.recents.filter((item) => item !== path)].slice(0, 8);
    writeJson(KEY.recents, next);
  }

  get baseUrl() {
    try {
      const saved = localStorage.getItem(KEY.baseUrl);
      return saved || 'http://127.0.0.1:39999';
    } catch {
      return 'http://127.0.0.1:39999';
    }
  }

  set baseUrl(value) {
    try {
      const next = String(value || '').trim();
      if (next) localStorage.setItem(KEY.baseUrl, next);
      else localStorage.removeItem(KEY.baseUrl);
    } catch {}
  }

  saveSettings(patch = {}) {
    const next = { ...this.settings, ...patch };
    if (!Object.prototype.hasOwnProperty.call(patch, 'permissionMode')) {
      if (patch.readOnly === true) next.permissionMode = 'readOnly';
      else if (patch.autoMode === true) next.permissionMode = 'full';
      else if (patch.readOnly === false && patch.autoMode === false) next.permissionMode = 'confirm';
    }
    this.settings = normalizeSettings(next);
    writeJson(KEY.settings, this.settings);
    return this.settings;
  }
}

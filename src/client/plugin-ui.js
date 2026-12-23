const SLOT_NAMES = new Set(['composer', 'chip', 'menu', 'status', 'overlay', 'options', 'plugins']);
const ALLOWED_TAGS = new Set([
  'a',
  'article',
  'button',
  'code',
  'div',
  'em',
  'footer',
  'header',
  'hr',
  'img',
  'input',
  'label',
  'li',
  'ol',
  'option',
  'p',
  'pre',
  'section',
  'select',
  'small',
  'span',
  'strong',
  'table',
  'tbody',
  'td',
  'textarea',
  'th',
  'thead',
  'tr',
  'ul',
  'br',
]);
const ALLOWED_ATTRS = new Set([
  'alt',
  'autocomplete',
  'checked',
  'class',
  'cols',
  'disabled',
  'for',
  'height',
  'hidden',
  'href',
  'id',
  'max',
  'min',
  'multiple',
  'name',
  'placeholder',
  'readonly',
  'rel',
  'role',
  'rows',
  'selected',
  'spellcheck',
  'src',
  'step',
  'tabindex',
  'target',
  'title',
  'type',
  'value',
  'width',
]);
const ALLOWED_EVENTS = new Set([
  'blur',
  'change',
  'click',
  'dblclick',
  'focus',
  'input',
  'keydown',
  'keypress',
  'keyup',
  'mouseenter',
  'mouseleave',
  'pointerdown',
  'pointerup',
  'submit',
]);
const ALLOWED_STYLE_PROPS = new Set([
  'alignItems',
  'alignSelf',
  'background',
  'backgroundColor',
  'border',
  'borderColor',
  'borderRadius',
  'borderStyle',
  'borderWidth',
  'bottom',
  'boxShadow',
  'color',
  'columnGap',
  'cursor',
  'display',
  'flex',
  'flexDirection',
  'flexWrap',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'gap',
  'gridColumn',
  'gridRow',
  'gridTemplateColumns',
  'gridTemplateRows',
  'height',
  'justifyContent',
  'left',
  'letterSpacing',
  'lineHeight',
  'margin',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginTop',
  'maxHeight',
  'maxWidth',
  'minHeight',
  'minWidth',
  'opacity',
  'outline',
  'overflow',
  'overflowX',
  'overflowY',
  'padding',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'pointerEvents',
  'position',
  'right',
  'rowGap',
  'textAlign',
  'textDecoration',
  'top',
  'transform',
  'transition',
  'whiteSpace',
  'width',
  'wordBreak',
  'zIndex',
]);
const MAX_DEPTH = 8;
const MAX_NODES = 240;
const MAX_TEXT = 4000;

function pluginIframeBootstrap() {
  const metaNode = document.getElementById('dsh-plugin-meta');
  let meta = {};
  try {
    meta = JSON.parse(metaNode ? metaNode.textContent || '{}' : '{}');
  } catch {
    meta = {};
  }
  const pluginName = String(meta.name || '');
  const hostWindow = window.parent;
  const listeners = new Map();
  const handlerStore = new Map();
  let handlerSeq = 0;
  let mountSeq = 0;

  const post = (message) => {
    try {
      hostWindow.postMessage(Object.assign({ source: 'dsh-plugin', plugin: pluginName }, message), '*');
    } catch {}
  };
  const reportError = (error) => {
    post({ kind: 'error', message: String((error && error.message) || error || '未知错误') });
  };
  const safeCall = (fn, args) => {
    try {
      const result = fn(...args);
      if (result && typeof result.catch === 'function') result.catch(reportError);
    } catch (error) {
      reportError(error);
    }
  };
  const addListener = (event, handler) => {
    if (typeof handler !== 'function') return () => {};
    const type = String(event || '');
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(handler);
    return () => {
      const set = listeners.get(type);
      if (set) set.delete(handler);
    };
  };
  const removeListener = (event, handler) => {
    const set = listeners.get(String(event || ''));
    if (set) set.delete(handler);
  };
  const primitiveObject = (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    const output = {};
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined || value === null || typeof value === 'function') continue;
      output[String(key)] =
        typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string'
          ? value
          : String(value);
    }
    return output;
  };
  const serializeNode = (input, mountHandlers, depth = 0) => {
    if (depth > 12) throw new Error('界面层级过深');
    if (typeof input === 'string' || typeof input === 'number' || typeof input === 'boolean') {
      return String(input);
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('无效的界面节点');
    const node = {};
    if (input.tag !== undefined) node.tag = String(input.tag);
    if (input.text !== undefined) node.text = String(input.text);
    if (input.attrs && typeof input.attrs === 'object') node.attrs = primitiveObject(input.attrs);
    if (input.style && typeof input.style === 'object') node.style = primitiveObject(input.style);
    if (input.on && typeof input.on === 'object') {
      const on = {};
      for (const [event, fn] of Object.entries(input.on)) {
        if (typeof fn !== 'function') continue;
        const id = 'h' + ++handlerSeq;
        mountHandlers.set(id, fn);
        on[String(event)] = id;
      }
      if (Object.keys(on).length) node.on = on;
    }
    if (Array.isArray(input.children)) {
      node.children = input.children.map((child) => serializeNode(child, mountHandlers, depth + 1));
    }
    return node;
  };
  const updateMount = (id, spec) => {
    if (!handlerStore.has(id)) return;
    const mountHandlers = new Map();
    const serialized = serializeNode(spec, mountHandlers);
    handlerStore.set(id, mountHandlers);
    post({ kind: 'update', id, spec: serialized });
  };
  const removeMount = (id) => {
    if (!handlerStore.has(id)) return;
    handlerStore.delete(id);
    post({ kind: 'remove', id });
  };
  const ctx = {
    plugin: { name: pluginName, version: String(meta.version || '') },
    ui: {
      mount(slot, spec) {
        const id = 'm' + ++mountSeq;
        try {
          const mountHandlers = new Map();
          const serialized = serializeNode(spec, mountHandlers);
          handlerStore.set(id, mountHandlers);
          post({ kind: 'mount', id, slot: String(slot || ''), spec: serialized });
        } catch (error) {
          reportError(error);
        }
        return {
          id,
          update(nextSpec) {
            try {
              updateMount(id, nextSpec);
            } catch (error) {
              reportError(error);
            }
          },
          remove() {
            removeMount(id);
          },
        };
      },
      update(id, spec) {
        try {
          updateMount(String(id || ''), spec);
        } catch (error) {
          reportError(error);
        }
      },
      remove(id) {
        removeMount(String(id || ''));
      },
      toast(message, type) {
        post({ kind: 'toast', message: String(message || ''), type: String(type || 'info') });
      },
    },
    events: {
      on: addListener,
      off: removeListener,
    },
  };
  ctx.on = ctx.events.on;
  ctx.off = ctx.events.off;

  try {
    window.alert = () => {};
    window.confirm = () => false;
    window.prompt = () => null;
  } catch {}

  window.addEventListener('message', (event) => {
    if (event.source !== hostWindow) return;
    const data = event.data;
    if (!data || data.source !== 'dsh-plugin-host') return;
    if (data.kind === 'event') {
      const handlers = handlerStore.get(String(data.id || ''));
      const handler = handlers && handlers.get(String(data.handlerId || ''));
      if (handler) safeCall(handler, [data.event || {}, ctx]);
      return;
    }
    if (data.kind === 'state' || data.kind === 'route' || data.kind === 'log') {
      const payload = data.kind === 'state' ? data.state : data.kind === 'route' ? data.route : data.entry;
      const set = listeners.get(data.kind);
      if (set) {
        for (const handler of [...set]) safeCall(handler, [payload, ctx]);
      }
      return;
    }
    if (data.kind === 'dispose') {
      const set = listeners.get('dispose');
      if (set) {
        for (const handler of [...set]) safeCall(handler, [ctx]);
      }
      listeners.clear();
      handlerStore.clear();
    }
  });

  post({ kind: 'ready' });
  try {
    const runner = new Function('ctx', '"use strict";\n' + String(meta.source || ''));
    runner(ctx);
  } catch (error) {
    reportError(error);
  }
}

const IFRAME_BOOTSTRAP = `(${pluginIframeBootstrap.toString()})();`;

function buildSrcdoc(manifest) {
  const meta = JSON.stringify({
    name: manifest.name,
    version: manifest.version,
    source: manifest.source,
  })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval';"><script id="dsh-plugin-meta" type="application/json">${meta}</script></head><body><script>${IFRAME_BOOTSTRAP}</script></body></html>`;
}

function isSafeUrl(value, { dataImage = false, imageSource = false } = {}) {
  const text = String(value || '').trim();
  if (!text) return true;
  let url;
  try {
    url = new URL(text, location.href);
  } catch {
    return false;
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') return !imageSource;
  if (dataImage && /^data:image\//i.test(text)) return true;
  if (!dataImage && (url.protocol === 'mailto:' || url.protocol === 'tel:')) return true;
  return false;
}

export class PluginUi {
  constructor({ ui, actions, host }) {
    this.ui = ui;
    this.actions = actions;
    this.host = host;
    this.records = new Map();
    this.byWindow = new Map();
    this.mounts = new Map();
    this.slotContainers = new Map();
    this.frameRoot = null;
    this.state = null;
    this.stateJson = '';
    this.loading = false;
    this.pendingReload = false;
    this.loaded = false;
    this.unavailable = false;
    this.retryAfter = 0;
    this.routeTimer = null;
    this.lastRouteHref = location.href;
    this.recentLogs = [];
    this.messageHandler = (event) => this.handleMessage(event);
    window.addEventListener('message', this.messageHandler);
  }

  async load() {
    if (!this.actions?.listPluginUi || this.unavailable) return false;
    if (!this.ui?.store?.token) return false;
    if (this.loading) {
      this.pendingReload = true;
      return false;
    }
    this.loading = true;
    try {
      const result = await this.actions.listPluginUi();
      const incoming = new Map();
      for (const item of Array.isArray(result?.plugins) ? result.plugins : []) {
        if (!item || !item.name || typeof item.client !== 'string' || !item.client.trim()) continue;
        incoming.set(String(item.name), {
          name: String(item.name),
          version: String(item.version || ''),
          source: item.client,
        });
      }
      for (const [name, record] of [...this.records]) {
        const next = incoming.get(name);
        if (!next || next.source !== record.source || next.version !== record.version) {
          this.unloadRecord(record);
        }
      }
      for (const manifest of incoming.values()) {
        if (this.records.has(manifest.name)) continue;
        this.loadRecord(manifest);
      }
      this.loaded = true;
      this.retryAfter = 0;
      this.startRouteWatch();
      return true;
    } catch (error) {
      if (error?.code === 'UNKNOWN_METHOD' || /未知\s*RPC|方法不存在|not found/i.test(error?.message || '')) {
        this.unavailable = true;
        console.warn('[dsh-plugin-ui] 当前桥接服务不支持 plugins.client');
      } else {
        this.retryAfter = Date.now() + 5000;
        console.warn('[dsh-plugin-ui] 读取插件界面失败:', error?.message || error);
      }
      return false;
    } finally {
      this.loading = false;
      if (this.pendingReload) {
        this.pendingReload = false;
        setTimeout(() => this.load(), 0);
      }
    }
  }

  async reload() {
    this.unavailable = false;
    this.loaded = false;
    return this.load();
  }

  loadRecord(manifest) {
    if (!this.frameRoot) {
      this.frameRoot = document.createElement('div');
      this.frameRoot.className = 'dsh-plugin-frames';
      this.frameRoot.setAttribute('data-dsh-ui', '1');
      this.frameRoot.setAttribute('aria-hidden', 'true');
      this.frameRoot.style.cssText =
        'position:fixed;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;';
      document.body.append(this.frameRoot);
    }
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.tabIndex = -1;
    iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none;';
    const record = {
      name: manifest.name,
      version: manifest.version,
      source: manifest.source,
      iframe,
      window: null,
      ready: false,
      lastErrorAt: 0,
    };
    this.records.set(record.name, record);
    iframe.srcdoc = buildSrcdoc(manifest);
    this.frameRoot.append(iframe);
    record.window = iframe.contentWindow;
    if (record.window) this.byWindow.set(record.window, record);
  }

  unloadRecord(record) {
    for (const [id, mount] of [...this.mounts]) {
      if (mount.plugin !== record.name) continue;
      mount.el.remove();
      this.mounts.delete(id);
    }
    if (record.window) this.byWindow.delete(record.window);
    record.iframe.remove();
    this.records.delete(record.name);
    if (this.records.size === 0) {
      this.state = null;
      this.stateJson = '';
    }
  }

  unloadAll() {
    for (const record of [...this.records.values()]) this.unloadRecord(record);
  }

  handleMessage(event) {
    const record = this.byWindow.get(event.source);
    if (!record) return;
    const data = event.data;
    if (!data || data.source !== 'dsh-plugin') return;
    if (data.kind === 'ready') {
      record.ready = true;
      this.sendState(record);
      this.sendRoute(record);
      for (const entry of this.recentLogs) this.sendMessage(record, { kind: 'log', entry });
      return;
    }
    if (data.kind === 'mount') {
      this.mountPlugin(record, data);
      return;
    }
    if (data.kind === 'update') {
      this.updatePlugin(record, data);
      return;
    }
    if (data.kind === 'remove') {
      this.removePlugin(record, data);
      return;
    }
    if (data.kind === 'toast') {
      this.ui.toast(String(data.message || '').slice(0, 600), data.type || 'info', 3500);
      return;
    }
    if (data.kind === 'error') {
      this.reportError(record, String(data.message || '未知错误'));
    }
  }

  reportError(record, message) {
    const now = Date.now();
    console.warn(`[dsh-plugin-ui] ${record.name}: ${message}`);
    if (now - record.lastErrorAt > 4000) {
      record.lastErrorAt = now;
      this.ui.toast(`插件 ${record.name} 界面出错: ${message}`.slice(0, 700), 'error', 5000);
    }
  }

  sendMessage(record, message) {
    try {
      record.window?.postMessage({ source: 'dsh-plugin-host', ...message }, '*');
    } catch {}
  }

  sendState(record) {
    const state = this.state || this.safeState(this.ui.state || {});
    this.sendMessage(record, { kind: 'state', state });
  }

  sendRoute(record) {
    this.sendMessage(record, { kind: 'route', route: this.routeInfo() });
  }

  broadcast(kind, payload) {
    for (const record of this.records.values()) {
      if (record.ready) this.sendMessage(record, { kind, ...payload });
    }
  }

  onState(state) {
    if (
      state?.connectionState?.ok === true &&
      !this.loaded &&
      !this.loading &&
      this.unavailable === false &&
      Date.now() >= this.retryAfter
    ) {
      this.load();
    }
    if (this.records.size === 0) {
      this.state = null;
      this.stateJson = '';
      return;
    }
    const safe = this.safeState(state || {});
    const serialized = JSON.stringify(safe);
    if (serialized !== this.stateJson) {
      this.state = safe;
      this.stateJson = serialized;
      this.broadcast('state', { state: safe });
    }
  }

  emitLog(entry) {
    const safe = {
      time: String(entry?.time || ''),
      level: String(entry?.level || 'info'),
      text: String(entry?.text || '').slice(0, 2000),
    };
    this.recentLogs.push(safe);
    if (this.recentLogs.length > 60) this.recentLogs.shift();
    this.broadcast('log', { entry: safe });
  }

  clearLogs() {
    this.recentLogs = [];
  }

  safeState(state) {
    const plan = Array.isArray(state.plan)
      ? state.plan.map((step) => ({ text: String(step?.text || ''), status: String(step?.status || 'pending') }))
      : [];
    const connection = state.connectionState || {};
    return {
      running: !!state.running,
      armed: !!state.armed,
      paused: !!state.paused,
      phase: String(state.phase || 'off'),
      compressing: !!state.compressing,
      toolCount: Number(state.toolCount) || 0,
      plan,
      planNote: String(state.planNote || ''),
      usage: {
        toolCalls: Number(state.usage?.toolCalls) || 0,
      },
      workspace: String(state.workspace || ''),
      connection: {
        ok: connection.ok === true ? true : connection.ok === false ? false : null,
        message: String(connection.message || '').slice(0, 500),
      },
      route: this.routeInfo(),
    };
  }

  routeInfo() {
    return {
      href: location.href,
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
    };
  }

  startRouteWatch() {
    if (this.routeTimer) return;
    this.lastRouteHref = location.href;
    this.routeTimer = setInterval(() => {
      if (location.href === this.lastRouteHref) return;
      this.lastRouteHref = location.href;
      this.broadcast('route', { route: this.routeInfo() });
    }, 800);
  }

  attachSlot(name, container) {
    if (!SLOT_NAMES.has(name) || !container) return;
    const current = this.slotContainers.get(name);
    if (current === container && current.isConnected) return;
    this.slotContainers.set(name, container);
    for (const mount of this.mounts.values()) {
      if (mount.slot === name) container.append(mount.el);
    }
  }

  mountPlugin(record, data) {
    const slot = String(data.slot || '');
    const localId = String(data.id || '');
    if (!SLOT_NAMES.has(slot)) return this.reportError(record, `不支持的界面槽位: ${slot}`);
    if (!localId || localId.length > 120) return this.reportError(record, '界面挂载 ID 无效');
    const uniqueId = `${record.name}:${localId}`;
    let spec;
    try {
      spec = this.sanitizeNode(data.spec, { nodes: 0 });
    } catch (error) {
      return this.reportError(record, error.message);
    }
    const el = this.createNode(spec, record, localId);
    const existing = this.mounts.get(uniqueId);
    if (existing) existing.el.remove();
    const mount = { id: uniqueId, localId, plugin: record.name, slot, el };
    this.mounts.set(uniqueId, mount);
    let container = this.slotContainers.get(slot);
    if (!container || !container.isConnected) {
      container = this.ui.ensurePluginSlot?.(slot) || null;
    }
    if (container) {
      if (container.isConnected && this.slotContainers.get(slot) !== container) {
        this.attachSlot(slot, container);
      }
      if (el.parentElement !== container && container.isConnected) container.append(el);
    }
  }

  updatePlugin(record, data) {
    const uniqueId = `${record.name}:${String(data.id || '')}`;
    const mount = this.mounts.get(uniqueId);
    if (!mount) return;
    let spec;
    try {
      spec = this.sanitizeNode(data.spec, { nodes: 0 });
    } catch (error) {
      return this.reportError(record, error.message);
    }
    const el = this.createNode(spec, record, mount.localId);
    if (mount.el.parentNode) mount.el.replaceWith(el);
    mount.el = el;
  }

  removePlugin(record, data) {
    const uniqueId = `${record.name}:${String(data.id || '')}`;
    const mount = this.mounts.get(uniqueId);
    if (!mount) return;
    mount.el.remove();
    this.mounts.delete(uniqueId);
  }

  sanitizeNode(node, state, depth = 0) {
    if (depth > MAX_DEPTH) throw new Error('界面层级过深');
    if (typeof node === 'string' || typeof node === 'number' || typeof node === 'boolean') {
      const text = String(node);
      if (text.length > MAX_TEXT) throw new Error('界面文本过长');
      state.nodes += 1;
      if (state.nodes > MAX_NODES) throw new Error('界面节点过多');
      return text;
    }
    if (!node || typeof node !== 'object' || Array.isArray(node)) throw new Error('无效的界面节点');
    const tag = String(node.tag || 'span').toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) throw new Error(`不支持的标签: ${tag}`);
    state.nodes += 1;
    if (state.nodes > MAX_NODES) throw new Error('界面节点过多');
    const out = { tag };
    if (node.text !== undefined) {
      const text = String(node.text);
      if (text.length > MAX_TEXT) throw new Error('界面文本过长');
      out.text = text;
    }
    if (node.attrs !== undefined) {
      if (!node.attrs || typeof node.attrs !== 'object' || Array.isArray(node.attrs)) {
        throw new Error('界面属性无效');
      }
      out.attrs = {};
      for (const [rawKey, rawValue] of Object.entries(node.attrs)) {
        const key = String(rawKey).toLowerCase();
        if (key.startsWith('on')) throw new Error(`不允许属性: ${key}`);
        if (
          !ALLOWED_ATTRS.has(key) &&
          !/^data-[a-z0-9_-]+$/.test(key) &&
          !/^aria-[a-z0-9_-]+$/.test(key)
        ) {
          throw new Error(`不允许属性: ${key}`);
        }
        if (rawValue === undefined || rawValue === null) continue;
        if (typeof rawValue === 'function' || typeof rawValue === 'object') {
          throw new Error(`属性 ${key} 的值无效`);
        }
        const value = typeof rawValue === 'boolean' ? rawValue : String(rawValue);
        if (key === 'href' && !isSafeUrl(value)) throw new Error('链接地址不允许');
        if (key === 'src' && !isSafeUrl(value, { dataImage: true, imageSource: true })) {
          throw new Error('资源地址不允许');
        }
        if (key === 'target' && String(value) !== '_blank') throw new Error('target 只允许 _blank');
        out.attrs[key] = value;
      }
    }
    if (node.style !== undefined) {
      if (!node.style || typeof node.style !== 'object' || Array.isArray(node.style)) {
        throw new Error('界面样式无效');
      }
      out.style = {};
      for (const [rawProp, rawValue] of Object.entries(node.style)) {
        const prop = String(rawProp);
        if (!ALLOWED_STYLE_PROPS.has(prop)) throw new Error(`不允许样式: ${prop}`);
        const value = String(rawValue);
        if (/(url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:)/i.test(value)) {
          throw new Error(`不允许样式值: ${prop}`);
        }
        out.style[prop] = value;
      }
    }
    if (node.on !== undefined) {
      if (!node.on || typeof node.on !== 'object' || Array.isArray(node.on)) {
        throw new Error('界面事件无效');
      }
      out.on = {};
      for (const [rawEvent, rawHandlerId] of Object.entries(node.on)) {
        const event = String(rawEvent).toLowerCase();
        if (!ALLOWED_EVENTS.has(event)) throw new Error(`不允许事件: ${event}`);
        const handlerId = String(rawHandlerId || '');
        if (!handlerId || handlerId.length > 80) throw new Error('事件处理器无效');
        out.on[event] = handlerId;
      }
    }
    if (node.children !== undefined) {
      if (!Array.isArray(node.children)) throw new Error('界面子节点必须是数组');
      out.children = node.children.map((child) => this.sanitizeNode(child, state, depth + 1));
    }
    return out;
  }

  createNode(spec, record, mountId) {
    if (typeof spec === 'string') return document.createTextNode(spec);
    const el = document.createElement(spec.tag);
    const attrs = spec.attrs || {};
    if (spec.tag === 'button' && attrs.type === undefined) el.type = 'button';
    if (spec.tag === 'img' && attrs.alt === undefined) el.alt = '';
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'class') {
        el.className = String(value);
        continue;
      }
      if (key === 'value' && ['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'BUTTON'].includes(el.tagName)) {
        el.value = String(value);
        continue;
      }
      if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'multiple' || key === 'hidden') {
        el[key] = value === true || value === 'true' || value === '';
        continue;
      }
      if (key === 'readonly') {
        el.readOnly = value === true || value === 'true' || value === '';
        continue;
      }
      if (key === 'target') {
        el.setAttribute('target', String(value));
        if (String(value) === '_blank') el.setAttribute('rel', 'noopener noreferrer');
        continue;
      }
      el.setAttribute(key, String(value));
    }
    if (spec.style) {
      for (const [prop, value] of Object.entries(spec.style)) {
        try {
          el.style[prop] = value;
        } catch {}
      }
    }
    if (spec.text !== undefined) el.append(document.createTextNode(spec.text));
    for (const child of spec.children || []) el.append(this.createNode(child, record, mountId));
    for (const [event, handlerId] of Object.entries(spec.on || {})) {
      el.addEventListener(event, (domEvent) => {
        this.sendMessage(record, {
          kind: 'event',
          id: mountId,
          handlerId,
          event: this.eventPayload(domEvent),
        });
      });
    }
    return el;
  }

  eventPayload(event) {
    const target = event.target;
    return {
      type: String(event.type || ''),
      key: String(event.key || ''),
      code: String(event.code || ''),
      shiftKey: !!event.shiftKey,
      ctrlKey: !!event.ctrlKey,
      altKey: !!event.altKey,
      metaKey: !!event.metaKey,
      detail: typeof event.detail === 'number' ? event.detail : null,
      value: target && 'value' in target ? String(target.value ?? '') : undefined,
      checked: target && 'checked' in target ? !!target.checked : undefined,
      target: target
        ? {
            tagName: String(target.tagName || ''),
            id: String(target.id || ''),
            name: String(target.name || ''),
            value: target.value !== undefined ? String(target.value) : '',
            checked: target.checked !== undefined ? !!target.checked : false,
          }
        : null,
    };
  }

  destroy() {
    window.removeEventListener('message', this.messageHandler);
    if (this.routeTimer) clearInterval(this.routeTimer);
    this.routeTimer = null;
    this.unloadAll();
    this.frameRoot?.remove();
  }
}

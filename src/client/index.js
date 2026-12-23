import cssText from './styles.css';
import { BridgeClient } from './transport.js';
import { Host } from './host.js';
import { Runtime } from './runtime.js';
import { Store } from './store.js';
import { UI } from './ui.js';

function injectStyles() {
  if (document.getElementById('dsh-style')) return;
  const style = document.createElement('style');
  style.id = 'dsh-style';
  style.textContent = cssText;
  (document.head || document.documentElement).append(style);
}

function boot() {
  if (window.__DSH_WEBTOHARNESS_BOOTED__) return;
  try {
    if (
      typeof unsafeWindow !== 'undefined' &&
      unsafeWindow !== window &&
      unsafeWindow.__DSH_WEBTOHARNESS_BOOTED__
    ) {
      return;
    }
  } catch {}
  window.__DSH_WEBTOHARNESS_BOOTED__ = true;
  try {
    if (typeof unsafeWindow !== 'undefined' && unsafeWindow !== window) {
      unsafeWindow.__DSH_WEBTOHARNESS_BOOTED__ = true;
    }
  } catch {}
  injectStyles();

  const store = new Store();
  const host = new Host();
  const bridge = new BridgeClient(store);
  let runtime = null;
  let ui = null;

  const actions = {
    toggleArmed: () => runtime.toggleArmed(),
    setArmed: (value) => runtime.setArmed(value),
    resume: () => runtime.resume(),
    testConnection: () => runtime.testConnection(),
    setBaseUrl: (value) => runtime.setBaseUrl(value),
    disconnect: () => runtime.disconnect(),
    togglePause: () => runtime.togglePause(),
    pickWorkspace: () => runtime.pickWorkspace(),
    setWorkspace: (path) => runtime.setWorkspace(path),
    setToken: (token) => runtime.setToken(token),
    updateSettings: (patch) => runtime.updateSettings(patch),
    compressContext: () => runtime.compressContext(),
    submitInterject: (text) => runtime.submitInterject(text),
    clearComposer: () => {
      const composer = host.getComposer();
      if (composer) runtime.setComposerValue(composer, '');
    },
    removeInterject: (id) => runtime.removeInterject(id),
    listPlugins: () => bridge.call('plugins.list', {}, { timeoutMs: 15_000 }),
    listPluginUi: () => bridge.call('plugins.client', {}, { timeoutMs: 15_000 }),
    savePlugin: async (name, code) => {
      const result = await bridge.call('plugins.save', { name, code }, { timeoutMs: 30_000 });
      await runtime.refreshTools(true);
      runtime.emit();
      await ui?.pluginUi?.reload?.();
      return result;
    },
    deletePlugin: async (name) => {
      const result = await bridge.call('plugins.remove', { name }, { timeoutMs: 30_000 });
      await runtime.refreshTools(true);
      runtime.emit();
      await ui?.pluginUi?.reload?.();
      return result;
    },
    reloadPlugins: async () => {
      const result = await bridge.call('plugins.reload', {}, { timeoutMs: 30_000 });
      await runtime.refreshTools(true);
      runtime.emit();
      await ui?.pluginUi?.reload?.();
      return result;
    },
    setPluginEnabled: async (name, enabled) => {
      let result;
      try {
        result = await bridge.call('plugins.setEnabled', { name, enabled }, { timeoutMs: 30_000 });
      } catch (error) {
        if (
          error.code === 'UNKNOWN_METHOD' ||
          /未知\s*RPC\s*方法|方法不存在|not found/i.test(error.message || '')
        ) {
          throw new Error(
            '当前桥接服务不支持插件启停（plugins.setEnabled）。请确认是从 webtodsh2 目录启动的桥接服务，并重启它。',
          );
        }
        throw error;
      }
      await runtime.refreshTools(true);
      runtime.emit();
      await ui?.pluginUi?.reload?.();
      return result;
    },
    getPluginTemplate: async () => (await bridge.call('plugins.template', {}, { timeoutMs: 10_000 })).code,
  };

  ui = new UI({ host, store, actions });
  runtime = new Runtime({ host, store, bridge, ui });
  window.DSHWebtoHarness = { runtime, ui, store, host, bridge };
  ui.start();
  runtime.initialize();
}

if (document.body) boot();
else document.addEventListener('DOMContentLoaded', boot, { once: true });

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toolError } from './errors.js';

const PLUGIN_NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;
const TOOL_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;

function normalizeParam(param, index) {
  if (typeof param === 'string') {
    return { name: param, type: 'string', required: false, description: '' };
  }
  const name = param?.name || param?.key || param?.k || `arg${index + 1}`;
  const type = param?.type || 'string';
  return {
    name,
    type,
    required: Boolean(param?.required ?? param?.req),
    description: param?.description || param?.desc || param?.d || '',
  };
}

function normalizeTool(pluginName, plugin, tool) {
  if (!tool || typeof tool !== 'object') throw new Error('工具定义必须是对象');
  if (!TOOL_NAME_RE.test(tool.name || '')) throw new Error(`工具名无效: ${tool.name}`);
  if (typeof tool.execute !== 'function') throw new Error(`工具 ${tool.name} 缺少 execute`);
  const rawName = tool.name;
  const name = rawName.startsWith(pluginName + '.') ? rawName : `${pluginName}.${rawName}`;
  const argsSource = tool.args || tool.parameters || tool.params || [];
  const args = Array.isArray(argsSource) ? argsSource.map(normalizeParam) : [];
  return {
    name,
    title: tool.title || rawName,
    description: tool.description || plugin.description || '',
    args,
    risk: tool.risk || plugin.risk || 'write',
    source: `plugin:${pluginName}`,
    plugin: pluginName,
    execute: (input, ctx) => tool.execute(input, ctx),
  };
}

export class PluginManager {
  constructor({ registry, workspace, backups, exec, net, pluginDir }) {
    this.registry = registry;
    this.workspace = workspace;
    this.backups = backups;
    this.exec = exec;
    this.net = net;
    this.pluginDir = pluginDir;
    this.plugins = new Map();
    this.errors = [];
    this.disabled = new Set();
    fs.mkdirSync(this.pluginDir, { recursive: true });
    this.loadState();
  }

  get stateFile() {
    return path.join(this.workspace.metadataDir, 'plugins.json');
  }

  loadState() {
    try {
      if (!fs.existsSync(this.stateFile)) return;
      const value = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
      if (Array.isArray(value?.disabled)) this.disabled = new Set(value.disabled.filter((item) => typeof item === 'string'));
    } catch {}
  }

  saveState() {
    try {
      fs.mkdirSync(this.workspace.metadataDir, { recursive: true });
      fs.writeFileSync(this.stateFile, JSON.stringify({ disabled: [...this.disabled].sort() }, null, 2), 'utf8');
    } catch {}
  }

  pluginFiles() {
    return fs
      .readdirSync(this.pluginDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(mjs|js)$/i.test(entry.name) && !entry.name.startsWith('.') && !entry.name.startsWith('_'))
      .map((entry) => entry.name)
      .sort();
  }

  makeContext(plugin, file) {
    const manager = this;
    const ws = this.workspace;
    const abs = (p) => ws.resolve(p);
    const capabilities = new Set(
      Array.isArray(plugin.capabilities) ? plugin.capabilities : ['fs', 'exec', 'net'],
    );
    const requireCapability = (capability) => {
      if (!capabilities.has(capability)) {
        throw new Error(`插件 ${plugin.name} 未声明 ${capability} 能力`);
      }
    };
    return {
      workspace: ws.root,
      pluginName: plugin.name,
      pluginDir: this.pluginDir,
      pluginFile: file,
      capabilities: [...capabilities],
      metadata: {
        name: plugin.name,
        version: plugin.version || '0.0.0',
        description: plugin.description || '',
      },
      log: (...parts) => console.log(`[plugin:${plugin.name}]`, ...parts),
      fs: {
        resolve: (p, options) => (requireCapability('fs'), ws.resolve(p, options)),
        exists: (p) => (requireCapability('fs'), fs.existsSync(abs(p))),
        stat: (p) => (requireCapability('fs'), fs.statSync(abs(p))),
        list: (p = '.') => (requireCapability('fs'), fs.readdirSync(abs(p))),
        readText: (p) => (requireCapability('fs'), fs.readFileSync(abs(p), 'utf8')),
        readBytes: (p) => (requireCapability('fs'), fs.readFileSync(abs(p))),
        writeText: (p, content, options = {}) => {
          requireCapability('fs');
          const target = ws.resolve(p, { write: true, force: !!options.force });
          fs.mkdirSync(path.dirname(target), { recursive: true });
          manager.backups.backupFile(target);
          fs.writeFileSync(target, content, 'utf8');
          manager.backups.audit('plugin.write', target, plugin.name);
          return target;
        },
        writeBytes: (p, content, options = {}) => {
          requireCapability('fs');
          const target = ws.resolve(p, { write: true, force: !!options.force });
          fs.mkdirSync(path.dirname(target), { recursive: true });
          manager.backups.backupFile(target);
          fs.writeFileSync(target, content);
          manager.backups.audit('plugin.write', target, plugin.name);
          return target;
        },
        mkdir: (p) => (requireCapability('fs'), fs.mkdirSync(abs(p), { recursive: true })),
        remove: (p) => {
          requireCapability('fs');
          const target = ws.resolve(p, { write: true });
          fs.rmSync(target, { recursive: true, force: true });
        },
      },
      exec: async (command, options = {}) => {
        requireCapability('exec');
        const result = await manager.exec.run({ command, ...options });
        return result;
      },
      fetch: (options) => {
        requireCapability('net');
        return manager.net.fetch(options);
      },
    };
  }

  async importPlugin(file) {
    const url = pathToFileURL(file).href + `?t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const module = await import(url);
    const plugin = module.default;
    if (!plugin || typeof plugin !== 'object') throw new Error('插件必须默认导出一个对象');
    if (!PLUGIN_NAME_RE.test(plugin.name || '')) {
      throw new Error('插件 name 必须匹配小写字母、数字、点、下划线和连字符');
    }
    const tools = Array.isArray(plugin.tools) ? plugin.tools : [];
    const client = plugin.client === undefined ? '' : plugin.client;
    if (typeof client !== 'string') throw new Error('插件 client 必须是浏览器端 JavaScript 字符串');
    if (client.length > 200_000) throw new Error('插件 client 代码过长（最多 200000 字符）');
    if (!tools.length && !client.trim()) throw new Error('插件必须提供非空 tools 数组或 client 界面代码');
    return plugin;
  }

  async loadAll() {
    this.registry.removeBySourcePrefix('plugin:');
    this.plugins = new Map();
    this.errors = [];
    for (const file of this.pluginFiles()) {
      const full = path.join(this.pluginDir, file);
      let loadedName = null;
      try {
        const plugin = await this.importPlugin(full);
        loadedName = plugin.name;
        if (this.plugins.has(plugin.name)) {
          throw new Error(`插件名重复: ${plugin.name}`);
        }
        const pluginContext = this.makeContext(plugin, full);
        const tools = (Array.isArray(plugin.tools) ? plugin.tools : []).map((tool) => {
          const normalized = normalizeTool(plugin.name, plugin, tool);
          normalized.execute = (input) => tool.execute(input, pluginContext);
          return normalized;
        });
        const seen = new Set();
        for (const tool of tools) {
          if (seen.has(tool.name)) throw new Error(`插件内部工具名重复: ${tool.name}`);
          seen.add(tool.name);
          if (!this.disabled.has(plugin.name)) this.registry.register(tool);
        }
        this.plugins.set(plugin.name, {
          name: plugin.name,
          version: plugin.version || '0.0.0',
          description: plugin.description || '',
          file,
          enabled: !this.disabled.has(plugin.name),
          capabilities: pluginContext.capabilities,
          tools: tools.map((tool) => ({ name: tool.name, title: tool.title, risk: tool.risk })),
          client: typeof plugin.client === 'string' ? plugin.client : '',
          hasUi: typeof plugin.client === 'string' && !!plugin.client.trim(),
        });
      } catch (error) {
        const guessed = loadedName || file.replace(/\.(mjs|js)$/i, '');
        this.registry.removeBySource(`plugin:${guessed}`);
        this.errors.push({ file, message: error?.message || String(error) });
      }
    }
    this.plugins = new Map([...this.plugins.entries()].sort(([a], [b]) => a.localeCompare(b)));
    return this.list();
  }

  list() {
    return {
      plugins: [...this.plugins.values()],
      errors: this.errors,
      dir: this.pluginDir,
    };
  }

  clientPlugins() {
    return [...this.plugins.values()]
      .filter((plugin) => plugin.enabled && plugin.hasUi && plugin.client)
      .map((plugin) => ({ name: plugin.name, version: plugin.version, client: plugin.client }));
  }

  async save({ name, code } = {}) {
    const cleanName = String(name || '').trim().replace(/\.(mjs|js)$/i, '');
    if (!PLUGIN_NAME_RE.test(cleanName)) {
      throw toolError('BAD_PLUGIN_NAME', '插件名必须由小写字母、数字、点、下划线和连字符组成');
    }
    if (typeof code !== 'string' || !code.trim()) throw toolError('BAD_PLUGIN_CODE', '插件源码不能为空');
    const target = path.join(this.pluginDir, `${cleanName}.mjs`);
    const validationFile = path.join(
      this.pluginDir,
      `.validate-${cleanName}-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`,
    );
    let previous = null;
    try {
      previous = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
      fs.writeFileSync(validationFile, code, 'utf8');
      const plugin = await this.importPlugin(validationFile);
      if (plugin.name !== cleanName) {
        throw new Error(`源码中的 name 必须是 "${cleanName}"，实际为 "${plugin.name}"`);
      }
      fs.writeFileSync(target, code, 'utf8');
      await this.loadAll();
      const failed = this.errors.find((item) => item.file === `${cleanName}.mjs`);
      if (failed) throw new Error(failed.message);
      return { name: cleanName, file: target, ...this.list() };
    } catch (error) {
      try {
        if (previous === null) fs.rmSync(target, { force: true });
        else fs.writeFileSync(target, previous, 'utf8');
        await this.loadAll();
      } catch {}
      throw toolError('PLUGIN_SAVE_FAILED', error?.message || String(error));
    } finally {
      try {
        fs.rmSync(validationFile, { force: true });
      } catch {}
    }
  }

  async remove({ name } = {}) {
    const plugin = this.plugins.get(name);
    if (!plugin) throw toolError('PLUGIN_NOT_FOUND', `插件不存在: ${name}`);
    const full = path.join(this.pluginDir, plugin.file);
    fs.rmSync(full, { force: true });
    await this.loadAll();
    return { name, ...this.list() };
  }

  async setEnabled({ name, enabled } = {}) {
    if (!name) throw toolError('BAD_PLUGIN_NAME', '缺少插件名');
    const plugin = this.plugins.get(name);
    if (!plugin) throw toolError('PLUGIN_NOT_FOUND', `插件不存在: ${name}`);
    if (enabled) this.disabled.delete(name);
    else this.disabled.add(name);
    this.saveState();
    await this.loadAll();
    return { name, ...this.list() };
  }
}

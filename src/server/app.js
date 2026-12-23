import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './config.js';
import { BackupManager } from './backup.js';
import { registerBuiltins } from './builtin-tools.js';
import { BridgeError, forbidden, notFound, serializeError, toolError } from './errors.js';
import { ExecManager } from './exec-tools.js';
import {
  applyCors,
  contentTypeFor,
  fail,
  isAuthorized,
  ok,
  originAllowed,
  parseMethod,
  readJsonBody,
  requireOrigin,
  sendJson,
  sendUnexpected,
} from './http.js';
import { createNetTools } from './net-tools.js';
import { PluginManager } from './plugin-manager.js';
import { ToolRegistry } from './registry.js';
import { Workspace, pickFolder } from './workspace.js';

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = APP_DIR.endsWith(path.join('src', 'server')) ? path.resolve(APP_DIR, '../..') : APP_DIR;

const PLUGIN_TEMPLATE = `export default {
  name: 'example',
  version: '1.0.0',
  description: '一个最小插件示例',
  risk: 'read',
  capabilities: [],
  tools: [
    {
      name: 'hello',
      description: '返回一句问候',
      args: [
        { name: 'who', type: 'string', required: false, description: '称呼' },
      ],
      async execute({ who = 'world' }, ctx) {
        return 'hello ' + who;
      },
    },
  ],
  // 可选界面：client: \`ctx.ui.mount('composer', { tag: 'button', attrs: { class: 'dsh-plugin-button' }, children: ['示例'], on: { click() { ctx.ui.toast('来自插件'); } } });\`,
};
`;

function sanitizePluginData(data) {
  return {
    plugins: Array.isArray(data?.plugins)
      ? data.plugins.map((plugin) => ({
          name: plugin.name,
          version: plugin.version,
          description: plugin.description,
          enabled: plugin.enabled !== false,
          capabilities: Array.isArray(plugin.capabilities) ? plugin.capabilities : [],
          tools: Array.isArray(plugin.tools)
            ? plugin.tools.map((tool) => ({ name: tool.name, title: tool.title, risk: tool.risk }))
            : [],
          hasUi: !!plugin.hasUi,
        }))
      : [],
    errors: Array.isArray(data?.errors)
      ? data.errors.map((error) => ({ message: error.message }))
      : [],
  };
}

export async function createApp(overrides = {}) {
  const config = { ...readConfig(), ...overrides };
  const workspace = new Workspace(config.initialWorkspace);
  const backups = new BackupManager(workspace);
  const registry = new ToolRegistry();
  const exec = new ExecManager(workspace, { defaultTimeout: config.execTimeoutMs });
  const net = createNetTools({
    workspace,
    backups,
    options: { maxFetchBytes: config.maxFetchBytes, fetchTimeoutMs: config.fetchTimeoutMs },
  });
  registerBuiltins(registry, { workspace, backups, exec, net });
  const plugins = new PluginManager({
    registry,
    workspace,
    backups,
    exec,
    net,
    pluginDir: config.pluginDir,
  });
  await plugins.loadAll();

  registry.register({
    name: 'plugins.help',
    title: '插件开发帮助',
    description: '返回新插件的最小 ESM 模板、注册规则和上下文能力。',
    args: [],
    risk: 'read',
    source: 'builtin',
    execute: () =>
      [
        '使用 plugins.save 安装或更新插件：name 使用小写字母、数字、点、下划线和连字符。',
        '默认导出一个对象，name 与传入的 name 保持一致。',
        'tools 数组中每个工具会自动注册为 <插件名>.<工具名>。',
        '工具 execute(args, ctx) 可以使用 ctx.fs、ctx.exec、ctx.fetch、ctx.workspace、ctx.log。',
        'capabilities 可声明 fs、exec、net；不写时三者都允许。插件代码本身仍是受信任的本地 Node.js 代码。',
        '可选 client 是浏览器端 JavaScript 字符串，运行在沙箱 iframe 中，通过 ctx.ui.mount(slot, spec) 添加界面，通过 ctx.events.on("state", handler)、on("route", handler)、on("log", handler) 监听。',
        'client 直接作为函数体执行，直接使用 ctx；不要写 export、import 或顶层 DOM 操作。',
        '有 client 时 tools 可以为空，用来制作纯界面插件；没有 client 时 tools 必须非空。',
        '可用槽位: composer、chip、menu、status、overlay、options、plugins。client 只能通过 ctx 操作宿主页面，不能直接访问外层 DOM。',
        'ui.mount 返回句柄，可调用 update(spec) / remove()；spec 支持 tag、text、attrs、style、children、on，on 可监听 click、input、change、keydown 等事件。',
        '保存后插件会立即热加载，无需重启服务。',
        '',
        '模板:',
        '```js',
        PLUGIN_TEMPLATE.trimEnd(),
        '```',
      ].join('\n'),
  });
  registry.register({
    name: 'plugins.list',
    title: '列出插件',
    description: '列出已加载插件及其工具。',
    args: [],
    risk: 'read',
    source: 'builtin',
    execute: () => sanitizePluginData(plugins.list()),
  });
  registry.register({
    name: 'plugins.save',
    title: '保存插件',
    description: '安装或更新并热加载一个插件。name 是插件名，code 是完整 ESM 源码（可包含 client 界面代码）。',
    args: [
      { name: 'name', type: 'string', required: true, description: '插件名' },
      { name: 'code', type: 'string', required: true, description: '完整插件源码' },
    ],
    risk: 'write',
    source: 'builtin',
    execute: (input) =>
      plugins.save(input).then((result) => ({ saved: result.name, ...sanitizePluginData(result) })),
  });
  registry.register({
    name: 'plugins.remove',
    title: '删除插件',
    description: '删除一个插件并热卸载其工具。',
    args: [{ name: 'name', type: 'string', required: true, description: '插件名' }],
    risk: 'write',
    source: 'builtin',
    execute: (input) =>
      plugins.remove(input).then((result) => ({ removed: result.name, ...sanitizePluginData(result) })),
  });
  registry.register({
    name: 'plugins.reload',
    title: '重载插件',
    description: '重新加载全部插件。',
    args: [],
    risk: 'write',
    source: 'builtin',
    execute: () => plugins.loadAll().then((result) => sanitizePluginData(result)),
  });
  registry.register({
    name: 'plugins.setEnabled',
    title: '启用或停用插件',
    description: '按插件名启用或停用插件；停用后其工具立即从工具清单移除，但文件保留。',
    args: [
      { name: 'name', type: 'string', required: true, description: '插件名' },
      { name: 'enabled', type: 'boolean', required: true, description: 'true 启用，false 停用' },
    ],
    risk: 'write',
    source: 'builtin',
    execute: (input) =>
      plugins
        .setEnabled(input)
        .then((result) => ({ name: result.name, enabled: !!input.enabled, ...sanitizePluginData(result) })),
  });

  const memoryFile = () => path.join(workspace.metadataDir, 'memory.md');
  registry.register({
    name: 'memory.read',
    title: '读取项目记忆',
    description: '读取项目约定和长期经验。',
    args: [],
    risk: 'read',
    source: 'builtin',
    execute: () => {
      const file = memoryFile();
      if (!fs.existsSync(file)) return '尚无项目记忆。确认有长期价值的约定后，可用 memory.append 记录。';
      const text = fs.readFileSync(file, 'utf8').trim();
      return text ? text.slice(0, 8000) : '项目记忆为空。';
    },
  });
  registry.register({
    name: 'memory.append',
    title: '追加项目记忆',
    description: '追加一条长期有用的项目约定、构建命令或踩坑经验。',
    args: [{ name: 'text', type: 'string', required: true, description: '要长期记住的一条内容' }],
    risk: 'write',
    source: 'builtin',
    execute: ({ text }) => {
      const value = String(text || '').trim();
      if (!value) throw new Error('记忆内容不能为空');
      const file = memoryFile();
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (!fs.existsSync(file)) fs.writeFileSync(file, '# 项目记忆\n\n', 'utf8');
      const line = `- [${new Date().toISOString().slice(0, 10)}] ${value.replace(/\s+/g, ' ')}\n`;
      fs.appendFileSync(file, line, 'utf8');
      backups.audit('memory.append', file, value.slice(0, 80));
      return '已追加项目记忆。';
    },
  });

  const context = { workspace, backups, exec, net, plugins, config, registry };
  let picking = false;

  const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const redactionMap = new Map();
  const addRedaction = (target, placeholder) => {
    if (!target) return;
    const resolved = path.resolve(target);
    const key = resolved.toLowerCase();
    if (!redactionMap.has(key)) redactionMap.set(key, [resolved, placeholder]);
  };
  addRedaction(workspace.root, '<workspace>');
  addRedaction(workspace.metadataDir, '<metadata>');
  addRedaction(config.pluginDir, '<plugin-store>');
  addRedaction(APP_ROOT, '<service>');
  const redactionPatterns = [];
  for (const [resolved, placeholder] of redactionMap.values()) {
    for (const variant of new Set([resolved, resolved.replace(/\\/g, '/'), resolved.replace(/\\/g, '\\\\')])) {
      redactionPatterns.push({ re: new RegExp(escapeRegExp(variant), 'gi'), placeholder });
    }
  }
  redactionPatterns.sort((a, b) => b.re.source.length - a.re.source.length);
  const redactText = (value) => {
    let text = String(value);
    for (const { re, placeholder } of redactionPatterns) text = text.replace(re, placeholder);
    return text;
  };
  const redactValue = (value) => {
    if (typeof value === 'string') return redactText(value);
    if (Array.isArray(value)) return value.map(redactValue);
    if (value && typeof value === 'object') {
      const result = {};
      for (const [key, item] of Object.entries(value)) result[key] = redactValue(item);
      return result;
    }
    return value;
  };
  const redactError = (error) => {
    const message = redactText(error?.message || String(error));
    const detail = error?.detail === undefined ? undefined : redactValue(error.detail);
    if (error instanceof BridgeError) {
      return new BridgeError(error.code, message, { status: error.status, detail });
    }
    const result = new Error(message);
    if (detail !== undefined) result.detail = detail;
    return result;
  };

  async function dispatch(method, params = {}) {
    switch (method) {
      case 'bridge.info':
        return {
          name: config.appName,
          version: config.version,
          workspace: workspace.root,
          metadataDir: workspace.metadataDir,
          platform: process.platform,
          features: [
            'plugins.setEnabled',
            'plugins.capabilities',
            'plugins.client',
            'memory.read',
            'memory.append',
          ],
        };
      case 'workspace.get':
        return { cwd: workspace.root };
      case 'workspace.set': {
        const cwd = workspace.set(params.path);
        return { cwd };
      }
      case 'workspace.pick': {
        const origin = params._origin;
        if (!origin) throw forbidden('选择目录必须从网页端发起');
        if (picking) throw toolError('PICK_BUSY', '已经有一个目录选择框在等待');
        picking = true;
        try {
          const selected = await pickFolder();
          const cwd = workspace.set(selected);
          return { cwd };
        } finally {
          picking = false;
        }
      }
      case 'tools.list':
        return redactValue(registry.list());
      case 'tools.invoke': {
        const name = String(params.name || '');
        try {
          return redactValue(await registry.invoke(name, params.args || {}, context));
        } catch (error) {
          throw redactError(error);
        }
      }
      case 'plugins.list':
        return plugins.list();
      case 'plugins.client':
        return { plugins: plugins.clientPlugins() };
      case 'plugins.save':
        return plugins.save(params);
      case 'plugins.remove':
        return plugins.remove(params);
      case 'plugins.reload':
        return plugins.loadAll();
      case 'plugins.setEnabled':
        return plugins.setEnabled(params);
      case 'plugins.template':
        return { code: PLUGIN_TEMPLATE };
      case 'workspace.pick_info':
        return { cwd: workspace.root };
      default:
        throw toolError('UNKNOWN_METHOD', `未知 RPC 方法: ${method}`);
    }
  }

  async function handleRpc(req, res) {
    if (!isAuthorized(req, config.token)) throw forbidden('Token 无效');
    const body = await readJsonBody(req, config.maxBodyBytes);
    const method = String(body.method || '');
    if (!method) throw toolError('BAD_REQUEST', '缺少 method');
    const params = body.params && typeof body.params === 'object' ? { ...body.params } : {};
    if (method === 'workspace.pick') {
      requireOrigin(req, config.allowedOrigins);
      params._origin = req.headers.origin;
    }
    const result = await dispatch(method, params);
    ok(res, result);
  }

  function sendDownload(req, res, pathname) {
    if (!isAuthorized(req, config.token)) throw forbidden('Token 无效');
    const query = new URL(req.url, 'http://127.0.0.1').searchParams;
    const requested = query.get('path');
    if (!requested) throw toolError('BAD_REQUEST', '缺少 path');
    const abs = workspace.resolve(requested);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw notFound('文件不存在');
    const stat = fs.statSync(abs);
    if (stat.size > 100 * 1024 * 1024) throw toolError('FILE_TOO_LARGE', '文件超过 100 MB');
    const buffer = fs.readFileSync(abs);
    const filename = path.basename(abs);
    res.statusCode = 200;
    res.setHeader('Content-Type', contentTypeFor(abs));
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.end(buffer);
  }

  async function handler(req, res) {
    try {
      if (!originAllowed(req, config.allowedOrigins)) throw forbidden('Origin 不在允许列表');
      applyCors(req, res, config.allowedOrigins);
      const route = parseMethod(req);
      if (route === 'OPTIONS') {
        res.statusCode = 204;
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-DSH-Token');
        res.setHeader('Access-Control-Max-Age', '86400');
        if (req.headers['access-control-request-private-network'] === 'true') {
          res.setHeader('Access-Control-Allow-Private-Network', 'true');
        }
        res.end();
        return;
      }
      if (route === 'GET /api/health') {
        ok(res, { name: config.appName, version: config.version });
        return;
      }
      if (route === 'POST /api/rpc') {
        await handleRpc(req, res);
        return;
      }
      if (route === 'GET /api/file') {
        sendDownload(req, res, '/api/file');
        return;
      }
      throw notFound('未找到接口');
    } catch (error) {
      if (error instanceof BridgeError) fail(res, error);
      else sendUnexpected(res, error);
    }
  }

  const server = createServer((req, res) => {
    handler(req, res).catch((error) => sendUnexpected(res, error));
  });
  server.on('clientError', (error, socket) => {
    try {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    } catch {}
  });
  return { server, config, workspace, backups, registry, plugins, exec, net, dispatch, context };
}

export { PLUGIN_TEMPLATE };

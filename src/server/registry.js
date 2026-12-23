import { BridgeError, toolError } from './errors.js';

const NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;
const VALID_RISKS = new Set(['read', 'write', 'exec', 'network', 'ui']);

function describeType(value) {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

function coerce(value, type) {
  if (value === undefined) return undefined;
  if (type === 'string') return typeof value === 'string' ? value : String(value);
  if (type === 'number') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    return value;
  }
  if (type === 'boolean') {
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === '1') return true;
    if (value === 'false' || value === '0') return false;
    return value;
  }
  return value;
}

export function normalizeArgs(schema, rawArgs) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  const normalized = {};
  for (const item of schema || []) {
    if (!item || !item.name) continue;
    let value = args[item.name];
    if (value === undefined || value === null) {
      if (item.required) throw toolError('MISSING_ARGUMENT', `缺少必填参数 ${item.name}`);
      continue;
    }
    value = coerce(value, item.type);
    const actual = describeType(value);
    if (item.type === 'array' && !Array.isArray(value)) {
      throw toolError('BAD_ARGUMENT', `参数 ${item.name} 应为数组，实际为 ${actual}`);
    }
    if (item.type === 'object' && actual !== 'object') {
      throw toolError('BAD_ARGUMENT', `参数 ${item.name} 应为对象，实际为 ${actual}`);
    }
    if (['string', 'number', 'boolean'].includes(item.type) && actual !== item.type) {
      throw toolError('BAD_ARGUMENT', `参数 ${item.name} 应为 ${item.type}，实际为 ${actual}`);
    }
    normalized[item.name] = value;
  }
  for (const [key, value] of Object.entries(args)) {
    if (!(key in normalized) && value !== undefined) normalized[key] = value;
  }
  return normalized;
}

export class ToolRegistry {
  constructor() {
    this.tools = new Map();
  }

  register(tool) {
    if (!tool || !NAME_RE.test(tool.name || '')) {
      throw new Error(`非法工具名: ${tool?.name}`);
    }
    if (typeof tool.execute !== 'function') {
      throw new Error(`工具 ${tool.name} 缺少 execute 函数`);
    }
    if (this.tools.has(tool.name)) {
      throw new Error(`工具名冲突: ${tool.name}`);
    }
    const normalized = {
      name: tool.name,
      title: tool.title || tool.name,
      description: tool.description || '',
      args: Array.isArray(tool.args) ? tool.args : [],
      risk: VALID_RISKS.has(tool.risk) ? tool.risk : 'write',
      source: tool.source || 'builtin',
      plugin: tool.plugin || null,
      execute: tool.execute,
    };
    this.tools.set(normalized.name, normalized);
    return normalized.name;
  }

  registerMany(tools) {
    for (const tool of tools) this.register(tool);
  }

  removeBySource(source) {
    for (const [name, tool] of this.tools) {
      if (tool.source === source) this.tools.delete(name);
    }
  }

  removeBySourcePrefix(prefix) {
    for (const [name, tool] of this.tools) {
      if (String(tool.source || '').startsWith(prefix)) this.tools.delete(name);
    }
  }

  get(name) {
    return this.tools.get(name) || null;
  }

  list() {
    return [...this.tools.values()]
      .map(({ execute, ...manifest }) => manifest)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async invoke(name, args, context) {
    const tool = this.get(name);
    if (!tool) throw toolError('UNKNOWN_TOOL', `未知工具: ${name}`);
    const normalized = normalizeArgs(tool.args, args);
    try {
      return await tool.execute(normalized, context);
    } catch (error) {
      if (error instanceof BridgeError) throw error;
      throw toolError('TOOL_FAILED', error?.message || String(error));
    }
  }
}

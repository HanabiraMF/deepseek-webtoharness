import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { toolError } from './errors.js';

const SKIP_DIRS = new Set([
  '.dsh',
  '.git',
  'node_modules',
  '__pycache__',
  '.cache',
  '.pnpm-store',
  '.venv',
  'venv',
]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.pdf', '.zip', '.gz', '.7z', '.rar',
  '.exe', '.dll', '.so', '.dylib', '.mp3', '.mp4', '.mov', '.avi', '.wav', '.woff', '.woff2', '.ttf',
  '.docx', '.xlsx', '.pptx', '.class', '.jar', '.wasm',
]);

const MAX_READ_CHARS = 300_000;
const MAX_GREP_MATCHES = 300;
const MAX_GLOB_MATCHES = 600;
const MAX_SCAN_FILE_BYTES = 2 * 1024 * 1024;
const MAX_SCAN_FILES = 4000;

function fenceFor(text) {
  const runs = text.match(/`+/g) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

function isProbablyBinary(buffer) {
  if (!buffer || !buffer.length) return false;
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  if (sample.includes(0)) return true;
  let control = 0;
  for (const byte of sample) {
    if (byte < 9 || (byte > 13 && byte < 32)) control++;
  }
  return control / sample.length > 0.12;
}

function isBinaryFile(file) {
  return BINARY_EXTENSIONS.has(path.extname(file).toLowerCase());
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function globToRegExp(pattern) {
  const normalized = String(pattern).replace(/\\/g, '/').replace(/^\.?\//, '');
  const parts = normalized.split('/');
  let source = '^';
  parts.forEach((part, index) => {
    if (part === '**') {
      source += index === parts.length - 1 ? '.*' : '(?:.*/)?';
    } else {
      let segment = '';
      for (const char of part) {
        if (char === '*') segment += '[^/]*';
        else if (char === '?') segment += '[^/]';
        else segment += escapeRegExp(char);
      }
      source += segment;
      if (index < parts.length - 1) source += '/';
    }
  });
  source += '$';
  return new RegExp(source);
}

function readTextFile(abs, { maxBytes = MAX_SCAN_FILE_BYTES } = {}) {
  const stat = fs.statSync(abs);
  if (!stat.isFile()) throw new Error('不是文件');
  if (stat.size > maxBytes) throw new Error(`文件过大 (${stat.size} bytes)`);
  const buffer = fs.readFileSync(abs);
  if (isProbablyBinary(buffer)) throw new Error('文件不是文本');
  return buffer.toString('utf8');
}

function relForward(workspace, abs) {
  return path.relative(workspace.root, abs).split(path.sep).join('/') || '.';
}

export function createFsTools({ workspace, backups }) {
  const resolve = (p, options) => workspace.resolve(p, options);

  function guardOutput(text, limit = 160_000) {
    if (text.length <= limit) return text;
    return text.slice(0, limit) + `\n... (输出已截断，共 ${text.length} 字符)`;
  }

  function writeAudit(op, abs, detail) {
    backups.audit(op, abs, detail || '');
  }

  const tools = {};

  tools.list = ({ path: p = '.', tree = false, depth = 3 } = {}) => {
    const abs = resolve(p);
    const stat = fs.statSync(abs);
    if (!stat.isDirectory()) throw new Error(`${p} 不是目录`);
    if (tree) {
      const maxDepth = Math.max(1, Math.min(Number(depth) || 3, 8));
      const lines = [];
      let count = 0;
      const walk = (dir, prefix, level) => {
        if (level > maxDepth || count > 800) return;
        const names = fs
          .readdirSync(dir, { withFileTypes: true })
          .filter((entry) => !SKIP_DIRS.has(entry.name))
          .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
        for (const entry of names) {
          if (count > 800) {
            lines.push(`${prefix}... (条目过多，结果已截断)`);
            return;
          }
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            lines.push(`${prefix}d ${entry.name}/`);
            count++;
            walk(full, prefix + '  ', level + 1);
          } else {
            lines.push(`${prefix}f ${entry.name}`);
            count++;
          }
        }
      };
      walk(abs, '', 1);
      return `目录树 ${relForward(workspace, abs)} (深度 ${maxDepth}):\n` + (lines.length ? lines.join('\n') : '(空目录)');
    }
    const entries = fs
      .readdirSync(abs, { withFileTypes: true })
      .filter((entry) => !SKIP_DIRS.has(entry.name))
      .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
    if (!entries.length) return '(空目录)';
    return entries
      .map((entry) => {
        const full = path.join(abs, entry.name);
        if (entry.isDirectory()) return `d ${entry.name}/`;
        const size = fs.statSync(full).size;
        return `f ${entry.name} (${size} B)`;
      })
      .join('\n');
  };

  tools.read = ({ path: p, start, lines = 200, raw = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p);
    const stat = fs.statSync(abs);
    if (!stat.isFile()) throw new Error(`${p} 不是文件`);
    if (stat.size > 8 * 1024 * 1024) throw new Error('文件过大，无法直接读取');
    const text = readTextFile(abs, { maxBytes: 8 * 1024 * 1024 });
    if (raw) return guardOutput(text, MAX_READ_CHARS);
    const all = text.split(/\r?\n/);
    const from = Math.max(1, Number.parseInt(start, 10) || 1);
    const count = Math.max(1, Math.min(Number.parseInt(lines, 10) || 200, 2000));
    if (from > all.length) {
      return `文件 ${p} 共 ${all.length} 行，起始行 ${from} 超出范围。`;
    }
    const to = Math.min(all.length, from + count - 1);
    const width = String(to).length;
    const body = all
      .slice(from - 1, to)
      .map((line, index) => `${String(from + index).padStart(width, ' ')} | ${line}`)
      .join('\n');
    const more = to < all.length ? `，可继续读取 start=${to + 1}` : '';
    return `文件 ${p} (第 ${from}-${to} 行 / 共 ${all.length} 行${more}):\n${fenceFor(body)}\n${body}\n${fenceFor(body)}`;
  };

  tools.write = ({ path: p, content, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    if (typeof content !== 'string') throw new Error('content 必须是字符串');
    const abs = resolve(p, { write: true, force });
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) throw new Error(`${p} 是目录`);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    backups.backupFile(abs);
    fs.writeFileSync(abs, content, 'utf8');
    writeAudit('write', abs, `${content.length} chars`);
    return `已写入 ${relForward(workspace, abs)} (${content.length} 字符)`;
  };

  tools.append = ({ path: p, content, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    if (typeof content !== 'string') throw new Error('content 必须是字符串');
    const abs = resolve(p, { write: true, force });
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    backups.backupFile(abs);
    fs.appendFileSync(abs, content, 'utf8');
    writeAudit('append', abs, `${content.length} chars`);
    return `已追加到 ${relForward(workspace, abs)} (${content.length} 字符)`;
  };

  tools.mkdir = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p, { write: true, force });
    fs.mkdirSync(abs, { recursive: true });
    writeAudit('mkdir', abs, '');
    return `已创建目录 ${relForward(workspace, abs)}`;
  };

  tools.remove = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p, { write: true, force });
    if (abs === workspace.root) throw new Error('不能删除工作区根目录');
    if (!fs.existsSync(abs)) throw new Error(`路径不存在: ${p}`);
    const stat = fs.statSync(abs);
    if (stat.isFile()) backups.backupFile(abs);
    fs.rmSync(abs, { recursive: true, force: true });
    writeAudit('remove', abs, stat.isDirectory() ? 'directory' : 'file');
    return `已删除 ${stat.isDirectory() ? '目录' : '文件'} ${relForward(workspace, abs)}`;
  };

  tools.move = ({ from, to, force = false } = {}) => {
    if (!from || !to) throw new Error('from 和 to 必填');
    const src = resolve(from);
    if (!fs.existsSync(src)) throw new Error(`源路径不存在: ${from}`);
    let dst = resolve(to, { write: true, force });
    if (fs.existsSync(dst) && fs.statSync(dst).isDirectory()) {
      dst = path.join(dst, path.basename(src));
    }
    if (fs.existsSync(dst)) throw new Error(`目标已存在: ${relForward(workspace, dst)}`);
    if (fs.statSync(src).isDirectory() && path.relative(src, dst) === '') {
      throw new Error('不能移动到自身');
    }
    if (path.relative(src, dst) && !path.relative(src, dst).startsWith('..') && !path.isAbsolute(path.relative(src, dst))) {
      throw new Error('不能把目录移动到自身内部');
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.renameSync(src, dst);
    writeAudit('move', dst, `from ${relForward(workspace, src)}`);
    return `已移动 ${relForward(workspace, src)} -> ${relForward(workspace, dst)}`;
  };

  tools.copy = ({ from, to, force = false } = {}) => {
    if (!from || !to) throw new Error('from 和 to 必填');
    const src = resolve(from);
    if (!fs.existsSync(src)) throw new Error(`源路径不存在: ${from}`);
    let dst = resolve(to, { write: true, force });
    if (fs.existsSync(dst) && fs.statSync(dst).isDirectory()) {
      dst = path.join(dst, path.basename(src));
    }
    if (fs.existsSync(dst)) throw new Error(`目标已存在: ${relForward(workspace, dst)}`);
    if (path.relative(src, dst) && !path.relative(src, dst).startsWith('..') && !path.isAbsolute(path.relative(src, dst))) {
      throw new Error('不能把目录复制到自身内部');
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.cpSync(src, dst, { recursive: true });
    writeAudit('copy', dst, `from ${relForward(workspace, src)}`);
    return `已复制 ${relForward(workspace, src)} -> ${relForward(workspace, dst)}`;
  };

  tools.edit = ({ path: p, oldText, newText, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    if (typeof oldText !== 'string' || !oldText) throw new Error('oldText 必须是非空字符串');
    if (typeof newText !== 'string') throw new Error('newText 必须是字符串');
    const abs = resolve(p, { write: true, force });
    const original = readTextFile(abs, { maxBytes: 8 * 1024 * 1024 });
    const first = original.indexOf(oldText);
    if (first < 0) throw new Error('未找到 oldText（请检查缩进、换行和空白）');
    const second = original.indexOf(oldText, first + 1);
    if (second >= 0) throw new Error('oldText 在文件中出现多次，请提供更长的唯一上下文');
    backups.backupFile(abs);
    const updated = original.slice(0, first) + newText + original.slice(first + oldText.length);
    fs.writeFileSync(abs, updated, 'utf8');
    const line = original.slice(0, first).split('\n').length;
    writeAudit('edit', abs, `line ${line}`);
    return `已替换 ${relForward(workspace, abs)} 第 ${line} 行附近内容`;
  };

  tools.replace = ({ path: p = '.', find, replacement = '', include, force = false } = {}) => {
    if (typeof find !== 'string' || !find) throw new Error('find 必须是非空字符串');
    if (typeof replacement !== 'string') throw new Error('replacement 必须是字符串');
    const rootAbs = resolve(p);
    const includeRe = include ? globToRegExp(include) : null;
    const files = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) files.push(full);
      }
    };
    if (fs.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else files.push(rootAbs);
    let touched = 0;
    let replacements = 0;
    for (const file of files.slice(0, MAX_SCAN_FILES)) {
      if (isBinaryFile(file)) continue;
      const rel = path.relative(rootAbs, file).split(path.sep).join('/');
      if (includeRe && !includeRe.test(rel)) continue;
      let text;
      try {
        text = readTextFile(file);
      } catch {
        continue;
      }
      if (!text.includes(find)) continue;
      const parts = text.split(find);
      const count = parts.length - 1;
      workspace.resolve(path.relative(workspace.root, file), { write: true, force });
      backups.backupFile(file);
      fs.writeFileSync(file, parts.join(replacement), 'utf8');
      touched++;
      replacements += count;
      writeAudit('replace', file, `${count} matches`);
    }
    return `批量替换完成: ${touched} 个文件，${replacements} 处`;
  };

  tools.grep = ({ pattern, path: p = '.', regex = true, ignoreCase = false, limit = 200, include } = {}) => {
    if (typeof pattern !== 'string' || !pattern) throw new Error('pattern 必填');
    let re;
    try {
      re = new RegExp(regex === false ? escapeRegExp(pattern) : pattern, ignoreCase ? 'i' : '');
    } catch (error) {
      throw new Error('正则无效: ' + error.message);
    }
    const rootAbs = resolve(p);
    const max = Math.max(1, Math.min(Number.parseInt(limit, 10) || 200, MAX_GREP_MATCHES));
    const includeRe = include ? globToRegExp(include) : null;
    const results = [];
    const scanFile = (file) => {
      if (results.length >= max) return;
      if (isBinaryFile(file)) return;
      let text;
      try {
        text = readTextFile(file);
      } catch {
        return;
      }
      const lines = text.split(/\r?\n/);
      lines.forEach((line, index) => {
        if (results.length >= max) return;
        if (re.test(line)) {
          results.push(`${relForward(workspace, file)}:${index + 1}: ${line.trim().slice(0, 240)}`);
        }
      });
    };
    const walk = (dir) => {
      if (results.length >= max) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = path.relative(rootAbs, full).split(path.sep).join('/');
          if (includeRe && !includeRe.test(rel)) continue;
          scanFile(full);
        }
      }
    };
    if (fs.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else scanFile(rootAbs);
    if (!results.length) return '(无匹配)';
    return results.join('\n') + (results.length >= max ? `\n... (结果已达上限 ${max})` : '');
  };

  tools.glob = ({ pattern, limit = 400 } = {}) => {
    if (!pattern) throw new Error('pattern 必填');
    const re = globToRegExp(pattern);
    const max = Math.max(1, Math.min(Number.parseInt(limit, 10) || 400, MAX_GLOB_MATCHES));
    const results = [];
    const walk = (dir) => {
      if (results.length >= max) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = path.relative(workspace.root, full).split(path.sep).join('/');
          if (re.test(rel)) results.push(rel);
        }
      }
    };
    walk(workspace.root);
    if (!results.length) return '(无匹配)';
    return results.slice(0, max).join('\n') + (results.length >= max ? `\n... (结果已达上限 ${max})` : '');
  };

  tools.stat = ({ path: p } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p);
    const st = fs.statSync(abs);
    return [
      `路径: ${relForward(workspace, abs)}`,
      `类型: ${st.isDirectory() ? '目录' : '文件'}`,
      `大小: ${st.size} 字节`,
      `修改时间: ${st.mtime.toISOString()}`,
    ].join('\n');
  };

  tools.tree = ({ path: p = '.', depth = 4 } = {}) => tools.list({ path: p, tree: true, depth });

  tools.search = ({ query, path: p = '.', limit = 120 } = {}) => {
    if (!query) throw new Error('query 必填');
    const needle = String(query).toLowerCase();
    const rootAbs = resolve(p);
    const max = Math.max(1, Math.min(Number.parseInt(limit, 10) || 120, 300));
    const results = [];
    const walk = (dir) => {
      if (results.length >= max) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = relForward(workspace, full);
          if (entry.name.toLowerCase().includes(needle)) results.push(`[名称] ${rel}`);
          if (results.length >= max) return;
          if (isBinaryFile(full) || fs.statSync(full).size > 512 * 1024) continue;
          let text;
          try {
            text = readTextFile(full, { maxBytes: 512 * 1024 });
          } catch {
            continue;
          }
          const at = text.toLowerCase().indexOf(needle);
          if (at >= 0) {
            const line = text.slice(0, at).split('\n').length;
            results.push(`${rel}:${line}: ${text.split(/\r?\n/)[line - 1]?.trim().slice(0, 200) || ''}`);
          }
        }
      }
    };
    if (fs.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else if (fs.statSync(rootAbs).isFile()) {
      const text = readTextFile(rootAbs);
      if (text.toLowerCase().includes(needle)) results.push(relForward(workspace, rootAbs));
    }
    return results.length ? results.slice(0, max).join('\n') : '(无匹配)';
  };

  tools.batch = ({ actions } = {}) => {
    if (!Array.isArray(actions) || !actions.length) throw new Error('actions 必须是非空数组');
    if (actions.length > 50) throw new Error('单次 batch 最多 50 个操作');
    const done = [];
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i] || {};
      let op = String(action.op || action.tool || '').replace(/^fs\./, '');
      if (!op || op === 'batch' || typeof tools[op] !== 'function') {
        throw new Error(`batch 第 ${i + 1} 项操作无效: ${action.op || action.tool}`);
      }
      try {
        const output = tools[op](action.args || action);
        done.push(`[${i + 1}] ${op} 成功`);
      } catch (error) {
        throw new Error(
          `batch 第 ${i + 1} 项 ${op} 失败: ${error.message}\n已完成:\n${done.join('\n') || '(无)'}`,
        );
      }
    }
    return `batch 完成 ${done.length} 项:\n${done.join('\n')}`;
  };

  tools.diff = ({ pathA, pathB } = {}) => {
    if (!pathA || !pathB) throw new Error('pathA 和 pathB 必填');
    const a = resolve(pathA);
    const b = resolve(pathB);
    const left = readTextFile(a, { maxBytes: 4 * 1024 * 1024 }).split(/\r?\n/);
    const right = readTextFile(b, { maxBytes: 4 * 1024 * 1024 }).split(/\r?\n/);
    if (left.length * right.length > 6_000_000) {
      return '文件较大，无法生成完整行级差异。请使用 fs.read 分段比较。';
    }
    const rows = left.length + 1;
    const cols = right.length + 1;
    const dp = Array.from({ length: rows }, () => new Uint32Array(cols));
    for (let i = left.length - 1; i >= 0; i--) {
      for (let j = right.length - 1; j >= 0; j--) {
        dp[i][j] = left[i] === right[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const out = [];
    let i = 0;
    let j = 0;
    let trimmed = false;
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j]) {
        out.push(`  ${left[i]}`);
        i++;
        j++;
      } else if (j < right.length && (i >= left.length || dp[i][j + 1] >= dp[i + 1][j])) {
        out.push(`+ ${right[j]}`);
        j++;
      } else {
        out.push(`- ${left[i]}`);
        i++;
      }
      if (out.length > 600) {
        trimmed = true;
        break;
      }
    }
    return (
      `--- ${relForward(workspace, a)}\n+++ ${relForward(workspace, b)}\n` +
      out.join('\n') +
      (trimmed ? '\n... (差异过长，已截断)' : '')
    );
  };

  tools.hash = ({ path: p, algorithm = 'sha256' } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p);
    const allowed = new Set(crypto.getHashes());
    const alg = String(algorithm).toLowerCase();
    if (!allowed.has(alg)) throw new Error(`不支持的算法: ${alg}`);
    const hash = crypto.createHash(alg);
    hash.update(fs.readFileSync(abs));
    return `${alg} ${hash.digest('hex')}  ${relForward(workspace, abs)}`;
  };

  tools.backups = ({ path: p = '.', limit = 100 } = {}) => {
    const abs = resolve(p);
    return backups.formatList(abs, Math.max(1, Math.min(Number(limit) || 100, 500)));
  };

  tools.restore = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error('缺少 path');
    const abs = resolve(p, { write: true, force });
    const file = backups.restoreLatest(abs);
    writeAudit('restore', abs, file);
    return `已恢复 ${relForward(workspace, abs)}（备份 ${file}）`;
  };

  tools.audit = ({ limit = 80 } = {}) => backups.readAudit(Number(limit) || 80);

  return tools;
}

export const FS_TOOL_NAMES = [
  'list', 'read', 'write', 'append', 'mkdir', 'remove', 'move', 'copy', 'edit', 'replace',
  'grep', 'glob', 'stat', 'tree', 'search', 'batch', 'diff', 'hash', 'backups', 'restore', 'audit',
];

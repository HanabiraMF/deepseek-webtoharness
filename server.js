// DeepSeek WebtoHarness standalone server. Built from src/server/main.js.

// src/server/app.js
import fs7 from "node:fs";
import { createServer } from "node:http";
import path8 from "node:path";
import { fileURLToPath } from "node:url";

// src/server/config.js
import crypto from "node:crypto";
import path from "node:path";
var APP_NAME = "DeepSeek WebtoHarness";
var APP_VERSION = "4.1.0";
var DEFAULT_PORT = 39999;
function positiveInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function parseOrigins(value) {
  const raw = value || "https://chat.deepseek.com,https://yuanbao.tencent.com";
  return new Set(
    raw.split(",").map((item) => item.trim()).filter(Boolean)
  );
}
function readConfig(env = process.env) {
  const port = positiveInt(env.DSH_BRIDGE_PORT, DEFAULT_PORT);
  const token = env.DSH_BRIDGE_TOKEN || crypto.randomBytes(24).toString("hex");
  const initialWorkspace = path.resolve(env.DSH_WORKSPACE || process.cwd());
  const pluginDir = path.resolve(env.DSH_PLUGIN_DIR || path.join(initialWorkspace, "plugins"));
  const allowedOrigins = parseOrigins(env.DSH_ALLOWED_ORIGINS);
  return {
    appName: APP_NAME,
    version: APP_VERSION,
    host: "127.0.0.1",
    port,
    token,
    initialWorkspace,
    pluginDir,
    allowedOrigins,
    maxBodyBytes: 4 * 1024 * 1024,
    maxToolOutput: 256 * 1024,
    execTimeoutMs: 3e4,
    fetchTimeoutMs: 3e4,
    maxFetchBytes: 5 * 1024 * 1024
  };
}
var config = readConfig();

// src/server/backup.js
import fs from "node:fs";
import path2 from "node:path";
function stamp() {
  return (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
}
function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
var BackupManager = class {
  constructor(workspace) {
    this.workspace = workspace;
  }
  get backupRoot() {
    return path2.join(this.workspace.metadataDir, "backups");
  }
  backupFile(abs) {
    try {
      if (!fs.existsSync(abs)) return null;
      const st = fs.statSync(abs);
      if (!st.isFile()) return null;
      const rel = path2.relative(this.workspace.root, abs);
      const dir = path2.join(this.backupRoot, rel);
      fs.mkdirSync(dir, { recursive: true });
      const target = path2.join(dir, `${stamp()}-${Math.random().toString(36).slice(2, 8)}.bak`);
      fs.copyFileSync(abs, target);
      return target;
    } catch {
      return null;
    }
  }
  audit(op, abs, detail = "") {
    try {
      const logPath = path2.join(this.workspace.metadataDir, "audit.log");
      fs.mkdirSync(path2.dirname(logPath), { recursive: true });
      const rel = abs ? path2.relative(this.workspace.root, abs) || "." : ".";
      const line = `[${(/* @__PURE__ */ new Date()).toISOString()}] ${op} | ${rel} | ${detail}`.trimEnd();
      fs.appendFileSync(logPath, line + "\n", "utf8");
    } catch {
    }
  }
  list(abs, limit = 200) {
    const base = abs ? fs.existsSync(abs) && fs.statSync(abs).isFile() ? path2.dirname(abs) : abs : this.workspace.root;
    const rows = [];
    const walk = (dir, depth) => {
      if (rows.length >= limit || depth > 20) return;
      let names;
      try {
        names = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of names) {
        if (rows.length >= limit) break;
        const full = path2.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (entry.isFile() && entry.name.endsWith(".bak")) {
          const relDir = path2.relative(this.backupRoot, dir);
          const original = relDir.split(path2.sep).join("/");
          if (!original.startsWith("..") && !path2.isAbsolute(original)) {
            rows.push({
              original,
              file: path2.relative(this.workspace.root, full).split(path2.sep).join("/"),
              size: fs.statSync(full).size,
              mtime: fs.statSync(full).mtimeMs
            });
          }
        }
      }
    };
    walk(this.backupRoot, 0);
    const filterRel = abs ? path2.relative(this.workspace.root, abs).split(path2.sep).join("/") : "";
    return rows.filter(
      (row) => !filterRel || filterRel === "." || row.original === filterRel || row.original.startsWith(filterRel + "/")
    ).sort((a, b) => b.mtime - a.mtime).slice(0, limit);
  }
  formatList(abs, limit) {
    const rows = this.list(abs, limit);
    if (!rows.length) return "\u6CA1\u6709\u627E\u5230\u5907\u4EFD\u6587\u4EF6\u3002";
    const lines = rows.map(
      (row, index) => `${index + 1}. ${row.original}  (${formatBytes(row.size)}, ${new Date(row.mtime).toLocaleString()})`
    );
    return `\u5171 ${rows.length} \u4E2A\u5907\u4EFD:
${lines.join("\n")}`;
  }
  restoreLatest(abs) {
    const rel = path2.relative(this.workspace.root, abs);
    const dir = path2.join(this.backupRoot, rel);
    if (!fs.existsSync(dir)) {
      throw new Error(`\u6CA1\u6709\u627E\u5230 ${path2.relative(this.workspace.root, abs)} \u7684\u5907\u4EFD`);
    }
    const files = fs.readdirSync(dir).filter((name) => name.endsWith(".bak")).map((name) => ({ name, mtime: fs.statSync(path2.join(dir, name)).mtimeMs })).sort((a, b) => b.mtime - a.mtime);
    if (!files.length) throw new Error("\u6CA1\u6709\u53EF\u6062\u590D\u7684\u5907\u4EFD");
    fs.mkdirSync(path2.dirname(abs), { recursive: true });
    fs.copyFileSync(path2.join(dir, files[0].name), abs);
    return files[0].name;
  }
  readAudit(limit = 100) {
    const logPath = path2.join(this.workspace.metadataDir, "audit.log");
    if (!fs.existsSync(logPath)) return "\u5C1A\u65E0\u64CD\u4F5C\u5BA1\u8BA1\u8BB0\u5F55\u3002";
    const lines = fs.readFileSync(logPath, "utf8").split(/\r?\n/).filter(Boolean);
    const tail = lines.slice(-Math.max(1, Math.min(limit, 2e3)));
    return tail.join("\n");
  }
};

// src/server/fs-tools.js
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path3 from "node:path";

// src/server/errors.js
var BridgeError = class extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = "BridgeError";
    this.code = code;
    this.status = options.status || 400;
    this.detail = options.detail;
  }
};
function badRequest(message, detail) {
  return new BridgeError("BAD_REQUEST", message, { detail });
}
function forbidden(message) {
  return new BridgeError("FORBIDDEN", message, { status: 403 });
}
function notFound(message) {
  return new BridgeError("NOT_FOUND", message, { status: 404 });
}
function toolError(code, message, detail) {
  return new BridgeError(code || "TOOL_ERROR", message, { detail });
}
function serializeError(error) {
  if (error instanceof BridgeError) {
    return {
      code: error.code,
      message: error.message,
      ...error.detail === void 0 ? {} : { detail: error.detail }
    };
  }
  return {
    code: "INTERNAL_ERROR",
    message: error?.message || String(error)
  };
}

// src/server/fs-tools.js
var SKIP_DIRS = /* @__PURE__ */ new Set([
  ".dsh",
  ".git",
  "node_modules",
  "__pycache__",
  ".cache",
  ".pnpm-store",
  ".venv",
  "venv"
]);
var BINARY_EXTENSIONS = /* @__PURE__ */ new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".bmp",
  ".ico",
  ".pdf",
  ".zip",
  ".gz",
  ".7z",
  ".rar",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".mp3",
  ".mp4",
  ".mov",
  ".avi",
  ".wav",
  ".woff",
  ".woff2",
  ".ttf",
  ".docx",
  ".xlsx",
  ".pptx",
  ".class",
  ".jar",
  ".wasm"
]);
var MAX_READ_CHARS = 3e5;
var MAX_GREP_MATCHES = 300;
var MAX_GLOB_MATCHES = 600;
var MAX_SCAN_FILE_BYTES = 2 * 1024 * 1024;
var MAX_SCAN_FILES = 4e3;
function fenceFor(text) {
  const runs = text.match(/`+/g) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return "`".repeat(Math.max(3, longest + 1));
}
function isProbablyBinary(buffer) {
  if (!buffer || !buffer.length) return false;
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  if (sample.includes(0)) return true;
  let control = 0;
  for (const byte of sample) {
    if (byte < 9 || byte > 13 && byte < 32) control++;
  }
  return control / sample.length > 0.12;
}
function isBinaryFile(file) {
  return BINARY_EXTENSIONS.has(path3.extname(file).toLowerCase());
}
function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function globToRegExp(pattern) {
  const normalized = String(pattern).replace(/\\/g, "/").replace(/^\.?\//, "");
  const parts = normalized.split("/");
  let source = "^";
  parts.forEach((part, index) => {
    if (part === "**") {
      source += index === parts.length - 1 ? ".*" : "(?:.*/)?";
    } else {
      let segment = "";
      for (const char of part) {
        if (char === "*") segment += "[^/]*";
        else if (char === "?") segment += "[^/]";
        else segment += escapeRegExp(char);
      }
      source += segment;
      if (index < parts.length - 1) source += "/";
    }
  });
  source += "$";
  return new RegExp(source);
}
function readTextFile(abs, { maxBytes = MAX_SCAN_FILE_BYTES } = {}) {
  const stat = fs2.statSync(abs);
  if (!stat.isFile()) throw new Error("\u4E0D\u662F\u6587\u4EF6");
  if (stat.size > maxBytes) throw new Error(`\u6587\u4EF6\u8FC7\u5927 (${stat.size} bytes)`);
  const buffer = fs2.readFileSync(abs);
  if (isProbablyBinary(buffer)) throw new Error("\u6587\u4EF6\u4E0D\u662F\u6587\u672C");
  return buffer.toString("utf8");
}
function relForward(workspace, abs) {
  return path3.relative(workspace.root, abs).split(path3.sep).join("/") || ".";
}
function createFsTools({ workspace, backups }) {
  const resolve = (p, options) => workspace.resolve(p, options);
  function guardOutput(text, limit = 16e4) {
    if (text.length <= limit) return text;
    return text.slice(0, limit) + `
... (\u8F93\u51FA\u5DF2\u622A\u65AD\uFF0C\u5171 ${text.length} \u5B57\u7B26)`;
  }
  function writeAudit(op, abs, detail) {
    backups.audit(op, abs, detail || "");
  }
  const tools = {};
  tools.list = ({ path: p = ".", tree = false, depth = 3 } = {}) => {
    const abs = resolve(p);
    const stat = fs2.statSync(abs);
    if (!stat.isDirectory()) throw new Error(`${p} \u4E0D\u662F\u76EE\u5F55`);
    if (tree) {
      const maxDepth = Math.max(1, Math.min(Number(depth) || 3, 8));
      const lines = [];
      let count = 0;
      const walk = (dir, prefix, level) => {
        if (level > maxDepth || count > 800) return;
        const names = fs2.readdirSync(dir, { withFileTypes: true }).filter((entry) => !SKIP_DIRS.has(entry.name)).sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
        for (const entry of names) {
          if (count > 800) {
            lines.push(`${prefix}... (\u6761\u76EE\u8FC7\u591A\uFF0C\u7ED3\u679C\u5DF2\u622A\u65AD)`);
            return;
          }
          const full = path3.join(dir, entry.name);
          if (entry.isDirectory()) {
            lines.push(`${prefix}d ${entry.name}/`);
            count++;
            walk(full, prefix + "  ", level + 1);
          } else {
            lines.push(`${prefix}f ${entry.name}`);
            count++;
          }
        }
      };
      walk(abs, "", 1);
      return `\u76EE\u5F55\u6811 ${relForward(workspace, abs)} (\u6DF1\u5EA6 ${maxDepth}):
` + (lines.length ? lines.join("\n") : "(\u7A7A\u76EE\u5F55)");
    }
    const entries = fs2.readdirSync(abs, { withFileTypes: true }).filter((entry) => !SKIP_DIRS.has(entry.name)).sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
    if (!entries.length) return "(\u7A7A\u76EE\u5F55)";
    return entries.map((entry) => {
      const full = path3.join(abs, entry.name);
      if (entry.isDirectory()) return `d ${entry.name}/`;
      const size = fs2.statSync(full).size;
      return `f ${entry.name} (${size} B)`;
    }).join("\n");
  };
  tools.read = ({ path: p, start, lines = 200, raw = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p);
    const stat = fs2.statSync(abs);
    if (!stat.isFile()) throw new Error(`${p} \u4E0D\u662F\u6587\u4EF6`);
    if (stat.size > 8 * 1024 * 1024) throw new Error("\u6587\u4EF6\u8FC7\u5927\uFF0C\u65E0\u6CD5\u76F4\u63A5\u8BFB\u53D6");
    const text = readTextFile(abs, { maxBytes: 8 * 1024 * 1024 });
    if (raw) return guardOutput(text, MAX_READ_CHARS);
    const all = text.split(/\r?\n/);
    const from = Math.max(1, Number.parseInt(start, 10) || 1);
    const count = Math.max(1, Math.min(Number.parseInt(lines, 10) || 200, 2e3));
    if (from > all.length) {
      return `\u6587\u4EF6 ${p} \u5171 ${all.length} \u884C\uFF0C\u8D77\u59CB\u884C ${from} \u8D85\u51FA\u8303\u56F4\u3002`;
    }
    const to = Math.min(all.length, from + count - 1);
    const width = String(to).length;
    const body = all.slice(from - 1, to).map((line, index) => `${String(from + index).padStart(width, " ")} | ${line}`).join("\n");
    const more = to < all.length ? `\uFF0C\u53EF\u7EE7\u7EED\u8BFB\u53D6 start=${to + 1}` : "";
    return `\u6587\u4EF6 ${p} (\u7B2C ${from}-${to} \u884C / \u5171 ${all.length} \u884C${more}):
${fenceFor(body)}
${body}
${fenceFor(body)}`;
  };
  tools.write = ({ path: p, content, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    if (typeof content !== "string") throw new Error("content \u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
    const abs = resolve(p, { write: true, force });
    if (fs2.existsSync(abs) && fs2.statSync(abs).isDirectory()) throw new Error(`${p} \u662F\u76EE\u5F55`);
    fs2.mkdirSync(path3.dirname(abs), { recursive: true });
    backups.backupFile(abs);
    fs2.writeFileSync(abs, content, "utf8");
    writeAudit("write", abs, `${content.length} chars`);
    return `\u5DF2\u5199\u5165 ${relForward(workspace, abs)} (${content.length} \u5B57\u7B26)`;
  };
  tools.append = ({ path: p, content, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    if (typeof content !== "string") throw new Error("content \u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
    const abs = resolve(p, { write: true, force });
    fs2.mkdirSync(path3.dirname(abs), { recursive: true });
    backups.backupFile(abs);
    fs2.appendFileSync(abs, content, "utf8");
    writeAudit("append", abs, `${content.length} chars`);
    return `\u5DF2\u8FFD\u52A0\u5230 ${relForward(workspace, abs)} (${content.length} \u5B57\u7B26)`;
  };
  tools.mkdir = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p, { write: true, force });
    fs2.mkdirSync(abs, { recursive: true });
    writeAudit("mkdir", abs, "");
    return `\u5DF2\u521B\u5EFA\u76EE\u5F55 ${relForward(workspace, abs)}`;
  };
  tools.remove = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p, { write: true, force });
    if (abs === workspace.root) throw new Error("\u4E0D\u80FD\u5220\u9664\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55");
    if (!fs2.existsSync(abs)) throw new Error(`\u8DEF\u5F84\u4E0D\u5B58\u5728: ${p}`);
    const stat = fs2.statSync(abs);
    if (stat.isFile()) backups.backupFile(abs);
    fs2.rmSync(abs, { recursive: true, force: true });
    writeAudit("remove", abs, stat.isDirectory() ? "directory" : "file");
    return `\u5DF2\u5220\u9664 ${stat.isDirectory() ? "\u76EE\u5F55" : "\u6587\u4EF6"} ${relForward(workspace, abs)}`;
  };
  tools.move = ({ from, to, force = false } = {}) => {
    if (!from || !to) throw new Error("from \u548C to \u5FC5\u586B");
    const src = resolve(from);
    if (!fs2.existsSync(src)) throw new Error(`\u6E90\u8DEF\u5F84\u4E0D\u5B58\u5728: ${from}`);
    let dst = resolve(to, { write: true, force });
    if (fs2.existsSync(dst) && fs2.statSync(dst).isDirectory()) {
      dst = path3.join(dst, path3.basename(src));
    }
    if (fs2.existsSync(dst)) throw new Error(`\u76EE\u6807\u5DF2\u5B58\u5728: ${relForward(workspace, dst)}`);
    if (fs2.statSync(src).isDirectory() && path3.relative(src, dst) === "") {
      throw new Error("\u4E0D\u80FD\u79FB\u52A8\u5230\u81EA\u8EAB");
    }
    if (path3.relative(src, dst) && !path3.relative(src, dst).startsWith("..") && !path3.isAbsolute(path3.relative(src, dst))) {
      throw new Error("\u4E0D\u80FD\u628A\u76EE\u5F55\u79FB\u52A8\u5230\u81EA\u8EAB\u5185\u90E8");
    }
    fs2.mkdirSync(path3.dirname(dst), { recursive: true });
    fs2.renameSync(src, dst);
    writeAudit("move", dst, `from ${relForward(workspace, src)}`);
    return `\u5DF2\u79FB\u52A8 ${relForward(workspace, src)} -> ${relForward(workspace, dst)}`;
  };
  tools.copy = ({ from, to, force = false } = {}) => {
    if (!from || !to) throw new Error("from \u548C to \u5FC5\u586B");
    const src = resolve(from);
    if (!fs2.existsSync(src)) throw new Error(`\u6E90\u8DEF\u5F84\u4E0D\u5B58\u5728: ${from}`);
    let dst = resolve(to, { write: true, force });
    if (fs2.existsSync(dst) && fs2.statSync(dst).isDirectory()) {
      dst = path3.join(dst, path3.basename(src));
    }
    if (fs2.existsSync(dst)) throw new Error(`\u76EE\u6807\u5DF2\u5B58\u5728: ${relForward(workspace, dst)}`);
    if (path3.relative(src, dst) && !path3.relative(src, dst).startsWith("..") && !path3.isAbsolute(path3.relative(src, dst))) {
      throw new Error("\u4E0D\u80FD\u628A\u76EE\u5F55\u590D\u5236\u5230\u81EA\u8EAB\u5185\u90E8");
    }
    fs2.mkdirSync(path3.dirname(dst), { recursive: true });
    fs2.cpSync(src, dst, { recursive: true });
    writeAudit("copy", dst, `from ${relForward(workspace, src)}`);
    return `\u5DF2\u590D\u5236 ${relForward(workspace, src)} -> ${relForward(workspace, dst)}`;
  };
  tools.edit = ({ path: p, oldText, newText, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    if (typeof oldText !== "string" || !oldText) throw new Error("oldText \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32");
    if (typeof newText !== "string") throw new Error("newText \u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
    const abs = resolve(p, { write: true, force });
    const original = readTextFile(abs, { maxBytes: 8 * 1024 * 1024 });
    const first = original.indexOf(oldText);
    if (first < 0) throw new Error("\u672A\u627E\u5230 oldText\uFF08\u8BF7\u68C0\u67E5\u7F29\u8FDB\u3001\u6362\u884C\u548C\u7A7A\u767D\uFF09");
    const second = original.indexOf(oldText, first + 1);
    if (second >= 0) throw new Error("oldText \u5728\u6587\u4EF6\u4E2D\u51FA\u73B0\u591A\u6B21\uFF0C\u8BF7\u63D0\u4F9B\u66F4\u957F\u7684\u552F\u4E00\u4E0A\u4E0B\u6587");
    backups.backupFile(abs);
    const updated = original.slice(0, first) + newText + original.slice(first + oldText.length);
    fs2.writeFileSync(abs, updated, "utf8");
    const line = original.slice(0, first).split("\n").length;
    writeAudit("edit", abs, `line ${line}`);
    return `\u5DF2\u66FF\u6362 ${relForward(workspace, abs)} \u7B2C ${line} \u884C\u9644\u8FD1\u5185\u5BB9`;
  };
  tools.replace = ({ path: p = ".", find, replacement = "", include, force = false } = {}) => {
    if (typeof find !== "string" || !find) throw new Error("find \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32");
    if (typeof replacement !== "string") throw new Error("replacement \u5FC5\u987B\u662F\u5B57\u7B26\u4E32");
    const rootAbs = resolve(p);
    const includeRe = include ? globToRegExp(include) : null;
    const files = [];
    const walk = (dir) => {
      for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path3.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) files.push(full);
      }
    };
    if (fs2.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else files.push(rootAbs);
    let touched = 0;
    let replacements = 0;
    for (const file of files.slice(0, MAX_SCAN_FILES)) {
      if (isBinaryFile(file)) continue;
      const rel = path3.relative(rootAbs, file).split(path3.sep).join("/");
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
      workspace.resolve(path3.relative(workspace.root, file), { write: true, force });
      backups.backupFile(file);
      fs2.writeFileSync(file, parts.join(replacement), "utf8");
      touched++;
      replacements += count;
      writeAudit("replace", file, `${count} matches`);
    }
    return `\u6279\u91CF\u66FF\u6362\u5B8C\u6210: ${touched} \u4E2A\u6587\u4EF6\uFF0C${replacements} \u5904`;
  };
  tools.grep = ({ pattern, path: p = ".", regex = true, ignoreCase = false, limit = 200, include } = {}) => {
    if (typeof pattern !== "string" || !pattern) throw new Error("pattern \u5FC5\u586B");
    let re;
    try {
      re = new RegExp(regex === false ? escapeRegExp(pattern) : pattern, ignoreCase ? "i" : "");
    } catch (error) {
      throw new Error("\u6B63\u5219\u65E0\u6548: " + error.message);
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
      for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path3.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = path3.relative(rootAbs, full).split(path3.sep).join("/");
          if (includeRe && !includeRe.test(rel)) continue;
          scanFile(full);
        }
      }
    };
    if (fs2.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else scanFile(rootAbs);
    if (!results.length) return "(\u65E0\u5339\u914D)";
    return results.join("\n") + (results.length >= max ? `
... (\u7ED3\u679C\u5DF2\u8FBE\u4E0A\u9650 ${max})` : "");
  };
  tools.glob = ({ pattern, limit = 400 } = {}) => {
    if (!pattern) throw new Error("pattern \u5FC5\u586B");
    const re = globToRegExp(pattern);
    const max = Math.max(1, Math.min(Number.parseInt(limit, 10) || 400, MAX_GLOB_MATCHES));
    const results = [];
    const walk = (dir) => {
      if (results.length >= max) return;
      for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path3.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = path3.relative(workspace.root, full).split(path3.sep).join("/");
          if (re.test(rel)) results.push(rel);
        }
      }
    };
    walk(workspace.root);
    if (!results.length) return "(\u65E0\u5339\u914D)";
    return results.slice(0, max).join("\n") + (results.length >= max ? `
... (\u7ED3\u679C\u5DF2\u8FBE\u4E0A\u9650 ${max})` : "");
  };
  tools.stat = ({ path: p } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p);
    const st = fs2.statSync(abs);
    return [
      `\u8DEF\u5F84: ${relForward(workspace, abs)}`,
      `\u7C7B\u578B: ${st.isDirectory() ? "\u76EE\u5F55" : "\u6587\u4EF6"}`,
      `\u5927\u5C0F: ${st.size} \u5B57\u8282`,
      `\u4FEE\u6539\u65F6\u95F4: ${st.mtime.toISOString()}`
    ].join("\n");
  };
  tools.tree = ({ path: p = ".", depth = 4 } = {}) => tools.list({ path: p, tree: true, depth });
  tools.search = ({ query, path: p = ".", limit = 120 } = {}) => {
    if (!query) throw new Error("query \u5FC5\u586B");
    const needle = String(query).toLowerCase();
    const rootAbs = resolve(p);
    const max = Math.max(1, Math.min(Number.parseInt(limit, 10) || 120, 300));
    const results = [];
    const walk = (dir) => {
      if (results.length >= max) return;
      for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
        if (results.length >= max) break;
        if (SKIP_DIRS.has(entry.name)) continue;
        const full = path3.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else {
          const rel = relForward(workspace, full);
          if (entry.name.toLowerCase().includes(needle)) results.push(`[\u540D\u79F0] ${rel}`);
          if (results.length >= max) return;
          if (isBinaryFile(full) || fs2.statSync(full).size > 512 * 1024) continue;
          let text;
          try {
            text = readTextFile(full, { maxBytes: 512 * 1024 });
          } catch {
            continue;
          }
          const at = text.toLowerCase().indexOf(needle);
          if (at >= 0) {
            const line = text.slice(0, at).split("\n").length;
            results.push(`${rel}:${line}: ${text.split(/\r?\n/)[line - 1]?.trim().slice(0, 200) || ""}`);
          }
        }
      }
    };
    if (fs2.statSync(rootAbs).isDirectory()) walk(rootAbs);
    else if (fs2.statSync(rootAbs).isFile()) {
      const text = readTextFile(rootAbs);
      if (text.toLowerCase().includes(needle)) results.push(relForward(workspace, rootAbs));
    }
    return results.length ? results.slice(0, max).join("\n") : "(\u65E0\u5339\u914D)";
  };
  tools.batch = ({ actions } = {}) => {
    if (!Array.isArray(actions) || !actions.length) throw new Error("actions \u5FC5\u987B\u662F\u975E\u7A7A\u6570\u7EC4");
    if (actions.length > 50) throw new Error("\u5355\u6B21 batch \u6700\u591A 50 \u4E2A\u64CD\u4F5C");
    const done = [];
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i] || {};
      let op = String(action.op || action.tool || "").replace(/^fs\./, "");
      if (!op || op === "batch" || typeof tools[op] !== "function") {
        throw new Error(`batch \u7B2C ${i + 1} \u9879\u64CD\u4F5C\u65E0\u6548: ${action.op || action.tool}`);
      }
      try {
        const output = tools[op](action.args || action);
        done.push(`[${i + 1}] ${op} \u6210\u529F`);
      } catch (error) {
        throw new Error(
          `batch \u7B2C ${i + 1} \u9879 ${op} \u5931\u8D25: ${error.message}
\u5DF2\u5B8C\u6210:
${done.join("\n") || "(\u65E0)"}`
        );
      }
    }
    return `batch \u5B8C\u6210 ${done.length} \u9879:
${done.join("\n")}`;
  };
  tools.diff = ({ pathA, pathB } = {}) => {
    if (!pathA || !pathB) throw new Error("pathA \u548C pathB \u5FC5\u586B");
    const a = resolve(pathA);
    const b = resolve(pathB);
    const left = readTextFile(a, { maxBytes: 4 * 1024 * 1024 }).split(/\r?\n/);
    const right = readTextFile(b, { maxBytes: 4 * 1024 * 1024 }).split(/\r?\n/);
    if (left.length * right.length > 6e6) {
      return "\u6587\u4EF6\u8F83\u5927\uFF0C\u65E0\u6CD5\u751F\u6210\u5B8C\u6574\u884C\u7EA7\u5DEE\u5F02\u3002\u8BF7\u4F7F\u7528 fs.read \u5206\u6BB5\u6BD4\u8F83\u3002";
    }
    const rows = left.length + 1;
    const cols = right.length + 1;
    const dp = Array.from({ length: rows }, () => new Uint32Array(cols));
    for (let i2 = left.length - 1; i2 >= 0; i2--) {
      for (let j2 = right.length - 1; j2 >= 0; j2--) {
        dp[i2][j2] = left[i2] === right[j2] ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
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
    return `--- ${relForward(workspace, a)}
+++ ${relForward(workspace, b)}
` + out.join("\n") + (trimmed ? "\n... (\u5DEE\u5F02\u8FC7\u957F\uFF0C\u5DF2\u622A\u65AD)" : "");
  };
  tools.hash = ({ path: p, algorithm = "sha256" } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p);
    const allowed = new Set(crypto2.getHashes());
    const alg = String(algorithm).toLowerCase();
    if (!allowed.has(alg)) throw new Error(`\u4E0D\u652F\u6301\u7684\u7B97\u6CD5: ${alg}`);
    const hash = crypto2.createHash(alg);
    hash.update(fs2.readFileSync(abs));
    return `${alg} ${hash.digest("hex")}  ${relForward(workspace, abs)}`;
  };
  tools.backups = ({ path: p = ".", limit = 100 } = {}) => {
    const abs = resolve(p);
    return backups.formatList(abs, Math.max(1, Math.min(Number(limit) || 100, 500)));
  };
  tools.restore = ({ path: p, force = false } = {}) => {
    if (!p) throw new Error("\u7F3A\u5C11 path");
    const abs = resolve(p, { write: true, force });
    const file = backups.restoreLatest(abs);
    writeAudit("restore", abs, file);
    return `\u5DF2\u6062\u590D ${relForward(workspace, abs)}\uFF08\u5907\u4EFD ${file}\uFF09`;
  };
  tools.audit = ({ limit = 80 } = {}) => backups.readAudit(Number(limit) || 80);
  return tools;
}

// src/server/net-tools.js
import fs3 from "node:fs";
import path4 from "node:path";
function looksTextual(contentType, buffer) {
  if (/^(text\/|application\/(json|xml|javascript|x-www-form-urlencoded|graphql))/i.test(contentType)) return true;
  if (!buffer?.length) return true;
  const sample = buffer.subarray(0, Math.min(2048, buffer.length));
  if (sample.includes(0)) return false;
  let control = 0;
  for (const byte of sample) {
    if (byte < 9 || byte > 13 && byte < 32) control++;
  }
  return control / sample.length < 0.08;
}
function createNetTools({ workspace, backups, options = {} }) {
  const maxBytes = options.maxFetchBytes || 5 * 1024 * 1024;
  const defaultTimeout = options.fetchTimeoutMs || 3e4;
  async function fetchTool({ url, method = "GET", headers, body, saveTo, force = false, timeout } = {}) {
    if (!url) throw new Error("url \u5FC5\u586B");
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error("url \u65E0\u6548");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("\u53EA\u5141\u8BB8 http/https URL");
    }
    let headerObject = {};
    if (headers) {
      if (typeof headers === "string") {
        try {
          headerObject = JSON.parse(headers);
        } catch {
          throw new Error("headers \u5FC5\u987B\u662F JSON \u5BF9\u8C61");
        }
      } else if (typeof headers === "object") {
        headerObject = headers;
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(new Error("\u8BF7\u6C42\u8D85\u65F6")),
      Math.max(1e3, Math.min(Number(timeout) || defaultTimeout, 12e4))
    );
    try {
      const response = await fetch(parsed, {
        method: String(method || "GET").toUpperCase(),
        headers: headerObject,
        body: body === void 0 || body === null ? void 0 : String(body),
        redirect: "follow",
        signal: controller.signal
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
            throw new Error(`\u54CD\u5E94\u8D85\u8FC7 ${Math.round(maxBytes / 1024)} KB \u9650\u5236`);
          }
          chunks.push(Buffer.from(value));
        }
      }
      const buffer = Buffer.concat(chunks);
      const contentType = response.headers.get("content-type") || "";
      let savedTo;
      if (saveTo) {
        const abs = workspace.resolve(saveTo, { write: true, force });
        fs3.mkdirSync(path4.dirname(abs), { recursive: true });
        backups.backupFile(abs);
        fs3.writeFileSync(abs, buffer);
        backups.audit("fetch", abs, url);
        savedTo = path4.relative(workspace.root, abs).split(path4.sep).join("/");
      }
      if (looksTextual(contentType, buffer)) {
        const text = buffer.toString("utf8");
        return {
          status: response.status,
          contentType,
          bytes: buffer.length,
          text: text.length > 2e5 ? text.slice(0, 2e5) + "\n... (\u6587\u672C\u5DF2\u622A\u65AD)" : text,
          ...savedTo ? { savedTo } : {}
        };
      }
      return {
        status: response.status,
        contentType,
        bytes: buffer.length,
        binary: true,
        base64: buffer.toString("base64"),
        ...savedTo ? { savedTo } : {}
      };
    } finally {
      clearTimeout(timer);
    }
  }
  return { fetch: fetchTool };
}

// src/server/builtin-tools.js
var arg = (name, type, required, description) => ({ name, type, required: !!required, description });
function fsTool(name, risk, title, description, args, handler) {
  return {
    name: `fs.${name}`,
    title,
    description,
    args,
    risk,
    source: "builtin",
    execute: (input) => handler(input)
  };
}
function registerBuiltins(registry, { workspace, backups, exec, net }) {
  const fsTools = createFsTools({ workspace, backups });
  const definitions = [
    fsTool("list", "read", "\u5217\u51FA\u76EE\u5F55", "\u5217\u51FA\u76EE\u5F55\u6216\uFF08\u8BBE\u7F6E tree=true\uFF09\u67E5\u770B\u76EE\u5F55\u6811\u3002", [
      arg("path", "string", false, '\u76F8\u5BF9\u5DE5\u4F5C\u533A\u7684\u8DEF\u5F84\uFF0C\u9ED8\u8BA4 "."'),
      arg("tree", "boolean", false, "\u662F\u5426\u8FD4\u56DE\u76EE\u5F55\u6811"),
      arg("depth", "number", false, "\u76EE\u5F55\u6811\u6DF1\u5EA6\uFF0C\u9ED8\u8BA4 3")
    ], fsTools.list),
    fsTool("read", "read", "\u8BFB\u53D6\u6587\u4EF6", "\u8BFB\u53D6\u6587\u672C\u6587\u4EF6\uFF1B\u9ED8\u8BA4\u6309\u884C\u8FD4\u56DE\u5E26\u884C\u53F7\u7684\u5185\u5BB9\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("start", "number", false, "\u8D77\u59CB\u884C\uFF0C\u9ED8\u8BA4 1"),
      arg("lines", "number", false, "\u8BFB\u53D6\u884C\u6570\uFF0C\u9ED8\u8BA4 200"),
      arg("raw", "boolean", false, "\u4E3A true \u65F6\u53EA\u8FD4\u56DE\u539F\u59CB\u6587\u672C")
    ], fsTools.read),
    fsTool("write", "write", "\u5199\u5165\u6587\u4EF6", "\u8986\u76D6\u5199\u5165\u6587\u672C\u6587\u4EF6\uFF1B\u5DF2\u5B58\u5728\u6587\u4EF6\u4F1A\u81EA\u52A8\u5907\u4EFD\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("content", "string", true, "\u5B8C\u6574\u6587\u4EF6\u5185\u5BB9"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.write),
    fsTool("append", "write", "\u8FFD\u52A0\u6587\u4EF6", "\u5411\u6587\u4EF6\u672B\u5C3E\u8FFD\u52A0\u6587\u672C\uFF1B\u5DF2\u5B58\u5728\u6587\u4EF6\u4F1A\u81EA\u52A8\u5907\u4EFD\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("content", "string", true, "\u8FFD\u52A0\u5185\u5BB9"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.append),
    fsTool("mkdir", "write", "\u521B\u5EFA\u76EE\u5F55", "\u9012\u5F52\u521B\u5EFA\u76EE\u5F55\u3002", [
      arg("path", "string", true, "\u76EE\u5F55\u8DEF\u5F84"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.mkdir),
    fsTool("remove", "write", "\u5220\u9664\u8DEF\u5F84", "\u5220\u9664\u6587\u4EF6\u6216\u76EE\u5F55\uFF08\u76EE\u5F55\u4F1A\u9012\u5F52\u5220\u9664\uFF09\u3002", [
      arg("path", "string", true, "\u5F85\u5220\u9664\u8DEF\u5F84"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5220\u9664\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.remove),
    fsTool("move", "write", "\u79FB\u52A8/\u91CD\u547D\u540D", "\u79FB\u52A8\u6587\u4EF6\u6216\u76EE\u5F55\uFF1B\u76EE\u6807\u5DF2\u5B58\u5728\u65F6\u62D2\u7EDD\u3002", [
      arg("from", "string", true, "\u6E90\u8DEF\u5F84"),
      arg("to", "string", true, "\u76EE\u6807\u8DEF\u5F84"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.move),
    fsTool("copy", "write", "\u590D\u5236\u8DEF\u5F84", "\u590D\u5236\u6587\u4EF6\u6216\u76EE\u5F55\uFF1B\u76EE\u6807\u5DF2\u5B58\u5728\u65F6\u62D2\u7EDD\u3002", [
      arg("from", "string", true, "\u6E90\u8DEF\u5F84"),
      arg("to", "string", true, "\u76EE\u6807\u8DEF\u5F84"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.copy),
    fsTool("edit", "write", "\u7CBE\u786E\u66FF\u6362", "\u8981\u6C42 oldText \u5728\u6587\u4EF6\u4E2D\u552F\u4E00\u51FA\u73B0\uFF0C\u7136\u540E\u66FF\u6362\u4E3A newText\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("oldText", "string", true, "\u4EC5\u51FA\u73B0\u4E00\u6B21\u7684\u65E7\u6587\u672C"),
      arg("newText", "string", true, "\u65B0\u6587\u672C"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.edit),
    fsTool("replace", "write", "\u6279\u91CF\u66FF\u6362", "\u5728\u4E00\u6279\u6587\u672C\u6587\u4EF6\u4E2D\u66FF\u6362\u5B57\u9762\u91CF\u5B57\u7B26\u4E32\u3002", [
      arg("path", "string", false, '\u641C\u7D22\u6839\u8DEF\u5F84\uFF0C\u9ED8\u8BA4 "."'),
      arg("find", "string", true, "\u5F85\u66FF\u6362\u7684\u5B57\u9762\u91CF"),
      arg("replacement", "string", false, "\u66FF\u6362\u6587\u672C\uFF0C\u9ED8\u8BA4\u7A7A\u5B57\u7B26\u4E32"),
      arg("include", "string", false, '\u53EF\u9009 glob \u8FC7\u6EE4\u5668\uFF0C\u4F8B\u5982 "**/*.js"'),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.replace),
    fsTool("grep", "read", "\u5185\u5BB9\u68C0\u7D22", "\u6309\u6B63\u5219\u6216\u5B57\u9762\u91CF\u68C0\u7D22\u6587\u4EF6\u5185\u5BB9\u5E76\u8FD4\u56DE \u8DEF\u5F84:\u884C\u53F7:\u5185\u5BB9\u3002", [
      arg("pattern", "string", true, "\u68C0\u7D22\u8868\u8FBE\u5F0F"),
      arg("path", "string", false, '\u68C0\u7D22\u6839\u8DEF\u5F84\uFF0C\u9ED8\u8BA4 "."'),
      arg("regex", "boolean", false, "\u662F\u5426\u6309\u6B63\u5219\u89E3\u6790\uFF0C\u9ED8\u8BA4 true"),
      arg("ignoreCase", "boolean", false, "\u662F\u5426\u5FFD\u7565\u5927\u5C0F\u5199"),
      arg("limit", "number", false, "\u6700\u5927\u7ED3\u679C\u6570"),
      arg("include", "string", false, "\u53EF\u9009 glob \u8FC7\u6EE4\u5668")
    ], fsTools.grep),
    fsTool("glob", "read", "\u6587\u4EF6\u540D\u5339\u914D", "\u6309 glob \u6A21\u5F0F\u67E5\u627E\u5DE5\u4F5C\u533A\u5185\u7684\u6587\u4EF6\u3002", [
      arg("pattern", "string", true, '\u4F8B\u5982 "src/**/*.js"'),
      arg("limit", "number", false, "\u6700\u5927\u7ED3\u679C\u6570")
    ], fsTools.glob),
    fsTool("stat", "read", "\u8DEF\u5F84\u4FE1\u606F", "\u67E5\u770B\u8DEF\u5F84\u7684\u7C7B\u578B\u3001\u5927\u5C0F\u548C\u4FEE\u6539\u65F6\u95F4\u3002", [
      arg("path", "string", true, "\u8DEF\u5F84")
    ], fsTools.stat),
    fsTool("tree", "read", "\u76EE\u5F55\u6811", "\u67E5\u770B\u76EE\u5F55\u6811\uFF0C\u6700\u591A 8 \u5C42\u3002", [
      arg("path", "string", false, '\u76EE\u5F55\uFF0C\u9ED8\u8BA4 "."'),
      arg("depth", "number", false, "\u6DF1\u5EA6\uFF0C\u9ED8\u8BA4 4")
    ], fsTools.tree),
    fsTool("search", "read", "\u540D\u79F0\u4E0E\u5185\u5BB9\u641C\u7D22", "\u6309\u6587\u4EF6\u540D\u548C\u6587\u672C\u5185\u5BB9\u505A\u4E0D\u533A\u5206\u5927\u5C0F\u5199\u7684\u5FEB\u901F\u641C\u7D22\u3002", [
      arg("query", "string", true, "\u641C\u7D22\u8BCD"),
      arg("path", "string", false, '\u641C\u7D22\u6839\u8DEF\u5F84\uFF0C\u9ED8\u8BA4 "."'),
      arg("limit", "number", false, "\u6700\u5927\u7ED3\u679C\u6570")
    ], fsTools.search),
    fsTool("batch", "write", "\u6279\u91CF\u6587\u4EF6\u64CD\u4F5C", "\u987A\u5E8F\u6267\u884C\u4E00\u7EC4\u6587\u4EF6\u64CD\u4F5C\uFF1B\u9047\u5230\u5931\u8D25\u7ACB\u5373\u505C\u6B62\u5E76\u8FD4\u56DE\u5DF2\u5B8C\u6210\u9879\u3002", [
      arg("actions", "array", true, '\u6570\u7EC4\uFF0C\u6BCF\u9879\u5F62\u5982 {"op":"write","args":{...}}')
    ], fsTools.batch),
    fsTool("diff", "read", "\u6587\u672C\u5DEE\u5F02", "\u5BF9\u4E24\u4E2A\u6587\u672C\u6587\u4EF6\u751F\u6210\u884C\u7EA7\u5DEE\u5F02\uFF0C\u8FC7\u5927\u65F6\u622A\u65AD\u3002", [
      arg("pathA", "string", true, "\u65E7\u6587\u4EF6\u8DEF\u5F84"),
      arg("pathB", "string", true, "\u65B0\u6587\u4EF6\u8DEF\u5F84")
    ], fsTools.diff),
    fsTool("hash", "read", "\u6587\u4EF6\u54C8\u5E0C", "\u8BA1\u7B97\u6587\u4EF6\u54C8\u5E0C\uFF0C\u9ED8\u8BA4 sha256\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("algorithm", "string", false, "\u54C8\u5E0C\u7B97\u6CD5\uFF0C\u9ED8\u8BA4 sha256")
    ], fsTools.hash),
    fsTool("backups", "read", "\u5217\u51FA\u5907\u4EFD", "\u5217\u51FA\u67D0\u4E2A\u8DEF\u5F84\u6216\u5DE5\u4F5C\u533A\u4E0B\u7684\u81EA\u52A8\u5907\u4EFD\u3002", [
      arg("path", "string", false, "\u8DEF\u5F84\uFF0C\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55"),
      arg("limit", "number", false, "\u6700\u5927\u6761\u6570")
    ], fsTools.backups),
    fsTool("restore", "write", "\u6062\u590D\u5907\u4EFD", "\u7528\u6700\u8FD1\u4E00\u6B21\u5907\u4EFD\u8986\u76D6\u6307\u5B9A\u6587\u4EF6\u3002", [
      arg("path", "string", true, "\u6587\u4EF6\u8DEF\u5F84"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ], fsTools.restore),
    fsTool("audit", "read", "\u5BA1\u8BA1\u65E5\u5FD7", "\u67E5\u770B\u6700\u8FD1\u7684\u64CD\u4F5C\u5BA1\u8BA1\u8BB0\u5F55\u3002", [
      arg("limit", "number", false, "\u6700\u5927\u6761\u6570")
    ], fsTools.audit)
  ];
  registry.registerMany(definitions);
  registry.register({
    name: "workspace.info",
    title: "\u5DE5\u4F5C\u533A\u4FE1\u606F",
    description: "\u8FD4\u56DE\u5F53\u524D\u5E73\u53F0\u3001Node \u7248\u672C\u548C\u5DE5\u4F5C\u533A\u662F\u5426\u5C31\u7EEA\u3002",
    args: [],
    risk: "read",
    source: "builtin",
    execute: () => [
      "\u5DE5\u4F5C\u533A: \u5DF2\u5C31\u7EEA\uFF08\u4F7F\u7528\u76F8\u5BF9\u8DEF\u5F84\uFF09",
      `\u5E73\u53F0: ${process.platform} ${process.arch}`,
      `Node: ${process.version}`
    ].join("\n")
  });
  registry.register({
    name: "shell.run",
    title: "\u6267\u884C\u547D\u4EE4",
    description: "\u6267\u884C shell/cmd \u547D\u4EE4\u5E76\u8FD4\u56DE\u5408\u5E76\u8F93\u51FA\uFF1B\u8D85\u65F6\u540E\u8FDB\u7A0B\u7EE7\u7EED\u5728\u540E\u53F0\u8FD0\u884C\u5E76\u8FD4\u56DE PID\u3002",
    args: [
      arg("command", "string", true, "\u8981\u6267\u884C\u7684\u547D\u4EE4"),
      arg("cwd", "string", false, "\u5DE5\u4F5C\u533A\u5185\u7684\u5DE5\u4F5C\u76EE\u5F55\uFF0C\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u6839\u76EE\u5F55"),
      arg("timeout", "number", false, "\u6BEB\u79D2\uFF0C\u9ED8\u8BA4 30000")
    ],
    risk: "exec",
    source: "builtin",
    execute: (input) => exec.run(input)
  });
  registry.register({
    name: "shell.kill",
    title: "\u7EC8\u6B62\u8FDB\u7A0B",
    description: "\u6309 PID \u7EC8\u6B62\u8FDB\u7A0B\uFF08Windows \u4F1A\u540C\u65F6\u7EC8\u6B62\u5B50\u8FDB\u7A0B\uFF09\u3002",
    args: [arg("pid", "number", true, "\u8FDB\u7A0B PID")],
    risk: "exec",
    source: "builtin",
    execute: (input) => exec.kill(input)
  });
  registry.register({
    name: "net.fetch",
    title: "\u7F51\u7EDC\u8BF7\u6C42",
    description: "\u8BF7\u6C42 http/https \u5730\u5740\uFF1B\u6587\u672C\u76F4\u63A5\u8FD4\u56DE\uFF0C\u4E8C\u8FDB\u5236\u53EF\u52A0 saveTo \u4FDD\u5B58\u5230\u5DE5\u4F5C\u533A\u3002",
    args: [
      arg("url", "string", true, "http/https \u5730\u5740"),
      arg("method", "string", false, "HTTP \u65B9\u6CD5\uFF0C\u9ED8\u8BA4 GET"),
      arg("headers", "object", false, "\u8BF7\u6C42\u5934\u5BF9\u8C61"),
      arg("body", "string", false, "\u8BF7\u6C42\u4F53"),
      arg("saveTo", "string", false, "\u628A\u54CD\u5E94\u4FDD\u5B58\u5230\u5DE5\u4F5C\u533A\u8DEF\u5F84"),
      arg("timeout", "number", false, "\u6BEB\u79D2"),
      arg("force", "boolean", false, "\u5141\u8BB8\u5199\u5165\u7CFB\u7EDF\u654F\u611F\u76EE\u5F55")
    ],
    risk: "network",
    source: "builtin",
    execute: (input) => net.fetch(input)
  });
  return { fsTools };
}

// src/server/exec-tools.js
import fs4 from "node:fs";
import os from "node:os";
import path5 from "node:path";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var ExecManager = class {
  constructor(workspace, options = {}) {
    this.workspace = workspace;
    this.defaultTimeout = options.defaultTimeout || 3e4;
    this.maxOutput = options.maxOutput || 1024 * 1024;
  }
  normalizeCwd(value) {
    const abs = this.workspace.resolve(value || ".");
    const st = fs4.statSync(abs);
    if (!st.isDirectory()) throw new Error(`cwd \u4E0D\u662F\u76EE\u5F55: ${value}`);
    return abs;
  }
  run({ command, cwd, timeout } = {}) {
    if (typeof command !== "string" || !command.trim()) {
      return Promise.reject(new Error("command \u5FC5\u987B\u662F\u975E\u7A7A\u5B57\u7B26\u4E32"));
    }
    return new Promise((resolve, reject) => {
      let workDir;
      try {
        workDir = this.normalizeCwd(cwd);
      } catch (error) {
        reject(error);
        return;
      }
      const timeoutMs = Math.max(1e3, Math.min(Number(timeout) || this.defaultTimeout, 6e5));
      const isWindows = process.platform === "win32";
      const dir = fs4.mkdtempSync(path5.join(os.tmpdir(), "dsh-exec-"));
      const scriptPath = path5.join(dir, isWindows ? "run.cmd" : "run.sh");
      let output = "";
      let truncated = false;
      let settled = false;
      try {
        if (isWindows) {
          fs4.writeFileSync(scriptPath, `@echo off\r
chcp 65001 >nul\r
${command}\r
`, "utf8");
        } else {
          fs4.writeFileSync(scriptPath, `#!/bin/sh
${command}
`, "utf8");
          fs4.chmodSync(scriptPath, 493);
        }
      } catch (error) {
        reject(new BridgeError("EXEC_PREPARE_FAILED", "\u65E0\u6CD5\u521B\u5EFA\u4E34\u65F6\u6267\u884C\u811A\u672C: " + error.message));
        return;
      }
      const child = isWindows ? spawn(process.env.ComSpec || "cmd.exe", ["/d", "/c", scriptPath], {
        cwd: workDir,
        windowsHide: true,
        env: { ...process.env, DSH_WORKSPACE: this.workspace.root }
      }) : spawn("sh", [scriptPath], {
        cwd: workDir,
        detached: true,
        env: { ...process.env, DSH_WORKSPACE: this.workspace.root }
      });
      const append = (chunk) => {
        output += chunk.toString("utf8");
        if (output.length > this.maxOutput) {
          output = output.slice(-this.maxOutput);
          truncated = true;
        }
      };
      child.stdout?.on("data", append);
      child.stderr?.on("data", append);
      const cleanup = () => {
        try {
          fs4.rmSync(dir, { recursive: true, force: true });
        } catch {
        }
      };
      const finish = (payload) => {
        if (settled) return;
        settled = true;
        resolve(payload);
      };
      child.on("error", (error) => {
        cleanup();
        finish({
          output: output + `
[\u542F\u52A8\u5931\u8D25] ${error.message}`,
          exitCode: 1,
          pid: child.pid || null,
          background: false,
          truncated
        });
      });
      child.on("close", (code) => {
        cleanup();
        finish({
          output,
          exitCode: code === null ? 1 : code,
          pid: child.pid || null,
          background: false,
          truncated
        });
      });
      const timer = setTimeout(() => {
        if (settled) return;
        try {
          child.stdout?.removeAllListeners("data");
          child.stderr?.removeAllListeners("data");
        } catch {
        }
        finish({
          output: output + `
[\u4ECD\u5728\u8FD0\u884C] \u8D85\u8FC7 ${timeoutMs} ms\uFF0C\u5DF2\u8F6C\u5165\u540E\u53F0\u3002PID: ${child.pid}`,
          exitCode: 0,
          pid: child.pid || null,
          background: true,
          truncated
        });
      }, timeoutMs);
      child.on("close", () => clearTimeout(timer));
      child.on("error", () => clearTimeout(timer));
    });
  }
  async kill({ pid } = {}) {
    const value = Number.parseInt(pid, 10);
    if (!Number.isFinite(value) || value <= 0) throw new Error("pid \u65E0\u6548");
    if (process.platform === "win32") {
      try {
        const { stdout, stderr } = await execFileAsync("taskkill", ["/PID", String(value), "/T", "/F"], {
          windowsHide: true,
          maxBuffer: 1024 * 1024
        });
        return `\u5DF2\u7EC8\u6B62\u8FDB\u7A0B ${value}
${stdout}${stderr}`.trim();
      } catch (error) {
        throw new Error(`\u7EC8\u6B62\u8FDB\u7A0B\u5931\u8D25: ${error.stderr || error.message}`);
      }
    }
    try {
      process.kill(-value, "SIGKILL");
    } catch {
      try {
        process.kill(value, "SIGKILL");
      } catch (error) {
        throw new Error(`\u7EC8\u6B62\u8FDB\u7A0B\u5931\u8D25: ${error.message}`);
      }
    }
    return `\u5DF2\u7EC8\u6B62\u8FDB\u7A0B ${value}`;
  }
};

// src/server/http.js
import crypto3 from "node:crypto";
function originAllowed(req, allowedOrigins) {
  const origin = req.headers.origin;
  return !origin || allowedOrigins.has(origin);
}
function applyCors(req, res, allowedOrigins) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
}
function sendJson(res, status, payload) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}
function ok(res, data) {
  sendJson(res, 200, { ok: true, data });
}
function fail(res, error, statusOverride) {
  const status = statusOverride || (error instanceof BridgeError ? error.status : 500);
  sendJson(res, status, { ok: false, error: serializeError(error) });
}
function sendUnexpected(res, error) {
  console.error("[bridge]", error);
  fail(res, error);
}
async function readJsonBody(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new BridgeError("BODY_TOO_LARGE", `\u8BF7\u6C42\u4F53\u8D85\u8FC7 ${Math.round(maxBytes / 1024)} KB \u9650\u5236`, {
        status: 413
      });
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("JSON \u9876\u5C42\u5FC5\u987B\u662F\u5BF9\u8C61");
    }
    return value;
  } catch (error) {
    throw badRequest("\u8BF7\u6C42\u4F53\u4E0D\u662F\u5408\u6CD5 JSON: " + error.message);
  }
}
function equalSecret(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  if (left.length !== right.length) return false;
  return crypto3.timingSafeEqual(left, right);
}
function isAuthorized(req, token) {
  return equalSecret(req.headers["x-dsh-token"], token);
}
function requireOrigin(req, allowedOrigins) {
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins.has(origin)) {
    throw forbidden("\u8BE5\u64CD\u4F5C\u5FC5\u987B\u4ECE\u5DF2\u6388\u6743\u7684\u7F51\u9875\u7AEF\u53D1\u8D77");
  }
}
function parseMethod(req) {
  const method = String(req.method || "").toUpperCase();
  if (method === "OPTIONS") return "OPTIONS";
  const pathname = new URL(req.url, "http://127.0.0.1").pathname;
  return `${method} ${pathname}`;
}
function contentTypeFor(filePath) {
  const ext = filePath.toLowerCase().split(".").pop();
  const types = {
    txt: "text/plain; charset=utf-8",
    md: "text/markdown; charset=utf-8",
    json: "application/json; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    html: "text/html; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    pdf: "application/pdf"
  };
  return types[ext] || "application/octet-stream";
}

// src/server/plugin-manager.js
import fs5 from "node:fs";
import path6 from "node:path";
import { pathToFileURL } from "node:url";
var PLUGIN_NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;
var TOOL_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;
function normalizeParam(param, index) {
  if (typeof param === "string") {
    return { name: param, type: "string", required: false, description: "" };
  }
  const name = param?.name || param?.key || param?.k || `arg${index + 1}`;
  const type = param?.type || "string";
  return {
    name,
    type,
    required: Boolean(param?.required ?? param?.req),
    description: param?.description || param?.desc || param?.d || ""
  };
}
function normalizeTool(pluginName, plugin, tool) {
  if (!tool || typeof tool !== "object") throw new Error("\u5DE5\u5177\u5B9A\u4E49\u5FC5\u987B\u662F\u5BF9\u8C61");
  if (!TOOL_NAME_RE.test(tool.name || "")) throw new Error(`\u5DE5\u5177\u540D\u65E0\u6548: ${tool.name}`);
  if (typeof tool.execute !== "function") throw new Error(`\u5DE5\u5177 ${tool.name} \u7F3A\u5C11 execute`);
  const rawName = tool.name;
  const name = rawName.startsWith(pluginName + ".") ? rawName : `${pluginName}.${rawName}`;
  const argsSource = tool.args || tool.parameters || tool.params || [];
  const args = Array.isArray(argsSource) ? argsSource.map(normalizeParam) : [];
  return {
    name,
    title: tool.title || rawName,
    description: tool.description || plugin.description || "",
    args,
    risk: tool.risk || plugin.risk || "write",
    source: `plugin:${pluginName}`,
    plugin: pluginName,
    execute: (input, ctx) => tool.execute(input, ctx)
  };
}
var PluginManager = class {
  constructor({ registry, workspace, backups, exec, net, pluginDir }) {
    this.registry = registry;
    this.workspace = workspace;
    this.backups = backups;
    this.exec = exec;
    this.net = net;
    this.pluginDir = pluginDir;
    this.plugins = /* @__PURE__ */ new Map();
    this.errors = [];
    this.disabled = /* @__PURE__ */ new Set();
    fs5.mkdirSync(this.pluginDir, { recursive: true });
    this.loadState();
  }
  get stateFile() {
    return path6.join(this.workspace.metadataDir, "plugins.json");
  }
  loadState() {
    try {
      if (!fs5.existsSync(this.stateFile)) return;
      const value = JSON.parse(fs5.readFileSync(this.stateFile, "utf8"));
      if (Array.isArray(value?.disabled)) this.disabled = new Set(value.disabled.filter((item) => typeof item === "string"));
    } catch {
    }
  }
  saveState() {
    try {
      fs5.mkdirSync(this.workspace.metadataDir, { recursive: true });
      fs5.writeFileSync(this.stateFile, JSON.stringify({ disabled: [...this.disabled].sort() }, null, 2), "utf8");
    } catch {
    }
  }
  pluginFiles() {
    return fs5.readdirSync(this.pluginDir, { withFileTypes: true }).filter((entry) => entry.isFile() && /\.(mjs|js)$/i.test(entry.name) && !entry.name.startsWith(".") && !entry.name.startsWith("_")).map((entry) => entry.name).sort();
  }
  makeContext(plugin, file) {
    const manager = this;
    const ws = this.workspace;
    const abs = (p) => ws.resolve(p);
    const capabilities = new Set(
      Array.isArray(plugin.capabilities) ? plugin.capabilities : ["fs", "exec", "net"]
    );
    const requireCapability = (capability) => {
      if (!capabilities.has(capability)) {
        throw new Error(`\u63D2\u4EF6 ${plugin.name} \u672A\u58F0\u660E ${capability} \u80FD\u529B`);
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
        version: plugin.version || "0.0.0",
        description: plugin.description || ""
      },
      log: (...parts) => console.log(`[plugin:${plugin.name}]`, ...parts),
      fs: {
        resolve: (p, options) => (requireCapability("fs"), ws.resolve(p, options)),
        exists: (p) => (requireCapability("fs"), fs5.existsSync(abs(p))),
        stat: (p) => (requireCapability("fs"), fs5.statSync(abs(p))),
        list: (p = ".") => (requireCapability("fs"), fs5.readdirSync(abs(p))),
        readText: (p) => (requireCapability("fs"), fs5.readFileSync(abs(p), "utf8")),
        readBytes: (p) => (requireCapability("fs"), fs5.readFileSync(abs(p))),
        writeText: (p, content, options = {}) => {
          requireCapability("fs");
          const target = ws.resolve(p, { write: true, force: !!options.force });
          fs5.mkdirSync(path6.dirname(target), { recursive: true });
          manager.backups.backupFile(target);
          fs5.writeFileSync(target, content, "utf8");
          manager.backups.audit("plugin.write", target, plugin.name);
          return target;
        },
        writeBytes: (p, content, options = {}) => {
          requireCapability("fs");
          const target = ws.resolve(p, { write: true, force: !!options.force });
          fs5.mkdirSync(path6.dirname(target), { recursive: true });
          manager.backups.backupFile(target);
          fs5.writeFileSync(target, content);
          manager.backups.audit("plugin.write", target, plugin.name);
          return target;
        },
        mkdir: (p) => (requireCapability("fs"), fs5.mkdirSync(abs(p), { recursive: true })),
        remove: (p) => {
          requireCapability("fs");
          const target = ws.resolve(p, { write: true });
          fs5.rmSync(target, { recursive: true, force: true });
        }
      },
      exec: async (command, options = {}) => {
        requireCapability("exec");
        const result = await manager.exec.run({ command, ...options });
        return result;
      },
      fetch: (options) => {
        requireCapability("net");
        return manager.net.fetch(options);
      }
    };
  }
  async importPlugin(file) {
    const url = pathToFileURL(file).href + `?t=${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const module = await import(url);
    const plugin = module.default;
    if (!plugin || typeof plugin !== "object") throw new Error("\u63D2\u4EF6\u5FC5\u987B\u9ED8\u8BA4\u5BFC\u51FA\u4E00\u4E2A\u5BF9\u8C61");
    if (!PLUGIN_NAME_RE.test(plugin.name || "")) {
      throw new Error("\u63D2\u4EF6 name \u5FC5\u987B\u5339\u914D\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u70B9\u3001\u4E0B\u5212\u7EBF\u548C\u8FDE\u5B57\u7B26");
    }
    const tools = Array.isArray(plugin.tools) ? plugin.tools : [];
    const client = plugin.client === void 0 ? "" : plugin.client;
    if (typeof client !== "string") throw new Error("\u63D2\u4EF6 client \u5FC5\u987B\u662F\u6D4F\u89C8\u5668\u7AEF JavaScript \u5B57\u7B26\u4E32");
    if (client.length > 2e5) throw new Error("\u63D2\u4EF6 client \u4EE3\u7801\u8FC7\u957F\uFF08\u6700\u591A 200000 \u5B57\u7B26\uFF09");
    if (!tools.length && !client.trim()) throw new Error("\u63D2\u4EF6\u5FC5\u987B\u63D0\u4F9B\u975E\u7A7A tools \u6570\u7EC4\u6216 client \u754C\u9762\u4EE3\u7801");
    return plugin;
  }
  async loadAll() {
    this.registry.removeBySourcePrefix("plugin:");
    this.plugins = /* @__PURE__ */ new Map();
    this.errors = [];
    for (const file of this.pluginFiles()) {
      const full = path6.join(this.pluginDir, file);
      let loadedName = null;
      try {
        const plugin = await this.importPlugin(full);
        loadedName = plugin.name;
        if (this.plugins.has(plugin.name)) {
          throw new Error(`\u63D2\u4EF6\u540D\u91CD\u590D: ${plugin.name}`);
        }
        const pluginContext = this.makeContext(plugin, full);
        const tools = (Array.isArray(plugin.tools) ? plugin.tools : []).map((tool) => {
          const normalized = normalizeTool(plugin.name, plugin, tool);
          normalized.execute = (input) => tool.execute(input, pluginContext);
          return normalized;
        });
        const seen = /* @__PURE__ */ new Set();
        for (const tool of tools) {
          if (seen.has(tool.name)) throw new Error(`\u63D2\u4EF6\u5185\u90E8\u5DE5\u5177\u540D\u91CD\u590D: ${tool.name}`);
          seen.add(tool.name);
          if (!this.disabled.has(plugin.name)) this.registry.register(tool);
        }
        this.plugins.set(plugin.name, {
          name: plugin.name,
          version: plugin.version || "0.0.0",
          description: plugin.description || "",
          file,
          enabled: !this.disabled.has(plugin.name),
          capabilities: pluginContext.capabilities,
          tools: tools.map((tool) => ({ name: tool.name, title: tool.title, risk: tool.risk })),
          client: typeof plugin.client === "string" ? plugin.client : "",
          hasUi: typeof plugin.client === "string" && !!plugin.client.trim()
        });
      } catch (error) {
        const guessed = loadedName || file.replace(/\.(mjs|js)$/i, "");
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
      dir: this.pluginDir
    };
  }
  clientPlugins() {
    return [...this.plugins.values()].filter((plugin) => plugin.enabled && plugin.hasUi && plugin.client).map((plugin) => ({ name: plugin.name, version: plugin.version, client: plugin.client }));
  }
  async save({ name, code } = {}) {
    const cleanName = String(name || "").trim().replace(/\.(mjs|js)$/i, "");
    if (!PLUGIN_NAME_RE.test(cleanName)) {
      throw toolError("BAD_PLUGIN_NAME", "\u63D2\u4EF6\u540D\u5FC5\u987B\u7531\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u70B9\u3001\u4E0B\u5212\u7EBF\u548C\u8FDE\u5B57\u7B26\u7EC4\u6210");
    }
    if (typeof code !== "string" || !code.trim()) throw toolError("BAD_PLUGIN_CODE", "\u63D2\u4EF6\u6E90\u7801\u4E0D\u80FD\u4E3A\u7A7A");
    const target = path6.join(this.pluginDir, `${cleanName}.mjs`);
    const validationFile = path6.join(
      this.pluginDir,
      `.validate-${cleanName}-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`
    );
    let previous = null;
    try {
      previous = fs5.existsSync(target) ? fs5.readFileSync(target, "utf8") : null;
      fs5.writeFileSync(validationFile, code, "utf8");
      const plugin = await this.importPlugin(validationFile);
      if (plugin.name !== cleanName) {
        throw new Error(`\u6E90\u7801\u4E2D\u7684 name \u5FC5\u987B\u662F "${cleanName}"\uFF0C\u5B9E\u9645\u4E3A "${plugin.name}"`);
      }
      fs5.writeFileSync(target, code, "utf8");
      await this.loadAll();
      const failed = this.errors.find((item) => item.file === `${cleanName}.mjs`);
      if (failed) throw new Error(failed.message);
      return { name: cleanName, file: target, ...this.list() };
    } catch (error) {
      try {
        if (previous === null) fs5.rmSync(target, { force: true });
        else fs5.writeFileSync(target, previous, "utf8");
        await this.loadAll();
      } catch {
      }
      throw toolError("PLUGIN_SAVE_FAILED", error?.message || String(error));
    } finally {
      try {
        fs5.rmSync(validationFile, { force: true });
      } catch {
      }
    }
  }
  async remove({ name } = {}) {
    const plugin = this.plugins.get(name);
    if (!plugin) throw toolError("PLUGIN_NOT_FOUND", `\u63D2\u4EF6\u4E0D\u5B58\u5728: ${name}`);
    const full = path6.join(this.pluginDir, plugin.file);
    fs5.rmSync(full, { force: true });
    await this.loadAll();
    return { name, ...this.list() };
  }
  async setEnabled({ name, enabled } = {}) {
    if (!name) throw toolError("BAD_PLUGIN_NAME", "\u7F3A\u5C11\u63D2\u4EF6\u540D");
    const plugin = this.plugins.get(name);
    if (!plugin) throw toolError("PLUGIN_NOT_FOUND", `\u63D2\u4EF6\u4E0D\u5B58\u5728: ${name}`);
    if (enabled) this.disabled.delete(name);
    else this.disabled.add(name);
    this.saveState();
    await this.loadAll();
    return { name, ...this.list() };
  }
};

// src/server/registry.js
var NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;
var VALID_RISKS = /* @__PURE__ */ new Set(["read", "write", "exec", "network", "ui"]);
function describeType(value) {
  if (Array.isArray(value)) return "array";
  if (value === null) return "null";
  return typeof value;
}
function coerce(value, type) {
  if (value === void 0) return void 0;
  if (type === "string") return typeof value === "string" ? value : String(value);
  if (type === "number") {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
    return value;
  }
  if (type === "boolean") {
    if (typeof value === "boolean") return value;
    if (value === "true" || value === "1") return true;
    if (value === "false" || value === "0") return false;
    return value;
  }
  return value;
}
function normalizeArgs(schema, rawArgs) {
  const args = rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs) ? rawArgs : {};
  const normalized = {};
  for (const item of schema || []) {
    if (!item || !item.name) continue;
    let value = args[item.name];
    if (value === void 0 || value === null) {
      if (item.required) throw toolError("MISSING_ARGUMENT", `\u7F3A\u5C11\u5FC5\u586B\u53C2\u6570 ${item.name}`);
      continue;
    }
    value = coerce(value, item.type);
    const actual = describeType(value);
    if (item.type === "array" && !Array.isArray(value)) {
      throw toolError("BAD_ARGUMENT", `\u53C2\u6570 ${item.name} \u5E94\u4E3A\u6570\u7EC4\uFF0C\u5B9E\u9645\u4E3A ${actual}`);
    }
    if (item.type === "object" && actual !== "object") {
      throw toolError("BAD_ARGUMENT", `\u53C2\u6570 ${item.name} \u5E94\u4E3A\u5BF9\u8C61\uFF0C\u5B9E\u9645\u4E3A ${actual}`);
    }
    if (["string", "number", "boolean"].includes(item.type) && actual !== item.type) {
      throw toolError("BAD_ARGUMENT", `\u53C2\u6570 ${item.name} \u5E94\u4E3A ${item.type}\uFF0C\u5B9E\u9645\u4E3A ${actual}`);
    }
    normalized[item.name] = value;
  }
  for (const [key, value] of Object.entries(args)) {
    if (!(key in normalized) && value !== void 0) normalized[key] = value;
  }
  return normalized;
}
var ToolRegistry = class {
  constructor() {
    this.tools = /* @__PURE__ */ new Map();
  }
  register(tool) {
    if (!tool || !NAME_RE.test(tool.name || "")) {
      throw new Error(`\u975E\u6CD5\u5DE5\u5177\u540D: ${tool?.name}`);
    }
    if (typeof tool.execute !== "function") {
      throw new Error(`\u5DE5\u5177 ${tool.name} \u7F3A\u5C11 execute \u51FD\u6570`);
    }
    if (this.tools.has(tool.name)) {
      throw new Error(`\u5DE5\u5177\u540D\u51B2\u7A81: ${tool.name}`);
    }
    const normalized = {
      name: tool.name,
      title: tool.title || tool.name,
      description: tool.description || "",
      args: Array.isArray(tool.args) ? tool.args : [],
      risk: VALID_RISKS.has(tool.risk) ? tool.risk : "write",
      source: tool.source || "builtin",
      plugin: tool.plugin || null,
      execute: tool.execute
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
      if (String(tool.source || "").startsWith(prefix)) this.tools.delete(name);
    }
  }
  get(name) {
    return this.tools.get(name) || null;
  }
  list() {
    return [...this.tools.values()].map(({ execute, ...manifest }) => manifest).sort((a, b) => a.name.localeCompare(b.name));
  }
  async invoke(name, args, context) {
    const tool = this.get(name);
    if (!tool) throw toolError("UNKNOWN_TOOL", `\u672A\u77E5\u5DE5\u5177: ${name}`);
    const normalized = normalizeArgs(tool.args, args);
    try {
      return await tool.execute(normalized, context);
    } catch (error) {
      if (error instanceof BridgeError) throw error;
      throw toolError("TOOL_FAILED", error?.message || String(error));
    }
  }
};

// src/server/workspace.js
import fs6 from "node:fs";
import os2 from "node:os";
import path7 from "node:path";
import { execFile as execFile2 } from "node:child_process";
import { promisify as promisify2 } from "node:util";
var execFileAsync2 = promisify2(execFile2);
var WINDOWS_SENSITIVE = [
  "\\windows\\",
  "\\program files\\",
  "\\program files (x86)\\",
  "\\programdata\\",
  "\\appdata\\",
  "\\$recycle.bin\\"
];
var UNIX_SENSITIVE = ["/etc/", "/usr/", "/bin/", "/sbin/", "/system/", "/library/"];
function normalizeForCompare(value) {
  return (String(value).replace(/\//g, "\\") + "\\").toLowerCase();
}
function isInside(parent, child) {
  const rel = path7.relative(parent, child);
  return rel === "" || !rel.startsWith("..") && !path7.isAbsolute(rel);
}
var Workspace = class {
  constructor(initialRoot) {
    this.set(initialRoot, { silent: true });
  }
  set(value, options = {}) {
    if (!value || typeof value !== "string") {
      throw toolError("WORKSPACE_REQUIRED", "\u5DE5\u4F5C\u533A\u8DEF\u5F84\u4E3A\u7A7A");
    }
    const abs = path7.resolve(value);
    let st;
    try {
      st = fs6.statSync(abs);
    } catch {
      throw toolError("WORKSPACE_NOT_FOUND", `\u5DE5\u4F5C\u533A\u4E0D\u5B58\u5728: ${abs}`);
    }
    if (!st.isDirectory()) {
      throw toolError("WORKSPACE_NOT_DIRECTORY", `\u4E0D\u662F\u76EE\u5F55: ${abs}`);
    }
    this.root = abs;
    this.realRoot = fs6.realpathSync(abs);
    if (!options.silent) console.log(`[workspace] ${this.root}`);
    return this.root;
  }
  get metadataDir() {
    return path7.join(this.root, ".dsh");
  }
  get relativePath() {
    return (abs) => {
      const rel = path7.relative(this.root, abs);
      return (rel || ".").split(path7.sep).join("/");
    };
  }
  resolve(input, options = {}) {
    const raw = input === void 0 || input === null || input === "" ? "." : String(input);
    const abs = path7.resolve(this.root, raw);
    if (!isInside(this.root, abs)) {
      throw toolError("OUTSIDE_WORKSPACE", `\u4E0D\u5141\u8BB8\u8BBF\u95EE\u5DE5\u4F5C\u533A\u5916\u8DEF\u5F84: ${raw}`);
    }
    let probe = abs;
    while (!fs6.existsSync(probe)) {
      const parent = path7.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    if (fs6.existsSync(probe)) {
      const realProbe = fs6.realpathSync(probe);
      if (!isInside(this.realRoot, realProbe)) {
        throw toolError("OUTSIDE_WORKSPACE", `\u8DEF\u5F84\u901A\u8FC7\u7B26\u53F7\u94FE\u63A5\u6307\u5411\u5DE5\u4F5C\u533A\u5916: ${raw}`);
      }
    }
    if (options.write) {
      if (isInside(this.metadataDir, abs)) {
        throw toolError("PROTECTED_PATH", "\u53D7\u4FDD\u62A4\u7684\u5DE5\u4F5C\u533A\u5143\u6570\u636E\u8DEF\u5F84\u4E0D\u80FD\u7531\u5DE5\u5177\u5199\u5165");
      }
      if (!options.force && this.isSensitive(abs)) {
        throw toolError(
          "SENSITIVE_PATH",
          `\u8DEF\u5F84\u4F4D\u4E8E\u7CFB\u7EDF\u654F\u611F\u533A\u57DF: ${abs}\u3002\u5982\u786E\u9700\u5199\u5165\uFF0C\u8BF7\u4E3A\u672C\u6B21\u8C03\u7528\u589E\u52A0 "force": true`
        );
      }
    }
    return abs;
  }
  isSensitive(abs) {
    if (process.platform === "win32") {
      const norm2 = normalizeForCompare(abs);
      return WINDOWS_SENSITIVE.some((segment) => norm2.includes(segment));
    }
    const norm = abs.replace(/\\/g, "/").toLowerCase();
    return UNIX_SENSITIVE.some((segment) => norm.includes(segment));
  }
};
function quotePowerShell(value) {
  return String(value).replace(/'/g, "''");
}
async function pickWindows() {
  const dir = fs6.mkdtempSync(path7.join(os2.tmpdir(), "dsh-pick-"));
  const scriptPath = path7.join(dir, "pick.ps1");
  const outputPath = path7.join(dir, "selected.txt");
  const script = `
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '\u9009\u62E9\u672C\u5730\u667A\u80FD\u4F53\u5DE5\u4F5C\u533A'
$dialog.ShowNewFolderButton = $true
$result = $dialog.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK -and $dialog.SelectedPath) {
  [System.IO.File]::WriteAllText('${quotePowerShell(outputPath)}', $dialog.SelectedPath, [System.Text.Encoding]::UTF8)
}
`;
  try {
    fs6.writeFileSync(scriptPath, "\uFEFF" + script, "utf8");
    await execFileAsync2(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-STA",
        "-WindowStyle",
        "Hidden",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        scriptPath
      ],
      { timeout: 12e4, windowsHide: false, maxBuffer: 1024 * 1024 }
    );
    if (!fs6.existsSync(outputPath)) {
      throw new BridgeError("CANCELLED", "\u672A\u9009\u62E9\u76EE\u5F55");
    }
    const selected = fs6.readFileSync(outputPath, "utf8").trim();
    if (!selected) throw new BridgeError("CANCELLED", "\u672A\u9009\u62E9\u76EE\u5F55");
    return selected;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    if (error.killed || error.code === "ETIMEDOUT") {
      throw new BridgeError("PICK_TIMEOUT", "\u9009\u62E9\u76EE\u5F55\u7A97\u53E3\u8D85\u65F6");
    }
    throw new BridgeError("PICK_FAILED", "\u6253\u5F00\u76EE\u5F55\u9009\u62E9\u6846\u5931\u8D25: " + error.message);
  } finally {
    try {
      fs6.rmSync(dir, { recursive: true, force: true });
    } catch {
    }
  }
}
async function pickMac() {
  try {
    const { stdout } = await execFileAsync2(
      "osascript",
      ["-e", 'POSIX path of (choose folder with prompt "\u9009\u62E9\u672C\u5730\u667A\u80FD\u4F53\u5DE5\u4F5C\u533A")'],
      { timeout: 12e4, maxBuffer: 1024 * 1024 }
    );
    const result = stdout.trim().replace(/\/$/, "");
    if (!result) throw new BridgeError("CANCELLED", "\u672A\u9009\u62E9\u76EE\u5F55");
    return result;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    if (error.code === 1) throw new BridgeError("CANCELLED", "\u672A\u9009\u62E9\u76EE\u5F55");
    throw new BridgeError("PICK_FAILED", "\u6253\u5F00\u76EE\u5F55\u9009\u62E9\u6846\u5931\u8D25: " + error.message);
  }
}
async function pickLinux() {
  try {
    const { stdout } = await execFileAsync2(
      "sh",
      [
        "-c",
        'command -v zenity >/dev/null 2>&1 && zenity --file-selection --directory --title="\u9009\u62E9\u672C\u5730\u667A\u80FD\u4F53\u5DE5\u4F5C\u533A" || kdialog --getexistingdirectory "$HOME"'
      ],
      { timeout: 12e4, maxBuffer: 1024 * 1024 }
    );
    const result = stdout.trim();
    if (!result) throw new BridgeError("CANCELLED", "\u672A\u9009\u62E9\u76EE\u5F55");
    return result;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    throw new BridgeError("PICK_FAILED", "\u672A\u627E\u5230\u53EF\u7528\u76EE\u5F55\u9009\u62E9\u5668\uFF0C\u8BF7\u624B\u52A8\u586B\u5199\u5DE5\u4F5C\u533A\u8DEF\u5F84");
  }
}
async function pickFolder() {
  if (process.platform === "win32") return pickWindows();
  if (process.platform === "darwin") return pickMac();
  return pickLinux();
}

// src/server/app.js
var APP_DIR = path8.dirname(fileURLToPath(import.meta.url));
var APP_ROOT = APP_DIR.endsWith(path8.join("src", "server")) ? path8.resolve(APP_DIR, "../..") : APP_DIR;
var PLUGIN_TEMPLATE = `export default {
  name: 'example',
  version: '1.0.0',
  description: '\u4E00\u4E2A\u6700\u5C0F\u63D2\u4EF6\u793A\u4F8B',
  risk: 'read',
  capabilities: [],
  tools: [
    {
      name: 'hello',
      description: '\u8FD4\u56DE\u4E00\u53E5\u95EE\u5019',
      args: [
        { name: 'who', type: 'string', required: false, description: '\u79F0\u547C' },
      ],
      async execute({ who = 'world' }, ctx) {
        return 'hello ' + who;
      },
    },
  ],
  // \u53EF\u9009\u754C\u9762\uFF1Aclient: \`ctx.ui.mount('composer', { tag: 'button', attrs: { class: 'dsh-plugin-button' }, children: ['\u793A\u4F8B'], on: { click() { ctx.ui.toast('\u6765\u81EA\u63D2\u4EF6'); } } });\`,
};
`;
function sanitizePluginData(data) {
  return {
    plugins: Array.isArray(data?.plugins) ? data.plugins.map((plugin) => ({
      name: plugin.name,
      version: plugin.version,
      description: plugin.description,
      enabled: plugin.enabled !== false,
      capabilities: Array.isArray(plugin.capabilities) ? plugin.capabilities : [],
      tools: Array.isArray(plugin.tools) ? plugin.tools.map((tool) => ({ name: tool.name, title: tool.title, risk: tool.risk })) : [],
      hasUi: !!plugin.hasUi
    })) : [],
    errors: Array.isArray(data?.errors) ? data.errors.map((error) => ({ message: error.message })) : []
  };
}
async function createApp(overrides = {}) {
  const config3 = { ...readConfig(), ...overrides };
  const workspace = new Workspace(config3.initialWorkspace);
  const backups = new BackupManager(workspace);
  const registry = new ToolRegistry();
  const exec = new ExecManager(workspace, { defaultTimeout: config3.execTimeoutMs });
  const net = createNetTools({
    workspace,
    backups,
    options: { maxFetchBytes: config3.maxFetchBytes, fetchTimeoutMs: config3.fetchTimeoutMs }
  });
  registerBuiltins(registry, { workspace, backups, exec, net });
  const plugins = new PluginManager({
    registry,
    workspace,
    backups,
    exec,
    net,
    pluginDir: config3.pluginDir
  });
  await plugins.loadAll();
  registry.register({
    name: "plugins.help",
    title: "\u63D2\u4EF6\u5F00\u53D1\u5E2E\u52A9",
    description: "\u8FD4\u56DE\u65B0\u63D2\u4EF6\u7684\u6700\u5C0F ESM \u6A21\u677F\u3001\u6CE8\u518C\u89C4\u5219\u548C\u4E0A\u4E0B\u6587\u80FD\u529B\u3002",
    args: [],
    risk: "read",
    source: "builtin",
    execute: () => [
      "\u4F7F\u7528 plugins.save \u5B89\u88C5\u6216\u66F4\u65B0\u63D2\u4EF6\uFF1Aname \u4F7F\u7528\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u70B9\u3001\u4E0B\u5212\u7EBF\u548C\u8FDE\u5B57\u7B26\u3002",
      "\u9ED8\u8BA4\u5BFC\u51FA\u4E00\u4E2A\u5BF9\u8C61\uFF0Cname \u4E0E\u4F20\u5165\u7684 name \u4FDD\u6301\u4E00\u81F4\u3002",
      "tools \u6570\u7EC4\u4E2D\u6BCF\u4E2A\u5DE5\u5177\u4F1A\u81EA\u52A8\u6CE8\u518C\u4E3A <\u63D2\u4EF6\u540D>.<\u5DE5\u5177\u540D>\u3002",
      "\u5DE5\u5177 execute(args, ctx) \u53EF\u4EE5\u4F7F\u7528 ctx.fs\u3001ctx.exec\u3001ctx.fetch\u3001ctx.workspace\u3001ctx.log\u3002",
      "capabilities \u53EF\u58F0\u660E fs\u3001exec\u3001net\uFF1B\u4E0D\u5199\u65F6\u4E09\u8005\u90FD\u5141\u8BB8\u3002\u63D2\u4EF6\u4EE3\u7801\u672C\u8EAB\u4ECD\u662F\u53D7\u4FE1\u4EFB\u7684\u672C\u5730 Node.js \u4EE3\u7801\u3002",
      '\u53EF\u9009 client \u662F\u6D4F\u89C8\u5668\u7AEF JavaScript \u5B57\u7B26\u4E32\uFF0C\u8FD0\u884C\u5728\u6C99\u7BB1 iframe \u4E2D\uFF0C\u901A\u8FC7 ctx.ui.mount(slot, spec) \u6DFB\u52A0\u754C\u9762\uFF0C\u901A\u8FC7 ctx.events.on("state", handler)\u3001on("route", handler)\u3001on("log", handler) \u76D1\u542C\u3002',
      "client \u76F4\u63A5\u4F5C\u4E3A\u51FD\u6570\u4F53\u6267\u884C\uFF0C\u76F4\u63A5\u4F7F\u7528 ctx\uFF1B\u4E0D\u8981\u5199 export\u3001import \u6216\u9876\u5C42 DOM \u64CD\u4F5C\u3002",
      "\u6709 client \u65F6 tools \u53EF\u4EE5\u4E3A\u7A7A\uFF0C\u7528\u6765\u5236\u4F5C\u7EAF\u754C\u9762\u63D2\u4EF6\uFF1B\u6CA1\u6709 client \u65F6 tools \u5FC5\u987B\u975E\u7A7A\u3002",
      "\u53EF\u7528\u69FD\u4F4D: composer\u3001chip\u3001menu\u3001status\u3001overlay\u3001options\u3001plugins\u3002client \u53EA\u80FD\u901A\u8FC7 ctx \u64CD\u4F5C\u5BBF\u4E3B\u9875\u9762\uFF0C\u4E0D\u80FD\u76F4\u63A5\u8BBF\u95EE\u5916\u5C42 DOM\u3002",
      "ui.mount \u8FD4\u56DE\u53E5\u67C4\uFF0C\u53EF\u8C03\u7528 update(spec) / remove()\uFF1Bspec \u652F\u6301 tag\u3001text\u3001attrs\u3001style\u3001children\u3001on\uFF0Con \u53EF\u76D1\u542C click\u3001input\u3001change\u3001keydown \u7B49\u4E8B\u4EF6\u3002",
      "\u4FDD\u5B58\u540E\u63D2\u4EF6\u4F1A\u7ACB\u5373\u70ED\u52A0\u8F7D\uFF0C\u65E0\u9700\u91CD\u542F\u670D\u52A1\u3002",
      "",
      "\u6A21\u677F:",
      "```js",
      PLUGIN_TEMPLATE.trimEnd(),
      "```"
    ].join("\n")
  });
  registry.register({
    name: "plugins.list",
    title: "\u5217\u51FA\u63D2\u4EF6",
    description: "\u5217\u51FA\u5DF2\u52A0\u8F7D\u63D2\u4EF6\u53CA\u5176\u5DE5\u5177\u3002",
    args: [],
    risk: "read",
    source: "builtin",
    execute: () => sanitizePluginData(plugins.list())
  });
  registry.register({
    name: "plugins.save",
    title: "\u4FDD\u5B58\u63D2\u4EF6",
    description: "\u5B89\u88C5\u6216\u66F4\u65B0\u5E76\u70ED\u52A0\u8F7D\u4E00\u4E2A\u63D2\u4EF6\u3002name \u662F\u63D2\u4EF6\u540D\uFF0Ccode \u662F\u5B8C\u6574 ESM \u6E90\u7801\uFF08\u53EF\u5305\u542B client \u754C\u9762\u4EE3\u7801\uFF09\u3002",
    args: [
      { name: "name", type: "string", required: true, description: "\u63D2\u4EF6\u540D" },
      { name: "code", type: "string", required: true, description: "\u5B8C\u6574\u63D2\u4EF6\u6E90\u7801" }
    ],
    risk: "write",
    source: "builtin",
    execute: (input) => plugins.save(input).then((result) => ({ saved: result.name, ...sanitizePluginData(result) }))
  });
  registry.register({
    name: "plugins.remove",
    title: "\u5220\u9664\u63D2\u4EF6",
    description: "\u5220\u9664\u4E00\u4E2A\u63D2\u4EF6\u5E76\u70ED\u5378\u8F7D\u5176\u5DE5\u5177\u3002",
    args: [{ name: "name", type: "string", required: true, description: "\u63D2\u4EF6\u540D" }],
    risk: "write",
    source: "builtin",
    execute: (input) => plugins.remove(input).then((result) => ({ removed: result.name, ...sanitizePluginData(result) }))
  });
  registry.register({
    name: "plugins.reload",
    title: "\u91CD\u8F7D\u63D2\u4EF6",
    description: "\u91CD\u65B0\u52A0\u8F7D\u5168\u90E8\u63D2\u4EF6\u3002",
    args: [],
    risk: "write",
    source: "builtin",
    execute: () => plugins.loadAll().then((result) => sanitizePluginData(result))
  });
  registry.register({
    name: "plugins.setEnabled",
    title: "\u542F\u7528\u6216\u505C\u7528\u63D2\u4EF6",
    description: "\u6309\u63D2\u4EF6\u540D\u542F\u7528\u6216\u505C\u7528\u63D2\u4EF6\uFF1B\u505C\u7528\u540E\u5176\u5DE5\u5177\u7ACB\u5373\u4ECE\u5DE5\u5177\u6E05\u5355\u79FB\u9664\uFF0C\u4F46\u6587\u4EF6\u4FDD\u7559\u3002",
    args: [
      { name: "name", type: "string", required: true, description: "\u63D2\u4EF6\u540D" },
      { name: "enabled", type: "boolean", required: true, description: "true \u542F\u7528\uFF0Cfalse \u505C\u7528" }
    ],
    risk: "write",
    source: "builtin",
    execute: (input) => plugins.setEnabled(input).then((result) => ({ name: result.name, enabled: !!input.enabled, ...sanitizePluginData(result) }))
  });
  const memoryFile = () => path8.join(workspace.metadataDir, "memory.md");
  registry.register({
    name: "memory.read",
    title: "\u8BFB\u53D6\u9879\u76EE\u8BB0\u5FC6",
    description: "\u8BFB\u53D6\u9879\u76EE\u7EA6\u5B9A\u548C\u957F\u671F\u7ECF\u9A8C\u3002",
    args: [],
    risk: "read",
    source: "builtin",
    execute: () => {
      const file = memoryFile();
      if (!fs7.existsSync(file)) return "\u5C1A\u65E0\u9879\u76EE\u8BB0\u5FC6\u3002\u786E\u8BA4\u6709\u957F\u671F\u4EF7\u503C\u7684\u7EA6\u5B9A\u540E\uFF0C\u53EF\u7528 memory.append \u8BB0\u5F55\u3002";
      const text = fs7.readFileSync(file, "utf8").trim();
      return text ? text.slice(0, 8e3) : "\u9879\u76EE\u8BB0\u5FC6\u4E3A\u7A7A\u3002";
    }
  });
  registry.register({
    name: "memory.append",
    title: "\u8FFD\u52A0\u9879\u76EE\u8BB0\u5FC6",
    description: "\u8FFD\u52A0\u4E00\u6761\u957F\u671F\u6709\u7528\u7684\u9879\u76EE\u7EA6\u5B9A\u3001\u6784\u5EFA\u547D\u4EE4\u6216\u8E29\u5751\u7ECF\u9A8C\u3002",
    args: [{ name: "text", type: "string", required: true, description: "\u8981\u957F\u671F\u8BB0\u4F4F\u7684\u4E00\u6761\u5185\u5BB9" }],
    risk: "write",
    source: "builtin",
    execute: ({ text }) => {
      const value = String(text || "").trim();
      if (!value) throw new Error("\u8BB0\u5FC6\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A");
      const file = memoryFile();
      fs7.mkdirSync(path8.dirname(file), { recursive: true });
      if (!fs7.existsSync(file)) fs7.writeFileSync(file, "# \u9879\u76EE\u8BB0\u5FC6\n\n", "utf8");
      const line = `- [${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}] ${value.replace(/\s+/g, " ")}
`;
      fs7.appendFileSync(file, line, "utf8");
      backups.audit("memory.append", file, value.slice(0, 80));
      return "\u5DF2\u8FFD\u52A0\u9879\u76EE\u8BB0\u5FC6\u3002";
    }
  });
  const context = { workspace, backups, exec, net, plugins, config: config3, registry };
  let picking = false;
  const escapeRegExp2 = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const redactionMap = /* @__PURE__ */ new Map();
  const addRedaction = (target, placeholder) => {
    if (!target) return;
    const resolved = path8.resolve(target);
    const key = resolved.toLowerCase();
    if (!redactionMap.has(key)) redactionMap.set(key, [resolved, placeholder]);
  };
  addRedaction(workspace.root, "<workspace>");
  addRedaction(workspace.metadataDir, "<metadata>");
  addRedaction(config3.pluginDir, "<plugin-store>");
  addRedaction(APP_ROOT, "<service>");
  const redactionPatterns = [];
  for (const [resolved, placeholder] of redactionMap.values()) {
    for (const variant of /* @__PURE__ */ new Set([resolved, resolved.replace(/\\/g, "/"), resolved.replace(/\\/g, "\\\\")])) {
      redactionPatterns.push({ re: new RegExp(escapeRegExp2(variant), "gi"), placeholder });
    }
  }
  redactionPatterns.sort((a, b) => b.re.source.length - a.re.source.length);
  const redactText = (value) => {
    let text = String(value);
    for (const { re, placeholder } of redactionPatterns) text = text.replace(re, placeholder);
    return text;
  };
  const redactValue = (value) => {
    if (typeof value === "string") return redactText(value);
    if (Array.isArray(value)) return value.map(redactValue);
    if (value && typeof value === "object") {
      const result = {};
      for (const [key, item] of Object.entries(value)) result[key] = redactValue(item);
      return result;
    }
    return value;
  };
  const redactError = (error) => {
    const message = redactText(error?.message || String(error));
    const detail = error?.detail === void 0 ? void 0 : redactValue(error.detail);
    if (error instanceof BridgeError) {
      return new BridgeError(error.code, message, { status: error.status, detail });
    }
    const result = new Error(message);
    if (detail !== void 0) result.detail = detail;
    return result;
  };
  async function dispatch(method, params = {}) {
    switch (method) {
      case "bridge.info":
        return {
          name: config3.appName,
          version: config3.version,
          workspace: workspace.root,
          metadataDir: workspace.metadataDir,
          platform: process.platform,
          features: [
            "plugins.setEnabled",
            "plugins.capabilities",
            "plugins.client",
            "memory.read",
            "memory.append"
          ]
        };
      case "workspace.get":
        return { cwd: workspace.root };
      case "workspace.set": {
        const cwd = workspace.set(params.path);
        return { cwd };
      }
      case "workspace.pick": {
        const origin = params._origin;
        if (!origin) throw forbidden("\u9009\u62E9\u76EE\u5F55\u5FC5\u987B\u4ECE\u7F51\u9875\u7AEF\u53D1\u8D77");
        if (picking) throw toolError("PICK_BUSY", "\u5DF2\u7ECF\u6709\u4E00\u4E2A\u76EE\u5F55\u9009\u62E9\u6846\u5728\u7B49\u5F85");
        picking = true;
        try {
          const selected = await pickFolder();
          const cwd = workspace.set(selected);
          return { cwd };
        } finally {
          picking = false;
        }
      }
      case "tools.list":
        return redactValue(registry.list());
      case "tools.invoke": {
        const name = String(params.name || "");
        try {
          return redactValue(await registry.invoke(name, params.args || {}, context));
        } catch (error) {
          throw redactError(error);
        }
      }
      case "plugins.list":
        return plugins.list();
      case "plugins.client":
        return { plugins: plugins.clientPlugins() };
      case "plugins.save":
        return plugins.save(params);
      case "plugins.remove":
        return plugins.remove(params);
      case "plugins.reload":
        return plugins.loadAll();
      case "plugins.setEnabled":
        return plugins.setEnabled(params);
      case "plugins.template":
        return { code: PLUGIN_TEMPLATE };
      case "workspace.pick_info":
        return { cwd: workspace.root };
      default:
        throw toolError("UNKNOWN_METHOD", `\u672A\u77E5 RPC \u65B9\u6CD5: ${method}`);
    }
  }
  async function handleRpc(req, res) {
    if (!isAuthorized(req, config3.token)) throw forbidden("Token \u65E0\u6548");
    const body = await readJsonBody(req, config3.maxBodyBytes);
    const method = String(body.method || "");
    if (!method) throw toolError("BAD_REQUEST", "\u7F3A\u5C11 method");
    const params = body.params && typeof body.params === "object" ? { ...body.params } : {};
    if (method === "workspace.pick") {
      requireOrigin(req, config3.allowedOrigins);
      params._origin = req.headers.origin;
    }
    const result = await dispatch(method, params);
    ok(res, result);
  }
  function sendDownload(req, res, pathname) {
    if (!isAuthorized(req, config3.token)) throw forbidden("Token \u65E0\u6548");
    const query = new URL(req.url, "http://127.0.0.1").searchParams;
    const requested = query.get("path");
    if (!requested) throw toolError("BAD_REQUEST", "\u7F3A\u5C11 path");
    const abs = workspace.resolve(requested);
    if (!fs7.existsSync(abs) || !fs7.statSync(abs).isFile()) throw notFound("\u6587\u4EF6\u4E0D\u5B58\u5728");
    const stat = fs7.statSync(abs);
    if (stat.size > 100 * 1024 * 1024) throw toolError("FILE_TOO_LARGE", "\u6587\u4EF6\u8D85\u8FC7 100 MB");
    const buffer = fs7.readFileSync(abs);
    const filename = path8.basename(abs);
    res.statusCode = 200;
    res.setHeader("Content-Type", contentTypeFor(abs));
    res.setHeader("Content-Length", buffer.length);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.end(buffer);
  }
  async function handler(req, res) {
    try {
      if (!originAllowed(req, config3.allowedOrigins)) throw forbidden("Origin \u4E0D\u5728\u5141\u8BB8\u5217\u8868");
      applyCors(req, res, config3.allowedOrigins);
      const route = parseMethod(req);
      if (route === "OPTIONS") {
        res.statusCode = 204;
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-DSH-Token");
        res.setHeader("Access-Control-Max-Age", "86400");
        if (req.headers["access-control-request-private-network"] === "true") {
          res.setHeader("Access-Control-Allow-Private-Network", "true");
        }
        res.end();
        return;
      }
      if (route === "GET /api/health") {
        ok(res, { name: config3.appName, version: config3.version });
        return;
      }
      if (route === "POST /api/rpc") {
        await handleRpc(req, res);
        return;
      }
      if (route === "GET /api/file") {
        sendDownload(req, res, "/api/file");
        return;
      }
      throw notFound("\u672A\u627E\u5230\u63A5\u53E3");
    } catch (error) {
      if (error instanceof BridgeError) fail(res, error);
      else sendUnexpected(res, error);
    }
  }
  const server = createServer((req, res) => {
    handler(req, res).catch((error) => sendUnexpected(res, error));
  });
  server.on("clientError", (error, socket) => {
    try {
      socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    } catch {
    }
  });
  return { server, config: config3, workspace, backups, registry, plugins, exec, net, dispatch, context };
}

// src/server/main.js
var config2 = readConfig();
var app = await createApp(config2);
app.server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`\u7AEF\u53E3 ${config2.port} \u5DF2\u88AB\u5360\u7528\u3002\u53EF\u4EE5\u8BBE\u7F6E DSH_BRIDGE_PORT \u540E\u91CD\u8BD5\uFF0C\u4F8B\u5982:`);
    console.error("  set DSH_BRIDGE_PORT=40000 && start.bat");
  } else {
    console.error("\u670D\u52A1\u542F\u52A8\u5931\u8D25:", error.message);
  }
  process.exitCode = 1;
});
app.server.listen(config2.port, config2.host, () => {
  console.log("");
  console.log("  DeepSeek WebtoHarness \u672C\u5730\u6865\u63A5");
  console.log("  ----------------------------------------");
  console.log(`  \u5730\u5740 : http://${config2.host}:${config2.port}`);
  console.log(`  \u5DE5\u4F5C\u533A: ${app.workspace.root}`);
  console.log(`  \u63D2\u4EF6  : ${config2.pluginDir}`);
  console.log("");
  console.log("  \u8BF7\u628A\u4E0B\u9762\u7684 Key \u586B\u5165\u7F51\u9875\u7AEF\u8F93\u5165\u533A\u7684 Key \u6309\u94AE:");
  console.log(`  ${config2.token}`);
  console.log("");
  console.log("  \u5173\u95ED\u672C\u7A97\u53E3\u6216\u6309 Ctrl+C \u505C\u6B62\u670D\u52A1\u3002");
});
process.on("SIGINT", () => {
  app.server.close(() => process.exit(0));
});
process.on("SIGTERM", () => {
  app.server.close(() => process.exit(0));
});

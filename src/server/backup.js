import fs from 'node:fs';
import path from 'node:path';

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export class BackupManager {
  constructor(workspace) {
    this.workspace = workspace;
  }

  get backupRoot() {
    return path.join(this.workspace.metadataDir, 'backups');
  }

  backupFile(abs) {
    try {
      if (!fs.existsSync(abs)) return null;
      const st = fs.statSync(abs);
      if (!st.isFile()) return null;
      const rel = path.relative(this.workspace.root, abs);
      const dir = path.join(this.backupRoot, rel);
      fs.mkdirSync(dir, { recursive: true });
      const target = path.join(dir, `${stamp()}-${Math.random().toString(36).slice(2, 8)}.bak`);
      fs.copyFileSync(abs, target);
      return target;
    } catch {
      return null;
    }
  }

  audit(op, abs, detail = '') {
    try {
      const logPath = path.join(this.workspace.metadataDir, 'audit.log');
      fs.mkdirSync(path.dirname(logPath), { recursive: true });
      const rel = abs ? path.relative(this.workspace.root, abs) || '.' : '.';
      const line = `[${new Date().toISOString()}] ${op} | ${rel} | ${detail}`.trimEnd();
      fs.appendFileSync(logPath, line + '\n', 'utf8');
    } catch {}
  }

  list(abs, limit = 200) {
    const base = abs ? (fs.existsSync(abs) && fs.statSync(abs).isFile() ? path.dirname(abs) : abs) : this.workspace.root;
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
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
        } else if (entry.isFile() && entry.name.endsWith('.bak')) {
          const relDir = path.relative(this.backupRoot, dir);
          const original = relDir.split(path.sep).join('/');
          if (!original.startsWith('..') && !path.isAbsolute(original)) {
            rows.push({
              original,
              file: path.relative(this.workspace.root, full).split(path.sep).join('/'),
              size: fs.statSync(full).size,
              mtime: fs.statSync(full).mtimeMs,
            });
          }
        }
      }
    };
    walk(this.backupRoot, 0);
    const filterRel = abs ? path.relative(this.workspace.root, abs).split(path.sep).join('/') : '';
    return rows
      .filter(
        (row) =>
          !filterRel ||
          filterRel === '.' ||
          row.original === filterRel ||
          row.original.startsWith(filterRel + '/'),
      )
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, limit);
  }

  formatList(abs, limit) {
    const rows = this.list(abs, limit);
    if (!rows.length) return '没有找到备份文件。';
    const lines = rows.map(
      (row, index) =>
        `${index + 1}. ${row.original}  (${formatBytes(row.size)}, ${new Date(row.mtime).toLocaleString()})`,
    );
    return `共 ${rows.length} 个备份:\n${lines.join('\n')}`;
  }

  restoreLatest(abs) {
    const rel = path.relative(this.workspace.root, abs);
    const dir = path.join(this.backupRoot, rel);
    if (!fs.existsSync(dir)) {
      throw new Error(`没有找到 ${path.relative(this.workspace.root, abs)} 的备份`);
    }
    const files = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.bak'))
      .map((name) => ({ name, mtime: fs.statSync(path.join(dir, name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    if (!files.length) throw new Error('没有可恢复的备份');
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.copyFileSync(path.join(dir, files[0].name), abs);
    return files[0].name;
  }

  readAudit(limit = 100) {
    const logPath = path.join(this.workspace.metadataDir, 'audit.log');
    if (!fs.existsSync(logPath)) return '尚无操作审计记录。';
    const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/).filter(Boolean);
    const tail = lines.slice(-Math.max(1, Math.min(limit, 2000)));
    return tail.join('\n');
  }
}

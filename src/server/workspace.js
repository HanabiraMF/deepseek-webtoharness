import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BridgeError, forbidden, notFound, toolError } from './errors.js';

const execFileAsync = promisify(execFile);
const WINDOWS_SENSITIVE = [
  '\\windows\\',
  '\\program files\\',
  '\\program files (x86)\\',
  '\\programdata\\',
  '\\appdata\\',
  '\\$recycle.bin\\',
];
const UNIX_SENSITIVE = ['/etc/', '/usr/', '/bin/', '/sbin/', '/system/', '/library/'];

function normalizeForCompare(value) {
  return (String(value).replace(/\//g, '\\') + '\\').toLowerCase();
}

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export class Workspace {
  constructor(initialRoot) {
    this.set(initialRoot, { silent: true });
  }

  set(value, options = {}) {
    if (!value || typeof value !== 'string') {
      throw toolError('WORKSPACE_REQUIRED', '工作区路径为空');
    }
    const abs = path.resolve(value);
    let st;
    try {
      st = fs.statSync(abs);
    } catch {
      throw toolError('WORKSPACE_NOT_FOUND', `工作区不存在: ${abs}`);
    }
    if (!st.isDirectory()) {
      throw toolError('WORKSPACE_NOT_DIRECTORY', `不是目录: ${abs}`);
    }
    this.root = abs;
    this.realRoot = fs.realpathSync(abs);
    if (!options.silent) console.log(`[workspace] ${this.root}`);
    return this.root;
  }

  get metadataDir() {
    return path.join(this.root, '.dsh');
  }

  get relativePath() {
    return (abs) => {
      const rel = path.relative(this.root, abs);
      return (rel || '.').split(path.sep).join('/');
    };
  }

  resolve(input, options = {}) {
    const raw = input === undefined || input === null || input === '' ? '.' : String(input);
    const abs = path.resolve(this.root, raw);
    if (!isInside(this.root, abs)) {
      throw toolError('OUTSIDE_WORKSPACE', `不允许访问工作区外路径: ${raw}`);
    }

    let probe = abs;
    while (!fs.existsSync(probe)) {
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    if (fs.existsSync(probe)) {
      const realProbe = fs.realpathSync(probe);
      if (!isInside(this.realRoot, realProbe)) {
        throw toolError('OUTSIDE_WORKSPACE', `路径通过符号链接指向工作区外: ${raw}`);
      }
    }

    if (options.write) {
      if (isInside(this.metadataDir, abs)) {
    throw toolError('PROTECTED_PATH', '受保护的工作区元数据路径不能由工具写入');
      }
      if (!options.force && this.isSensitive(abs)) {
        throw toolError(
          'SENSITIVE_PATH',
          `路径位于系统敏感区域: ${abs}。如确需写入，请为本次调用增加 "force": true`,
        );
      }
    }
    return abs;
  }

  isSensitive(abs) {
    if (process.platform === 'win32') {
      const norm = normalizeForCompare(abs);
      return WINDOWS_SENSITIVE.some((segment) => norm.includes(segment));
    }
    const norm = abs.replace(/\\/g, '/').toLowerCase();
    return UNIX_SENSITIVE.some((segment) => norm.includes(segment));
  }
}

function quotePowerShell(value) {
  return String(value).replace(/'/g, "''");
}

async function pickWindows() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pick-'));
  const scriptPath = path.join(dir, 'pick.ps1');
  const outputPath = path.join(dir, 'selected.txt');
  const script = `
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '选择本地智能体工作区'
$dialog.ShowNewFolderButton = $true
$result = $dialog.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK -and $dialog.SelectedPath) {
  [System.IO.File]::WriteAllText('${quotePowerShell(outputPath)}', $dialog.SelectedPath, [System.Text.Encoding]::UTF8)
}
`;
  try {
    fs.writeFileSync(scriptPath, '\uFEFF' + script, 'utf8');
    await execFileAsync(
      'powershell.exe',
      [
        '-NoLogo',
        '-NoProfile',
        '-STA',
        '-WindowStyle',
        'Hidden',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        scriptPath,
      ],
      { timeout: 120_000, windowsHide: false, maxBuffer: 1024 * 1024 },
    );
    if (!fs.existsSync(outputPath)) {
      throw new BridgeError('CANCELLED', '未选择目录');
    }
    const selected = fs.readFileSync(outputPath, 'utf8').trim();
    if (!selected) throw new BridgeError('CANCELLED', '未选择目录');
    return selected;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    if (error.killed || error.code === 'ETIMEDOUT') {
      throw new BridgeError('PICK_TIMEOUT', '选择目录窗口超时');
    }
    throw new BridgeError('PICK_FAILED', '打开目录选择框失败: ' + error.message);
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

async function pickMac() {
  try {
    const { stdout } = await execFileAsync(
      'osascript',
      ['-e', 'POSIX path of (choose folder with prompt "选择本地智能体工作区")'],
      { timeout: 120_000, maxBuffer: 1024 * 1024 },
    );
    const result = stdout.trim().replace(/\/$/, '');
    if (!result) throw new BridgeError('CANCELLED', '未选择目录');
    return result;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    if (error.code === 1) throw new BridgeError('CANCELLED', '未选择目录');
    throw new BridgeError('PICK_FAILED', '打开目录选择框失败: ' + error.message);
  }
}

async function pickLinux() {
  try {
    const { stdout } = await execFileAsync(
      'sh',
      [
        '-c',
        'command -v zenity >/dev/null 2>&1 && zenity --file-selection --directory --title="选择本地智能体工作区" || kdialog --getexistingdirectory "$HOME"',
      ],
      { timeout: 120_000, maxBuffer: 1024 * 1024 },
    );
    const result = stdout.trim();
    if (!result) throw new BridgeError('CANCELLED', '未选择目录');
    return result;
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    throw new BridgeError('PICK_FAILED', '未找到可用目录选择器，请手动填写工作区路径');
  }
}

export async function pickFolder() {
  if (process.platform === 'win32') return pickWindows();
  if (process.platform === 'darwin') return pickMac();
  return pickLinux();
}

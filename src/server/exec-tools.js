import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { BridgeError } from './errors.js';

const execFileAsync = promisify(execFile);

export class ExecManager {
  constructor(workspace, options = {}) {
    this.workspace = workspace;
    this.defaultTimeout = options.defaultTimeout || 30_000;
    this.maxOutput = options.maxOutput || 1024 * 1024;
  }

  normalizeCwd(value) {
    const abs = this.workspace.resolve(value || '.');
    const st = fs.statSync(abs);
    if (!st.isDirectory()) throw new Error(`cwd 不是目录: ${value}`);
    return abs;
  }

  run({ command, cwd, timeout } = {}) {
    if (typeof command !== 'string' || !command.trim()) {
      return Promise.reject(new Error('command 必须是非空字符串'));
    }
    return new Promise((resolve, reject) => {
      let workDir;
      try {
        workDir = this.normalizeCwd(cwd);
      } catch (error) {
        reject(error);
        return;
      }
      const timeoutMs = Math.max(1000, Math.min(Number(timeout) || this.defaultTimeout, 600_000));
      const isWindows = process.platform === 'win32';
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-exec-'));
      const scriptPath = path.join(dir, isWindows ? 'run.cmd' : 'run.sh');
      let output = '';
      let truncated = false;
      let settled = false;
      try {
        if (isWindows) {
          fs.writeFileSync(scriptPath, `@echo off\r\nchcp 65001 >nul\r\n${command}\r\n`, 'utf8');
        } else {
          fs.writeFileSync(scriptPath, `#!/bin/sh\n${command}\n`, 'utf8');
          fs.chmodSync(scriptPath, 0o755);
        }
      } catch (error) {
        reject(new BridgeError('EXEC_PREPARE_FAILED', '无法创建临时执行脚本: ' + error.message));
        return;
      }

      const child = isWindows
        ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', scriptPath], {
            cwd: workDir,
            windowsHide: true,
            env: { ...process.env, DSH_WORKSPACE: this.workspace.root },
          })
        : spawn('sh', [scriptPath], {
            cwd: workDir,
            detached: true,
            env: { ...process.env, DSH_WORKSPACE: this.workspace.root },
          });

      const append = (chunk) => {
        output += chunk.toString('utf8');
        if (output.length > this.maxOutput) {
          output = output.slice(-this.maxOutput);
          truncated = true;
        }
      };
      child.stdout?.on('data', append);
      child.stderr?.on('data', append);

      const cleanup = () => {
        try {
          fs.rmSync(dir, { recursive: true, force: true });
        } catch {}
      };

      const finish = (payload) => {
        if (settled) return;
        settled = true;
        resolve(payload);
      };

      child.on('error', (error) => {
        cleanup();
        finish({
          output: output + `\n[启动失败] ${error.message}`,
          exitCode: 1,
          pid: child.pid || null,
          background: false,
          truncated,
        });
      });

      child.on('close', (code) => {
        cleanup();
        finish({
          output,
          exitCode: code === null ? 1 : code,
          pid: child.pid || null,
          background: false,
          truncated,
        });
      });

      const timer = setTimeout(() => {
        if (settled) return;
        try {
          child.stdout?.removeAllListeners('data');
          child.stderr?.removeAllListeners('data');
        } catch {}
        finish({
          output: output + `\n[仍在运行] 超过 ${timeoutMs} ms，已转入后台。PID: ${child.pid}`,
          exitCode: 0,
          pid: child.pid || null,
          background: true,
          truncated,
        });
      }, timeoutMs);
      child.on('close', () => clearTimeout(timer));
      child.on('error', () => clearTimeout(timer));
    });
  }

  async kill({ pid } = {}) {
    const value = Number.parseInt(pid, 10);
    if (!Number.isFinite(value) || value <= 0) throw new Error('pid 无效');
    if (process.platform === 'win32') {
      try {
        const { stdout, stderr } = await execFileAsync('taskkill', ['/PID', String(value), '/T', '/F'], {
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        });
        return `已终止进程 ${value}\n${stdout}${stderr}`.trim();
      } catch (error) {
        throw new Error(`终止进程失败: ${error.stderr || error.message}`);
      }
    }
    try {
      process.kill(-value, 'SIGKILL');
    } catch {
      try {
        process.kill(value, 'SIGKILL');
      } catch (error) {
        throw new Error(`终止进程失败: ${error.message}`);
      }
    }
    return `已终止进程 ${value}`;
  }
}

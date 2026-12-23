import { extractBlocksFromAssistant, parseToolBlocks } from './protocol.js';

const RESULT_PREFIX = '【本地工具结果】';
const TASK_PREFIX = '【本地智能体任务】';
const RESUME_PREFIX = '【本地智能体续行】';
const QUIET_MS = 900;
const MAX_RESULT_CHARS = 120_000;
const TASK_STORAGE_KEY = 'dsh.activeTask';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function timeLabel(date = new Date()) {
  return date.toLocaleTimeString('zh-CN', { hour12: false });
}

function truncated(text, max = MAX_RESULT_CHARS) {
  const value = String(text ?? '');
  if (value.length <= max) return value;
  return value.slice(0, max) + `\n... (结果已截断，原始长度 ${value.length} 字符)`;
}

function formatArgs(args) {
  try {
    return JSON.stringify(args || {}, null, 2);
  } catch {
    return String(args);
  }
}

function listSetting(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export class Runtime {
  constructor({ host, store, bridge, ui }) {
    this.host = host;
    this.store = store;
    this.bridge = bridge;
    this.ui = ui;
    this.settings = store.settings;
    this.workspace = store.workspace;
    this.serverWorkspace = '';
    this.token = store.token;
    this.armed = false;
    this.running = false;
    this.paused = false;
    this.phase = 'off';
    this.interjectQueue = [];
    this.tools = new Map();
    this.toolCount = 0;
    this.localTools = [
      {
        name: 'ui.ask',
        title: '询问用户',
        description:
          '向用户展示问题并等待选择或输入。若问题或选项涉及停止、结束或是否继续操作，不要在提问中附带执行总结；先确认用户是否停止或继续，等答复后再单独决定是否发送总结。',
        args: [
          { name: 'question', type: 'string', required: true, description: '要问用户的问题' },
          { name: 'options', type: 'array', required: false, description: '可选答案数组' },
        ],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: async (args) => {
          const result = await this.ui.ask(String(args.question || ''), Array.isArray(args.options) ? args.options.map(String) : []);
          if (result.cancelled) return '用户取消了这次选择。';
          return `用户的选择: ${result.choice}`;
        },
      },
      {
        name: 'chat.attach',
        title: '添加附件',
        description:
          '把工作区文件放入 DeepSeek 原输入框的附件区。这是让 AI 看到图片内容的唯一方式；fs.read、ui.show_image、open_file 等工具都不会把图片视觉内容提供给 AI。',
        args: [{ name: 'path', type: 'string', required: true, description: '工作区文件路径' }],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: (args) => this.attachFile(String(args.path || '')),
      },
      {
        name: 'ui.show_image',
        title: '在聊天内展示图片',
        description:
          '读取工作区图片并在当前聊天中向用户展示自定义图片卡片。只影响用户界面，AI 看不到图片内容；要让 AI 读取图片内容必须使用 chat.attach。',
        args: [
          { name: 'path', type: 'string', required: true, description: '工作区图片路径' },
          { name: 'caption', type: 'string', required: false, description: '图片说明' },
        ],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: async (args) => {
          const relativePath = String(args.path || '').trim();
          if (!relativePath) throw new Error('缺少 path');
          const { blob, filename } = await this.bridge.fetchFile(relativePath);
          const type = String(blob?.type || '').toLowerCase();
          const imageExtension = /\.(apng|avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(filename || relativePath);
          if (!type.startsWith('image/') && !imageExtension) {
            throw new Error(`不是可展示的图片文件: ${filename || relativePath}`);
          }
          const url = URL.createObjectURL(blob);
          const shown = this.ui.addImageCard(this.currentTurn?.key, {
            url,
            filename,
            caption: String(args.caption || '').trim(),
          });
          if (!shown) {
            URL.revokeObjectURL(url);
            throw new Error('无法在当前聊天中插入图片卡片');
          }
          return `已在聊天内向用户展示图片 ${filename}。这只让用户看到，AI 看不到图片内容；要让 AI 读取图片必须使用 chat.attach。`;
        },
      },
      {
        name: 'ui.open_url',
        title: '打开网页',
        description:
          '在浏览器新标签页打开一个 http/https 网页。只打开页面，不会把网页内容加入 AI 上下文；弹窗被阻止时会在聊天内留下链接卡片。',
        args: [{ name: 'url', type: 'string', required: true, description: 'http/https 网址' }],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: (args) => {
          const raw = String(args.url || '').trim();
          let parsed;
          try {
            parsed = new URL(raw);
          } catch {
            throw new Error('网址格式无效');
          }
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('只允许 http/https 网址');
          if (this.tryOpenTab(parsed.href)) {
            return `已在新标签页打开 ${parsed.href}。AI 不会自动读取网页内容。`;
          }
          this.ui.addLinkCard(this.currentTurn?.key, {
            url: parsed.href,
            label: parsed.href,
            caption: '浏览器阻止了自动打开，请点击打开。',
          });
          return `浏览器阻止了自动打开 ${parsed.href}，已在聊天内放置链接卡片。`;
        },
      },
      {
        name: 'ui.open_file',
        title: '打开工作区文件',
        description:
          '把工作区文件打开或预览在浏览器新标签页。只影响用户界面，不会把文件内容读入 AI 上下文；弹窗被阻止时会在聊天内留下文件链接卡片。',
        args: [{ name: 'path', type: 'string', required: true, description: '工作区文件路径' }],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: async (args) => {
          const relativePath = String(args.path || '').trim();
          if (!relativePath) throw new Error('缺少 path');
          const { blob, filename } = await this.bridge.fetchFile(relativePath);
          const url = URL.createObjectURL(blob);
          if (this.tryOpenTab(url)) {
            return `已在新标签页打开文件 ${filename}。AI 不会自动读取文件内容。`;
          }
          this.ui.addLinkCard(this.currentTurn?.key, {
            url,
            label: filename,
            caption: '浏览器阻止了自动打开，请点击打开文件。',
          });
          return `浏览器阻止了自动打开文件 ${filename}，已在聊天内放置文件链接卡片。`;
        },
      },
      {
        name: 'task.plan',
        title: '更新任务计划',
        description: '设置或更新当前任务的步骤清单，便于按步骤推进和向用户展示进度。',
        args: [
          { name: 'steps', type: 'array', required: true, description: '步骤数组；每项可以是字符串或 {text,status}' },
          { name: 'note', type: 'string', required: false, description: '可选的计划说明' },
        ],
        risk: 'ui',
        source: 'local',
        local: true,
        execute: (args) => {
          const steps = (Array.isArray(args.steps) ? args.steps : [])
            .map((step, index) => {
              if (typeof step === 'string') return { id: index + 1, text: step, status: 'pending' };
              return {
                id: index + 1,
                text: String(step?.text || step?.title || '').trim(),
                status: ['pending', 'active', 'done', 'blocked'].includes(step?.status) ? step.status : 'pending',
              };
            })
            .filter((step) => step.text);
          this.plan = steps;
          this.planNote = String(args.note || '').trim();
          this.saveTask();
          this.emit();
          return `计划已更新，共 ${steps.length} 步。`;
        },
      },
    ];
    this.handledTurns = new Set();
    this.turnStates = new Map();
    this.processing = false;
    this.sendingMessage = false;
    this.flushingInterject = false;
    this.starting = false;
    this.compressing = false;
    this.pendingResult = null;
    this.currentTurn = null;
    this.currentTurnBusy = false;
    this.currentTurnRetryAt = 0;
    this.plan = [];
    this.planNote = '';
    this.goal = '';
    this.totalToolCalls = 0;
    this.startedAt = 0;
    this.taskChatUrl = '';
    this.toolExecCount = 0;
    this.idleSince = Date.now();
    this.lastUrl = location.href;
    this.ignoreNextRoute = false;
    this.routeGraceUntil = 0;
    this.programmaticSend = false;
    this.captchaDetected = false;
    this.connectionState = { ok: null, message: '', checkedAt: 0 };
    this.sendCaptureInstalled = false;
    this.beforeUnloadHandler = null;
    this.resumeToastShown = false;
    this.scanTimer = null;
    this.observer = null;
    this.tickTimer = null;
    this.lastScanAt = 0;
  }

  snapshot() {
    return {
      running: this.running,
      armed: this.armed,
      paused: this.paused,
      phase: this.phase,
      compressing: this.compressing,
      workspace: this.workspace || this.serverWorkspace,
      serverWorkspace: this.serverWorkspace,
      token: this.token,
      settings: this.settings,
      interjectQueue: this.interjectQueue.map((item) => ({ id: item.id, text: item.text })),
      recents: this.store.recents,
      toolCount: this.toolCount,
      plan: this.plan,
      planNote: this.planNote,
      usage: {
        toolCalls: this.totalToolCalls,
        elapsedMs: this.startedAt ? Math.max(0, Date.now() - this.startedAt) : 0,
      },
      connectionState: this.connectionState,
      resumable: this.canResume(),
      currentTurn: this.currentTurn ? { key: this.currentTurn.key, busy: this.currentTurnBusy } : null,
    };
  }

  emit() {
    this.ui.update(this.snapshot());
  }

  log(text, level = 'info') {
    const entry = { time: timeLabel(), level, text: String(text) };
    this.ui.appendLog(entry);
    if (level === 'error') console.warn('[WebtoHarness]', text);
  }

  setPhase(phase) {
    if (this.phase !== phase) {
      this.phase = phase;
      this.emit();
    }
  }

  setProgress(progress) {
    this.ui.setProgress(progress);
  }

  async initialize() {
    if (this.observer) return;
    this.observer = new MutationObserver(() => this.scheduleScan());
    this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    this.tickTimer = setInterval(() => this.tick(), 700);
    this.installSendCapture();
    this.beforeUnloadHandler = () => {
      if (this.running) this.saveTask();
    };
    window.addEventListener('beforeunload', this.beforeUnloadHandler);
    this.emit();
    if (this.store.token) {
      this.bridge
        .call('bridge.info', {}, { timeoutMs: 3500 })
        .then((info) => {
          if (!this.workspace) {
            this.workspace = info.workspace;
            this.store.workspace = info.workspace;
            this.store.addRecent(info.workspace);
          }
          this.serverWorkspace = info.workspace;
          this.connectionState = this.connectionStateFromInfo(info);
          this.emit();
        })
        .catch(() => {});
    }
    if (this.canResume() && !this.resumeToastShown) {
      this.resumeToastShown = true;
      this.ui.toast('发现上次未完成的本地任务，可在“本地互联”菜单中恢复。', 'info', 5000);
    }
  }

  installSendCapture() {
    if (this.sendCaptureInstalled) return;
    this.sendCaptureInstalled = true;
    const handle = (event, source) => {
      if (this.programmaticSend) return;
      const composer = this.host.getComposer();
      if (!composer) return;
      if (source === 'key') {
        if (event.target !== composer) return;
        if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.isComposing || event.keyCode === 229) return;
      } else {
        const targetButton = event.target?.closest?.('[role="button"]');
        if (!targetButton || targetButton !== this.host.getSendButton(composer)) return;
      }
      if (this.compressing) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        this.ui.toast('正在压缩上下文，请稍候', 'info', 3000);
        return;
      }
      const text = (composer.value || '').trim();
      if (!text) return;
      const shouldStart = this.armed && !this.running;
      const shouldQueue = this.running && this.isBusyForInterjection();
      if (!shouldStart && !shouldQueue) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      if (this.starting) return;
      if (shouldStart) {
        this.startFromNativeComposer();
        return;
      }
      if (this.submitInterject(text)) this.setComposerValue(composer, '');
    };
    document.addEventListener('click', (event) => handle(event, 'click'), true);
    document.addEventListener('keydown', (event) => handle(event, 'key'), true);
  }

  isBusyForInterjection() {
    if (!this.running) return false;
    if (this.currentTurn || this.processing || this.sendingMessage || this.flushingInterject) return true;
    if (this.host.isGenerating()) return true;
    return ['running', 'cooling', 'waiting', 'thinking', 'returning'].includes(this.phase);
  }

  readSavedTask() {
    try {
      const raw = localStorage.getItem(TASK_STORAGE_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw);
      return value && typeof value === 'object' ? value : null;
    } catch {
      return null;
    }
  }

  saveTask() {
    if (!this.running && !this.currentTurn) return;
    try {
      const data = {
        version: 2,
        chatUrl: this.taskChatUrl || location.href,
        goal: this.goal,
        phase: this.phase,
        paused: this.paused,
        handledTurns: [...this.handledTurns].slice(-1000),
        interjectQueue: this.interjectQueue.map((item) => ({ id: item.id, text: item.text, at: item.at })),
        plan: this.plan,
        planNote: this.planNote,
        totalToolCalls: this.totalToolCalls,
        startedAt: this.startedAt,
        currentTurn: this.currentTurn,
        workspace: this.workspace,
        savedAt: Date.now(),
      };
      localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  clearSavedTask() {
    try {
      localStorage.removeItem(TASK_STORAGE_KEY);
    } catch {}
  }

  canResume() {
    if (this.running) return false;
    const saved = this.readSavedTask();
    if (!saved?.chatUrl) return false;
    const normalize = (value) => String(value || '').replace(/\/+$/, '');
    return normalize(saved.chatUrl) === normalize(location.href);
  }

  async testConnection() {
    const token = this.store.token;
    if (!token) {
      this.connectionState = { ok: false, message: '尚未填写桥接 Key', checkedAt: Date.now() };
      this.emit();
      return false;
    }
    try {
      const info = await this.bridge.call('bridge.info', {}, { timeoutMs: 8000 });
      this.token = token;
      this.serverWorkspace = info.workspace;
      if (!this.workspace) {
        this.workspace = info.workspace;
        this.store.workspace = info.workspace;
        this.store.addRecent(info.workspace);
      }
      this.connectionState = this.connectionStateFromInfo(info);
      this.emit();
      return true;
    } catch (error) {
      this.connectionState = {
        ok: false,
        message: error.code === 'FORBIDDEN' ? 'Key 无效' : error.message,
        checkedAt: Date.now(),
      };
      this.emit();
      return false;
    }
  }

  connectionStateFromInfo(info) {
    const hasFeatureList = Array.isArray(info?.features) && info.features.length > 0;
    const features = hasFeatureList ? info.features : [];
    const missing = hasFeatureList
      ? ['plugins.setEnabled', 'plugins.client', 'memory.read', 'memory.append'].filter(
          (feature) => !features.includes(feature),
        )
      : [];
    return {
      ok: true,
      message: missing.length
        ? `已连接 ${info.name} ${info.version}，但服务端版本较旧（缺少 ${missing.join('、')}）`
        : `已连接 ${info.name} ${info.version}`,
      features,
      missing,
      checkedAt: Date.now(),
    };
  }

  setBaseUrl(value) {
    this.store.baseUrl = value;
    this.connectionState = { ok: null, message: '', checkedAt: 0 };
    this.emit();
  }

  scheduleScan() {
    if (this.scanTimer) return;
    this.scanTimer = setTimeout(() => {
      this.scanTimer = null;
      this.scan();
    }, 100);
  }

  tick() {
    if (this.running) {
      this.checkRoute();
      this.detectHumanVerification();
      this.scan();
      if (
        this.currentTurn &&
        !this.paused &&
        !this.currentTurnBusy &&
        Date.now() >= (this.currentTurnRetryAt || 0)
      ) {
        this.runCurrentTurn().catch((error) => this.log('续跑当前回合失败: ' + error.message, 'error'));
      }
      this.maybeIdleActions();
    }
  }

  detectHumanVerification() {
    const text = document.body?.innerText || '';
    const found = /请完成真人验证后继续|Please complete the human verification/i.test(text);
    if (found && !this.captchaDetected) {
      this.captchaDetected = true;
      this.log('检测到 DeepSeek 真人验证，请在页面上完成验证；当前任务和断点会保留。', 'warning');
      this.ui.toast('检测到真人验证，请在页面上完成后继续', 'warning', 5000);
    } else if (!found && this.captchaDetected) {
      this.captchaDetected = false;
      this.log('真人验证已关闭，继续处理任务。', 'success');
    }
  }

  checkRoute() {
    const url = location.href;
    if (url === this.lastUrl) return;
    this.lastUrl = url;
    if (!this.running) return;
    if (this.ignoreNextRoute) {
      this.ignoreNextRoute = false;
      return;
    }
    if (Date.now() < this.routeGraceUntil) {
      this.taskChatUrl = url;
      this.saveTask();
      return;
    }
    const hasBridgeMessage = [...document.querySelectorAll('.fbb737a4')].some((bubble) =>
      /^【本地(?:智能体任务|工具结果|智能体续行)】/.test((bubble.textContent || '').trim()),
    );
    if (hasBridgeMessage) {
      this.taskChatUrl = url;
      this.saveTask();
      return;
    }
    this.log('检测到对话切换，已自动停止本地互联以保护当前对话。', 'warning');
    this.saveTask();
    this.abortSilently({ keepTask: true });
    this.ui.toast('对话已切换，本地互联已断开', 'warning');
  }

  async refreshTools(quiet = true) {
    try {
      const remote = await this.bridge.call('tools.list', {}, { timeoutMs: 15_000 });
      const merged = new Map();
      for (const tool of this.localTools) merged.set(tool.name, tool);
      for (const tool of remote) merged.set(tool.name, { ...tool, local: false });
      this.tools = merged;
      this.toolCount = remote.length;
      if (!quiet) this.log(`已加载 ${remote.length} 个服务端工具。`);
      return true;
    } catch (error) {
      if (!quiet) this.log(`加载工具清单失败: ${error.message}`, 'error');
      return false;
    }
  }

  async ensureWorkspace() {
    if (this.store.workspace) {
      try {
        const result = await this.bridge.call('workspace.set', { path: this.store.workspace }, { timeoutMs: 10_000 });
        this.workspace = result.cwd;
        this.serverWorkspace = result.cwd;
        this.store.workspace = result.cwd;
        this.store.addRecent(result.cwd);
        return true;
      } catch (error) {
        this.log(`无法恢复上次工作区: ${error.message}`, 'warning');
      }
    }
    const result = await this.bridge.call('workspace.get', {}, { timeoutMs: 10_000 });
    this.workspace = result.cwd;
    this.serverWorkspace = result.cwd;
    this.store.workspace = result.cwd;
    this.store.addRecent(result.cwd);
    return true;
  }

  async waitFor(predicate, timeoutMs, interval = 150) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await predicate()) return true;
      } catch {}
      await sleep(interval);
    }
    return false;
  }

  async ensureReadyForTask() {
    if (!this.store.token) throw new Error('请先在输入区 Key 按钮中填写桥接 Key');
    this.token = this.store.token;
    const info = await this.bridge.call('bridge.info', {}, { timeoutMs: 8000 });
    await this.ensureWorkspace();
    if (!(await this.refreshTools(false))) throw new Error('无法读取工具清单');
    this.connectionState = this.connectionStateFromInfo(info);
    return true;
  }

  async readMemory() {
    try {
      const value = await this.bridge.call(
        'tools.invoke',
        { name: 'memory.read', args: {} },
        { timeoutMs: 8000 },
      );
      return typeof value === 'string' ? value.trim() : '';
    } catch {
      return '';
    }
  }

  async setArmed(value) {
    if (this.compressing) {
      this.ui.toast('正在压缩上下文，请稍候', 'info', 3000);
      return false;
    }
    if (this.running) {
      this.ui.openMenu?.();
      return false;
    }
    const next = !!value;
    if (next) {
      if (!this.store.token) {
        this.ui.toast('请先在输入区 Key 按钮中填写桥接 Key', 'warning', 3500);
        this.ui.openKeyPopover?.();
        return false;
      }
      const ok = await this.testConnection();
      if (!ok) {
        this.ui.toast(this.connectionState.message || '无法连接本地桥接服务', 'error', 4000);
        return false;
      }
      this.armed = true;
      this.log('本地互联已启用，在原输入框写任务并点击原发送按钮即可开始。');
      this.ui.toast('本地互联已启用：在原输入框发送任务即可开始', 'success', 2500);
    } else {
      this.armed = false;
      this.log('本地互联已关闭。');
    }
    this.emit();
    return true;
  }

  toggleArmed() {
    return this.setArmed(!this.armed);
  }

  async startFromNativeComposer() {
    if (this.compressing) {
      this.ui.toast('正在压缩上下文，请稍候', 'info', 3000);
      return false;
    }
    if (this.running || this.starting || !this.armed) return false;
    const composer = this.host.getComposer();
    const goal = (composer?.value || '').trim();
    if (!goal) return false;
    this.starting = true;
    let sent = false;
    try {
      await this.ensureReadyForTask();
      this.goal = goal;
      this.handledTurns = new Set(this.host.getMessageTurns().map((turn) => turn.key));
      this.turnStates.clear();
      this.interjectQueue = [];
      this.pendingResult = null;
      this.currentTurn = null;
      this.currentTurnBusy = false;
      this.currentTurnRetryAt = 0;
      this.plan = [];
      this.planNote = '';
      this.totalToolCalls = 0;
      this.toolExecCount = 0;
      this.startedAt = Date.now();
      this.paused = false;
      this.processing = false;
      this.flushingInterject = false;
      this.sendingMessage = false;
      this.running = true;
      this.armed = false;
      this.phase = 'thinking';
      this.idleSince = Date.now();
      this.lastUrl = location.href;
      this.taskChatUrl = location.href;
      this.routeGraceUntil = Date.now() + 8_000;
      const memory = await this.readMemory();
      const prompt = this.buildTaskPrompt(memory);
      this.setComposerValue(composer, '');
      this.saveTask();
      this.emit();
      this.log(`本地任务已开始，工作区 ${this.workspace}`, 'success');
      const ok = await this.sendViaComposer(prompt, { kind: 'prompt' });
      if (!ok) throw new Error('初始化消息发送失败');
      sent = true;
      this.phase = 'thinking';
      this.saveTask();
      this.emit();
      this.scheduleScan();
      return true;
    } catch (error) {
      this.log(`启动失败: ${error.message}`, 'error');
      this.ui.toast(error.message, 'error', 4500);
      if (!sent) {
        const current = this.host.getComposer();
        if (current && !current.value.trim()) this.setComposerValue(current, goal);
      }
      this.running = false;
      this.armed = false;
      this.phase = 'off';
      this.currentTurn = null;
      this.plan = [];
      this.interjectQueue = [];
      this.clearSavedTask();
      this.emit();
      return false;
    } finally {
      this.starting = false;
    }
  }

  async resume() {
    if (this.compressing) {
      this.ui.toast('正在压缩上下文，请稍候', 'info', 3000);
      return false;
    }
    if (this.running) return false;
    const saved = this.readSavedTask();
    if (!saved?.chatUrl) {
      this.ui.toast('没有可恢复的任务', 'info');
      return false;
    }
    const normalize = (value) => String(value || '').replace(/\/+$/, '');
    if (normalize(saved.chatUrl) !== normalize(location.href)) {
      this.ui.toast('上次任务属于另一个对话，请先回到那个对话再恢复', 'warning', 3500);
      return false;
    }
    this.starting = true;
    try {
      await this.ensureReadyForTask();
      if (saved.workspace) {
        try {
          const result = await this.bridge.call('workspace.set', { path: saved.workspace }, { timeoutMs: 10_000 });
          this.workspace = result.cwd;
          this.store.workspace = result.cwd;
        } catch (error) {
          this.log('恢复任务时无法切回原工作区: ' + error.message, 'warning');
        }
      }
      this.goal = saved.goal || '';
      this.phase = saved.phase || 'idle';
      this.paused = !!saved.paused;
      this.handledTurns = new Set(Array.isArray(saved.handledTurns) ? saved.handledTurns : []);
      this.turnStates.clear();
      this.interjectQueue = Array.isArray(saved.interjectQueue) ? saved.interjectQueue : [];
      this.plan = Array.isArray(saved.plan) ? saved.plan : [];
      this.planNote = saved.planNote || '';
      this.totalToolCalls = Number(saved.totalToolCalls) || 0;
      this.startedAt = Number(saved.startedAt) || Date.now();
      this.currentTurn = saved.currentTurn || null;
      this.currentTurnBusy = false;
      this.currentTurnRetryAt = 0;
      this.toolExecCount = 0;
      this.pendingResult = null;
      this.processing = false;
      this.flushingInterject = false;
      this.sendingMessage = false;
      this.running = true;
      this.armed = false;
      this.idleSince = saved.savedAt || Date.now();
      this.taskChatUrl = normalize (saved.chatUrl) === normalize(location.href) ? location.href : saved.chatUrl;
      this.lastUrl = location.href;
      this.routeGraceUntil = Date.now() + 5000;
      if (this.currentTurn) this.phase = 'running';
      else if (this.host.isGenerating()) this.phase = 'thinking';
      this.emit();
      this.log('已恢复上次任务。', 'success');
      this.ui.toast('已恢复上次任务', 'success', 2500);
      if (this.currentTurn && !this.paused) {
        this.runCurrentTurn({ recover: true });
      } else {
        this.scheduleScan();
        this.maybeIdleActions();
      }
      return true;
    } catch (error) {
      this.log('恢复任务失败: ' + error.message, 'error');
      this.ui.toast(error.message, 'error', 4000);
      return false;
    } finally {
      this.starting = false;
    }
  }

  async disconnect() {
    if (!this.running) return;
    const confirmed = await this.ui.confirm(
      '断开本地互联',
      '断开后会停止自动执行并清空待发送插话；已经发出的消息不会撤回。',
      { confirmLabel: '断开', danger: true },
    );
    if (!confirmed) return;
    this.clearSavedTask();
    this.abortSilently({ keepTask: true });
    this.log('已断开连接。', 'info');
  }

  abortSilently({ keepTask = false } = {}) {
    if (!keepTask) this.clearSavedTask();
    this.running = false;
    this.armed = false;
    this.paused = false;
    this.phase = 'off';
    this.starting = false;
    this.handledTurns.clear();
    this.turnStates.clear();
    this.interjectQueue = [];
    this.pendingResult = null;
    this.currentTurn = null;
    this.currentTurnBusy = false;
    this.currentTurnRetryAt = 0;
    this.plan = [];
    this.planNote = '';
    this.toolExecCount = 0;
    this.processing = false;
    this.flushingInterject = false;
    this.ignoreNextRoute = false;
    this.setProgress(null);
    this.emit();
  }

  async togglePause() {
    if (!this.running) return;
    this.paused = !this.paused;
    this.log(this.paused ? '已暂停自动执行。' : '已继续自动执行。', this.paused ? 'warning' : 'info');
    if (this.paused) {
      this.setPhase('paused');
      this.saveTask();
    }
    else {
      this.phase = this.currentTurn ? 'running' : this.host.isGenerating() ? 'thinking' : 'idle';
      this.emit();
      this.saveTask();
      if (this.currentTurn) this.runCurrentTurn({ recover: true });
      this.scheduleScan();
      this.maybeIdleActions();
    }
  }

  async waitWhilePaused() {
    while (this.running && this.paused) await sleep(200);
  }

  async updateSettings(patch) {
    this.settings = this.store.saveSettings(patch);
    this.emit();
  }

  setToken(value) {
    this.store.token = value;
    this.token = value;
    this.connectionState = { ok: null, message: '', checkedAt: 0 };
    this.emit();
  }

  async setWorkspace(path) {
    if (!this.store.token) {
      this.ui.toast('请先在输入区 Key 按钮中填写桥接 Key', 'warning');
      return;
    }
    try {
      const result = await this.bridge.call('workspace.set', { path }, { timeoutMs: 10_000 });
      this.workspace = result.cwd;
      this.serverWorkspace = result.cwd;
      this.store.workspace = result.cwd;
      this.store.addRecent(result.cwd);
      this.log(`工作区已切换: ${result.cwd}`);
      this.emit();
    } catch (error) {
      this.ui.toast('切换工作区失败: ' + error.message, 'error');
    }
  }

  async pickWorkspace() {
    if (!this.store.token) {
      this.ui.toast('请先在输入区 Key 按钮中填写桥接 Key', 'warning');
      return;
    }
    try {
      const result = await this.bridge.call('workspace.pick', {}, { timeoutMs: 130_000 });
      this.workspace = result.cwd;
      this.serverWorkspace = result.cwd;
      this.store.workspace = result.cwd;
      this.store.addRecent(result.cwd);
      this.log(`已选择工作区: ${result.cwd}`);
      this.emit();
    } catch (error) {
      if (error.code !== 'CANCELLED') this.ui.toast('选择目录失败: ' + error.message, 'error');
    }
  }

  buildToolsPrompt() {
    const lines = [];
    for (const tool of [...this.tools.values()].sort((a, b) => a.name.localeCompare(b.name))) {
      const args = (tool.args || [])
        .map((arg) => `${arg.name}:${arg.type}${arg.required ? '*' : '?'}`)
        .join(', ');
      lines.push(`- ${tool.name}: ${tool.description}${args ? ` [参数 ${args}]` : ''}`);
    }
    return lines.join('\n');
  }

  buildProtocol() {
    return `在最终回答中使用带 tool 标记的代码块调用工具。每个代码块的内容是一个 JSON 对象，或由多个对象组成的数组：

\`\`\`tool
{"tool":"fs.read","args":{"path":"README.md"}}
\`\`\`

也可以把多个互不依赖的调用放在一个数组里。系统会自动执行、在原消息内展示结果，并把结果发回给你。不要把工具调用写在思考过程里，不要使用自然语言假装调用工具，也不要在普通说明文字中输出裸 XML。

重要：不要输出 DSML、XML 或任何其他原生工具调用标记，也不要把工具调用写成普通文本；应该只输出上面的 tool JSON 代码块。`;
  }

  permissionMode() {
    const settings = this.settings || {};
    if (['readOnly', 'confirm', 'full'].includes(settings.permissionMode)) return settings.permissionMode;
    if (settings.readOnly) return 'readOnly';
    if (settings.autoMode) return 'full';
    return 'confirm';
  }

  buildTaskPrompt(memoryText = '') {
    const goal = this.goal || '未指定。请先查看工作区，提出一个可验证的小目标并执行。';
    const permissionMode = this.permissionMode();
    const policy = permissionMode === 'readOnly'
      ? '当前是只读模式：禁止写入文件、执行命令和发起网络请求。'
      : permissionMode === 'full'
        ? '当前是完全权限模式：写操作和命令会直接执行。'
        : '当前是确认模式：写操作、命令和网络请求在真正执行前需要用户确认，确认结果会自动回传。';
    const budget = `预算：最多 ${Math.max(0, Number(this.settings.maxToolCalls) || 0) || '不限'} 次工具调用，最多 ${Math.max(0, Number(this.settings.maxMinutes) || 0) || '不限'} 分钟。`;
    const memory = memoryText
      ? `\n项目记忆:\n${memoryText.slice(0, 4000)}\n`
      : '\n当前没有项目记忆。只有确实长期有用的约定才使用 memory.append 记录。\n';
    return `${TASK_PREFIX}

你正在作为本地互联智能体工作。你可以通过工具访问当前工作区。

工作区已就绪；所有文件路径都使用相对路径。
目标: ${goal}
${policy}
${budget}
${memory}

规则:
1. 事实必须来自实际工具调用，不要猜测文件内容或命令结果。
2. 修改文件前先读取；优先使用唯一上下文进行精确替换。
3. 路径都使用工作区内的相对路径。写操作和命令默认需要用户确认。
4. 同一轮中互不依赖的调用可以并行发出；有依赖的调用分多轮进行。
5. 多步骤任务先用 task.plan 制定或更新计划，推进时同步更新状态；只做和当前目标有关的工作。
6. 修改后运行相关测试、构建或检查，并在最终总结中说明验证了什么；未验证的部分要明确说明。
7. 工具输出可能很长，优先用检索、分段读取和摘要，避免反复拉取大段内容。
8. 任务完成后不要继续调用工具，直接给出简洁、可验证的最终总结。
9. 需要用户做决定时，调用 ui.ask；不要替用户编造选择。
10. 所有发送都通过用户的原输入框完成；工具结果会自动回传，你不需要重复发送。
11. 如果任务需要让 AI 看到图片内容，只能先调用 chat.attach 把图片作为附件；fs.read、ui.show_image、ui.open_file 等其他工具都不会让 AI 看到图像内容。
12. 调用 ui.ask 时，如果问题或选项涉及停止、结束、不再继续等操作，不要在提问中附带执行总结；先确认真实意图，再根据答复决定是否单独发送总结。
13. 安装、更新、删除或启停插件只使用 plugins.* 工具；长期记忆只使用 memory.* 工具；不要搜索、读取或修改服务端存储文件，也不要猜测这些文件的位置。
14. 工具调用只能写在正式回答的 tool JSON 代码块里；不要在思考/推理中调用，不要输出 DSML、XML 或任何原生工具标记。

输出协议:
${this.buildProtocol()}

可用工具:
${this.buildToolsPrompt()}
`;
  }

  buildBriefPrompt() {
    return `${TASK_PREFIX}

本地工具已连接，工作区已就绪（使用相对路径）
当前目标: ${this.goal || '继续当前任务'}

请继续使用带 tool 标记的 JSON 代码块调用工具，例如:
\`\`\`tool
{"tool":"fs.list","args":{"path":"."}}
\`\`\`

不要输出 DSML、XML 或任何原生工具调用标记；应该只使用上面的 tool JSON 代码块。

历史消息中的旧工具调用不会重放。完成后直接给出最终回复；需要用户决定时使用 ui.ask。可用工具: ${[...this.tools.keys()].join(', ')}`;
  }

  async attachFile(relativePath) {
    if (!relativePath) throw new Error('缺少 path');
    const input = this.host.getFileInput();
    if (!input) throw new Error('当前页面没有找到附件输入框');
    const { blob, filename } = await this.bridge.fetchFile(relativePath);
    const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(250);
    return `已把 ${relativePath} (${file.size} 字节) 交给原输入框的附件控件。`;
  }

  tryOpenTab(url) {
    try {
      const win = window.open(url, '_blank');
      if (!win) return false;
      try {
        win.opener = null;
      } catch {}
      return true;
    } catch {
      return false;
    }
  }

  scan() {
    if (!this.running) return;
    this.checkRoute();
    if (!this.running) return;
    const now = Date.now();
    const turns = this.host.getMessageTurns();
    for (const turn of turns) {
      if (this.handledTurns.has(turn.key)) continue;
      const text = this.host.getAssistantText(turn);
      let state = this.turnStates.get(turn.key);
      if (!state) {
        state = { key: turn.key, len: text.length, lastChange: now, firstSeen: now, complete: false, processed: false };
        this.turnStates.set(turn.key, state);
      }
      if (text.length !== state.len) {
        state.len = text.length;
        state.lastChange = now;
        state.complete = false;
      }
      if (state.complete || state.processed) continue;
      if (!text.trim()) continue;
      if (now - state.lastChange < QUIET_MS) continue;
      if (this.isAIGenerating()) continue;
      state.complete = true;
    }
    this.lastScanAt = now;
    this.runReadyLoop();
  }

  isAIGenerating() {
    const kind = this.host.classifySendButton();
    if (kind === 'stop') return true;
    if (kind === 'missing') return true;
    if (kind === 'unknown') {
      const latest = this.host.getLatestAssistantTurn();
      if (latest) {
        const state = this.turnStates.get(latest.key);
        if (state && Date.now() - state.lastChange < 1300) return true;
      }
    }
    return false;
  }

  findReadyTurn() {
    for (const turn of this.host.getMessageTurns()) {
      if (this.handledTurns.has(turn.key)) continue;
      const state = this.turnStates.get(turn.key);
      if (state?.complete && !state.processed) return turn;
    }
    return null;
  }

  hasReadyTurn() {
    return !!this.findReadyTurn();
  }

  async runReadyLoop() {
    if (this.processing || this.currentTurn || !this.running || this.paused) return;
    this.processing = true;
    try {
      while (this.running && !this.paused) {
        const turn = this.findReadyTurn();
        if (!turn) break;
        await this.processTurn(turn);
      }
    } catch (error) {
      this.log('处理回复时出错: ' + (error?.message || error), 'error');
      this.setPhase('error');
    } finally {
      this.processing = false;
      this.emit();
      this.maybeIdleActions();
      this.scheduleScan();
    }
  }

  async processTurn(turn) {
    const state = this.turnStates.get(turn.key);
    if (!state) return;
    state.processed = true;
    this.handledTurns.add(turn.key);
    const blocks = extractBlocksFromAssistant(turn.content, this.host);
    const parsed = parseToolBlocks(blocks);
    const errors = parsed.errors || [];
    const calls = parsed.calls || [];

    if (errors.length) {
      this.ui.addErrorCard(turn, errors.map((err) => err.message).join('\n'));
      this.log(`解析工具调用失败 ${errors.length} 处。`, 'warning');
    }

    if (!calls.length && !errors.length) {
      this.log('助手本轮没有工具调用。', 'info');
      this.phase = 'idle';
      this.idleSince = Date.now();
      this.saveTask();
      this.emit();
      return;
    }

    const decorated = calls.map((call) => {
      const tool = this.tools.get(call.name);
      return {
        ...call,
        title: tool?.title || call.name,
        risk: tool?.risk || 'write',
        status: 'pending',
        result: null,
      };
    });
    if (decorated.length) this.ui.addToolCards(turn, decorated);
    this.currentTurn = {
      key: turn.key,
      calls: decorated,
      parseErrors: errors.map((error) => ({
        message: error.message,
        raw: error.raw ? String(error.raw).slice(0, 4000) : '',
      })),
      startedAt: Date.now(),
    };
    this.currentTurnBusy = false;
    this.currentTurnRetryAt = 0;
    this.phase = 'running';
    this.saveTask();
    this.emit();
    await this.runCurrentTurn({ recover: false });
  }

  budgetExceeded() {
    const maxCalls = Number(this.settings.maxToolCalls);
    if (Number.isFinite(maxCalls) && maxCalls > 0 && this.totalToolCalls >= maxCalls) {
      return `已达到工具调用预算（${maxCalls} 次）`;
    }
    const maxMinutes = Number(this.settings.maxMinutes);
    if (Number.isFinite(maxMinutes) && maxMinutes > 0 && this.startedAt) {
      if (Date.now() - this.startedAt > maxMinutes * 60_000) {
        return `已超过运行时间预算（${maxMinutes} 分钟）`;
      }
    }
    return '';
  }

  pauseForBudget(reason) {
    this.paused = true;
    this.phase = 'paused';
    this.log('预算暂停：' + reason, 'warning');
    this.ui.toast('已暂停：' + reason, 'warning', 4500);
    this.saveTask();
    this.emit();
  }

  findTurnByKey(key) {
    return this.host.getMessageTurns().find((turn) => turn.key === key) || null;
  }

  restoreCurrentTurnCards(turnData) {
    const turn = this.findTurnByKey(turnData.key);
    if (!turn) return null;
    if (Array.isArray(turnData.calls) && turnData.calls.length) {
      this.ui.addToolCards(
        turn,
        turnData.calls.map((call) => ({
          ...call,
          title: call.title || call.name,
          status: ['success', 'error', 'cancelled', 'uncertain'].includes(call.status)
            ? call.status === 'uncertain'
              ? 'error'
              : call.status
            : 'pending',
          result: call.result || null,
        })),
      );
    }
    if (Array.isArray(turnData.parseErrors) && turnData.parseErrors.length) {
      this.ui.addErrorCard(turn, turnData.parseErrors.map((error) => error.message).join('\n'));
    }
    return turn;
  }

  resultsFromCurrentTurn() {
    const turn = this.currentTurn;
    if (!turn) return [];
    const results = [];
    for (const call of turn.calls || []) {
      if (['pending', 'started'].includes(call.status)) continue;
      results.push({
        call,
        status: call.status === 'success' ? 'success' : call.status === 'cancelled' ? 'cancelled' : 'error',
        text: call.result || '',
      });
    }
    for (const error of turn.parseErrors || []) {
      results.push({
        call: { name: '解析', title: '无法执行工具调用', args: {} },
        status: 'error',
        text: error.message + (error.raw ? `\n\n原始内容:\n${String(error.raw).slice(0, 2000)}` : ''),
      });
    }
    return results;
  }

  async runCurrentTurn({ recover = false } = {}) {
    if (!this.currentTurn || this.currentTurnBusy || !this.running) return;
    this.currentTurnBusy = true;
    try {
      const turnData = this.currentTurn;
      if (recover) {
        this.restoreCurrentTurnCards(turnData);
        for (const call of turnData.calls || []) {
          if (call.status !== 'started') continue;
          call.status = 'uncertain';
          call.result = '页面在工具执行期间关闭，无法确认该操作是否完成；为避免重复副作用，本次不会自动重试。';
          this.ui.setCallStatus(call.id, 'error', call.result);
        }
        this.saveTask();
      }

      for (const call of turnData.calls || []) {
        if (!this.running) return;
        if (['success', 'error', 'cancelled', 'uncertain'].includes(call.status)) continue;
        if (this.paused) {
          this.saveTask();
          return;
        }
        const overBudget = this.budgetExceeded();
        if (overBudget) {
          this.pauseForBudget(overBudget);
          return;
        }
        call.status = 'started';
        this.saveTask();
        this.ui.setCallStatus(call.id, 'running');
        this.setProgress({
          done: (turnData.calls || []).filter((item) => ['success', 'error', 'cancelled', 'uncertain'].includes(item.status)).length,
          total: (turnData.calls || []).length,
          label: `执行 ${call.title || call.name}`,
        });
        try {
          const execution = await this.executeCall(call, this.tools.get(call.name));
          if (execution.cancelled) {
            call.status = 'cancelled';
            call.result = execution.text || '用户取消了这次操作。';
            this.ui.setCallStatus(call.id, 'cancelled', call.result);
          } else {
            call.status = 'success';
            call.result = execution.text;
            this.ui.setCallStatus(call.id, 'success', call.result);
            this.log(`${call.title || call.name} 执行成功。`, 'success');
          }
        } catch (error) {
          call.status = 'error';
          call.result = error?.message || String(error);
          this.ui.setCallStatus(call.id, 'error', call.result);
          this.log(`${call.name} 失败: ${call.result}`, 'error');
        }
        this.totalToolCalls++;
        this.toolExecCount++;
        this.saveTask();
      }

      if (!this.running) return;
      if (this.paused) {
        this.saveTask();
        this.ui.setProgress(null);
        return;
      }

      this.setProgress(null);
      if (this.settings.autoThrottle && this.toolExecCount >= Math.max(1, Number(this.settings.batchLimit) || 25)) {
        const seconds = Math.max(0, Number(this.settings.cooldownSec) || 20);
        if (seconds > 0) {
          this.phase = 'cooling';
          this.emit();
          this.log(`本批已执行 ${this.toolExecCount} 个工具，冷却 ${seconds} 秒。`, 'info');
          const total = Math.max(1, Math.ceil(seconds));
          const start = Date.now();
          const until = start + seconds * 1000;
          let lastShown = -1;
          while (this.running && Date.now() < until) {
            const elapsed = Math.min(seconds, (Date.now() - start) / 1000);
            const done = Math.min(total, Math.floor(elapsed));
            if (done !== lastShown) {
              lastShown = done;
              this.setProgress({ label: '防封控冷却中', done, total, kind: 'cooldown' });
            }
            await sleep(200);
          }
          this.setProgress(null);
        }
        this.toolExecCount = 0;
      }

      if (!this.running) return;
      this.phase = 'returning';
      this.emit();
      const waitSeconds = Math.max(0, Number(this.settings.preReturnWaitSec) || 3);
      if (waitSeconds > 0 && this.running) {
        const until = Date.now() + waitSeconds * 1000;
        while (this.running && Date.now() < until) await sleep(200);
      }
      if (!this.running) return;
      if (this.paused) {
        this.saveTask();
        this.ui.setProgress(null);
        return;
      }

      const results = this.resultsFromCurrentTurn();
      const payload = this.buildResultPayload(results);
      const sent = await this.sendViaComposer(payload.text, { kind: 'result' });
      if (!sent) {
        this.currentTurnRetryAt = Date.now() + 5000;
        this.phase = 'error';
        this.saveTask();
        this.emit();
        this.log('工具结果回传失败，将在稍后重试。', 'error');
        return;
      }
      this.removeInterjections(payload.includedIds);
      this.currentTurn = null;
      this.currentTurnRetryAt = 0;
      this.phase = 'thinking';
      this.saveTask();
      this.emit();
      this.log(`已回传 ${results.length} 项工具结果。`, 'info');
    } catch (error) {
      this.log('执行当前回合失败: ' + (error?.message || error), 'error');
      this.phase = 'error';
      this.saveTask();
      this.emit();
    } finally {
      this.currentTurnBusy = false;
      this.setProgress(null);
    }
  }

  async executeCall(call, tool) {
    if (!tool) throw new Error(`未知工具 ${call.name}`);
    const permissionMode = this.permissionMode();
    if (permissionMode === 'readOnly' && ['write', 'exec', 'network'].includes(tool.risk)) {
      return { cancelled: true, text: '只读模式已开启，写操作、命令和网络请求被阻止。' };
    }
    let commandAllowedByList = false;
    if (call.name === 'shell.run') {
      const command = String(call.args?.command || '').trim();
      const lower = command.toLowerCase();
      const denied = listSetting(this.settings.commandDenylist).find(
        (prefix) => prefix && lower.startsWith(prefix.toLowerCase()),
      );
      if (denied) {
        return { cancelled: true, text: `命令被全局拒绝列表拦截（前缀: ${denied}）。` };
      }
      commandAllowedByList = listSetting(this.settings.commandAllowlist).some(
        (prefix) => prefix && lower.startsWith(prefix.toLowerCase()),
      );
    }
    const needsConfirmation =
      permissionMode === 'confirm' &&
      !commandAllowedByList &&
      ['write', 'exec', 'network'].includes(tool.risk);
    if (needsConfirmation) {
      this.ui.setCallStatus(call.id, 'waiting');
      this.phase = 'waiting';
      this.emit();
      const preview = formatArgs(call.args).slice(0, 1600);
      const confirmed = await this.ui.confirm(
        `确认执行 ${tool.title || tool.name}`,
        `智能体请求执行工具「${tool.title || tool.name}」。\n\n${preview}`,
        { confirmLabel: '执行', danger: tool.risk === 'exec' },
      );
      if (!this.running) return { cancelled: true, text: '连接已断开。' };
      this.phase = 'running';
      this.emit();
      if (!confirmed) return { cancelled: true, text: '用户取消了这次操作。' };
    }

    if (tool.local) {
      const result = await tool.execute(call.args || {});
      return { text: truncated(this.formatToolOutput(result)) };
    }

    let timeoutMs = 60_000;
    if (call.name === 'shell.run') {
      timeoutMs = Math.min(650_000, Math.max(40_000, Number(call.args?.timeout) || 30_000) + 5_000);
    } else if (call.name === 'net.fetch') {
      timeoutMs = Math.min(150_000, Math.max(20_000, Number(call.args?.timeout) || 30_000) + 5_000);
    }
    const result = await this.bridge.call('tools.invoke', { name: call.name, args: call.args || {} }, { timeoutMs });
    if (['plugins.save', 'plugins.remove', 'plugins.reload', 'plugins.setEnabled'].includes(call.name)) {
      await this.refreshTools(true);
      this.emit();
      await this.ui.pluginUi?.reload?.();
    }
    return { text: truncated(this.formatToolOutput(result)) };
  }

  formatToolOutput(result) {
    if (typeof result === 'string') return result;
    if (result === null || result === undefined) return '（无输出）';
    if (typeof result === 'object') {
      if (Object.prototype.hasOwnProperty.call(result, 'output') && Object.prototype.hasOwnProperty.call(result, 'exitCode')) {
        const lines = [`退出码: ${result.exitCode}`];
        if (result.background) lines.push(`进程已转入后台，PID: ${result.pid}`);
        if (result.truncated) lines.push('输出已截断，仅保留末尾部分。');
        if (result.output) lines.push('', result.output);
        return lines.join('\n');
      }
      if (Object.prototype.hasOwnProperty.call(result, 'status') && Object.prototype.hasOwnProperty.call(result, 'contentType')) {
        const lines = [`HTTP ${result.status}`, `Content-Type: ${result.contentType || '(空)'}`, `字节: ${result.bytes}`];
        if (result.savedTo) lines.push(`已保存到: ${result.savedTo}`);
        if (result.text !== undefined) lines.push('', result.text);
        else if (result.base64) lines.push('', `二进制响应（base64 已省略，长度 ${result.base64.length}）`);
        return lines.join('\n');
      }
      try {
        return JSON.stringify(result, null, 2);
      } catch {
        return String(result);
      }
    }
    return String(result);
  }

  buildResultPayload(results) {
    const lines = [RESULT_PREFIX];
    for (const result of results) {
      const target = this.callTarget(result.call.args);
      const label = result.status === 'success' ? '成功' : result.status === 'cancelled' ? '已取消' : '失败';
      lines.push('');
      lines.push(`[${label}] ${result.call.name}${target ? ` (${target})` : ''}`);
      lines.push(result.text || '（无输出）');
    }
    const includedIds = [];
    if (this.interjectQueue.length) {
      lines.push('', '【用户插话】');
      this.interjectQueue.forEach((item, index) => {
        lines.push(`${index + 1}. ${item.text}`);
        includedIds.push(item.id);
      });
      lines.push('（以上是用户在工具执行期间补充的指令，请在继续操作时纳入考虑。）');
    }
    const usedDsml = results.some(
      (result) =>
        result.call?.source === 'dsml' ||
        (result.call?.name === '解析' && /DSML/i.test(result.text || '')),
    );
    lines.push(
      '',
      '【格式】',
      '工具调用只允许写在正式回答的 ```tool JSON 代码块里；不要在思考/推理中调用，不要输出 DSML、XML 或任何原生工具标记。',
    );
    if (usedDsml) {
      lines.push('上一轮出现了 DSML 标记；本轮必须改用上述 tool JSON 代码块。');
    }
    return { text: truncated(lines.join('\n')), includedIds };
  }

  callTarget(args) {
    if (!args || typeof args !== 'object') return '';
    return String(args.path || args.command || args.url || args.pathA || args.name || args.query || '').slice(0, 120);
  }

  removeInterjections(ids) {
    if (!ids?.length) return;
    const set = new Set(ids);
    this.interjectQueue = this.interjectQueue.filter((item) => !set.has(item.id));
    this.saveTask();
    this.emit();
  }

  submitInterject(text) {
    if (!this.running) return false;
    const value = String(text || '').trim();
    if (!value) return false;
    this.interjectQueue.push({ id: makeId(), text: value, at: Date.now() });
    this.saveTask();
    this.log('已把内容加入插话缓存。');
    this.emit();
    this.maybeIdleActions();
    return true;
  }

  removeInterject(id) {
    const before = this.interjectQueue.length;
    this.interjectQueue = this.interjectQueue.filter((item) => item.id !== id);
    if (this.interjectQueue.length !== before) {
      this.saveTask();
      this.log('已撤回一条插话。');
      this.emit();
    }
  }

  maybeIdleActions() {
    if (!this.running || this.paused || this.processing || this.sendingMessage) return;
    if (this.currentTurn) {
      if (!this.currentTurnBusy && Date.now() >= (this.currentTurnRetryAt || 0)) {
        this.runCurrentTurn({ recover: false });
      }
      return;
    }
    if (this.pendingResult) return;
    if (this.hasReadyTurn()) {
      this.runReadyLoop();
      return;
    }
    if (this.interjectQueue.length) {
      this.flushInterjectWhenIdle();
      return;
    }
    this.maybeEndlessExplore();
  }

  async flushInterjectWhenIdle() {
    if (!this.running || this.paused || this.processing || this.currentTurn || this.sendingMessage || this.flushingInterject) return;
    if (this.phase !== 'idle' || this.host.isGenerating() || this.hasReadyTurn()) return;
    if (!this.interjectQueue.length) return;
    this.flushingInterject = true;
    const items = this.interjectQueue.slice();
    const text = items.length === 1 ? items[0].text : items.map((item, index) => `${index + 1}. ${item.text}`).join('\n');
    try {
      this.phase = 'thinking';
      this.emit();
      const sent = await this.sendViaComposer(text, { kind: 'interject' });
      if (!this.running) return;
      if (!sent) {
        this.phase = 'idle';
        this.emit();
        this.log('插话发送失败，条目仍保留在队列中。', 'error');
        return;
      }
      const ids = new Set(items.map((item) => item.id));
      this.interjectQueue = this.interjectQueue.filter((item) => !ids.has(item.id));
      this.saveTask();
      this.log('插话已通过原输入框直接发送。', 'success');
      this.phase = 'thinking';
      this.emit();
    } catch (error) {
      this.phase = 'idle';
      this.emit();
      this.log('插话发送失败: ' + error.message, 'error');
    } finally {
      this.flushingInterject = false;
    }
  }

  maybeEndlessExplore() {
    if (!this.settings.endlessExplore || !this.running || this.paused) return;
    if (this.processing || this.currentTurn || this.sendingMessage || this.flushingInterject || this.pendingResult) return;
    if (this.phase !== 'idle' || this.interjectQueue.length || this.hasReadyTurn()) return;
    if (this.host.isGenerating()) return;
    const gap = Math.max(1, Number(this.settings.endlessGapSec) || 5) * 1000;
    if (Date.now() - this.idleSince < gap) return;
    this.sendEndlessPrompt();
  }

  async sendEndlessPrompt() {
    if (!this.running || this.paused || this.phase !== 'idle') return;
    this.phase = 'thinking';
    this.idleSince = Date.now();
    this.emit();
    this.log('无尽探索：发送续行提示。');
    const prompt = `${RESUME_PREFIX}

请继续自主推进当前目标，优先执行下一步可验证的操作。必要时先检查工作区；不要重复已经完成的步骤。如果任务已经完成，请给出简洁的最终总结，不再调用工具。

工具调用只能使用 \`\`\`tool JSON 代码块；不要输出 DSML、XML 或任何原生工具标记，应该只输出 JSON 代码块。`;
    const sent = await this.sendViaComposer(prompt, { kind: 'resume' });
    if (!this.running) return;
    if (!sent) {
      this.phase = 'idle';
      this.emit();
      this.log('续行提示发送失败。', 'error');
    }
  }

  async flushPendingResult() {
    const pending = this.pendingResult;
    if (!pending || Date.now() < pending.nextTry) return;
    if (!this.running || this.paused || this.processing || this.sendingMessage) return;
    if (this.host.isGenerating()) return;
    const sent = await this.sendViaComposer(pending.text, { kind: 'result' });
    if (sent) {
      this.removeInterjections(pending.includedIds);
      this.pendingResult = null;
      this.phase = 'thinking';
      this.log('工具结果已重新回传。', 'success');
    } else {
      pending.nextTry = Date.now() + 8000;
    }
    this.emit();
  }

  async sendViaComposer(text, options) {
    if (this.sendingMessage) return false;
    this.sendingMessage = true;
    try {
      return await this.sendThroughNativeComposer(text, options);
    } catch (error) {
      this.log('通过原输入框发送失败: ' + error.message, 'error');
      return false;
    } finally {
      this.sendingMessage = false;
    }
  }

  async sendStandalone(text, label = '上下文压缩') {
    if (this.sendingMessage) return false;
    this.sendingMessage = true;
    try {
      return await this.sendThroughNativeComposer(text, { kind: 'standalone', standalone: true });
    } catch (error) {
      this.log(`${label}消息发送失败: ${error.message}`, 'error');
      return false;
    } finally {
      this.sendingMessage = false;
    }
  }

  buildCompressionPrompt() {
    return `【上下文压缩请求】

请把我们目前的全部对话提炼成一份可以无缝继续工作的状态摘要。用 Markdown 输出摘要正文，不要调用任何工具，也不要输出 tool 代码块。

摘要包含：
1. 已完成的工作、关键文件与修改点（文件路径使用相对于工作区的路径）
2. 尚未完成的任务、当前进度和阻塞点
3. 重要约定、已运行命令、测试或构建结果
4. 下一步建议
5. 用户偏好中值得长期保留的部分

请直接输出摘要。`;
  }

  buildCompressionContinuation(summary) {
    return `【前情提要：历史对话压缩摘要】

${summary}

以上是之前对话的压缩摘要。请阅读并等待我的下一条消息；不要自动调用本地工具。`;
  }

  redactCompressionText(text) {
    let value = String(text || '');
    const paths = new Set([this.workspace, this.serverWorkspace, this.store.workspace].filter(Boolean));
    for (const target of paths) {
      for (const variant of new Set([target, target.replace(/\\/g, '/'), target.replace(/\\/g, '\\\\')])) {
        value = value.split(variant).join('<workspace>');
      }
    }
    value = value.replace(/\.dsh[\\/]memory\.md/gi, '<memory-store>');
    value = value.replace(/\.dsh[\\/]plugins\.json/gi, '<plugin-store>');
    value = value.replace(/(^|[^A-Za-z0-9_])plugins[\\/]/g, '$1<plugin-store>/');
    return value;
  }

  async compressContext() {
    if (this.compressing) return false;
    if (this.starting) {
      this.ui.toast('正在启动本地任务，请稍候', 'info', 3000);
      return false;
    }
    if (this.running) {
      this.ui.toast('请先停止当前本地任务，再压缩上下文', 'warning', 3500);
      return false;
    }
    if (!this.host.findNewChatButton()) {
      this.ui.toast('找不到“开启新对话”按钮，无法转移摘要', 'error', 4000);
      return false;
    }
    const hasConversation =
      this.host.getMessageTurns().length > 0 || document.querySelectorAll('[data-virtual-list-item-key]').length > 0;
    if (!hasConversation) {
      this.ui.toast('当前对话没有可压缩的内容', 'info', 3000);
      return false;
    }

    const wasArmed = this.armed;
    this.compressing = true;
    this.armed = false;
    this.emit();
    this.ui.setProgress({ label: '正在压缩上下文', kind: 'compression' });
    this.log('开始压缩上下文并准备转移到新对话。', 'info');
    try {
      const beforeSummaryKeys = new Set(this.host.getMessageTurns().map((turn) => turn.key));
      const sentPrompt = await this.sendStandalone(this.buildCompressionPrompt(), '压缩摘要');
      if (!sentPrompt) throw new Error('压缩提示发送失败');

      let lastSummaryText = '';
      let summaryStableAt = 0;
      const summaryReady = await this.waitFor(() => {
        const turns = this.host.getMessageTurns();
        const latest = turns[turns.length - 1];
        if (!latest || beforeSummaryKeys.has(latest.key) || this.host.isGenerating()) return false;
        const text = (latest.content?.innerText || '').trim();
        if (!text) return false;
        if (text !== lastSummaryText) {
          lastSummaryText = text;
          summaryStableAt = Date.now();
          return false;
        }
        return Date.now() - summaryStableAt >= 800;
      }, 180000, 300);
      if (!summaryReady) throw new Error('等待摘要生成超时');
      await sleep(500);
      const latest = this.host.getLatestAssistantTurn();
      const summary = (latest?.content?.innerText || '').trim();
      if (!summary) throw new Error('没有读到摘要内容');

      const redacted = this.redactCompressionText(summary);
      const limited = redacted.length > 18000 ? `${redacted.slice(0, 18000)}\n\n（摘要已截断）` : redacted;
      const beforeNewChatKeys = new Set(this.host.getMessageTurns().map((turn) => turn.key));
      const newChatButton = this.host.findNewChatButton();
      if (!newChatButton) throw new Error('找不到“开启新对话”按钮');
      newChatButton.click();

      const cleared = await this.waitFor(() => {
        const turns = this.host.getMessageTurns();
        return turns.length === 0 || turns.every((turn) => !beforeNewChatKeys.has(turn.key));
      }, 20000, 200);
      if (!cleared) throw new Error('新对话没有打开，无法转移摘要');
      const ready = await this.waitFor(
        () => !!this.host.getComposer() && !this.host.isGenerating(),
        15000,
        200,
      );
      if (!ready) throw new Error('新对话输入框尚未准备好');
      await sleep(600);

      const sentContinuation = await this.sendStandalone(
        this.buildCompressionContinuation(limited),
        '摘要转移',
      );
      if (!sentContinuation) throw new Error('摘要发送到新对话失败');
      this.lastUrl = location.href;
      this.taskChatUrl = location.href;
      this.goal = '';
      this.plan = [];
      this.planNote = '';
      this.totalToolCalls = 0;
      this.toolCount = 0;
      this.startedAt = 0;
      this.idleSince = Date.now();
      this.interjectQueue = [];
      this.pendingResult = null;
      this.currentTurn = null;
      this.phase = wasArmed ? 'idle' : 'off';
      this.ui.clearLogs?.();
      this.log('上下文已压缩并转移到新对话。', 'success');
      this.ui.toast('上下文已压缩，已在新对话中继续', 'success', 4500);
      return true;
    } catch (error) {
      this.log('压缩上下文失败: ' + error.message, 'error');
      this.ui.toast(error.message, 'error', 5000);
      return false;
    } finally {
      this.compressing = false;
      if (!this.running) this.armed = wasArmed;
      this.ui.setProgress(null);
      this.emit();
    }
  }

  setComposerValue(composer, text) {
    const proto = window.HTMLTextAreaElement?.prototype;
    const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, 'value') : null;
    if (descriptor?.set) descriptor.set.call(composer, text);
    else composer.value = text;
    composer.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    composer.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async sendThroughNativeComposer(text, { kind = 'message', standalone = false } = {}) {
    const waitStart = Date.now();
    while (Date.now() - waitStart < 120_000) {
      if (!this.running && !standalone) return false;
      if (this.host.getComposer() && !this.host.isGenerating()) break;
      await sleep(150);
    }
    if (!this.running && !standalone) return false;
    if (Date.now() - waitStart >= 120_000) throw new Error('等待 DeepSeek 空闲超时');
    const composer = this.host.getComposer();
    if (!composer) throw new Error('找不到原输入框');

    const draft = composer.value || '';
    const selection = {
      start: composer.selectionStart,
      end: composer.selectionEnd,
      focused: document.activeElement === composer,
    };
    this.setComposerValue(composer, text);

    const buttonReady = await this.waitFor(() => {
      const composerNow = this.host.getComposer();
      if (!composerNow) return false;
      const button = this.host.getSendButton(composerNow);
      if (!button) return false;
      const kindNow = this.host.classifySendButton(button);
      return (kindNow === 'send' || kindNow === 'unknown') && !button.classList.contains('ds-button--disabled');
    }, 8000, 120);
    if (!buttonReady) {
      this.setComposerValue(composer, draft);
      throw new Error('发送按钮没有进入可发送状态');
    }
    if (!this.running && !standalone) {
      this.setComposerValue(composer, draft);
      return false;
    }

    const button = this.host.getSendButton();
    if (!button) {
      this.setComposerValue(composer, draft);
      throw new Error('找不到原发送按钮');
    }
    this.programmaticSend = true;
    try {
      button.click();
    } finally {
      this.programmaticSend = false;
    }

    const accepted = await this.waitFor(() => {
      const current = this.host.getComposer();
      if (!current) return true;
      return current.value.trim() === '' || this.host.isGenerating();
    }, 5000, 120);
    if (!accepted) {
      if ((this.host.getComposer()?.value || '') === text) this.setComposerValue(composer, draft);
      throw new Error('点击发送后输入框没有提交');
    }

    if (draft) {
      await sleep(200);
      const current = this.host.getComposer();
      if (current && current.value === '') {
        this.setComposerValue(current, draft);
        if (selection.focused) {
          current.focus({ preventScroll: true });
          try {
            current.setSelectionRange(selection.start, selection.end);
          } catch {}
        }
      }
    }
    return true;
  }
}

export const constants = { RESULT_PREFIX, TASK_PREFIX, RESUME_PREFIX };

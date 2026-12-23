import { findCodeLanguage, findDsmlCallRanges } from './protocol.js';
import { PluginUi } from './plugin-ui.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CLIENT_VERSION = typeof __DSH_CLIENT_VERSION__ !== 'undefined' ? __DSH_CLIENT_VERSION__ : 'dev';

function compareVersionStrings(left, right) {
  const a = String(left || '0').split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = String(right || '0').split('.').map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const av = a[index] || 0;
    const bv = b[index] || 0;
    if (av > bv) return 1;
    if (av < bv) return -1;
  }
  return 0;
}

const ICONS = {
  terminal:
    '<rect x="2" y="2.75" width="12" height="10.5" rx="2.2"/><path d="M4.8 6.4 6.9 8 4.8 9.6M8.3 9.7h2.6"/>',
  close: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
  chat: '<path d="M2.7 3.8h10.6v7.1H6.6L3.4 13V3.8z"/><path d="M5.4 6.7h5.2M5.4 8.8h3.5"/>',
  folder:
    '<path d="M2.2 4.7c0-.7.6-1.3 1.3-1.3h3l1.2 1.3h4.8c.7 0 1.3.6 1.3 1.3v5.3c0 .7-.6 1.3-1.3 1.3H3.5c-.7 0-1.3-.6-1.3-1.3V4.7z"/>',
  key: '<circle cx="5.2" cy="8" r="2.2"/><path d="M7.4 8H14M11.2 8v2M13 8v1.5"/>',
  play: '<path d="M5.4 3.3 12.4 8l-7 4.7V3.3z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="2"/>',
  power: '<path d="M8 2.3v5.2"/><path d="M4.3 4.7a5 5 0 1 0 7.4 0"/>',
  shield: '<path d="M8 2.2 13 4v3.4c0 3-2 5.4-5 6.4-3-1-5-3.4-5-6.4V4l5-1.8z"/><path d="M5.8 8.2 7.3 9.7l2.9-3"/>',
  clock: '<circle cx="8" cy="8" r="5.4"/><path d="M8 4.8V8l2.2 1.4"/>',
  sparkles: '<path d="M8 2.3 9.3 6l3.7 1.3L9.3 8.6 8 12.3 6.7 8.6 3 7.3 6.7 6 8 2.3z"/><path d="M12.6 10.4v3M11.1 11.9h3"/>',
  logs: '<path d="M3 4h10M3 8h10M3 12h6"/>',
  plugin: '<path d="M6.2 2.8h3.6v2.1h2.1v3.6h-2.1v2.1H6.2v-2.1H4.1V4.9h2.1V2.8z"/><path d="M6.2 12.8h3.6"/>',
  info: '<circle cx="8" cy="8" r="5.4"/><path d="M8 7.2v3.7M8 5.1v.2"/>',
  warning: '<path d="M8 2.4 14 13H2L8 2.4z"/><path d="M8 6.2v3.4M8 11.3v.2"/>',
  check: '<path d="M3.2 8.2 6.5 11.4 12.8 4.9"/>',
  x: '<path d="M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8"/>',
  spinner:
    '<circle cx="8" cy="8" r="5.4" opacity=".22"/><path d="M8 2.6a5.4 5.4 0 0 1 5.4 5.4"/>',
  chevron: '<path d="M6.2 3.8 10.5 8l-4.3 4.2"/>',
  copy: '<rect x="5.2" y="5.2" width="7.2" height="7.2" rx="1.4"/><path d="M3.6 10.8V3.9c0-.6.5-1.1 1.1-1.1h6.2"/>',
  trash: '<path d="M3.4 4.5h9.2M6.3 4.5V3.1h3.4v1.4M4.8 4.5l.5 8h5.4l.5-8M6.8 6.8v3.6M9.2 6.8v3.6"/>',
  plus: '<path d="M8 3.2v9.6M3.2 8h9.6"/>',
  refresh: '<path d="M13 5.1A5.4 5.4 0 1 0 13.1 10"/><path d="M13.1 2.7v2.8H10.2"/>',
  message: '<path d="M2.8 4.1h10.4v7H6.4L3.2 13.2V4.1z"/>',
  messagePlus: '<path d="M2.8 4.1h10.4v7H6.4L3.2 13.2V4.1z"/><path d="M8 5.8v3.6M6.2 7.6h3.6"/>',
  home: '<path d="M2.7 7.4 8 2.8l5.3 4.6v5.3c0 .6-.5 1.1-1.1 1.1H3.8c-.6 0-1.1-.5-1.1-1.1V7.4z"/><path d="M6.2 13.8V9.4h3.6v4.4"/>',
  sliders: '<path d="M3 4.5h10M3 8h10M3 11.5h10"/><circle cx="6" cy="4.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="10" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="5" cy="11.5" r="1.1" fill="currentColor" stroke="none"/>',
  activity: '<path d="M2 8h2.4l1.4-3.4L8 12l1.6-4.2H14"/>',
  arrowRight: '<path d="M3 8h10M9 4l4 4-4 4"/>',
  external: '<path d="M8.5 2.7h4.8v4.8M13 3 7.6 8.4"/><path d="M11 9.4v3.1c0 .6-.5 1.1-1.1 1.1H3.8c-.6 0-1.1-.5-1.1-1.1V6.3c0-.6.5-1.1 1.1-1.1h3.1"/>',
  more: '<circle cx="3.4" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.6" cy="8" r="1.1" fill="currentColor" stroke="none"/>',
  compress:
    '<path d="M3 3h3.2v3.2M3 3l3.2 3.2"/><path d="M13 13H9.8V9.8M13 13l-3.2-3.2"/><path d="M3 13h3.2V9.8M3 13l3.2-3.2"/><path d="M13 3H9.8v3.2M13 3l-3.2 3.2"/>',
  dot: '<circle cx="8" cy="8" r="3" fill="currentColor" stroke="none"/>',
};

function svgIcon(name, size = 16) {
  const inner = ICONS[name] || ICONS.dot;
  const spin = name === 'spinner' ? ' dsh-spin' : '';
  return `<svg class="dsh-svg${spin}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (['value', 'checked', 'disabled', 'selected'].includes(key)) {
      node[key] = value;
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

function bindButton(node, handler) {
  node.addEventListener('click', (event) => {
    if (node.classList.contains('ds-button--disabled') || node.getAttribute('aria-disabled') === 'true') return;
    handler(event);
  });
  node.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (node.classList.contains('ds-button--disabled') || node.getAttribute('aria-disabled') === 'true') return;
    handler(event);
  });
}

function bindToggle(node, handler) {
  bindButton(node, handler);
}

function setDisabled(node, disabled) {
  node.classList.toggle('ds-button--disabled', !!disabled);
  node.setAttribute('aria-disabled', disabled ? 'true' : 'false');
}

function makeSection(title, ...children) {
  return h('section', { class: 'dsh-section' }, h('div', { class: 'dsh-section-title', text: title }), ...children);
}

function makeField(label, control, help = '') {
  return h(
    'label',
    { class: 'dsh-field' },
    h('span', { class: 'dsh-label', text: label }),
    control,
    help ? h('span', { class: 'dsh-help', text: help }) : null,
  );
}

function nativeButton({ label, primary = false, iconName, onClick, disabled = false, title = '', className = '' }) {
  const node = h('div', {
    class:
      (primary
        ? 'ds-button ds-button--primary ds-button--filled ds-button--capsule ds-button--m ds-button--icon-relative-m dsh-btn'
        : 'ds-button ds-button--outlinedNeutral ds-button--borderless ds-button--capsule ds-button--m ds-button--icon-relative-m dsh-btn dsh-btn--secondary') +
      (className ? ' ' + className : ''),
    role: 'button',
    tabindex: '0',
    title: title || null,
  });
  node.append(h('div', { class: 'ds-button__background' }));
  if (iconName) node.append(h('div', { class: 'ds-button__icon', html: svgIcon(iconName, 16) }));
  const content = h('span', { class: 'ds-button__content', text: label });
  node.append(content);
  if (onClick) bindButton(node, onClick);
  if (disabled) setDisabled(node, true);
  return node;
}

function nativeIconButton({ iconName, title = '', onClick, className = '', size = 16 }) {
  const node = h('div', {
    class:
      'ds-button ds-button--iconLabelPrimary ds-button--icon ds-button--capsule ds-button--xs ds-button--icon-relative-m dsh-icon-btn' +
      (className ? ' ' + className : ''),
    role: 'button',
    tabindex: '0',
    title: title || null,
    'aria-label': title || null,
  });
  node.append(h('div', { class: 'ds-button__background' }));
  node.append(
    h('div', {
      class: 'ds-button__icon ds-button__icon--last-child',
      html: `<div class="ds-icon" style="font-size: inherit;">${svgIcon(iconName, size)}</div>`,
    }),
  );
  if (onClick) bindButton(node, onClick);
  return node;
}

function nativeInput({ type = 'text', value = '', placeholder = '', onInput, onChange, className = '', min, max, step }) {
  const input = h('input', {
    class: 'ds-input__input',
    type,
    value: value ?? '',
    placeholder,
    autocomplete: 'off',
    spellcheck: 'false',
  });
  if (min !== undefined) input.setAttribute('min', String(min));
  if (max !== undefined) input.setAttribute('max', String(max));
  if (step !== undefined) input.setAttribute('step', String(step));
  if (onInput) input.addEventListener('input', () => onInput(input.value));
  if (onChange) input.addEventListener('change', () => onChange(input.value));
  const wrap = h(
    'div',
    {
      class:
        'ds-input ds-input--none ds-input--bordered ds-input--m ds-input--roundRect ds-input--transition dsh-input' +
        (className ? ' ' + className : ''),
    },
    input,
  );
  return { wrap, input };
}

function nativeTextarea({ value = '', placeholder = '', onInput, rows = 4 }) {
  const textarea = h('textarea', {
    class: 'dsh-code-editor dsh-command-list',
    spellcheck: 'false',
    placeholder,
    rows,
  });
  textarea.value = value;
  if (onInput) textarea.addEventListener('input', () => onInput(textarea.value));
  return textarea;
}

function nativeSelect({ value = '', options = [], onChange }) {
  const select = h('select', { class: 'ds-input__input dsh-select' });
  for (const option of options) {
    select.append(h('option', { value: option.value, selected: option.value === value }, option.label));
  }
  if (onChange) select.addEventListener('change', () => onChange(select.value));
  const wrap = h(
    'div',
    { class: 'ds-input ds-input--none ds-input--bordered ds-input--m ds-input--roundRect ds-input--transition dsh-input' },
    select,
  );
  return { wrap, select };
}

function createModalShell(title, dialogClass = '') {
  const wrapper = h('div', { class: 'ds-theme ds-modal-wrapper dsh-modal-wrapper dsh-scope', 'data-dsh-ui': '1' });
  const modal = h('div', { class: 'ds-modal', 'aria-modal': 'true' });
  const lock = h('div', { class: 'ds-modal-focus-lock' });
  const content = h('div', {
    class: 'ds-modal-content ds-elevated dsh-panel-shell ' + dialogClass,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title,
    tabindex: '-1',
  });
  const header = h('div', { class: 'ds-modal-content__header-wrapper dsh-panel-header' });
  const titleEl = h('div', { class: 'ds-modal-content__title', text: title });
  const closeButton = nativeIconButton({
    iconName: 'close',
    title: '关闭',
    className: 'ds-modal-content__close',
  });
  header.append(titleEl, closeButton);
  const main = h('div', { class: 'ds-modal-content__main dsh-panel-main' });
  content.append(header, main);
  lock.append(content);
  modal.append(lock);
  wrapper.append(modal);
  return { wrapper, modal, content, header, titleEl, closeButton, main };
}

function statusLabel(state) {
  if (!state?.running) return '未连接';
  if (state.paused) return '已暂停';
  if (state.phase === 'running') return '执行工具中';
  if (state.phase === 'cooling') return '冷却中';
  if (state.phase === 'waiting') return '等待确认';
  if (state.phase === 'thinking') return '等待 DeepSeek 回复';
  if (state.phase === 'returning') return '准备回传结果';
  if (state.phase === 'error') return '需要处理';
  return '已连接';
}

function connectionDotState(connection) {
  if (connection?.ok === true) return connection.missing?.length ? 'warn' : 'ok';
  if (connection?.ok === false) return 'error';
  return 'idle';
}

function switchControl({ checked = false, label = '', onChange } = {}) {
  const button = h('button', {
    class: 'dsh-switch' + (checked ? ' dsh-switch--on' : ''),
    type: 'button',
    role: 'switch',
    'aria-checked': checked ? 'true' : 'false',
    'aria-label': label || null,
  });
  button.append(h('span', { class: 'dsh-switch-thumb' }));
  button.addEventListener('click', () => {
    const next = button.getAttribute('aria-checked') !== 'true';
    button.setAttribute('aria-checked', next ? 'true' : 'false');
    button.classList.toggle('dsh-switch--on', next);
    onChange?.(next);
  });
  return button;
}

function segmentedControl({ value, options = [], onChange, ariaLabel = '' } = {}) {
  const wrap = h('div', {
    class: 'dsh-segmented',
    role: 'radiogroup',
    'aria-label': ariaLabel || null,
  });
  for (const option of options) {
    const button = h('button', {
      class: 'dsh-segment' + (option.value === value ? ' dsh-segment--active' : ''),
      type: 'button',
      role: 'radio',
      'aria-checked': option.value === value ? 'true' : 'false',
      title: option.description || null,
      text: option.label,
    });
    button.dataset.value = option.value;
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-checked') === 'true') return;
      for (const segment of wrap.querySelectorAll('.dsh-segment')) {
        const active = segment === button;
        segment.classList.toggle('dsh-segment--active', active);
        segment.setAttribute('aria-checked', active ? 'true' : 'false');
      }
      onChange?.(option.value);
    });
    wrap.append(button);
  }
  return wrap;
}

function tabButton({ label, active = false, onClick } = {}) {
  const button = h('button', {
    class: 'dsh-tab' + (active ? ' dsh-tab--active' : ''),
    type: 'button',
    role: 'tab',
    'aria-selected': active ? 'true' : 'false',
    text: label,
  });
  button.addEventListener('click', () => {
    if (!active) onClick?.();
  });
  return button;
}

export class UI {
  constructor({ host, store, actions }) {
    this.host = host;
    this.store = store;
    this.actions = actions;
    this.state = null;
    this.chip = null;
    this.interjectBtn = null;
    this.menuButton = null;
    this.menuEl = null;
    this.menuCloseHandler = null;
    this.statusBar = null;
    this.statusIconEl = null;
    this.statusTextEl = null;
    this.statusExtraEl = null;
    this.statusProgressTrack = null;
    this.statusProgressBar = null;
    this.statusSignature = '';
    this.settingsPane = null;
    this.settingsModal = null;
    this.settingsContent = null;
    this.settingsTabsEl = null;
    this.settingsBodyEl = null;
    this.settingsVisible = false;
    this.settingsTab = ['connection', 'runtime', 'plugins', 'logs'].includes(this.store.settings.activeTab)
      ? this.store.settings.activeTab
      : 'connection';
    this.activeTab = this.settingsTab;
    this.panel = null;
    this.panelEntry = null;
    this.navEl = null;
    this.tabEl = null;
    this.optionsEntry = null;
    this.optionsBody = null;
    this.optionsTabsEl = null;
    this.optionsTab = 'connection';
    this.pluginsEntry = null;
    this.pluginsBody = null;
    this.keyButton = null;
    this.compressButton = null;
    this.pluginSlotComposer = null;
    this.pluginSlotChip = null;
    this.pluginSlotStatus = null;
    this.pluginSlotOverlay = null;
    this.keyPopover = null;
    this.keyCloseHandler = null;
    this.keyStatusEl = null;
    this.keyStatusDotEl = null;
    this.statusActionsEl = null;
    this.statusPauseButton = null;
    this.statusDisconnectButton = null;
    this.statusLogsWrap = null;
    this.statusLogsInner = null;
    this.statusLogsEl = null;
    this.statusLogsSignature = '';
    this.statusLogsScheduled = false;
    this.logsRevision = 0;
    this.compactData = new WeakMap();
    this.artifactsByTurn = new Map();
    this.nativeSettingsCleaned = false;
    this.pluginData = null;
    this.pluginLoading = false;
    this.pluginEditor = null;
    this.pluginBusy = false;
    this.cardsByTurn = new Map();
    this.cardById = new Map();
    this.logs = [];
    this.updateInfo = null;
    this.updateChecking = false;
    this.updateBusy = false;
    this.updateMessage = '';
    this.updateError = '';
    this.logEl = null;
    this.progressEl = null;
    this.progress = null;
    this.toastRoot = null;
    this.overlays = [];
    this.lastProgress = null;
    this.observer = new MutationObserver(() => this.ensureMounted());
    this.tick = null;
    this.pluginUi = new PluginUi({ ui: this, actions: this.actions, host: this.host });
  }

  start() {
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.ensureMounted();
    setInterval(() => this.ensureMounted(), 1200);
  }

  ensureMounted() {
    if (this.tick) return;
    this.tick = requestAnimationFrame(() => {
      this.tick = null;
      this.ensureChip();
      this.ensureMenuButton();
      this.ensureKeyButton();
      this.ensureCompressButton();
      this.ensurePluginSlot('composer');
      this.cleanupNativeSettings();
      this.ensureStatusBar();
      this.ensurePluginSlot('chip');
      this.ensurePluginSlot('status');
      this.ensurePluginSlot('overlay');
      this.ensureCards();
      this.ensureArtifactCards();
      this.markSpecialMessages();
    });
  }

  cleanupNativeSettings() {
    if (this.nativeSettingsCleaned) return;
    this.nativeSettingsCleaned = true;
    for (const node of document.querySelectorAll('.dsh-native-settings-entry, .dsh-settings-pane')) {
      node.remove();
    }
    for (const node of document.querySelectorAll('.dsh-native-nav-pane-open')) {
      node.classList.remove('dsh-native-nav-pane-open');
    }
  }

  ensureChip() {
    const group = this.host.getModeGroup();
    if (!group) return;
    if (!this.chip) {
      this.chip = this.host.cloneToggle({
        label: '本地互联',
        iconSvg: svgIcon('terminal', 14),
        title: '本地互联',
      });
      this.chip.setAttribute('aria-label', '切换本地互联模式');
      bindToggle(this.chip, () => this.handleChipClick());
    }
    if (this.chip.parentElement !== group) {
      const toggles = this.host.getModeToggles();
      const last = toggles[toggles.length - 1];
      if (last) last.insertAdjacentElement('afterend', this.chip);
      else group.append(this.chip);
    }
    this.applyChipState();
  }

  handleChipClick() {
    if (this.state?.running) {
      this.openMenu();
      return;
    }
    this.actions.toggleArmed();
  }

  ensureMenuButton() {
    const send = this.host.getSendButton();
    if (!send) return;
    const row = this.host.getActionRow() || send.closest('.bf38813a');
    const slot = row ? [...row.children].find((child) => child === send || child.contains(send)) : null;
    if (!this.menuButton) {
      this.menuButton = this.host.cloneIconAction({
        iconSvg: svgIcon('more', 16),
        title: '本地互联菜单',
        ariaLabel: '打开本地互联菜单',
      });
      bindButton(this.menuButton, () => this.openMenu());
      this.menuButton.classList.add('dsh-scope', 'dsh-menu-button');
    }
    if (row && slot) {
      if (this.menuButton.parentElement !== row || this.menuButton.nextElementSibling !== slot) {
        row.insertBefore(this.menuButton, slot);
      }
    } else if (this.menuButton.parentElement !== send.parentElement) {
      send.parentElement.insertBefore(this.menuButton, send);
    }
  }

  ensureKeyButton() {
    const send = this.host.getSendButton();
    if (!send) return;
    if (!this.keyButton) {
      this.keyButton = this.host.cloneIconAction({
        iconSvg: svgIcon('key', 16),
        title: '连接 Key',
        ariaLabel: '打开连接 Key 设置',
      });
      bindButton(this.keyButton, () => this.openKeyPopover());
      this.keyButton.classList.add('dsh-scope', 'dsh-key-button');
    }
    const anchor = this.menuButton?.parentElement ? this.menuButton : send;
    const parent = anchor.parentElement;
    if (!parent) return;
    if (this.keyButton.parentElement !== parent || this.keyButton.nextElementSibling !== anchor) {
      parent.insertBefore(this.keyButton, anchor);
    }
  }

  ensureCompressButton() {
    const send = this.host.getSendButton();
    if (!send) return;
    if (!this.compressButton) {
      this.compressButton = this.host.cloneIconAction({
        iconSvg: svgIcon('compress', 16),
        title: '压缩上下文并转移',
        ariaLabel: '压缩上下文并转移',
      });
      bindButton(this.compressButton, () => this.actions.compressContext());
      this.compressButton.classList.add('dsh-scope', 'dsh-compress-button');
    }
    const anchor = this.menuButton?.parentElement ? this.menuButton : send;
    const parent = anchor.parentElement;
    if (!parent) return;
    if (this.compressButton.parentElement !== parent || this.compressButton.nextElementSibling !== anchor) {
      parent.insertBefore(this.compressButton, anchor);
    }
  }

  ensurePluginSlot(name) {
    if (!['composer', 'chip', 'status', 'overlay'].includes(name)) return null;
    if (name === 'composer') {
      const send = this.host.getSendButton();
      if (!send) return null;
      const row = this.host.getActionRow() || send.closest('.bf38813a');
      if (!row) return null;
      if (!this.pluginSlotComposer) {
        this.pluginSlotComposer = h('div', {
          class: 'dsh-plugin-slot dsh-scope',
          'data-dsh-slot': 'composer',
          'data-dsh-ui': '1',
        });
      }
      if (this.pluginSlotComposer.parentElement !== row) {
        const anchor =
          [this.keyButton, this.compressButton, this.menuButton].find(
            (button) => button?.parentElement === row,
          ) || send;
        row.insertBefore(this.pluginSlotComposer, anchor);
      }
      this.pluginUi?.attachSlot('composer', this.pluginSlotComposer);
      return this.pluginSlotComposer;
    }
    if (name === 'chip') {
      const group = this.host.getModeGroup();
      if (!group || !this.chip) return null;
      if (!this.pluginSlotChip) {
        this.pluginSlotChip = h('div', {
          class: 'dsh-plugin-slot dsh-scope',
          'data-dsh-slot': 'chip',
          'data-dsh-ui': '1',
        });
      }
      if (this.pluginSlotChip.parentElement !== group || this.pluginSlotChip.previousElementSibling !== this.chip) {
        this.chip.insertAdjacentElement('afterend', this.pluginSlotChip);
      }
      this.pluginUi?.attachSlot('chip', this.pluginSlotChip);
      return this.pluginSlotChip;
    }
    if (name === 'status') {
      if (!this.statusBar) this.ensureStatusBar();
      if (!this.statusActionsEl) return null;
      if (!this.pluginSlotStatus) {
        this.pluginSlotStatus = h('div', {
          class: 'dsh-plugin-slot dsh-scope',
          'data-dsh-slot': 'status',
          'data-dsh-ui': '1',
        });
      }
      if (this.pluginSlotStatus.parentElement !== this.statusActionsEl) {
        this.statusActionsEl.append(this.pluginSlotStatus);
      }
      this.pluginUi?.attachSlot('status', this.pluginSlotStatus);
      return this.pluginSlotStatus;
    }
    if (name === 'overlay') {
      if (!this.pluginSlotOverlay || !this.pluginSlotOverlay.isConnected) {
        this.pluginSlotOverlay = h('div', {
          class: 'dsh-plugin-slot dsh-scope',
          'data-dsh-slot': 'overlay',
          'data-dsh-ui': '1',
        });
        document.body.append(this.pluginSlotOverlay);
      }
      this.pluginUi?.attachSlot('overlay', this.pluginSlotOverlay);
      return this.pluginSlotOverlay;
    }
    return null;
  }

  connectionText() {
    const state = this.state || {};
    const connection = state.connectionState || {};
    if (connection.ok === true) return connection.message || '连接正常';
    if (connection.ok === false) return connection.message || '连接失败';
    return this.store.token ? 'Key 已保存，尚未测试连接' : '尚未填写桥接 Key';
  }

  closeKeyPopover() {
    if (this.keyCloseHandler) {
      document.removeEventListener('mousedown', this.keyCloseHandler, true);
      document.removeEventListener('keydown', this.keyCloseHandler, true);
      this.keyCloseHandler = null;
    }
    this.keyPopover?.remove();
    this.keyPopover = null;
    this.keyStatusEl = null;
    this.keyStatusDotEl = null;
  }

  openKeyPopover() {
    if (this.keyPopover) {
      this.closeKeyPopover();
      return;
    }
    this.closeMenu();
    const input = nativeInput({
      type: 'password',
      value: this.store.token || '',
      placeholder: '启动本地桥接时打印的 Key',
      onInput: (value) => this.actions.setToken(value),
    });
    this.keyStatusDotEl = h('span', {
      class: 'dsh-connection-dot',
      'data-state': connectionDotState(this.state?.connectionState),
    });
    this.keyStatusEl = h('span', { class: 'dsh-key-status-text', text: this.connectionText() });
    const closeButton = h('button', {
      class: 'dsh-key-close',
      type: 'button',
      title: '关闭',
      'aria-label': '关闭',
      html: svgIcon('close', 14),
    });
    closeButton.addEventListener('click', () => this.closeKeyPopover());
    const testButton = nativeButton({
      label: '测试连接',
      iconName: 'refresh',
      onClick: async () => {
        if (this.keyStatusEl) this.keyStatusEl.textContent = '正在测试连接…';
        await this.actions.testConnection();
        this.refreshKeyPopover();
      },
    });
    const optionsButton = nativeButton({
      label: '连接设置',
      iconName: 'sliders',
      onClick: () => {
        this.closeKeyPopover();
        this.openOptions('connection');
      },
    });
    const popover = h(
      'div',
      {
        class: 'dsh-key-popover dsh-scope',
        'data-dsh-ui': '1',
        role: 'dialog',
        'aria-label': '连接 Key',
      },
      h(
        'div',
        { class: 'dsh-key-popover-head' },
        h('span', { class: 'dsh-key-popover-title', html: svgIcon('key', 14) + '<span>连接 Key</span>' }),
        closeButton,
      ),
      h('div', { class: 'dsh-key-status' }, this.keyStatusDotEl, this.keyStatusEl),
      makeField('桥接 Key', input.wrap, 'Key 是全局设置，不会写入任务文件，也不会进入插件上下文。'),
      h('div', { class: 'dsh-key-actions' }, testButton, optionsButton),
    );
    popover.style.visibility = 'hidden';
    document.body.append(popover);
    const rect = this.keyButton?.getBoundingClientRect?.() || { left: 200, top: 600, bottom: 640, right: 240 };
    const pop = popover.getBoundingClientRect();
    let left = rect.right - pop.width;
    if (left < 8) left = 8;
    if (left + pop.width > window.innerWidth - 8) left = window.innerWidth - pop.width - 8;
    let top = rect.top - pop.height - 10;
    if (top < 8) top = rect.bottom + 10;
    popover.style.left = `${Math.max(8, left)}px`;
    popover.style.top = `${Math.max(8, top)}px`;
    popover.style.visibility = 'visible';
    this.keyPopover = popover;
    this.keyCloseHandler = (event) => {
      if (event.type === 'keydown') {
        if (event.key === 'Escape') this.closeKeyPopover();
        return;
      }
      if (event.target === popover || popover.contains(event.target)) return;
      if (this.keyButton && (event.target === this.keyButton || this.keyButton.contains(event.target))) return;
      this.closeKeyPopover();
    };
    document.addEventListener('mousedown', this.keyCloseHandler, true);
    document.addEventListener('keydown', this.keyCloseHandler, true);
    input.input.focus({ preventScroll: true });
  }

  refreshKeyPopover() {
    if (!this.keyPopover) return;
    if (this.keyStatusEl) this.keyStatusEl.textContent = this.connectionText();
    if (this.keyStatusDotEl) {
      this.keyStatusDotEl.dataset.state = connectionDotState(this.state?.connectionState);
    }
  }

  ensureStatusBar() {
    const box = this.composerBox();
    if (!box) {
      this.statusBar?.classList.add('dsh-hidden');
      return;
    }
    if (!this.statusBar) {
      this.statusIconEl = h('span', { class: 'dsh-status-icon' });
      this.statusTextEl = h('span', { class: 'dsh-status-text' });
      this.statusExtraEl = h('span', { class: 'dsh-status-extra' });
      this.statusPauseButton = h('button', {
        class: 'dsh-status-btn dsh-status-btn--pause dsh-hidden',
        type: 'button',
        title: '暂停执行',
      });
      this.statusPauseButton.addEventListener('click', () => this.actions.togglePause());
      this.statusDisconnectButton = h('button', {
        class: 'dsh-status-btn dsh-status-btn--disconnect dsh-hidden',
        type: 'button',
        title: '断开连接',
      });
      this.statusDisconnectButton.addEventListener('click', () => {
        if (this.state?.running) this.actions.disconnect();
        else if (this.state?.armed) this.actions.setArmed(false);
      });
      this.statusActionsEl = h(
        'div',
        { class: 'dsh-status-actions' },
        this.statusPauseButton,
        this.statusDisconnectButton,
      );
      this.statusProgressBar = h('div', { class: 'dsh-progress-bar' });
      this.statusProgressTrack = h(
        'div',
        { class: 'dsh-progress-track dsh-hidden' },
        this.statusProgressBar,
      );
      this.statusLogsInner = h('div', { class: 'dsh-status-logs-inner' });
      this.statusLogsWrap = h('div', { class: 'dsh-status-logs-wrap' }, this.statusLogsInner);
      this.statusBar = h(
        'div',
        {
          class: 'dsh-status-bar dsh-scope dsh-hidden',
          'data-dsh-ui': '1',
          'aria-live': 'polite',
        },
        h(
          'div',
          { class: 'dsh-status-row' },
          this.statusIconEl,
          this.statusTextEl,
          this.statusExtraEl,
          this.statusActionsEl,
        ),
        this.statusProgressTrack,
        this.statusLogsWrap,
      );
      this.statusSignature = '';
      this.statusLogsSignature = '';
    }
    const parent = box.parentElement;
    if (!parent) return;
    if (this.statusBar.parentElement !== parent || this.statusBar.nextElementSibling !== box) {
      parent.insertBefore(this.statusBar, box);
    }
    this.updateStatusBar();
  }

  composerBox() {
    const base = this.host.getComposerContainer();
    if (!base) return null;
    let node = base;
    for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
      try {
        if (parseFloat(getComputedStyle(node).borderTopLeftRadius) > 4) return node;
      } catch {}
    }
    return base;
  }

  updateStatusBar() {
    if (!this.statusBar) return;
    const state = this.state;
    const progress = this.progress;
    const running = !!state?.running;
    const armed = !!state?.armed;
    let visible = false;
    let mode = 'idle';
    let icon = 'dot';
    let text = '';
    let extra = '';
    let showProgress = false;
    let pauseVisible = false;
    let pauseLabel = '';
    let pauseIcon = 'pause';
    let disconnectVisible = false;
    let disconnectLabel = '';
    if (running) {
      visible = true;
      if (state.paused) {
        mode = 'paused';
        icon = 'pause';
        text = '已暂停';
        extra = '点击右侧按钮继续';
      } else if (progress) {
        mode = progress.kind === 'cooldown' ? 'cooling' : 'busy';
        icon = progress.kind === 'cooldown' ? 'clock' : 'spinner';
        text = progress.label || '执行中';
        if (progress.kind === 'cooldown') {
          const remaining = Math.max(0, Math.ceil(Number(progress.total || 0) - Number(progress.done || 0)));
          extra = `剩余 ${remaining} 秒`;
        } else {
          extra = progress.total ? `${Number(progress.done) || 0}/${progress.total}` : '';
        }
        showProgress = !!progress.total;
      } else if (state.phase === 'thinking') {
        mode = 'busy';
        icon = 'spinner';
        text = '等待 DeepSeek 回复…';
      } else if (state.phase === 'returning') {
        mode = 'busy';
        icon = 'spinner';
        text = '准备回传工具结果…';
      } else if (state.phase === 'running') {
        mode = 'busy';
        icon = 'spinner';
        text = '正在执行工具…';
      } else if (state.phase === 'cooling') {
        mode = 'cooling';
        icon = 'clock';
        text = '防封控冷却中…';
      } else if (state.phase === 'waiting') {
        mode = 'waiting';
        icon = 'info';
        text = '等待你确认工具操作';
      } else if (state.phase === 'error') {
        mode = 'error';
        icon = 'warning';
        text = '等待重试…';
      } else {
        mode = 'idle';
        icon = 'dot';
        text = '本地互联运行中';
        extra = '等待下一步';
      }
    } else if (armed) {
      visible = true;
      mode = 'armed';
      icon = 'terminal';
      text = '本地互联已启用';
      extra = '在原输入框发送任务';
    } else if (progress) {
      visible = true;
      mode = 'busy';
      icon = 'spinner';
      text = progress.label || '执行中';
      extra = progress.total ? `${Number(progress.done) || 0}/${progress.total}` : '';
      showProgress = !!progress.total;
    }
    pauseVisible = running;
    pauseLabel = state?.paused ? '继续' : '暂停';
    pauseIcon = state?.paused ? 'play' : 'pause';
    disconnectVisible = running || armed;
    disconnectLabel = running ? '断开' : '关闭';
    const total = Number(progress?.total) || 0;
    const percent = showProgress && total > 0 ? Math.max(0, Math.min(100, Math.round(((Number(progress.done) || 0) / total) * 100))) : 0;
    const signature = [
      visible,
      mode,
      icon,
      text,
      extra,
      showProgress,
      percent,
      pauseVisible,
      pauseLabel,
      disconnectVisible,
      disconnectLabel,
    ].join('|');
    if (signature === this.statusSignature) return;
    this.statusSignature = signature;
    this.statusBar.classList.toggle('dsh-hidden', !visible);
    if (!visible) return;
    this.statusBar.dataset.state = mode;
    this.statusIconEl.innerHTML = svgIcon(icon, 14);
    this.statusTextEl.textContent = text;
    this.statusExtraEl.textContent = extra;
    this.statusExtraEl.classList.toggle('dsh-hidden', !extra);
    this.statusProgressTrack.classList.toggle('dsh-hidden', !showProgress);
    if (showProgress) this.statusProgressBar.style.width = `${percent}%`;
    this.statusPauseButton.classList.toggle('dsh-hidden', !pauseVisible);
    this.statusPauseButton.innerHTML = `${svgIcon(pauseIcon, 14)}<span>${pauseLabel}</span>`;
    this.statusPauseButton.title = pauseLabel === '继续' ? '继续执行' : '暂停执行';
    this.statusDisconnectButton.classList.toggle('dsh-hidden', !disconnectVisible);
    this.statusDisconnectButton.innerHTML = `${svgIcon('power', 14)}<span>${disconnectLabel}</span>`;
    this.statusDisconnectButton.title = running ? '断开连接' : '关闭本地互联';
    this.refreshStatusLogs();
  }

  refreshStatusLogs() {
    if (!this.statusLogsInner) return;
    const state = this.state || {};
    const plan = Array.isArray(state.plan) ? state.plan : [];
    const planSignature = plan
      .map((step) => `${step?.status || 'pending'}:${step?.text || ''}`)
      .join('|');
    const signature = `${this.logsRevision}|${state.planNote || ''}|${Number(state.usage?.toolCalls) || 0}|${planSignature}`;
    if (signature === this.statusLogsSignature && this.statusLogsEl?.isConnected) return;
    this.statusLogsSignature = signature;
    const stickToBottom =
      !this.statusLogsEl ||
      this.statusLogsEl.scrollTop + this.statusLogsEl.clientHeight >= this.statusLogsEl.scrollHeight - 24;
    const content = [];
    if (plan.length) {
      const done = plan.filter((step) => step.status === 'done').length;
      const planHead = h(
        'div',
        { class: 'dsh-status-plan-head' },
        h('span', { class: 'dsh-section-title', text: state.planNote || '任务计划' }),
        h('span', { class: 'dsh-help', text: `${done}/${plan.length} · 工具 ${state.usage?.toolCalls || 0} 次` }),
      );
      const planList = h('div', { class: 'dsh-plan-list' });
      for (const step of plan) {
        const status = step.status || 'pending';
        const icon = status === 'done' ? 'check' : status === 'active' ? 'spinner' : status === 'blocked' ? 'warning' : 'dot';
        planList.append(
          h(
            'div',
            { class: 'dsh-plan-step dsh-plan-step--' + status },
            h('span', { class: 'dsh-plan-icon', html: svgIcon(icon, 14) }),
            h('span', { class: 'dsh-plan-text', text: step.text }),
          ),
        );
      }
      content.push(h('div', { class: 'dsh-status-plan dsh-scroll' }, planHead, planList));
    }
    const copyButton = h('button', {
      class: 'dsh-status-log-copy',
      type: 'button',
      title: '复制日志',
      html: svgIcon('copy', 13),
    });
    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.logs.map((entry) => `${entry.time} ${entry.text}`).join('\n'));
        this.toast('日志已复制', 'success');
      } catch {
        this.toast('复制失败，浏览器拒绝了剪贴板访问', 'error');
      }
    });
    const logHead = h(
      'div',
      { class: 'dsh-status-log-head' },
      h('span', { class: 'dsh-section-title', text: '运行日志' }),
      copyButton,
    );
    this.statusLogsEl = h('div', { class: 'dsh-status-logs-list dsh-scroll' });
    for (const entry of this.logs.slice(-200)) this.statusLogsEl.append(this.logRow(entry));
    if (!this.statusLogsEl.childElementCount) {
      this.statusLogsEl.append(h('div', { class: 'dsh-empty dsh-empty-small', text: '暂无日志。' }));
    }
    content.push(logHead, this.statusLogsEl);
    this.statusLogsInner.replaceChildren(...content);
    if (stickToBottom) this.statusLogsEl.scrollTop = this.statusLogsEl.scrollHeight;
  }

  ensureNativeSettingsEntry() {
    const title = [...document.querySelectorAll('.ds-modal-content__title')].find(
      (node) => (node.textContent || '').trim() === '系统设置',
    );
    if (!title || !title.isConnected) {
      if (this.settingsModal && !this.settingsModal.isConnected) {
        this.settingsModal = null;
        this.settingsContent = null;
        this.settingsPane = null;
        this.settingsVisible = false;
      }
      return;
    }
    const modal = title.closest('.ds-modal-content');
    if (!modal || modal.classList.contains('dsh-panel-shell')) return;
    const existing = modal.querySelector('.dsh-native-settings-entry');
    if (existing) {
      this.hookNativeSettingsNav(existing.parentElement);
      return;
    }
    const buttons = [...modal.querySelectorAll('[role="button"]')].filter((node) =>
      node.querySelector('.ds-button__content'),
    );
    const template = buttons[1] || buttons[0];
    if (!template) return;
    const nav = template.parentElement;
    if (!nav) return;
    const item = template.cloneNode(true);
    item.classList.add('dsh-native-settings-entry');
    const content = item.querySelector('.ds-button__content');
    if (content) content.textContent = '本地互联';
    const icon = item.querySelector('.ds-button__icon');
    if (icon) icon.innerHTML = svgIcon('terminal', 16);
    bindButton(item, () => {
      this.showSettingsPane(modal, this.settingsTab);
    });
    nav.append(item);
    this.hookNativeSettingsNav(nav);
    if (this.settingsVisible) this.showSettingsPane(modal, this.settingsTab);
  }

  hookNativeSettingsNav(nav) {
    if (!nav || nav.dataset.dshNavHooked === '1') return;
    nav.dataset.dshNavHooked = '1';
    nav.addEventListener(
      'click',
      (event) => {
        const button = event.target.closest('[role="button"]');
        if (!button || button.parentElement !== nav) return;
        if (button.classList.contains('dsh-native-settings-entry')) return;
        this.hideSettingsPane();
      },
      true,
    );
  }

  findNativeSettingsContent(modal) {
    const entry = modal.querySelector('.dsh-native-settings-entry');
    const nav = entry?.parentElement;
    if (!nav) return null;
    const navBox = nav.parentElement;
    const wrap = navBox?.parentElement;
    if (!wrap) return null;
    return [...wrap.children].find((child) => child !== navBox) || null;
  }

  showSettingsPane(modal, tab) {
    if (!modal || !modal.isConnected) return;
    const content = this.findNativeSettingsContent(modal);
    if (!content) return;
    if (!this.settingsPane) {
      this.settingsTabsEl = h('div', { class: 'dsh-settings-tabs' });
      this.settingsBodyEl = h('div', { class: 'dsh-settings-body' });
      this.settingsPane = h(
        'div',
        { class: 'dsh-settings-pane dsh-scope', 'data-dsh-ui': '1' },
        this.settingsTabsEl,
        this.settingsBodyEl,
      );
    }
    if (content.style.position === 'static') content.style.position = 'relative';
    if (this.settingsPane.parentElement !== content) content.append(this.settingsPane);
    this.settingsModal = modal;
    this.settingsContent = content;
    this.settingsVisible = true;
    this.settingsPane.classList.remove('dsh-hidden');
    const entry = modal.querySelector('.dsh-native-settings-entry');
    entry?.parentElement?.classList.add('dsh-native-nav-pane-open');
    entry?.classList.add('dsh-native-settings-entry--active');
    const valid = ['connection', 'runtime', 'plugins', 'logs'].includes(tab) ? tab : 'connection';
    this.settingsTab = valid;
    this.activeTab = valid;
    this.renderSettingsPane();
  }

  hideSettingsPane() {
    this.settingsVisible = false;
    this.settingsPane?.classList.add('dsh-hidden');
    const entry = this.settingsModal?.querySelector('.dsh-native-settings-entry');
    entry?.parentElement?.classList.remove('dsh-native-nav-pane-open');
    entry?.classList.remove('dsh-native-settings-entry--active');
  }

  ensureSettingsPaneAttached() {
    if (!this.settingsVisible) return;
    if (!this.settingsModal || !this.settingsModal.isConnected) {
      this.settingsVisible = false;
      this.settingsModal = null;
      this.settingsContent = null;
      this.settingsPane = null;
      return;
    }
    const content = this.findNativeSettingsContent(this.settingsModal);
    if (content && this.settingsPane && this.settingsPane.parentElement !== content) {
      content.append(this.settingsPane);
      this.settingsContent = content;
      this.settingsPane.classList.remove('dsh-hidden');
    }
  }

  async openNativeSettings(tab = 'connection') {
    this.openOptions(tab === 'runtime' ? 'runtime' : 'connection');
    return true;
  }

  applyChipState() {
    const state = this.state;
    if (this.chip) {
      const selected = !!state?.running || !!state?.armed;
      this.chip.classList.toggle('ds-toggle-button--selected', selected);
      this.chip.setAttribute('aria-pressed', selected ? 'true' : 'false');
      let mode = 'off';
      if (state?.armed && !state?.running) {
        mode = 'armed';
      } else if (state?.running) {
        if (state.paused) mode = 'paused';
        else if (['running', 'waiting', 'cooling', 'thinking', 'returning'].includes(state.phase)) mode = 'busy';
        else mode = 'idle';
      }
      this.chip.dataset.state = mode;
      const suffix = state?.running
        ? statusLabel(state)
        : state?.armed
          ? '已启用，发送任务即可开始'
          : state?.resumable
            ? '有可恢复任务'
            : '未连接';
      this.chip.title = `本地互联 · ${suffix}`;
    }
  }

  openMenu() {
    if (this.menuEl) {
      this.closeMenu();
      return;
    }
    const state = this.state || {};
    const menu = h('div', {
      class: 'ds-dropdown-menu ds-elevated dsh-menu dsh-scope',
      role: 'menu',
      'data-dsh-ui': '1',
    });
    const addItem = (label, iconName, onClick) => {
      const item = h(
        'div',
        {
          class: 'ds-dropdown-menu-option ds-dropdown-menu-option--none',
          role: 'menuitem',
          tabindex: '0',
        },
        h('div', { class: 'ds-dropdown-menu-option__icon', html: svgIcon(iconName, 16) }),
        h('div', { class: 'ds-dropdown-menu-option__label', text: label }),
      );
      bindButton(item, () => {
        this.closeMenu();
        onClick();
      });
      menu.append(item);
    };
    if (state.armed && !state.running) {
      addItem('关闭本地互联', 'power', () => this.actions.toggleArmed());
    } else if (!state.running) {
      addItem('启用本地互联', 'play', () => this.actions.toggleArmed());
    }
    if (state.resumable) {
      addItem('恢复上次任务', 'refresh', () => this.actions.resume());
    }
    if (!state.running) {
      addItem('选择工作区', 'folder', () => this.actions.pickWorkspace());
    }
    addItem('选项', 'sliders', () => this.openOptions('connection'));
    addItem('插件', 'plugin', () => this.openPluginsPage());
    const pluginMenuSlot = h('div', {
      class: 'dsh-plugin-slot dsh-scope',
      'data-dsh-slot': 'menu',
      'data-dsh-ui': '1',
    });
    menu.append(pluginMenuSlot);
    this.pluginUi?.attachSlot('menu', pluginMenuSlot);

    menu.style.position = 'fixed';
    menu.style.visibility = 'hidden';
    menu.style.zIndex = '1300';
    document.body.append(menu);
    const anchor = this.menuButton || this.chip;
    const anchorRect = anchor?.getBoundingClientRect?.() || { left: 40, top: window.innerHeight - 80, right: 80, bottom: window.innerHeight - 48 };
    const rect = menu.getBoundingClientRect();
    let left = anchorRect.right - rect.width;
    if (left < 8) left = 8;
    if (left + rect.width > window.innerWidth - 8) left = window.innerWidth - rect.width - 8;
    let top = anchorRect.top - rect.height - 8;
    if (top < 8) top = anchorRect.bottom + 8;
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, top)}px`;
    menu.style.visibility = 'visible';
    this.menuEl = menu;
    this.menuCloseHandler = (event) => {
      if (event.type === 'keydown') {
        if (event.key === 'Escape') this.closeMenu();
        return;
      }
      if (event.target === menu || menu.contains(event.target)) return;
      if (this.menuButton && (event.target === this.menuButton || this.menuButton.contains(event.target))) return;
      this.closeMenu();
    };
    document.addEventListener('mousedown', this.menuCloseHandler, true);
    document.addEventListener('keydown', this.menuCloseHandler, true);
  }

  closeMenu() {
    if (this.menuCloseHandler) {
      document.removeEventListener('mousedown', this.menuCloseHandler, true);
      document.removeEventListener('keydown', this.menuCloseHandler, true);
      this.menuCloseHandler = null;
    }
    this.menuEl?.remove();
    this.menuEl = null;
  }

  setSettingsTab(tab) {
    const valid = ['connection', 'runtime', 'plugins', 'logs'].includes(tab) ? tab : 'connection';
    this.settingsTab = valid;
    this.activeTab = valid;
    this.store.saveSettings({ activeTab: valid });
    if (this.settingsPane) this.renderSettingsPane();
  }

  renderSettingsPane() {
    if (!this.settingsTabsEl || !this.settingsBodyEl) return;
    this.settingsTabsEl.replaceChildren();
    const tabs = [
      ['connection', '连接', 'key'],
      ['runtime', '运行', 'sliders'],
      ['plugins', '插件', 'plugin'],
      ['logs', '日志', 'logs'],
    ];
    for (const [id, label, iconName] of tabs) {
      const tab = this.choiceToggle({
        label,
        iconName,
        selected: id === this.settingsTab,
        onClick: () => this.setSettingsTab(id),
      });
      tab.classList.add('dsh-settings-tab');
      this.settingsTabsEl.append(tab);
    }
    this.settingsBodyEl.replaceChildren();
    this.logEl = null;
    this.progressEl = null;
    if (this.settingsTab === 'connection') this.renderConnectionSettings(this.settingsBodyEl);
    else if (this.settingsTab === 'runtime') this.renderRuntime(this.settingsBodyEl);
    else if (this.settingsTab === 'plugins') this.renderPluginsTab(this.settingsBodyEl);
    else this.renderLogs(this.settingsBodyEl);
  }

  openOptions(tab = 'connection') {
    const valid = ['connection', 'runtime', 'update'].includes(tab) ? tab : 'connection';
    if (this.optionsEntry) {
      this.optionsTab = valid;
      this.renderOptionsPage();
      return;
    }
    this.closePluginsPage();
    this.closeKeyPopover();
    this.closeMenu();
    const shell = createModalShell('本地互联选项', 'dsh-options-page');
    this.optionsTabsEl = h('div', { class: 'dsh-tabs', role: 'tablist', 'aria-label': '本地互联选项' });
    this.optionsBody = h('div', { class: 'dsh-page-body dsh-scroll' });
    shell.main.append(this.optionsTabsEl, this.optionsBody);
    shell.closeButton.addEventListener('click', () => this.closeOverlay(this.optionsEntry));
    this.optionsTab = valid;
    this.optionsEntry = this.mountOverlay(shell.wrapper, {
      onClose: () => {
        this.optionsEntry = null;
        this.optionsTabsEl = null;
        this.optionsBody = null;
      },
      focusEl: shell.closeButton,
    });
    this.renderOptionsPage();
  }

  closeOptions() {
    if (this.optionsEntry) this.closeOverlay(this.optionsEntry);
  }

  renderOptionsPage() {
    if (!this.optionsBody || !this.optionsTabsEl) return;
    this.optionsTabsEl.replaceChildren(
      tabButton({
        label: '连接',
        active: this.optionsTab === 'connection',
        onClick: () => {
          this.optionsTab = 'connection';
          this.renderOptionsPage();
        },
      }),
      tabButton({
        label: '运行',
        active: this.optionsTab === 'runtime',
        onClick: () => {
          this.optionsTab = 'runtime';
          this.renderOptionsPage();
        },
      }),
      tabButton({
        label: '更新',
        active: this.optionsTab === 'update',
        onClick: () => {
          this.optionsTab = 'update';
          this.renderOptionsPage();
        },
      }),
    );
    this.optionsBody.replaceChildren();
    if (this.optionsTab === 'update') this.renderUpdateSettings(this.optionsBody);
    else if (this.optionsTab === 'runtime') this.renderRuntime(this.optionsBody);
    else this.renderConnectionSettings(this.optionsBody);
    const pluginSlot = h('div', {
      class: 'dsh-plugin-slot dsh-scope',
      'data-dsh-slot': 'options',
      'data-dsh-ui': '1',
    });
    this.optionsBody.append(pluginSlot);
    this.pluginUi?.attachSlot('options', pluginSlot);
    if (this.optionsTab === 'update') this.maybeAutoUpdateCheck();
  }

  getUpdateApi() {
    return window.__DSH_WEBTOHARNESS_UPDATE__ || globalThis.__DSH_WEBTOHARNESS_UPDATE__ || null;
  }

  maybeAutoUpdateCheck() {
    if (this.updateChecking || this.updateInfo || this.updateError) return;
    if (!this.getUpdateApi()) return;
    this.runUpdateCheck();
  }

  async runUpdateCheck() {
    if (this.updateChecking) return;
    const api = this.getUpdateApi();
    if (!api) {
      this.updateError = '未检测到引导脚本';
      if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
      return;
    }
    this.updateChecking = true;
    this.updateError = '';
    this.updateMessage = '正在检查更新…';
    if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    try {
      this.updateInfo = await api.check();
      this.updateMessage = '检查完成';
    } catch (error) {
      this.updateError = error?.message || String(error);
      this.updateMessage = '';
    } finally {
      this.updateChecking = false;
      if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    }
  }

  async cacheClientForUpdate() {
    if (this.updateBusy) return;
    const api = this.getUpdateApi();
    if (!api || !this.updateInfo) return;
    this.updateBusy = true;
    this.updateError = '';
    this.updateMessage = '正在缓存新版本…';
    if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    try {
      const result = await api.cacheClientUpdate(this.updateInfo.manifest);
      const version = result?.version || this.updateInfo.latestClientVersion;
      this.updateInfo.cachedClientVersion = version;
      this.updateMessage = `已缓存 v${version}，刷新页面后生效`;
    } catch (error) {
      this.updateError = error?.message || String(error);
      this.updateMessage = '';
    } finally {
      this.updateBusy = false;
      if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    }
  }

  async downloadServerForUpdate() {
    if (this.updateBusy) return;
    const api = this.getUpdateApi();
    if (!api) return;
    this.updateBusy = true;
    this.updateError = '';
    this.updateMessage = '请选择 server.js 的保存位置…';
    if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    try {
      const result = await api.downloadServer(this.updateInfo?.manifest);
      if (result?.cancelled) this.updateMessage = '已取消下载';
      else if (result?.saved) this.updateMessage = 'server.js 已保存，请替换本地文件并重启桥接';
      else if (result?.error) this.updateError = result.error;
      else this.updateMessage = '';
    } catch (error) {
      this.updateError = error?.message || String(error);
      this.updateMessage = '';
    } finally {
      this.updateBusy = false;
      if (this.optionsEntry && this.optionsTab === 'update') this.renderOptionsPage();
    }
  }

  renderUpdateSettings(root) {
    const api = this.getUpdateApi();
    const info = this.updateInfo;
    const row = (label, value) =>
      h(
        'div',
        { class: 'dsh-update-row' },
        h('span', { class: 'dsh-label', text: label }),
        h('span', { class: 'dsh-help', text: value }),
      );
    const rows = h(
      'div',
      { class: 'dsh-update-rows' },
      row('当前用户端脚本', `v${CLIENT_VERSION}`),
      row('已缓存用户端脚本', info?.cachedClientVersion ? `v${info.cachedClientVersion}` : '无'),
      row('最新用户端脚本', info?.latestClientVersion ? `v${info.latestClientVersion}` : '未检查'),
      row('本地服务端', info?.localServerVersion ? `v${info.localServerVersion}` : '未检测到运行中的桥接'),
      row('最新服务端', info?.latestServerVersion ? `v${info.latestServerVersion}` : '未检查'),
    );

    const latestClient = info?.latestClientVersion || '';
    const cachedClient = info?.cachedClientVersion || '';
    const localServer = info?.localServerVersion || '';
    const latestServer = info?.latestServerVersion || '';
    const clientOutdated = !!latestClient && compareVersionStrings(CLIENT_VERSION, latestClient) < 0;
    const cacheReady = !!latestClient && compareVersionStrings(cachedClient, latestClient) >= 0;
    const serverOutdated =
      !!localServer && !!latestServer && compareVersionStrings(localServer, latestServer) < 0;

    const actions = h('div', { class: 'dsh-update-actions' });
    actions.append(
      nativeButton({
        label: '检查更新',
        iconName: 'refresh',
        disabled: this.updateChecking || this.updateBusy,
        onClick: () => this.runUpdateCheck(),
      }),
    );
    if (clientOutdated) {
      if (cacheReady) {
        actions.append(
          nativeButton({
            label: '刷新页面',
            iconName: 'refresh',
            primary: true,
            disabled: this.updateBusy,
            onClick: () => location.reload(),
          }),
        );
      } else {
        actions.append(
          nativeButton({
            label: '缓存新用户端脚本',
            iconName: 'arrowRight',
            primary: true,
            disabled: this.updateBusy || this.updateChecking,
            onClick: () => this.cacheClientForUpdate(),
          }),
        );
      }
    }
    if (serverOutdated) {
      actions.append(
        nativeButton({
          label: '下载 server.js',
          iconName: 'arrowRight',
          primary: true,
          disabled: this.updateBusy || this.updateChecking,
          onClick: () => this.downloadServerForUpdate(),
        }),
      );
    }

    const statusText = !api
      ? '未检测到引导脚本。请安装 deepseek-webtoharness-bootstrap.user.js 后使用自动更新和缓存。'
      : this.updateChecking
        ? '正在检查更新…'
        : this.updateError
          ? `检查失败：${this.updateError}`
          : this.updateMessage ||
            (info && !clientOutdated && !serverOutdated
              ? '当前已是最新版本。'
              : '点击“检查更新”读取 GitHub 版本清单和本地桥接版本。');
    const status = h('div', { class: 'dsh-help dsh-update-status', text: statusText });

    root.append(
      makeSection(
        '版本与更新',
        rows,
        status,
        api ? actions : null,
        !api
          ? h('a', {
              class: 'dsh-help dsh-update-link',
              href: 'https://raw.githubusercontent.com/HanabiraMF/deepseek-webtoharness/main/deepseek-webtoharness-bootstrap.user.js',
              target: '_blank',
              rel: 'noopener noreferrer',
              text: '安装引导脚本',
            })
          : null,
      ),
    );
  }

  openPluginsPage() {
    if (this.pluginsEntry) return;
    this.closeOptions();
    this.closeKeyPopover();
    this.closeMenu();
    const shell = createModalShell('插件', 'dsh-plugins-page');
    this.pluginsBody = h('div', { class: 'dsh-page-body dsh-scroll' });
    shell.main.append(this.pluginsBody);
    shell.closeButton.addEventListener('click', () => this.closeOverlay(this.pluginsEntry));
    this.pluginsEntry = this.mountOverlay(shell.wrapper, {
      onClose: () => {
        this.pluginsEntry = null;
        this.pluginsBody = null;
        this.pluginEditor = null;
      },
      focusEl: shell.closeButton,
    });
    this.renderPluginsPageContent();
  }

  closePluginsPage() {
    if (this.pluginsEntry) this.closeOverlay(this.pluginsEntry);
  }

  renderPluginsPageContent() {
    if (!this.pluginsBody) return;
    this.pluginsBody.replaceChildren();
    this.renderPluginsTab(this.pluginsBody);
    const pluginSlot = h('div', {
      class: 'dsh-plugin-slot dsh-scope',
      'data-dsh-slot': 'plugins',
      'data-dsh-ui': '1',
    });
    this.pluginsBody.append(pluginSlot);
    this.pluginUi?.attachSlot('plugins', pluginSlot);
  }

  renderConnectionSettings(root) {
    const state = this.state || {};
    const connection = state.connectionState || {};
    const status = h(
      'div',
      { class: 'dsh-connection-status' },
      h('span', {
        class: 'dsh-connection-dot',
        'data-dsh-connection-dot': '1',
        'data-state': connectionDotState(connection),
      }),
      h('span', { class: 'dsh-connection-text', 'data-dsh-connection-text': '1', text: this.connectionText() }),
    );
    const baseUrl = nativeInput({
      value: this.store.baseUrl,
      placeholder: 'http://127.0.0.1:39999',
      onInput: (value) => this.actions.setBaseUrl(value),
    });
    const keySummary = h(
      'div',
      { class: 'dsh-key-summary' },
      h('span', {
        class: 'dsh-connection-dot',
        'data-dsh-key-dot': '1',
        'data-state': this.store.token ? 'ok' : 'idle',
      }),
      h('span', {
        class: 'dsh-key-summary-text',
        'data-dsh-key-summary': '1',
        text: this.store.token ? 'Key 已配置' : 'Key 未配置',
      }),
      nativeButton({
        label: '设置 Key',
        iconName: 'key',
        onClick: () => this.openKeyPopover(),
      }),
    );
    const testButton = nativeButton({
      label: '测试连接',
      iconName: 'refresh',
      onClick: async () => {
        const buttonStatus = root.querySelector('[data-dsh-connection-text]');
        if (buttonStatus) buttonStatus.textContent = '正在测试连接…';
        await this.actions.testConnection();
        this.refreshOptionsDynamic();
      },
    });
    const pathText = h('code', { class: 'dsh-path', 'data-dsh-workspace-path': '1', text: this.state?.workspace || this.store.workspace || '（尚未选择）' });
    const pickButton = nativeButton({
      label: '选择目录',
      iconName: 'folder',
      onClick: () => this.actions.pickWorkspace(),
    });
    const recentOptions = (state.recents || [])
      .filter((item) => item && item !== (state.workspace || this.store.workspace))
      .map((item) => ({ value: item, label: item }));
    const recent = nativeSelect({
      value: state.workspace || this.store.workspace || '',
      options: [{ value: '', label: '选择最近使用的工作区' }, ...recentOptions],
      onChange: (value) => {
        if (value) this.actions.setWorkspace(value);
      },
    });
    const recentField = makeField('最近使用', recent.wrap);
    recentField.classList.toggle('dsh-hidden', !recentOptions.length);
    root.append(
      makeSection(
        '全局连接',
        status,
        makeField('桥接地址', baseUrl.wrap),
        keySummary,
        h('div', { class: 'dsh-actions-row' }, testButton),
      ),
      makeSection(
        '默认工作区',
        h('div', { class: 'dsh-path-row' }, pathText, pickButton),
        recentField,
      ),
    );
  }

  refreshOptionsDynamic() {
    if (this.keyPopover) this.refreshKeyPopover();
    if (!this.optionsEntry || !this.optionsBody) return;
    const state = this.state || {};
    if (this.optionsTab === 'connection') {
      const text = this.optionsBody.querySelector('[data-dsh-connection-text]');
      const dot = this.optionsBody.querySelector('[data-dsh-connection-dot]');
      const connection = state.connectionState || {};
      if (text) text.textContent = this.connectionText();
      if (dot) dot.dataset.state = connectionDotState(connection);
      const keySummary = this.optionsBody.querySelector('[data-dsh-key-summary]');
      const keyDot = this.optionsBody.querySelector('[data-dsh-key-dot]');
      if (keySummary) keySummary.textContent = this.store.token ? 'Key 已配置' : 'Key 未配置';
      if (keyDot) keyDot.dataset.state = this.store.token ? 'ok' : 'idle';
      for (const pathEl of this.optionsBody.querySelectorAll('[data-dsh-workspace-path]')) {
        pathEl.textContent = state.workspace || this.store.workspace || '（尚未选择）';
      }
    }
  }

  openPanel(tab) {
    if (this.panel) {
      if (tab) this.setTab(tab);
      return;
    }
    const desired = tab || this.store.settings.activeTab || 'overview';
    const shell = createModalShell('本地互联', 'dsh-panel');
    this.panel = shell;
    this.navEl = h('nav', { class: 'dsh-nav' });
    this.tabEl = h('div', { class: 'dsh-tab-body' });
    shell.main.append(this.navEl, this.tabEl);
    shell.closeButton.addEventListener('click', () => this.closePanel());
    this.panelEntry = this.mountOverlay(shell.wrapper, {
      onClose: () => {
        this.panel = null;
        this.panelEntry = null;
        this.navEl = null;
        this.tabEl = null;
        this.logEl = null;
        this.progressEl = null;
      },
    });
    this.setTab(desired);
    shell.content.focus({ preventScroll: true });
  }

  closePanel() {
    if (this.panelEntry) this.closeOverlay(this.panelEntry);
  }

  setTab(tab) {
    const allowed = ['overview', 'runtime', 'logs', 'plugins'];
    this.activeTab = allowed.includes(tab) ? tab : 'overview';
    this.store.saveSettings({ activeTab: this.activeTab });
    this.renderNav();
    this.renderSettingsPane();
  }

  renderNav() {
    if (!this.navEl) return;
    this.navEl.replaceChildren();
    const tabs = [
      ['overview', '概览', 'home'],
      ['runtime', '运行', 'sliders'],
      ['logs', '日志', 'logs'],
      ['plugins', '插件', 'plugin'],
    ];
    for (const [id, label, iconName] of tabs) {
      const active = id === this.activeTab;
      const item = h(
        'div',
        {
          class:
            'ds-button ds-button--outlinedNeutral ds-button--borderless ds-button--capsule ds-button--m ds-button--icon-relative-m ds-button--min-width dsh-nav-item' +
            (active ? ' dsh-nav-item--active' : ''),
          role: 'button',
          tabindex: '0',
          style:
            '--dsl-button-color: var(--dsw-alias-interactive-bg-hover); --dsl-button-text-color: var(--dsw-alias-label-primary); --dsl-button-padding: 0 10px 0 8px; --dsl-button-border-radius: 12px; --dsl-button-icon-gap: 8px; --dsl-button-color-hover: var(--dsw-alias-interactive-bg-hover); --dsl-button-text-color-hover: var(--dsw-alias-label-primary);',
        },
        h('div', { class: 'ds-button__background' }),
        h('div', { class: 'ds-button__icon', html: svgIcon(iconName, 16) }),
        h('span', { class: 'ds-button__content', text: label }),
      );
      bindButton(item, () => this.setTab(id));
      this.navEl.append(item);
    }
  }

  renderActiveTab() {
    if (!this.tabEl) return;
    this.tabEl.replaceChildren();
    this.logEl = null;
    this.progressEl = null;
    if (this.activeTab === 'overview') this.renderOverview(this.tabEl);
    else if (this.activeTab === 'runtime') this.renderRuntime(this.tabEl);
    else if (this.activeTab === 'logs') this.renderLogs(this.tabEl);
    else this.renderPluginsTab(this.tabEl);
  }

  statusBanner() {
    const state = this.state;
    const dotState = !state?.running ? 'off' : state.paused ? 'paused' : ['running', 'waiting', 'cooling'].includes(state.phase) ? 'busy' : 'active';
    return h(
      'div',
      { class: 'dsh-status-banner' },
      h('span', { class: 'dsh-status-dot', 'data-dsh-status-dot': '1', 'data-state': dotState }),
      h(
        'div',
        { class: 'dsh-status-copy' },
        h('div', { class: 'dsh-status-title', 'data-dsh-status-text': '1', text: statusLabel(this.state) }),
      ),
    );
  }

  renderOverview(root) {
    const state = this.state || {};
    root.append(this.statusBanner());

    if (!state.running) {
      const pathText = h('code', { class: 'dsh-path', 'data-dsh-workspace-path': '1', text: state.workspace || '（尚未选择）' });
      const pickButton = nativeButton({
        label: '选择目录',
        iconName: 'folder',
        onClick: () => this.actions.pickWorkspace(),
      });
      const recentOptions = (state.recents || [])
        .filter((item) => item && item !== state.workspace)
        .map((item) => ({ value: item, label: item }));
      const recent = nativeSelect({
        value: state.workspace || '',
        options: [{ value: '', label: '选择最近使用的工作区' }, ...recentOptions],
        onChange: (value) => {
          if (value) this.actions.setWorkspace(value);
        },
      });
      recent.wrap.classList.toggle('dsh-hidden', !recentOptions.length);
      const recentField = makeField('最近使用', recent.wrap);
      recentField.classList.toggle('dsh-hidden', !recentOptions.length);

      const tokenInput = nativeInput({
        type: 'password',
        value: state.token || '',
        placeholder: '启动服务时打印的 Token',
        onInput: (value) => this.actions.setToken(value),
      });

      const newMode = this.choiceToggle({
        label: '新对话',
        iconName: 'plus',
        selected: state.settings?.startMode !== 'here',
        onClick: () => this.selectStartMode('new'),
      });
      const hereMode = this.choiceToggle({
        label: '当前对话',
        iconName: 'message',
        selected: state.settings?.startMode === 'here',
        onClick: () => this.selectStartMode('here'),
      });

      const skipToggle = this.choiceToggle({
        label: '仅发送极简唤醒',
        iconName: 'arrowRight',
        selected: !!state.settings?.skipPrompt,
        onClick: () => {
          const next = !skipToggle.classList.contains('ds-toggle-button--selected');
          this.actions.updateSettings({ skipPrompt: next });
          this.applyToggle(skipToggle, next);
        },
      });
      skipToggle.classList.toggle('dsh-hidden', state.settings?.startMode !== 'here');
      this.skipToggle = skipToggle;
      this.startModeNew = newMode;
      this.startModeHere = hereMode;

      const goalInput = nativeInput({
        value: state.settings?.goal || '',
        placeholder: '例如：检查项目并修复失败的测试',
        onInput: (value) => this.actions.updateSettings({ goal: value }),
      });

      const startButton = nativeButton({
        label: '开启模式',
        primary: true,
        iconName: 'play',
        onClick: () => this.actions.start(),
      });
      this.startButton = startButton;
      setDisabled(startButton, !state.token);

      root.append(
        makeSection(
          '工作区',
          h('div', { class: 'dsh-path-row' }, pathText, pickButton),
          recentField,
          makeField('服务 Token', tokenInput.wrap, 'Token 只保存在当前浏览器。'),
        ),
        makeSection(
          '启动方式',
          h('div', { class: 'dsh-choice-row' }, newMode, hereMode),
          skipToggle,
          makeField('本次任务', goalInput.wrap),
        ),
        h('div', { class: 'dsh-actions-row dsh-sticky-actions' }, startButton),
      );
    } else {
      const pathText = h('code', { class: 'dsh-path', 'data-dsh-workspace-path': '1', text: state.workspace || '（未记录）' });
      const pauseButton = nativeButton({
        label: state.paused ? '继续执行' : '暂停执行',
        iconName: state.paused ? 'play' : 'pause',
        onClick: () => this.actions.togglePause(),
        className: 'dsh-pause-btn',
        title: state.paused ? '继续自动执行工具' : '暂停自动执行工具',
      });
      pauseButton.dataset.dshPause = '1';
      const disconnect = nativeButton({
        label: '断开连接',
        iconName: 'power',
        onClick: () => this.actions.disconnect(),
        className: 'dsh-danger',
      });
      const goal = state.settings?.goal || '未指定，由智能体自主探索';
      const queueBox = h('div', { class: 'dsh-queue', 'data-dsh-queue': '1' });
      this.fillQueueList(queueBox, state.interjectQueue || []);
      root.append(
        makeSection(
          '当前任务',
          h('div', { class: 'dsh-summary-row' }, h('span', { class: 'dsh-label', text: '工作区' }), pathText),
          h('div', { class: 'dsh-goal', 'data-dsh-goal': '1', text: goal }),
          h('div', { class: 'dsh-actions-row' }, pauseButton, disconnect),
        ),
        makeSection(
          '插话队列',
          h('div', {
            class: 'dsh-help',
            text: '在当前输入框输入内容，点击右侧的插话按钮。空闲时立即发送；忙碌时进入队列，随下一次工具结果或空闲时发送。',
          }),
          queueBox,
        ),
      );
    }
  }

  renderRuntime(root) {
    const settings = this.state?.settings || {};
    const permissionMode =
      settings.permissionMode || (settings.readOnly ? 'readOnly' : settings.autoMode ? 'full' : 'confirm');
    const makeSwitchRow = (key, label, description) => {
      const control = switchControl({
        checked: !!settings[key],
        label,
        onChange: (next) => this.actions.updateSettings({ [key]: next }),
      });
      return h(
        'div',
        { class: 'dsh-setting-row' },
        control,
        h(
          'div',
          { class: 'dsh-setting-desc' },
          h('div', { class: 'dsh-label', text: label }),
          h('div', { class: 'dsh-help', text: description }),
        ),
      );
    };
    const permissionControl = segmentedControl({
      value: permissionMode,
      ariaLabel: '权限模式',
      options: [
        { value: 'readOnly', label: '只读', description: '禁止写入文件、执行命令和网络请求' },
        { value: 'confirm', label: '确认执行', description: '高风险操作执行前询问' },
        { value: 'full', label: '完全权限', description: '跳过写操作、命令和网络请求的确认' },
      ],
      onChange: (value) => this.actions.updateSettings({ permissionMode: value }),
    });

    root.append(
      makeSection(
        '权限模式',
        permissionControl,
        h('div', { class: 'dsh-help', text: '只读和完全权限互斥；确认模式会在写入、命令和网络请求执行前询问。' }),
      ),
      makeSection(
        '运行策略',
        makeSwitchRow('autoThrottle', '防封控冷却', '连续调用达到阈值后暂停，再继续回传。'),
        makeSwitchRow('endlessExplore', '无尽探索', '助手停手时，自动在原输入框发送“继续”提示。'),
      ),
      makeSection(
        '任务预算',
        this.numberSetting('maxToolCalls', '最多工具调用次数', settings.maxToolCalls, 0, 1000, 1),
        this.numberSetting('maxMinutes', '最长运行分钟', settings.maxMinutes, 0, 1440, 1),
        h('div', { class: 'dsh-help', text: '0 表示不限制。到达预算后任务会暂停，当前回合和结果会保留在断点中。' }),
      ),
      makeSection(
        '节流参数',
        this.numberSetting('batchLimit', '连续调用次数', settings.batchLimit, 1, 200, 1),
        this.numberSetting('cooldownSec', '冷却时长（秒）', settings.cooldownSec, 0, 600, 1),
        this.numberSetting('preReturnWaitSec', '回传前等待（秒）', settings.preReturnWaitSec, 0, 600, 1),
        this.numberSetting('endlessGapSec', '无尽探索间隔（秒）', settings.endlessGapSec, 1, 600, 1),
      ),
      makeSection(
        '命令策略',
        makeField(
          '允许免确认的命令前缀',
          nativeTextarea({
            value: (settings.commandAllowlist || []).join('\n'),
            placeholder: '每行一个前缀，例如 node -v',
            onInput: (value) =>
              this.actions.updateSettings({
                commandAllowlist: value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
              }),
          }),
          '只对 shell.run 生效。匹配前缀的命令跳过确认。',
        ),
        makeField(
          '禁止的命令前缀',
          nativeTextarea({
            value: (settings.commandDenylist || []).join('\n'),
            placeholder: '每行一个前缀',
            onInput: (value) =>
              this.actions.updateSettings({
                commandDenylist: value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
              }),
          }),
          '命中任一前缀的 shell 命令会被直接拒绝，优先级高于允许列表。',
        ),
      ),
    );
  }

  numberSetting(key, label, value, min, max, step) {
    const input = nativeInput({
      type: 'number',
      value: value ?? '',
      min,
      max,
      step,
      className: 'dsh-number',
      onChange: (raw) => {
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
        input.input.value = String(clamped);
        this.actions.updateSettings({ [key]: clamped });
      },
    });
    return h(
      'div',
      { class: 'dsh-number-row' },
      h('span', { class: 'dsh-label', text: label }),
      input.wrap,
    );
  }

  renderLogs(root) {
    const state = this.state || {};
    const plan = Array.isArray(state.plan) ? state.plan : [];
    if (plan.length) {
      const usage = state.usage || {};
      const header = h(
        'div',
        { class: 'dsh-plan-head' },
        state.planNote ? h('span', { class: 'dsh-help', text: state.planNote }) : null,
        h('span', {
          class: 'dsh-help',
          text: `${plan.filter((step) => step.status === 'done').length}/${plan.length} · 工具 ${usage.toolCalls || 0} 次`,
        }),
      );
      const list = h('div', { class: 'dsh-plan-list' });
      for (const step of plan) {
        const status = step.status || 'pending';
        const icon = status === 'done' ? 'check' : status === 'active' ? 'spinner' : status === 'blocked' ? 'warning' : 'dot';
        list.append(
          h(
            'div',
            { class: 'dsh-plan-step dsh-plan-step--' + status },
            h('span', { class: 'dsh-plan-icon', html: svgIcon(icon, 14) }),
            h('span', { class: 'dsh-plan-text', text: step.text }),
          ),
        );
      }
      root.append(
        makeSection(
          '任务计划',
          header,
          list,
        ),
      );
    }
    const toolbar = h('div', { class: 'dsh-log-toolbar' });
    const copyButton = nativeButton({
      label: '复制日志',
      iconName: 'copy',
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(this.logs.map((entry) => `${entry.time} ${entry.text}`).join('\n'));
          this.toast('日志已复制', 'success');
        } catch {
          this.toast('复制失败，浏览器拒绝了剪贴板访问', 'error');
        }
      },
    });
    toolbar.append(copyButton);

    this.progressEl = h('div', { class: 'dsh-progress dsh-hidden' });
    this.logEl = h('div', { class: 'dsh-log' });
    for (const entry of this.logs) this.logEl.append(this.logRow(entry));
    root.append(toolbar, this.progressEl, this.logEl);
    this.renderProgress();
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  renderPluginsTab(root) {
    const header = h('div', { class: 'dsh-log-toolbar' });
    header.append(
      nativeButton({
        label: '刷新',
        iconName: 'refresh',
        onClick: () => this.loadPlugins(true),
      }),
      nativeButton({
        label: '新建插件',
        iconName: 'plus',
        onClick: async () => {
          let code = '';
          try {
            code = (await this.actions.getPluginTemplate?.()) || '';
          } catch (error) {
            this.toast('读取模板失败: ' + error.message, 'error');
          }
          this.openPluginEditor('', code);
        },
      }),
    );
    root.append(header);

    if (this.pluginLoading) {
      root.append(h('div', { class: 'dsh-empty', text: '正在读取插件…' }));
      return;
    }
    if (!this.pluginData) {
      this.loadPlugins();
      root.append(h('div', { class: 'dsh-empty', text: '正在读取插件…' }));
      return;
    }

    if (this.pluginData.errors?.length) {
      const errors = h('div', { class: 'dsh-errors' });
      for (const error of this.pluginData.errors) {
        errors.append(
          h('div', { class: 'dsh-error-item' }, h('strong', { text: error.file || '插件' }), h('span', { text: error.message })),
        );
      }
      root.append(errors);
    }

    if (this.pluginData.plugins?.length) {
      const list = h('div', { class: 'dsh-plugin-list' });
      for (const plugin of this.pluginData.plugins) {
        const enabled = plugin.enabled !== false;
        const enableToggle = switchControl({
          checked: enabled,
          label: `${plugin.name} 启用开关`,
          onChange: async (next) => {
            try {
              this.pluginData = await this.actions.setPluginEnabled(plugin.name, next);
              this.renderPluginsPageContent();
            } catch (error) {
              this.toast(error.message, 'error');
              this.renderPluginsPageContent();
            }
          },
        });
        const card = h(
          'div',
          { class: 'dsh-plugin-card' },
          h(
            'div',
            { class: 'dsh-plugin-head' },
            h('div', { class: 'dsh-plugin-name', text: plugin.name }),
            h('span', { class: 'dsh-plugin-version', text: plugin.version || '' }),
            h('span', { class: 'dsh-plugin-state', text: enabled ? '已启用' : '已停用' }),
            enableToggle,
            nativeIconButton({
              iconName: 'trash',
              title: '删除插件',
              onClick: () => this.deletePlugin(plugin.name),
            }),
          ),
          plugin.description ? h('div', { class: 'dsh-help', text: plugin.description }) : null,
          plugin.capabilities?.length
            ? h(
                'div',
                { class: 'dsh-plugin-tools' },
                ...plugin.capabilities.map((capability) => h('span', { class: 'dsh-tool-chip', text: '能力:' + capability })),
              )
            : null,
          h(
            'div',
            { class: 'dsh-plugin-tools' },
            plugin.hasUi ? h('span', { class: 'dsh-tool-chip', text: '界面' }) : null,
            ...(plugin.tools || []).map((tool) => h('span', { class: 'dsh-tool-chip', text: tool.name })),
          ),
        );
        list.append(card);
      }
      root.append(list);
    } else {
      root.append(h('div', { class: 'dsh-empty', text: '还没有插件。可以新建，或让智能体使用 plugins.save 自举。' }));
    }

    if (this.pluginEditor) {
      root.append(this.renderPluginEditor());
    }
  }

  renderPluginEditor() {
    const editor = this.pluginEditor;
    const nameInput = nativeInput({
      value: editor.name,
      placeholder: 'plugin-name',
      onInput: (value) => {
        editor.name = value;
      },
    });
    const textarea = h('textarea', {
      class: 'dsh-code-editor',
      spellcheck: 'false',
      value: editor.code,
      placeholder: '在此粘贴或编写 ESM 插件源码。',
    });
    textarea.value = editor.code;
    textarea.addEventListener('input', () => {
      editor.code = textarea.value;
    });
    const save = nativeButton({
      label: '保存并热加载',
      primary: true,
      iconName: 'check',
      onClick: () => this.savePluginFromEditor(),
    });
    const cancel = nativeButton({
      label: '取消',
      iconName: 'x',
      onClick: () => {
        this.pluginEditor = null;
        this.renderPluginsPageContent();
      },
    });
    return h(
      'section',
      { class: 'dsh-plugin-editor' },
      h('div', { class: 'dsh-section-title', text: editor.isNew ? '新建插件' : `编辑 ${editor.name || '插件'}` }),
      makeField('插件名', nameInput.wrap, '使用小写字母、数字、点、下划线和连字符。'),
      textarea,
      h('div', { class: 'dsh-actions-row' }, save, cancel),
    );
  }

  openPluginEditor(name, code) {
    this.pluginEditor = { name: name || '', code: code || '', isNew: !name };
    this.renderPluginsPageContent();
  }

  async loadPlugins(force = false) {
    if (this.pluginLoading) return;
    this.pluginLoading = true;
    if (force) this.renderPluginsPageContent();
    try {
      this.pluginData = await this.actions.listPlugins();
    } catch (error) {
      this.pluginData = { plugins: [], errors: [{ file: 'bridge', message: error.message }] };
    } finally {
      this.pluginLoading = false;
    }
    if (force) await this.pluginUi?.reload?.();
    if (!this.pluginEditor) this.renderPluginsPageContent();
  }

  async savePluginFromEditor() {
    if (!this.pluginEditor || this.pluginBusy) return;
    const name = this.pluginEditor.name.trim();
    const code = this.pluginEditor.code;
    if (!name) {
      this.toast('请填写插件名', 'warning');
      return;
    }
    if (!code.trim()) {
      this.toast('插件源码不能为空', 'warning');
      return;
    }
    this.pluginBusy = true;
    try {
      const result = await this.actions.savePlugin(name, code);
      this.pluginData = result;
      this.pluginEditor = null;
      this.toast(`插件 ${name} 已保存并热加载`, 'success');
      this.renderPluginsPageContent();
    } catch (error) {
      this.toast(error.message, 'error');
    } finally {
      this.pluginBusy = false;
    }
  }

  async deletePlugin(name) {
    const ok = await this.confirm('删除插件', `确定删除插件「${name}」吗？其注册的工具会立即卸载。`, { danger: true, confirmLabel: '删除' });
    if (!ok) return;
    try {
      this.pluginData = await this.actions.deletePlugin(name);
      if (this.pluginEditor?.name === name) this.pluginEditor = null;
      this.toast(`插件 ${name} 已删除`, 'success');
      this.renderPluginsPageContent();
    } catch (error) {
      this.toast(error.message, 'error');
    }
  }

  choiceToggle({ label, iconName, selected, onClick }) {
    const toggle = this.host.cloneToggle({
      label,
      iconSvg: svgIcon(iconName, 14),
      className: 'dsh-choice',
      dot: false,
    });
    toggle.classList.add('dsh-scope');
    bindToggle(toggle, () => {
      if (onClick) onClick();
    });
    this.applyToggle(toggle, selected);
    return toggle;
  }

  applyToggle(toggle, selected) {
    if (!toggle) return;
    toggle.classList.toggle('ds-toggle-button--selected', !!selected);
    toggle.setAttribute('aria-pressed', selected ? 'true' : 'false');
  }

  selectStartMode(mode) {
    this.actions.updateSettings({ startMode: mode });
    this.applyToggle(this.startModeNew, mode !== 'here');
    this.applyToggle(this.startModeHere, mode === 'here');
    if (this.skipToggle) this.skipToggle.classList.toggle('dsh-hidden', mode !== 'here');
  }

  fillQueueList(container, items) {
    container.replaceChildren();
    if (!items.length) {
      container.append(h('div', { class: 'dsh-empty dsh-empty-small', text: '当前没有待发送插话。' }));
      return;
    }
    for (const item of items) {
      container.append(
        h(
          'div',
          { class: 'dsh-queue-item' },
          h('span', { class: 'dsh-queue-text', text: item.text }),
          nativeIconButton({
            iconName: 'x',
            title: '撤回这条插话',
            onClick: () => this.actions.removeInterject(item.id),
          }),
        ),
      );
    }
  }

  update(state) {
    this.state = state;
    if (!state) return;
    this.applyChipState();
    this.refreshOptionsDynamic();
    this.updateStatusBar();
    this.queueStatusLogsRefresh();
    this.pluginUi?.onState(state);
  }

  appendLog(entry) {
    this.logs.push(entry);
    this.logsRevision += 1;
    if (this.logs.length > 400) this.logs.shift();
    this.queueStatusLogsRefresh();
    this.pluginUi?.emitLog(entry);
  }

  clearLogs() {
    this.logs = [];
    this.logsRevision += 1;
    this.statusLogsSignature = '';
    this.pluginUi?.clearLogs?.();
    this.queueStatusLogsRefresh();
  }

  queueStatusLogsRefresh() {
    if (this.statusLogsScheduled) return;
    this.statusLogsScheduled = true;
    requestAnimationFrame(() => {
      this.statusLogsScheduled = false;
      if (this.statusBar && !this.statusBar.classList.contains('dsh-hidden')) {
        this.refreshStatusLogs();
      }
    });
  }

  logRow(entry) {
    return h(
      'div',
      { class: 'dsh-log-row dsh-log-' + (entry.level || 'info') },
      h('span', { class: 'dsh-log-time', text: entry.time }),
      h('span', { class: 'dsh-log-text', text: entry.text }),
    );
  }

  setProgress(progress) {
    this.progress = progress;
    this.updateStatusBar();
  }

  renderProgress() {
    if (!this.progressEl) return;
    const progress = this.progress;
    if (!progress) {
      this.progressEl.classList.add('dsh-hidden');
      return;
    }
    this.progressEl.classList.remove('dsh-hidden');
    const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
    const extra =
      progress.kind === 'cooldown'
        ? `剩余 ${Math.max(0, Math.ceil((Number(progress.total) || 0) - (Number(progress.done) || 0)))} 秒`
        : `${progress.done}/${progress.total}`;
    this.progressEl.replaceChildren(
      h(
        'div',
        { class: 'dsh-progress-label' },
        h('span', { text: progress.label || '执行中' }),
        h('span', { text: extra }),
      ),
      h('div', { class: 'dsh-progress-track' }, h('div', { class: 'dsh-progress-bar', style: `width:${percent}%` })),
    );
  }

  toast(text, type = 'info', duration = 3000) {
    if (!this.toastRoot) {
      this.toastRoot = h('div', { class: 'dsh-toasts', 'data-dsh-ui': '1' });
      document.body.append(this.toastRoot);
    }
    const icon = type === 'error' ? 'close' : type === 'warning' ? 'warning' : type === 'success' ? 'check' : 'info';
    const item = h(
      'div',
      { class: 'dsh-toast dsh-scope dsh-toast--' + type },
      h('span', { class: 'dsh-toast-icon', html: svgIcon(icon, 16) }),
      h('span', { class: 'dsh-toast-text', text }),
    );
    this.toastRoot.append(item);
    requestAnimationFrame(() => item.classList.add('dsh-toast--show'));
    setTimeout(() => {
      item.classList.remove('dsh-toast--show');
      setTimeout(() => item.remove(), 220);
    }, duration);
  }

  mountOverlay(wrapper, { onClose, focusEl } = {}) {
    const previousFocus = document.activeElement;
    const entry = { wrapper, onClose, previousFocus, closed: false };
    const keyHandler = (event) => {
      if (event.key !== 'Escape') return;
      if (this.overlays[this.overlays.length - 1] !== entry) return;
      event.preventDefault();
      event.stopPropagation();
      this.closeOverlay(entry);
    };
    wrapper.addEventListener('mousedown', (event) => {
      if (event.target === wrapper && this.overlays[this.overlays.length - 1] === entry) this.closeOverlay(entry);
    });
    document.addEventListener('keydown', keyHandler, true);
    entry.keyHandler = keyHandler;
    this.overlays.push(entry);
    document.body.append(wrapper);
    const target = focusEl || wrapper.querySelector('[tabindex="0"]');
    requestAnimationFrame(() => {
      try {
        target?.focus({ preventScroll: true });
      } catch {}
    });
    return entry;
  }

  closeOverlay(entry) {
    if (!entry || entry.closed) return;
    entry.closed = true;
    document.removeEventListener('keydown', entry.keyHandler, true);
    this.overlays = this.overlays.filter((item) => item !== entry);
    entry.wrapper.remove();
    try {
      entry.onClose?.();
    } catch {}
    try {
      entry.previousFocus?.focus?.({ preventScroll: true });
    } catch {}
  }

  confirm(title, message, { confirmLabel = '确认', cancelLabel = '取消', danger = false } = {}) {
    return new Promise((resolve) => {
      let result = false;
      let entry = null;
      const shell = createModalShell(title, 'dsh-dialog');
      shell.main.append(
        h('div', { class: 'dsh-dialog-message', text: message }),
        h(
          'div',
          { class: 'dsh-dialog-actions' },
          nativeButton({
            label: cancelLabel,
            onClick: () => {
              result = false;
              this.closeOverlay(entry);
            },
          }),
          nativeButton({
            label: confirmLabel,
            primary: !danger,
            iconName: danger ? 'warning' : 'check',
            className: danger ? 'dsh-danger' : '',
            onClick: () => {
              result = true;
              this.closeOverlay(entry);
            },
          }),
        ),
      );
      shell.closeButton.addEventListener('click', () => this.closeOverlay(entry));
      entry = this.mountOverlay(shell.wrapper, {
        onClose: () => resolve(result),
        focusEl: shell.main.querySelector('[role="button"]'),
      });
    });
  }

  ask(question, options = []) {
    return new Promise((resolve) => {
      let result = { cancelled: true };
      let entry = null;
      const shell = createModalShell('需要你的选择', 'dsh-dialog');
      const custom = nativeInput({ placeholder: '输入自定义回复' });
      shell.main.append(h('div', { class: 'dsh-dialog-message', text: question }));
      const optionBox = h('div', { class: 'dsh-ask-options' });
      (options || []).forEach((option) => {
        optionBox.append(
          nativeButton({
            label: option,
            className: 'dsh-ask-option',
            onClick: () => {
              result = { choice: option, cancelled: false };
              this.closeOverlay(entry);
            },
          }),
        );
      });
      if (optionBox.childElementCount) shell.main.append(optionBox);
      shell.main.append(
        h('div', { class: 'dsh-ask-custom' }, custom.wrap),
        h(
          'div',
          { class: 'dsh-dialog-actions' },
          nativeButton({
            label: '取消',
            onClick: () => {
              result = { cancelled: true };
              this.closeOverlay(entry);
            },
          }),
          nativeButton({
            label: '发送',
            primary: true,
            iconName: 'arrowRight',
            onClick: () => {
              const value = custom.input.value.trim();
              if (!value) {
                this.toast('请输入回复内容', 'warning');
                return;
              }
              result = { choice: value, cancelled: false };
              this.closeOverlay(entry);
            },
          }),
        ),
      );
      shell.closeButton.addEventListener('click', () => this.closeOverlay(entry));
      entry = this.mountOverlay(shell.wrapper, {
        onClose: () => resolve(result),
        focusEl: custom.input,
      });
    });
  }

  addToolCards(turn, calls) {
    if (!turn?.content || !calls?.length) return;
    this.hideToolBlocks(turn.content);
    this.hideDsmlText(turn.content);
    let container = this.cardsByTurn.get(turn.key);
    const isNew = !container;
    if (!container) {
      container = h('div', { class: 'dsh-cards dsh-scope', 'data-dsh-ui': '1', 'data-dsh-turn': turn.key });
      this.cardsByTurn.set(turn.key, container);
    }
    for (const call of calls) {
      if (this.cardById.has(call.id)) continue;
      const item = h('details', { class: 'dsh-call', 'data-dsh-ui': '1', 'data-call-id': call.id });
      item.dataset.status = call.status || 'pending';
      const summary = h(
        'summary',
        { class: 'dsh-call-summary' },
        h('span', { class: 'dsh-call-status', html: this.statusIcon(call.status || 'pending') }),
        h('span', { class: 'dsh-call-title', text: call.title || call.name }),
        h('span', { class: 'dsh-call-target', text: this.callTarget(call.args) }),
        h('span', { class: 'dsh-call-chevron', html: svgIcon('chevron', 14) }),
      );
      const argsCode = h('pre', { class: 'dsh-code', text: this.formatArgs(call.args) });
      const resultCode = h('pre', { class: 'dsh-call-result', text: call.result || '等待执行…' });
      const body = h('div', { class: 'dsh-call-body' }, h('div', { class: 'dsh-call-label', text: '参数' }), argsCode, h('div', { class: 'dsh-call-label', text: '结果' }), resultCode);
      item.append(summary, body);
      container.append(item);
      this.cardById.set(call.id, { item, resultCode });
    }
    if (isNew) turn.content.insertAdjacentElement('afterend', container);
  }

  addErrorCard(turn, message) {
    const id = 'parse-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const call = {
      id,
      name: '解析',
      title: '无法执行工具调用',
      args: {},
      status: 'error',
      result: message,
    };
    this.addToolCards(turn, [call]);
    const row = this.cardById.get(id);
    if (row) row.item.open = true;
  }

  setCallStatus(id, status, result) {
    const row = this.cardById.get(id);
    if (!row) return;
    row.item.dataset.status = status;
    const statusEl = row.item.querySelector('.dsh-call-status');
    if (statusEl) statusEl.innerHTML = this.statusIcon(status);
    if (result !== undefined) row.resultCode.textContent = result;
    if (status === 'error' || status === 'waiting') row.item.open = true;
  }

  statusIcon(status) {
    if (status === 'success') return svgIcon('check', 16);
    if (status === 'error') return svgIcon('close', 16);
    if (status === 'cancelled') return svgIcon('x', 16);
    if (status === 'running') return svgIcon('spinner', 16);
    if (status === 'waiting') return svgIcon('info', 16);
    return svgIcon('dot', 16);
  }

  callTarget(args) {
    if (!args || typeof args !== 'object') return '';
    const target = args.path || args.command || args.url || args.pathA || args.name || args.query || '';
    return String(target).replace(/\s+/g, ' ').slice(0, 80);
  }

  formatArgs(args) {
    try {
      return JSON.stringify(args || {}, null, 2).slice(0, 6000);
    } catch {
      return String(args);
    }
  }

  artifactBucket(turnKey) {
    if (!this.artifactsByTurn.has(turnKey)) {
      this.artifactsByTurn.set(turnKey, { items: [], el: null, signature: '' });
    }
    return this.artifactsByTurn.get(turnKey);
  }

  addImageCard(turnKey, { url, caption = '', filename = '' } = {}) {
    if (!turnKey || !url) return false;
    this.artifactBucket(turnKey).items.push({ type: 'image', url, caption, filename });
    this.syncArtifactCards(turnKey);
    return !!this.artifactsByTurn.get(turnKey)?.el;
  }

  addLinkCard(turnKey, { url, label = '', caption = '' } = {}) {
    if (!turnKey || !url) return false;
    this.artifactBucket(turnKey).items.push({ type: 'link', url, label: label || url, caption });
    this.syncArtifactCards(turnKey);
    return true;
  }

  artifactCard(item) {
    if (item.type === 'image') {
      return h(
        'figure',
        { class: 'dsh-artifact-card dsh-artifact-card--image' },
        h(
          'a',
          {
            class: 'dsh-artifact-image-link',
            href: item.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            title: '在新标签页打开原图',
          },
          h('img', {
            class: 'dsh-artifact-image',
            src: item.url,
            alt: item.caption || item.filename || '图片',
            loading: 'lazy',
          }),
        ),
        item.caption || item.filename
          ? h(
              'figcaption',
              { class: 'dsh-artifact-caption' },
              h('span', { text: item.caption || item.filename }),
              h('a', {
                class: 'dsh-artifact-open',
                href: item.url,
                target: '_blank',
                rel: 'noopener noreferrer',
                html: svgIcon('external', 13) + '<span>打开</span>',
              }),
            )
          : null,
      );
    }
    return h(
      'div',
      { class: 'dsh-artifact-card dsh-artifact-card--link' },
      h(
        'a',
        {
          class: 'dsh-artifact-link',
          href: item.url,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        h('span', { class: 'dsh-artifact-link-icon', html: svgIcon('external', 14) }),
        h('span', { class: 'dsh-artifact-link-label', text: item.label }),
      ),
      item.caption ? h('div', { class: 'dsh-artifact-caption', text: item.caption }) : null,
    );
  }

  syncArtifactCards(turnKey) {
    const bucket = this.artifactsByTurn.get(turnKey);
    if (!bucket) return;
    const turn = this.host.getMessageTurns().find((item) => item.key === turnKey);
    if (!turn) return;
    const cards = this.cardsByTurn.get(turnKey);
    const anchor = cards?.isConnected ? cards : turn.content;
    if (!anchor) return;
    if (!bucket.el || !bucket.el.isConnected) {
      bucket.el = h('div', {
        class: 'dsh-artifacts dsh-scope',
        'data-dsh-ui': '1',
        'data-dsh-artifacts-turn': turnKey,
      });
      bucket.signature = '';
    }
    if (bucket.el.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement('afterend', bucket.el);
    }
    const signature = JSON.stringify(bucket.items);
    if (signature === bucket.signature) return;
    bucket.signature = signature;
    bucket.el.replaceChildren(...bucket.items.map((item) => this.artifactCard(item)));
  }

  ensureArtifactCards() {
    for (const key of this.artifactsByTurn.keys()) this.syncArtifactCards(key);
  }

  ensureCards() {
    if (!this.cardsByTurn.size) return;
    const turns = new Map(this.host.getMessageTurns().map((turn) => [turn.key, turn]));
    for (const [key, container] of this.cardsByTurn) {
      const turn = turns.get(key);
      if (!turn) continue;
      this.hideToolBlocks(turn.content);
      this.hideDsmlText(turn.content);
      if (container.previousElementSibling !== turn.content) {
        turn.content.insertAdjacentElement('afterend', container);
      }
    }
  }

  compactRawText(bubble) {
    return [...bubble.childNodes]
      .filter(
        (node) =>
          !(
            node.nodeType === 1 &&
            (node.classList.contains('dsh-result-card') || node.classList.contains('dsh-compact-toggle'))
          ),
      )
      .map((node) => node.textContent || '')
      .join('')
      .trim();
  }

  compactLabel(text) {
    if (text.startsWith('【本地工具结果】')) return '工具结果已回传（已折叠）';
    if (text.startsWith('【本地智能体任务】')) return '本地互联任务已启动（任务内容已折叠）';
    if (text.startsWith('【本地智能体续行】')) return '继续自主推进';
    return '';
  }

  compactCleanText(text) {
    return String(text || '')
      .replace(/^【本地(?:工具结果|智能体任务|智能体续行)】\s*/, '')
      .trim();
  }

  findResultCard(bubble) {
    return [...bubble.children].find((child) => child.classList?.contains('dsh-result-card')) || null;
  }

  markSpecialMessages() {
    for (const bubble of document.querySelectorAll('.fbb737a4')) {
      let data = this.compactData.get(bubble);
      if (!data) {
        const text = this.compactRawText(bubble);
        const label = this.compactLabel(text);
        if (!label) continue;
        data = { label, raw: this.compactCleanText(text) };
        this.compactData.set(bubble, data);
      }
      bubble.dataset.dshLabel = data.label;
      bubble.dataset.dshCompact = '1';
      bubble.classList.add('dsh-compact-message');
      bubble.classList.remove('dsh-compact-expanded');
      bubble.closest('.ds-message')?.classList.add('dsh-compact-message-wrap');
      bubble.closest('[data-virtual-list-item-key]')?.classList.add('dsh-compact-turn');
      let card = this.findResultCard(bubble);
      if (!card) card = this.createResultCard(bubble, data);
      this.updateResultCard(bubble, card, data.label);
    }
  }

  createResultCard(bubble, data) {
    const iconName = data.label.startsWith('工具结果')
      ? 'logs'
      : data.label.startsWith('本地互联任务')
        ? 'terminal'
        : 'sparkles';
    const card = h('div', { class: 'dsh-result-card dsh-scope', 'data-dsh-ui': '1' });
    const head = h('button', { class: 'dsh-result-head', type: 'button', 'aria-expanded': 'false' });
    head.append(
      h('span', { class: 'dsh-result-icon', html: svgIcon(iconName, 14) }),
      h('span', { class: 'dsh-result-label' }),
      h('span', { class: 'dsh-result-chevron', html: svgIcon('chevron', 14) }),
    );
    head.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      bubble.dataset.dshExpanded = bubble.dataset.dshExpanded === '1' ? '0' : '1';
      this.updateResultCard(bubble, card, data.label);
    });
    const pre = h('pre', { class: 'dsh-result-text dsh-scroll' });
    pre.textContent = data.raw || '（无内容）';
    card.append(
      head,
      h(
        'div',
        { class: 'dsh-result-body-wrap' },
        h('div', { class: 'dsh-result-body-inner' }, pre),
      ),
    );
    bubble.append(card);
    return card;
  }

  updateResultCard(bubble, card, label) {
    const expanded = bubble.dataset.dshExpanded === '1';
    card.classList.toggle('dsh-result-card--expanded', expanded);
    const head = card.querySelector('.dsh-result-head');
    if (head) {
      const aria = expanded ? 'true' : 'false';
      if (head.getAttribute('aria-expanded') !== aria) head.setAttribute('aria-expanded', aria);
      const title = expanded ? '收起内容' : '展开查看';
      if (head.title !== title) head.title = title;
    }
    const labelEl = card.querySelector('.dsh-result-label');
    const baseLabel = label.replace(/（[^）]*）/g, '').trim();
    const text = expanded ? `${baseLabel}（点击收起）` : label;
    if (labelEl && labelEl.textContent !== text) labelEl.textContent = text;
  }

  hideToolBlocks(contentEl) {
    if (!contentEl) return;
    for (const pre of contentEl.querySelectorAll('pre')) {
      const text = (pre.textContent || '').trim();
      if (!text) continue;
      const lang = findCodeLanguage(pre);
      const toolLang = /^(tool|tools|toolcall|tool-call|tool_call|dsh-tool|dsh_tool|dshtool)$/i.test(lang);
      const xml = /<toolcall(?:\s[^>]*)?>/i.test(text);
      const dsml = /DSML/i.test(text) && findDsmlCallRanges(text).length > 0;
      const json = (text.startsWith('{') || text.startsWith('[')) && /"tool"\s*:/.test(text);
      if (!toolLang && !xml && !dsml && !(json && (!lang || /^(json|javascript|js)$/i.test(lang)))) continue;
      const block = pre.closest('.md-code-block') || pre;
      block.classList.add('dsh-hidden-tool-block');
    }
  }

  hideDsmlText(contentEl) {
    if (!contentEl || !document.createTreeWalker) return;
    const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('[data-dsh-ui], pre, .md-code-block')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let text = '';
    let node;
    while ((node = walker.nextNode())) {
      nodes.push(node);
      text += node.nodeValue || '';
    }
    if (!text.includes('DSML')) return;
    const ranges = findDsmlCallRanges(text);
    if (!ranges.length) return;
    let offset = 0;
    for (const textNode of nodes) {
      const value = textNode.nodeValue || '';
      const start = offset;
      const end = offset + value.length;
      offset = end;
      let next = '';
      let cursor = 0;
      for (const range of ranges) {
        const from = Math.max(range.start, start) - start;
        const to = Math.min(range.end, end) - start;
        if (to <= from) continue;
        next += value.slice(cursor, from);
        cursor = to;
      }
      next += value.slice(cursor);
      if (next !== value) textNode.nodeValue = next;
    }
  }
}

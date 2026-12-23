const STOP_ICON_SIGNATURES = ['M2 4.88', 'M3.25 3.25', 'M4 4h8v8H4z'];
const SEND_ICON_SIGNATURES = ['M8.3125 0.980206', 'M8 2.5L13 7.5', 'M2 8l12-6-4 12-2-5-6-1z'];

function isVisible(el) {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

function pathData(button) {
  return [...(button?.querySelectorAll('svg path') || [])]
    .map((node) => node.getAttribute('d') || '')
    .join(' ');
}

function hasClassPart(button, part) {
  return String(button?.className || '').includes(part);
}

export class Host {
  isVisible(el) {
    return isVisible(el);
  }

  getComposer() {
    const candidates = [
      ...document.querySelectorAll('textarea[name="search"], textarea[placeholder*="DeepSeek"], textarea'),
    ].filter(isVisible);
    if (!candidates.length) return null;
    return (
      candidates.find((el) => /DeepSeek/i.test(el.getAttribute('placeholder') || '')) ||
      candidates.find((el) => el.getAttribute('name') === 'search') ||
      candidates[candidates.length - 1]
    );
  }

  getComposerContainer(composer = this.getComposer()) {
    if (!composer) return null;
    let el = composer.parentElement;
    for (let i = 0; i < 8 && el; i++, el = el.parentElement) {
      const hasFileInput = !!el.querySelector('input[type="file"]');
      const hasPrimary = [...el.querySelectorAll('[role="button"]')].some(
        (button) => hasClassPart(button, 'ds-button--primary') && hasClassPart(button, 'ds-button--filled'),
      );
      if (hasFileInput && hasPrimary) return el;
    }
    return null;
  }

  getModeToggles(container = this.getComposerContainer()) {
    if (!container) return [];
    return [...container.querySelectorAll('.ds-toggle-button')].filter(
      (el) => !el.closest('[data-dsh-ui]') && !el.classList.contains('dsh-entry') && isVisible(el),
    );
  }

  getModeGroup(container = this.getComposerContainer()) {
    const toggles = this.getModeToggles(container);
    return toggles.length ? toggles[0].parentElement : null;
  }

  getToggleTemplate(container = this.getComposerContainer()) {
    return this.getModeToggles(container)[0] || null;
  }

  getSendButton(composer = this.getComposer(), container = this.getComposerContainer(composer)) {
    if (!container) return null;
    const buttons = [...container.querySelectorAll('[role="button"]')].filter(isVisible);
    const filled = buttons.filter(
      (button) => hasClassPart(button, 'ds-button--primary') && hasClassPart(button, 'ds-button--filled'),
    );
    return filled[filled.length - 1] || null;
  }

  getActionRow(composer = this.getComposer()) {
    const send = this.getSendButton(composer);
    if (!send) return null;
    let el = send.parentElement;
    for (let depth = 0; depth < 5 && el; depth++, el = el.parentElement) {
      const buttons = [...el.children].filter(
        (child) => child.matches?.('[role="button"]') || child.querySelector?.('[role="button"]'),
      );
      if (buttons.length >= 2 && el.querySelector('input[type="file"]')) return el;
    }
    return null;
  }

  getAttachButton(container = this.getComposerContainer()) {
    if (!container) return null;
    return (
      [...container.querySelectorAll('[role="button"]')].find(
        (button) =>
          hasClassPart(button, 'ds-button--iconLabelPrimary') &&
          isVisible(button) &&
          !button.closest('[data-dsh-ui]') &&
          !button.classList.contains('dsh-icon-action'),
      ) || null
    );
  }

  classifySendButton(button = this.getSendButton()) {
    if (!button) return 'missing';
    const data = pathData(button);
    if (STOP_ICON_SIGNATURES.some((part) => data.includes(part)) || button.querySelector('rect')) return 'stop';
    if (SEND_ICON_SIGNATURES.some((part) => data.includes(part))) return 'send';
    const label =
      (button.getAttribute('aria-label') || '') +
      ' ' +
      (button.getAttribute('title') || '') +
      ' ' +
      (button.textContent || '');
    if (/stop|停止/i.test(label)) return 'stop';
    if (/send|发送/i.test(label)) return 'send';
    if (hasClassPart(button, 'ds-button--disabled')) return 'loading';
    return 'unknown';
  }

  isGenerating() {
    const kind = this.classifySendButton();
    if (kind === 'missing') return true;
    if (kind === 'stop') return true;
    if (kind === 'send' || kind === 'loading') return false;
    const composer = this.getComposer();
    const send = this.getSendButton(composer);
    if (send && !hasClassPart(send, 'ds-button--disabled') && !(composer?.value || '').trim()) return true;
    return false;
  }

  getMessageTurns() {
    const turns = [];
    for (const el of document.querySelectorAll('[data-virtual-list-item-key]')) {
      const key = el.getAttribute('data-virtual-list-item-key');
      if (!key) continue;
      const content = el.querySelector('.ds-assistant-message-main-content');
      if (!content) continue;
      turns.push({ key, el, content });
    }
    return turns;
  }

  getAssistantText(turn) {
    return turn?.content?.innerText || '';
  }

  getUserText(turn) {
    return turn?.el?.querySelector('.fbb737a4')?.innerText || '';
  }

  getLatestAssistantTurn() {
    const turns = this.getMessageTurns();
    return turns.length ? turns[turns.length - 1] : null;
  }

  getFileInput() {
    return document.querySelector('input[type="file"]');
  }

  findNewChatButton() {
    const labels = ['开启新对话', '新对话', 'New chat'];
    const elements = [...document.querySelectorAll('span, div')].filter((el) =>
      labels.includes((el.textContent || '').trim()),
    );
    for (const el of elements) {
      const clickable = el.closest('[tabindex="0"], [role="button"], button, a');
      if (clickable && isVisible(clickable)) return clickable;
    }
    return null;
  }

  getAvatarTrigger() {
    const nodes = [...document.querySelectorAll('div, button, [role="button"]')].filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.bottom > window.innerHeight - 90 && rect.left < 280 && rect.width > 24 && rect.height > 24;
    });
    return nodes[nodes.length - 1] || null;
  }

  cloneToggle({ label, iconSvg, template = this.getToggleTemplate(), title = '', className = 'dsh-entry', dot = true }) {
    let chip;
    if (template) {
      chip = template.cloneNode(true);
    } else {
      chip = document.createElement('div');
      chip.className = 'ds-toggle-button ds-toggle-button--m';
      chip.innerHTML =
        '<div class="ds-toggle-button__icon"><div class="ds-icon" style="font-size: inherit;"></div></div><span></span>';
    }
    chip.removeAttribute('style');
    chip.classList.remove('ds-toggle-button--selected');
    chip.classList.add('dsh-scope');
    if (className) chip.classList.add(className);
    chip.setAttribute('role', 'button');
    chip.setAttribute('tabindex', '0');
    chip.setAttribute('aria-pressed', 'false');
    if (title) chip.setAttribute('title', title);
    const icon = chip.querySelector('.ds-toggle-button__icon');
    if (icon) {
      icon.innerHTML = `<div class="ds-icon" style="font-size: inherit;">${iconSvg || ''}</div>`;
    }
    let labelEl = chip.querySelector('span');
    if (!labelEl) {
      labelEl = document.createElement('span');
      chip.appendChild(labelEl);
    }
    labelEl.textContent = label;
    chip.querySelector('.dsh-entry-dot')?.remove();
    if (dot) {
      const dotEl = document.createElement('span');
      dotEl.className = 'dsh-entry-dot';
      chip.appendChild(dotEl);
    }
    return chip;
  }

  cloneIconAction({ iconSvg, title, ariaLabel, template = this.getAttachButton() }) {
    let button;
    if (template) {
      button = template.cloneNode(true);
    } else {
      button = document.createElement('div');
      button.className = 'ds-button ds-button--iconLabelPrimary ds-button--icon ds-button--capsule ds-button--s ds-button--icon-relative-m';
      button.innerHTML = '<div class="ds-button__background"></div><div class="ds-button__icon"></div>';
    }
    button.classList.remove('ds-button--disabled');
    button.classList.remove('dsh-menu-button', 'dsh-key-button', 'dsh-icon-action');
    button.classList.add('dsh-icon-action');
    button.setAttribute('role', 'button');
    button.setAttribute('tabindex', '0');
    if (title) button.setAttribute('title', title);
    if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
    const icon = button.querySelector('.ds-button__icon');
    if (icon) icon.innerHTML = `<div class="ds-icon" style="font-size: inherit;">${iconSvg}</div>`;
    return button;
  }

  getNativeSettingsDialog() {
    return document.querySelector('.ds-modal-content[role="dialog"]');
  }
}

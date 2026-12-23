// ==UserScript==
// @name         DeepSeek WebtoHarness
// @namespace    https://github.com/HanabiraMF/deepseek-webtoharness
// @version      4.1.1
// @description  Local tools for DeepSeek Web, rendered with the page's own UI primitives.
// @match        https://chat.deepseek.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(() => {
  // src/client/styles.css
  var styles_default = `.dsh-scope {
  --dsh-bg: var(--dsw-alias-bg-layer-2, #ffffff);
  --dsh-bg-1: var(--dsw-alias-bg-layer-1, #ffffff);
  --dsh-bg-3: var(--dsw-alias-bg-layer-3, #353638);
  --dsh-text: var(--dsw-alias-label-primary, #0f1115);
  --dsh-text-2: var(--dsw-alias-label-secondary, #61666b);
  --dsh-text-3: var(--dsw-alias-label-tertiary, #81858c);
  --dsh-brand: var(--dsw-alias-brand-primary, #3964fe);
  --dsh-danger: var(--dsw-alias-state-error-primary, #ec1313);
  --dsh-success: var(--dsw-alias-state-success-primary, #22c55e);
  --dsh-warning: var(--dsw-alias-state-warning-primary, #d97706);
  --dsh-border: var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.1));
  --dsh-border-strong: var(--dsw-alias-border-l3, rgba(0, 0, 0, 0.12));
  --dsh-hover: var(--dsw-alias-interactive-bg-hover, color-mix(in srgb, var(--dsh-text) 6%, transparent));
  --dsh-code-bg: color-mix(in srgb, var(--dsh-text) 4.5%, transparent);
  --dsh-soft: color-mix(in srgb, var(--dsh-brand) 10%, var(--dsh-bg));
}

.dsh-hidden {
  display: none !important;
}

.dsh-svg {
  display: block;
  flex-shrink: 0;
}

.dsh-spin {
  animation: dsh-spin 0.9s linear infinite;
}

@keyframes dsh-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes dsh-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

/* Entry chip and composer action */
.dsh-entry-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
  margin-left: 1px;
  background: var(--dsh-text-3);
  opacity: 0.55;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}

.dsh-entry[data-state='idle'] .dsh-entry-dot {
  background: currentColor;
  opacity: 0.95;
}

.dsh-entry[data-state='armed'] .dsh-entry-dot {
  background: currentColor;
  opacity: 0.75;
  animation: dsh-pulse 1.4s ease-in-out infinite;
}

.dsh-entry[data-state='busy'] .dsh-entry-dot {
  background: var(--dsh-warning);
  opacity: 1;
  animation: dsh-pulse 1.1s ease-in-out infinite;
}

.dsh-entry[data-state='paused'] .dsh-entry-dot {
  background: var(--dsh-warning);
  opacity: 0.8;
}

.dsh-icon-action {
  flex-shrink: 0;
}

.dsh-icon-action:not(.ds-button--disabled):hover {
  color: var(--dsh-brand);
}

/* Global run-status strip above the native composer. */
.dsh-status-bar {
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  margin: 0 auto 8px;
  padding: 8px 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: var(--dsh-bg-1);
  color: var(--dsh-text-2);
  font: inherit;
  font-size: 13px;
  line-height: 1.5;
}

.dsh-status-bar[data-state='cooling'] {
  border-color: color-mix(in srgb, var(--dsh-warning) 38%, var(--dsh-border));
}

.dsh-status-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex-wrap: wrap;
}

.dsh-status-icon {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--dsh-text-3);
}

.dsh-status-bar[data-state='cooling'] .dsh-status-icon,
.dsh-status-bar[data-state='paused'] .dsh-status-icon,
.dsh-status-bar[data-state='waiting'] .dsh-status-icon {
  color: var(--dsh-warning);
}

.dsh-status-bar[data-state='armed'] .dsh-status-icon {
  color: var(--dsh-brand);
}

.dsh-status-bar[data-state='error'] .dsh-status-icon {
  color: var(--dsh-danger);
}

.dsh-status-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--dsh-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-status-extra {
  flex-shrink: 0;
  color: var(--dsh-text-3);
  font-size: 12px;
  white-space: nowrap;
}

.dsh-status-bar .dsh-progress-track {
  height: 4px;
}

.dsh-status-bar .dsh-progress-bar {
  transition: width 0.2s linear;
}

/* Modal shell */
.dsh-modal-wrapper {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
}

.dsh-panel-shell {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 20px 24px 22px;
  overflow: hidden;
  background: var(--dsh-bg);
  border-radius: 20px;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.24);
  color: var(--dsh-text);
  font-family: inherit;
}

.dsh-panel {
  width: min(760px, calc(100vw - 32px));
  height: min(560px, calc(100vh - 32px));
}

.dsh-dialog {
  width: min(440px, calc(100vw - 32px));
  height: auto;
  max-height: calc(100vh - 32px);
  padding: 22px 24px;
  overflow-y: auto;
}

.dsh-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  padding: 0;
  margin-bottom: 8px;
}

.dsh-panel-header .ds-modal-content__title {
  margin: 0;
  padding: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dsh-text);
}

.dsh-panel-main {
  display: flex;
  gap: 18px;
  flex: 1;
  min-height: 0;
  padding: 0;
  overflow: hidden;
}

.dsh-dialog .dsh-panel-main {
  display: block;
  overflow: visible;
}

.dsh-nav {
  width: 156px;
  flex: 0 0 156px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 14px;
  overflow-y: auto;
}

.dsh-nav-item {
  width: 100%;
  justify-content: flex-start;
  flex-shrink: 0;
  font-family: inherit;
}

.dsh-nav-item--active {
  background: var(--dsh-hover);
}

.dsh-tab-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 0 2px 4px 0;
  color: var(--dsh-text);
}

.dsh-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--dsh-text) 1.5%, transparent);
}

.dsh-section-title {
  font-size: 12px;
  line-height: 1.5;
  font-weight: 600;
  color: var(--dsh-text-2);
  letter-spacing: 0.02em;
}

.dsh-label {
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsh-text);
}

.dsh-help {
  font-size: 12px;
  line-height: 1.65;
  color: var(--dsh-text-3);
}

.dsh-status-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--dsh-text) 1.5%, transparent);
}

.dsh-status-dot {
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--dsh-text-3);
  opacity: 0.55;
}

.dsh-status-dot[data-state='active'] {
  background: var(--dsh-brand);
  opacity: 1;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsh-brand) 16%, transparent);
}

.dsh-status-dot[data-state='paused'],
.dsh-status-dot[data-state='busy'] {
  background: var(--dsh-warning);
  opacity: 1;
  animation: dsh-pulse 1.2s ease-in-out infinite;
}

.dsh-status-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dsh-status-title {
  font-size: 13px;
  line-height: 1.5;
  font-weight: 500;
  color: var(--dsh-text);
}

.dsh-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.dsh-input {
  width: 100%;
  box-sizing: border-box;
}

.dsh-input .ds-input__input {
  width: 100%;
  box-sizing: border-box;
}

.dsh-input .ds-input__input:focus {
  outline: none;
}

.dsh-select {
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  cursor: pointer;
}

.dsh-path-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dsh-path {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font: 12px/1.65 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  word-break: break-all;
  white-space: pre-wrap;
}

.dsh-actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dsh-sticky-actions {
  position: sticky;
  bottom: -4px;
  z-index: 2;
  padding: 10px 0 4px;
  background: linear-gradient(180deg, transparent, var(--dsh-bg) 32%);
}

/* Embedded native settings pane */
.dsh-settings-pane {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
  padding: 4px 2px 4px 0;
  overflow: hidden;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  font-family: inherit;
}

.dsh-settings-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
}

.dsh-settings-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 0 2px 4px 0;
}

.dsh-native-nav-pane-open > .ds-button:not(.dsh-native-settings-entry) {
  background: transparent !important;
}

.dsh-native-nav-pane-open > .ds-button:not(.dsh-native-settings-entry) .ds-button__background {
  background: transparent !important;
  opacity: 0 !important;
}

.dsh-native-settings-entry--active {
  background: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, 0.06)) !important;
}

.dsh-native-settings-entry--active .ds-button__background {
  background: transparent !important;
  opacity: 0 !important;
}

.dsh-connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--dsh-code-bg);
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsh-text-2);
}

.dsh-connection-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--dsh-text-3);
  opacity: 0.6;
}

.dsh-connection-dot[data-state='ok'] {
  background: var(--dsh-success);
  opacity: 1;
}

.dsh-connection-dot[data-state='error'] {
  background: var(--dsh-danger);
  opacity: 1;
}

.dsh-connection-dot[data-state='warn'] {
  background: var(--dsh-warning);
  opacity: 1;
}

.dsh-connection-text {
  min-width: 0;
  word-break: break-word;
}

.dsh-plan-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.dsh-plan-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dsh-plan-step {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--dsh-text-2);
}

.dsh-plan-icon {
  display: inline-flex;
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--dsh-text-3);
}

.dsh-plan-step--done {
  color: var(--dsh-text-3);
}

.dsh-plan-step--done .dsh-plan-icon {
  color: var(--dsh-success);
}

.dsh-plan-step--active {
  color: var(--dsh-text);
}

.dsh-plan-step--active .dsh-plan-icon {
  color: var(--dsh-brand);
}

.dsh-plan-step--blocked .dsh-plan-icon {
  color: var(--dsh-warning);
}

.dsh-command-list {
  min-height: 64px;
  height: 64px;
}

.dsh-btn {
  flex-shrink: 0;
}

.dsh-danger {
  --dsl-button-text-color: var(--dsh-danger);
  --dsl-button-text-color-hover: var(--dsh-danger);
}

.dsh-danger .ds-button__content,
.dsh-danger .ds-button__icon {
  color: var(--dsh-danger);
}

.dsh-choice-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.dsh-choice.dsh-hidden,
.dsh-entry.dsh-hidden {
  display: none !important;
}

.dsh-setting-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 2px 0;
}

.dsh-setting-row > .dsh-choice {
  flex-shrink: 0;
}

.dsh-setting-desc {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dsh-number-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.dsh-number-row > .dsh-label {
  flex: 1;
  min-width: 0;
}

.dsh-number-row > .dsh-input {
  width: 96px;
  flex: 0 0 96px;
}

.dsh-number .ds-input__input {
  text-align: right;
}

.dsh-summary-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.dsh-summary-row > .dsh-label {
  flex-shrink: 0;
  padding-top: 8px;
  color: var(--dsh-text-2);
}

.dsh-goal {
  font-size: 13px;
  line-height: 1.65;
  color: var(--dsh-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.dsh-queue {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dsh-queue-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--dsh-border);
  border-radius: 10px;
  background: var(--dsh-code-bg);
}

.dsh-queue-text {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--dsh-text-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.dsh-queue-item .dsh-icon-btn {
  flex-shrink: 0;
}

.dsh-empty {
  padding: 18px 12px;
  border: 1px dashed var(--dsh-border);
  border-radius: 12px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: var(--dsh-text-3);
}

.dsh-empty-small {
  padding: 10px 12px;
  border-radius: 10px;
}

/* Logs */
.dsh-log-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.dsh-progress {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dsh-progress-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsh-text-2);
}

.dsh-progress-track {
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-text) 9%, transparent);
  overflow: hidden;
}

.dsh-progress-bar {
  height: 100%;
  border-radius: inherit;
  background: var(--dsh-brand);
  transition: width 0.22s ease;
}

.dsh-log {
  flex: 1;
  min-height: 180px;
  max-height: 330px;
  overflow-y: auto;
  padding: 10px 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font: 12px/1.68 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  white-space: pre-wrap;
  word-break: break-word;
}

.dsh-log-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 1px 0;
}

.dsh-log-time {
  flex-shrink: 0;
  color: var(--dsh-text-3);
}

.dsh-log-text {
  min-width: 0;
}

.dsh-log-error .dsh-log-text {
  color: var(--dsh-danger);
}

.dsh-log-success .dsh-log-text {
  color: var(--dsh-success);
}

.dsh-log-warning .dsh-log-text {
  color: var(--dsh-warning);
}

/* Plugin manager */
.dsh-plugin-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dsh-plugin-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--dsh-text) 1.5%, transparent);
}

.dsh-plugin-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dsh-plugin-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsh-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-plugin-version {
  font-size: 11px;
  color: var(--dsh-text-3);
}

.dsh-plugin-head .dsh-icon-btn {
  margin-left: auto;
  flex-shrink: 0;
}

.dsh-plugin-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.dsh-tool-chip {
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font: 11px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
}

.dsh-plugin-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--dsh-border);
}

.dsh-code-editor {
  width: 100%;
  min-height: 180px;
  resize: vertical;
  box-sizing: border-box;
  padding: 10px 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 12px;
  outline: none;
  background: var(--dsh-code-bg);
  color: var(--dsh-text);
  font: 12px/1.65 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
}

.dsh-code-editor:focus {
  border-color: var(--dsh-brand);
}

.dsh-errors {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dsh-error-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsh-danger) 30%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsh-danger) 7%, transparent);
  font-size: 12px;
  line-height: 1.55;
  color: var(--dsh-text-2);
  word-break: break-word;
}

.dsh-error-item strong {
  color: var(--dsh-danger);
}

/* Dialogs */
.dsh-dialog-message {
  font-size: 14px;
  line-height: 1.7;
  color: var(--dsh-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.dsh-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.dsh-ask-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.dsh-ask-option {
  width: 100%;
  justify-content: flex-start;
}

.dsh-ask-custom {
  margin-top: 12px;
}

/* Tool cards inside assistant messages */
.dsh-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 10px;
  box-sizing: border-box;
  color: var(--dsh-text);
  font-family: inherit;
}

.dsh-call {
  border: 1px solid var(--dsh-border);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsh-text) 2.5%, transparent);
  overflow: hidden;
}

.dsh-call-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  list-style: none;
  font-size: 13px;
  line-height: 1.5;
  user-select: none;
}

.dsh-call-summary::-webkit-details-marker {
  display: none;
}

.dsh-call-summary:hover {
  background: var(--dsh-hover);
}

.dsh-call-status {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: inline-flex;
  color: var(--dsh-text-3);
}

.dsh-call[data-status='running'] .dsh-call-status {
  color: var(--dsh-brand);
}

.dsh-call[data-status='success'] .dsh-call-status {
  color: var(--dsh-success);
}

.dsh-call[data-status='error'] .dsh-call-status {
  color: var(--dsh-danger);
}

.dsh-call[data-status='waiting'] .dsh-call-status {
  color: var(--dsh-warning);
}

.dsh-call-title {
  flex-shrink: 0;
  max-width: 44%;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dsh-call-target {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--dsh-text-3);
  font: 12px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
}

.dsh-call-chevron {
  flex-shrink: 0;
  display: inline-flex;
  color: var(--dsh-text-3);
  transition: transform 0.15s ease;
}

.dsh-call[open] .dsh-call-chevron {
  transform: rotate(90deg);
}

.dsh-call-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 2px 12px 12px;
  border-top: 1px solid var(--dsh-border);
}

.dsh-call-label {
  padding-top: 8px;
  font-size: 11px;
  line-height: 1.4;
  color: var(--dsh-text-3);
}

.dsh-code,
.dsh-call-result {
  margin: 0;
  max-height: 220px;
  overflow: auto;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font: 12px/1.6 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  white-space: pre-wrap;
  word-break: break-word;
}

/* User messages injected by the bridge are folded to a compact native-looking note. */
.fbb737a4.dsh-compact-message {
  width: 100% !important;
  max-width: 100% !important;
  min-height: 0 !important;
  padding: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: var(--dsw-alias-label-tertiary, #81858c) !important;
  overflow: visible !important;
}

.fbb737a4.dsh-compact-message > *:not(.dsh-result-card) {
  display: none !important;
}

.fbb737a4.dsh-compact-message > .dsh-result-card {
  display: block !important;
}

.ds-message.dsh-compact-message-wrap {
  width: 100% !important;
  max-width: 100% !important;
}

.dsh-result-card {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  overflow: hidden;
  text-align: left;
  transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
}

.dsh-result-card--expanded {
  border-color: var(--dsh-border);
  background: color-mix(in srgb, var(--dsh-text) 2%, transparent);
  box-shadow: 0 2px 12px color-mix(in srgb, var(--dsh-text) 5%, transparent);
}

.dsh-result-head {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  box-sizing: border-box;
  margin: 0;
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #81858c);
  font: inherit;
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
  cursor: pointer;
}

.dsh-result-card--expanded .dsh-result-head {
  padding: 8px 12px;
  color: var(--dsh-text-2);
}

.dsh-result-head:hover {
  color: var(--dsh-text);
}

.dsh-result-icon {
  display: inline-flex;
  flex-shrink: 0;
  color: currentColor;
}

.dsh-result-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dsh-result-chevron {
  display: inline-flex;
  flex-shrink: 0;
  transition: transform 0.18s ease;
}

.dsh-result-head[aria-expanded='true'] .dsh-result-chevron {
  transform: rotate(90deg);
}

.dsh-result-body-wrap {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.22s ease;
}

.dsh-result-card--expanded .dsh-result-body-wrap {
  grid-template-rows: 1fr;
}

.dsh-result-body-inner {
  overflow: hidden;
}

.dsh-result-text {
  margin: 0;
  max-height: 420px;
  overflow: auto;
  padding: 10px 12px;
  border-top: 1px solid var(--dsh-border);
  background: color-mix(in srgb, var(--dsh-text) 1.5%, transparent);
  color: var(--dsh-text-2);
  font: 12px/1.65 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
  white-space: pre-wrap;
  word-break: break-word;
}

.dsh-compact-turn > *:not(.ds-message) {
  display: none !important;
}

.md-code-block.dsh-hidden-tool-block,
pre.dsh-hidden-tool-block {
  display: none !important;
}

/* Toasts use the page's surface and label tokens rather than a separate palette. */
.dsh-toasts {
  position: fixed;
  top: 16px;
  left: 50%;
  z-index: 1400;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transform: translateX(-50%);
  pointer-events: none;
}

.dsh-toast {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(520px, calc(100vw - 32px));
  padding: 9px 14px;
  border: 1px solid var(--dsh-border);
  border-radius: 12px;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
  font-size: 13px;
  line-height: 1.5;
  opacity: 0;
  transform: translateY(-6px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.dsh-toast--show {
  opacity: 1;
  transform: translateY(0);
}

.dsh-toast-icon {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--dsh-text-2);
}

.dsh-toast--error .dsh-toast-icon {
  color: var(--dsh-danger);
}

.dsh-toast--warning .dsh-toast-icon {
  color: var(--dsh-warning);
}

.dsh-toast--success .dsh-toast-icon {
  color: var(--dsh-success);
}

.dsh-toast-text {
  min-width: 0;
  word-break: break-word;
}

/* Standalone options and plugins pages */
.dsh-options-page {
  width: min(680px, calc(100vw - 32px));
  height: min(720px, calc(100vh - 32px));
}

.dsh-plugins-page {
  width: min(780px, calc(100vw - 32px));
  height: min(720px, calc(100vh - 32px));
}

.dsh-options-page .dsh-panel-main,
.dsh-plugins-page .dsh-panel-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0;
  overflow: hidden;
}

.dsh-page-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding: 0 4px 4px 0;
  color: var(--dsh-text);
}

.dsh-tabs {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--dsh-border);
}

.dsh-tab {
  position: relative;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px 8px 0 0;
  background: transparent;
  color: var(--dsh-text-2);
  font: inherit;
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.dsh-tab:hover {
  background: var(--dsh-hover);
  color: var(--dsh-text);
}

.dsh-tab--active {
  color: var(--dsh-text);
}

.dsh-tab--active::after {
  content: '';
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: var(--dsh-brand);
}

/* Ordinary switches for boolean settings */
.dsh-switch {
  position: relative;
  box-sizing: border-box;
  width: 38px;
  height: 22px;
  flex-shrink: 0;
  margin-top: 1px;
  padding: 2px;
  border: 0;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-text) 18%, transparent);
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.dsh-switch--on {
  background: var(--dsh-brand);
}

.dsh-switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.22);
  transform: translateX(0);
  transition: transform 0.18s ease;
}

.dsh-switch--on .dsh-switch-thumb {
  transform: translateX(16px);
}

.dsh-switch:focus-visible,
.dsh-segment:focus-visible,
.dsh-tab:focus-visible,
.dsh-status-btn:focus-visible,
.dsh-result-head:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--dsh-brand) 55%, transparent);
  outline-offset: 2px;
}

/* Rounded-square segmented choice (permission mode) */
.dsh-segmented {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  width: fit-content;
  max-width: 100%;
  box-sizing: border-box;
  padding: 2px;
  border: 1px solid var(--dsh-border);
  border-radius: 10px;
  background: var(--dsh-code-bg);
}

.dsh-segment {
  padding: 6px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsh-text-2);
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.dsh-segment:hover {
  color: var(--dsh-text);
}

.dsh-segment--active {
  background: var(--dsh-bg);
  color: var(--dsh-text);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
}

.dsh-key-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--dsh-code-bg);
  font-size: 13px;
  line-height: 1.5;
  color: var(--dsh-text-2);
}

.dsh-key-summary-text {
  flex: 1;
  min-width: 0;
}

.dsh-update-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dsh-update-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  font-size: 13px;
  line-height: 1.5;
}

.dsh-update-row .dsh-help {
  text-align: right;
  word-break: break-word;
}

.dsh-update-status {
  margin-top: 10px;
}

.dsh-update-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.dsh-update-link {
  display: inline-block;
  margin-top: 8px;
  color: var(--dsh-brand);
}

/* Key popover in the composer action row */
.dsh-key-popover {
  position: fixed;
  z-index: 1350;
  box-sizing: border-box;
  width: min(340px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--dsh-border);
  border-radius: 14px;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.2);
  animation: dsh-pop-in 0.16s ease both;
}

.dsh-key-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.dsh-key-popover-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.dsh-key-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsh-text-3);
  cursor: pointer;
}

.dsh-key-close:hover {
  background: var(--dsh-hover);
  color: var(--dsh-text);
}

.dsh-key-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font-size: 12px;
  line-height: 1.5;
}

.dsh-key-status-text {
  min-width: 0;
  word-break: break-word;
}

.dsh-key-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* Status bar quick controls and log drawer */
.dsh-status-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.dsh-status-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--dsh-text-2);
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.dsh-status-btn:hover {
  background: var(--dsh-hover);
  color: var(--dsh-text);
}

.dsh-status-btn--disconnect:hover {
  color: var(--dsh-danger);
}

.dsh-status-chevron {
  display: inline-flex;
  transition: transform 0.18s ease;
}

.dsh-status-btn--open .dsh-status-chevron {
  transform: rotate(90deg);
}

.dsh-status-logs-wrap {
  display: block;
}

.dsh-status-logs-inner {
  height: 200px;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 2px;
}

.dsh-status-plan {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex-shrink: 0;
  max-height: 96px;
  overflow-y: auto;
  padding: 8px 10px;
  border: 1px solid var(--dsh-border);
  border-radius: 10px;
  background: var(--dsh-code-bg);
}

.dsh-status-plan-head,
.dsh-status-log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dsh-status-log-head {
  flex-shrink: 0;
  padding-top: 2px;
}

.dsh-status-logs-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 10px;
  border: 1px solid var(--dsh-border);
  border-radius: 10px;
  background: var(--dsh-code-bg);
  color: var(--dsh-text-2);
  font: 12px/1.65 ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace;
}

.dsh-status-log-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsh-text-3);
  cursor: pointer;
}

.dsh-status-log-copy:hover {
  background: var(--dsh-hover);
  color: var(--dsh-text);
}

.dsh-plugin-state {
  font-size: 11px;
  color: var(--dsh-text-3);
}

/* Chat artifacts generated by local tools */
.dsh-artifacts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 8px;
  box-sizing: border-box;
}

.dsh-artifact-card {
  width: 100%;
  margin: 0;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--dsh-border);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsh-text) 2.5%, transparent);
}

.dsh-artifact-image-link {
  display: block;
  background: var(--dsh-code-bg);
}

.dsh-artifact-image {
  display: block;
  max-width: 100%;
  max-height: 440px;
  margin: 0 auto;
  object-fit: contain;
}

.dsh-artifact-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  color: var(--dsh-text-2);
  font-size: 12px;
  line-height: 1.5;
  word-break: break-word;
}

.dsh-artifact-open {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  color: var(--dsh-brand);
  font-size: 12px;
  text-decoration: none;
}

.dsh-artifact-open:hover {
  text-decoration: underline;
}

.dsh-artifact-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  color: var(--dsh-brand);
  font-size: 13px;
  line-height: 1.5;
  text-decoration: none;
  word-break: break-all;
}

.dsh-artifact-link:hover {
  text-decoration: underline;
}

.dsh-artifact-link-icon {
  display: inline-flex;
  flex-shrink: 0;
}

.dsh-artifact-link-label {
  min-width: 0;
}

/* Host slots and helper styles for client plugins */
.dsh-plugin-slot {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dsh-plugin-slot[data-dsh-slot='composer'],
.dsh-plugin-slot[data-dsh-slot='chip'],
.dsh-plugin-slot[data-dsh-slot='status'] {
  display: inline-flex;
}

.dsh-plugin-slot[data-dsh-slot='chip'] {
  margin-left: 2px;
}

.dsh-plugin-slot[data-dsh-slot='menu'] {
  display: block;
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--dsh-border);
}

.dsh-plugin-slot[data-dsh-slot='overlay'] {
  display: block;
  position: fixed;
  inset: 0;
  z-index: 1100;
  pointer-events: none;
}

.dsh-plugin-slot[data-dsh-slot='overlay'] > * {
  pointer-events: auto;
}

.dsh-plugin-slot[data-dsh-slot='options'],
.dsh-plugin-slot[data-dsh-slot='plugins'] {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.dsh-plugin-slot:empty {
  display: none;
}

.dsh-plugin-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  box-sizing: border-box;
  min-height: 30px;
  padding: 5px 10px;
  border: 1px solid var(--dsh-border);
  border-radius: 9px;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.dsh-plugin-button:hover {
  background: var(--dsh-hover);
  border-color: var(--dsh-border-strong);
}

.dsh-plugin-button:disabled {
  opacity: 0.55;
  cursor: default;
}

.dsh-plugin-card {
  box-sizing: border-box;
  padding: 12px;
  border: 1px solid var(--dsh-border);
  border-radius: 12px;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.16);
  font: inherit;
  font-size: 13px;
  line-height: 1.6;
}

.dsh-plugin-muted {
  color: var(--dsh-text-3);
  font-size: 12px;
}

.dsh-plugin-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 32px;
  padding: 6px 9px;
  border: 1px solid var(--dsh-border);
  border-radius: 8px;
  background: var(--dsh-bg);
  color: var(--dsh-text);
  font: inherit;
  font-size: 12px;
  outline: none;
}

.dsh-plugin-input:focus {
  border-color: var(--dsh-brand);
}

.dsh-plugin-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  color: var(--dsh-text);
  font-size: 13px;
  cursor: pointer;
}

.dsh-plugin-menu-item:hover {
  background: var(--dsh-hover);
}

/* Match custom scrollable areas to the host theme instead of relying on browser chrome. */
.dsh-scroll,
.dsh-code,
.dsh-call-result,
.dsh-log,
.dsh-code-editor,
.dsh-tab-body,
.dsh-nav,
.dsh-status-logs-list {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--dsh-text, var(--dsw-alias-label-primary, #0f1115)) 24%, transparent)
    transparent;
}

.dsh-scroll::-webkit-scrollbar,
.dsh-code::-webkit-scrollbar,
.dsh-call-result::-webkit-scrollbar,
.dsh-log::-webkit-scrollbar,
.dsh-code-editor::-webkit-scrollbar,
.dsh-tab-body::-webkit-scrollbar,
.dsh-nav::-webkit-scrollbar,
.dsh-status-logs-list::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.dsh-scroll::-webkit-scrollbar-track,
.dsh-code::-webkit-scrollbar-track,
.dsh-call-result::-webkit-scrollbar-track,
.dsh-log::-webkit-scrollbar-track,
.dsh-code-editor::-webkit-scrollbar-track,
.dsh-tab-body::-webkit-scrollbar-track,
.dsh-nav::-webkit-scrollbar-track,
.dsh-status-logs-list::-webkit-scrollbar-track {
  background: transparent;
}

.dsh-scroll::-webkit-scrollbar-thumb,
.dsh-code::-webkit-scrollbar-thumb,
.dsh-call-result::-webkit-scrollbar-thumb,
.dsh-log::-webkit-scrollbar-thumb,
.dsh-code-editor::-webkit-scrollbar-thumb,
.dsh-tab-body::-webkit-scrollbar-thumb,
.dsh-nav::-webkit-scrollbar-thumb,
.dsh-status-logs-list::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsh-text, var(--dsw-alias-label-primary, #0f1115)) 24%, transparent);
  background-clip: content-box;
}

@keyframes dsh-modal-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes dsh-pop-in {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.dsh-modal-wrapper {
  animation: dsh-modal-fade 0.16s ease both;
}

.dsh-modal-wrapper .ds-modal-content {
  animation: dsh-pop-in 0.18s ease both;
}

@media (prefers-reduced-motion: reduce) {
  .dsh-modal-wrapper,
  .dsh-modal-wrapper .ds-modal-content,
  .dsh-key-popover,
  .dsh-toast,
  .dsh-result-body-wrap,
  .dsh-status-logs-wrap,
  .dsh-switch-thumb,
  .dsh-tab,
  .dsh-segment,
  .dsh-progress-bar,
  .dsh-status-chevron,
  .dsh-result-chevron,
  .dsh-entry-dot {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`;

  // src/client/transport.js
  var BridgeRpcError = class extends Error {
    constructor(code, message, status, detail) {
      super(message);
      this.name = "BridgeRpcError";
      this.code = code;
      this.status = status;
      this.detail = detail;
    }
  };
  var BridgeClient = class {
    constructor(store) {
      this.store = store;
    }
    headers(extra = {}) {
      return {
        "Content-Type": "application/json",
        "x-dsh-token": this.store.token,
        ...extra
      };
    }
    async call(method, params = {}, options = {}) {
      const timeout = options.timeoutMs || 3e4;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("\u8BF7\u6C42\u8D85\u65F6")), timeout);
      let response;
      try {
        response = await fetch(`${this.store.baseUrl}/api/rpc`, {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify({ method, params }),
          signal: controller.signal
        });
      } catch (error) {
        clearTimeout(timer);
        if (error?.name === "AbortError") {
          throw new BridgeRpcError("TIMEOUT", `\u672C\u5730\u670D\u52A1\u54CD\u5E94\u8D85\u65F6\uFF08${timeout} ms\uFF09`, 0);
        }
        throw new BridgeRpcError(
          "BRIDGE_UNREACHABLE",
          "\u65E0\u6CD5\u8FDE\u63A5\u672C\u5730\u6865\u63A5\u670D\u52A1\uFF0C\u8BF7\u786E\u8BA4 start.bat \u6B63\u5728\u8FD0\u884C\uFF0C\u5E76\u4E14\u7AEF\u53E3\u4E0E Token \u6B63\u786E\u3002",
          0
        );
      }
      clearTimeout(timer);
      let payload = null;
      try {
        payload = await response.json();
      } catch {
      }
      if (!response.ok || !payload?.ok) {
        const error = payload?.error || {};
        throw new BridgeRpcError(
          error.code || `HTTP_${response.status}`,
          error.message || `\u672C\u5730\u670D\u52A1\u8FD4\u56DE HTTP ${response.status}`,
          response.status,
          error.detail
        );
      }
      return payload.data;
    }
    async fetchFile(relativePath) {
      const query = new URLSearchParams({ path: relativePath });
      let response;
      try {
        response = await fetch(`${this.store.baseUrl}/api/file?${query}`, {
          method: "GET",
          headers: { "x-dsh-token": this.store.token }
        });
      } catch {
        throw new BridgeRpcError("BRIDGE_UNREACHABLE", "\u65E0\u6CD5\u8FDE\u63A5\u672C\u5730\u6865\u63A5\u670D\u52A1", 0);
      }
      if (!response.ok) {
        let message = `\u6587\u4EF6\u83B7\u53D6\u5931\u8D25\uFF08HTTP ${response.status}\uFF09`;
        try {
          const payload = await response.json();
          message = payload?.error?.message || message;
        } catch {
        }
        throw new BridgeRpcError("FILE_FETCH_FAILED", message, response.status);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const filename = match ? decodeURIComponent(match[1]) : relativePath.split("/").pop();
      return { blob, filename };
    }
  };

  // src/client/host.js
  var STOP_ICON_SIGNATURES = ["M2 4.88", "M3.25 3.25", "M4 4h8v8H4z"];
  var SEND_ICON_SIGNATURES = ["M8.3125 0.980206", "M8 2.5L13 7.5", "M2 8l12-6-4 12-2-5-6-1z"];
  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  }
  function pathData(button) {
    return [...button?.querySelectorAll("svg path") || []].map((node) => node.getAttribute("d") || "").join(" ");
  }
  function hasClassPart(button, part) {
    return String(button?.className || "").includes(part);
  }
  var Host = class {
    isVisible(el) {
      return isVisible(el);
    }
    getComposer() {
      const candidates = [
        ...document.querySelectorAll('textarea[name="search"], textarea[placeholder*="DeepSeek"], textarea')
      ].filter(isVisible);
      if (!candidates.length) return null;
      return candidates.find((el) => /DeepSeek/i.test(el.getAttribute("placeholder") || "")) || candidates.find((el) => el.getAttribute("name") === "search") || candidates[candidates.length - 1];
    }
    getComposerContainer(composer = this.getComposer()) {
      if (!composer) return null;
      let el = composer.parentElement;
      for (let i = 0; i < 8 && el; i++, el = el.parentElement) {
        const hasFileInput = !!el.querySelector('input[type="file"]');
        const hasPrimary = [...el.querySelectorAll('[role="button"]')].some(
          (button) => hasClassPart(button, "ds-button--primary") && hasClassPart(button, "ds-button--filled")
        );
        if (hasFileInput && hasPrimary) return el;
      }
      return null;
    }
    getModeToggles(container = this.getComposerContainer()) {
      if (!container) return [];
      return [...container.querySelectorAll(".ds-toggle-button")].filter(
        (el) => !el.closest("[data-dsh-ui]") && !el.classList.contains("dsh-entry") && isVisible(el)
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
        (button) => hasClassPart(button, "ds-button--primary") && hasClassPart(button, "ds-button--filled")
      );
      return filled[filled.length - 1] || null;
    }
    getActionRow(composer = this.getComposer()) {
      const send = this.getSendButton(composer);
      if (!send) return null;
      let el = send.parentElement;
      for (let depth = 0; depth < 5 && el; depth++, el = el.parentElement) {
        const buttons = [...el.children].filter(
          (child) => child.matches?.('[role="button"]') || child.querySelector?.('[role="button"]')
        );
        if (buttons.length >= 2 && el.querySelector('input[type="file"]')) return el;
      }
      return null;
    }
    getAttachButton(container = this.getComposerContainer()) {
      if (!container) return null;
      return [...container.querySelectorAll('[role="button"]')].find(
        (button) => hasClassPart(button, "ds-button--iconLabelPrimary") && isVisible(button) && !button.closest("[data-dsh-ui]") && !button.classList.contains("dsh-icon-action")
      ) || null;
    }
    classifySendButton(button = this.getSendButton()) {
      if (!button) return "missing";
      const data = pathData(button);
      if (STOP_ICON_SIGNATURES.some((part) => data.includes(part)) || button.querySelector("rect")) return "stop";
      if (SEND_ICON_SIGNATURES.some((part) => data.includes(part))) return "send";
      const label = (button.getAttribute("aria-label") || "") + " " + (button.getAttribute("title") || "") + " " + (button.textContent || "");
      if (/stop|停止/i.test(label)) return "stop";
      if (/send|发送/i.test(label)) return "send";
      if (hasClassPart(button, "ds-button--disabled")) return "loading";
      return "unknown";
    }
    isGenerating() {
      const kind = this.classifySendButton();
      if (kind === "missing") return true;
      if (kind === "stop") return true;
      if (kind === "send" || kind === "loading") return false;
      const composer = this.getComposer();
      const send = this.getSendButton(composer);
      if (send && !hasClassPart(send, "ds-button--disabled") && !(composer?.value || "").trim()) return true;
      return false;
    }
    getMessageTurns() {
      const turns = [];
      for (const el of document.querySelectorAll("[data-virtual-list-item-key]")) {
        const key = el.getAttribute("data-virtual-list-item-key");
        if (!key) continue;
        const content = el.querySelector(".ds-assistant-message-main-content");
        if (!content) continue;
        turns.push({ key, el, content });
      }
      return turns;
    }
    getAssistantText(turn) {
      return turn?.content?.innerText || "";
    }
    getUserText(turn) {
      return turn?.el?.querySelector(".fbb737a4")?.innerText || "";
    }
    getLatestAssistantTurn() {
      const turns = this.getMessageTurns();
      return turns.length ? turns[turns.length - 1] : null;
    }
    getFileInput() {
      return document.querySelector('input[type="file"]');
    }
    findNewChatButton() {
      const labels = ["\u5F00\u542F\u65B0\u5BF9\u8BDD", "\u65B0\u5BF9\u8BDD", "New chat"];
      const elements = [...document.querySelectorAll("span, div")].filter(
        (el) => labels.includes((el.textContent || "").trim())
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
    cloneToggle({ label, iconSvg, template = this.getToggleTemplate(), title = "", className = "dsh-entry", dot = true }) {
      let chip;
      if (template) {
        chip = template.cloneNode(true);
      } else {
        chip = document.createElement("div");
        chip.className = "ds-toggle-button ds-toggle-button--m";
        chip.innerHTML = '<div class="ds-toggle-button__icon"><div class="ds-icon" style="font-size: inherit;"></div></div><span></span>';
      }
      chip.removeAttribute("style");
      chip.classList.remove("ds-toggle-button--selected");
      chip.classList.add("dsh-scope");
      if (className) chip.classList.add(className);
      chip.setAttribute("role", "button");
      chip.setAttribute("tabindex", "0");
      chip.setAttribute("aria-pressed", "false");
      if (title) chip.setAttribute("title", title);
      const icon = chip.querySelector(".ds-toggle-button__icon");
      if (icon) {
        icon.innerHTML = `<div class="ds-icon" style="font-size: inherit;">${iconSvg || ""}</div>`;
      }
      let labelEl = chip.querySelector("span");
      if (!labelEl) {
        labelEl = document.createElement("span");
        chip.appendChild(labelEl);
      }
      labelEl.textContent = label;
      chip.querySelector(".dsh-entry-dot")?.remove();
      if (dot) {
        const dotEl = document.createElement("span");
        dotEl.className = "dsh-entry-dot";
        chip.appendChild(dotEl);
      }
      return chip;
    }
    cloneIconAction({ iconSvg, title, ariaLabel, template = this.getAttachButton() }) {
      let button;
      if (template) {
        button = template.cloneNode(true);
      } else {
        button = document.createElement("div");
        button.className = "ds-button ds-button--iconLabelPrimary ds-button--icon ds-button--capsule ds-button--s ds-button--icon-relative-m";
        button.innerHTML = '<div class="ds-button__background"></div><div class="ds-button__icon"></div>';
      }
      button.classList.remove("ds-button--disabled");
      button.classList.remove("dsh-menu-button", "dsh-key-button", "dsh-icon-action");
      button.classList.add("dsh-icon-action");
      button.setAttribute("role", "button");
      button.setAttribute("tabindex", "0");
      if (title) button.setAttribute("title", title);
      if (ariaLabel) button.setAttribute("aria-label", ariaLabel);
      const icon = button.querySelector(".ds-button__icon");
      if (icon) icon.innerHTML = `<div class="ds-icon" style="font-size: inherit;">${iconSvg}</div>`;
      return button;
    }
    getNativeSettingsDialog() {
      return document.querySelector('.ds-modal-content[role="dialog"]');
    }
  };

  // src/client/protocol.js
  var TOOL_LANGS = /* @__PURE__ */ new Set([
    "tool",
    "tools",
    "toolcall",
    "tool-call",
    "tool_call",
    "dsh-tool",
    "dsh_tool",
    "dshtool",
    "dsml"
  ]);
  var TOOL_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;
  var DSML_PIPE = "[|\uFF5C]";
  var DSML_MARK = `(?:${DSML_PIPE}\\s*){1,2}DSML(?:\\s*${DSML_PIPE}){1,2}`;
  var DSML_CALL_WORDS = "(?:calls|tool_calls|function_calls)";
  var DSML_CALLS_BLOCK_RE = new RegExp(
    `<\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b[^>]*>[\\s\\S]*?</\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b\\s*>`,
    "gi"
  );
  var DSML_INVOKE_BLOCK_RE = new RegExp(
    `<\\s*${DSML_MARK}\\s*invoke\\b[^>]*>[\\s\\S]*?</\\s*${DSML_MARK}\\s*invoke\\b\\s*>`,
    "gi"
  );
  var DSML_INVOKE_OPEN_RE = new RegExp(`^\\s*<\\s*${DSML_MARK}\\s*invoke\\b([^>]*)>`, "i");
  var DSML_INVOKE_CLOSE_RE = new RegExp(`</\\s*${DSML_MARK}\\s*invoke\\b\\s*>\\s*$`, "i");
  var DSML_PARAM_RE = new RegExp(
    `<\\s*${DSML_MARK}\\s*parameter\\b([^>]*)>([\\s\\S]*?)</\\s*${DSML_MARK}\\s*parameter\\b\\s*>`,
    "gi"
  );
  var DSML_CALLS_OPEN_RE = new RegExp(`^\\s*<\\s*${DSML_MARK}\\s*${DSML_CALL_WORDS}\\b`, "i");
  var DSML_ANY_TAG_RE = new RegExp(
    `<\\s*${DSML_MARK}\\s*(?:${DSML_CALL_WORDS}|invoke|parameter)\\b`,
    "i"
  );
  var callSequence = 0;
  function makeCallId(prefix = "call") {
    callSequence++;
    return `${prefix}-${Date.now().toString(36)}-${callSequence.toString(36)}`;
  }
  function normalizeLang(lang) {
    return String(lang || "").trim().toLowerCase();
  }
  function isToolLang(lang) {
    return TOOL_LANGS.has(normalizeLang(lang));
  }
  function unwrapArgs(raw, explicit) {
    if (raw === void 0 || raw === null) return { ok: true, args: {} };
    let value = raw;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (!trimmed) return { ok: true, args: {} };
      try {
        value = JSON.parse(trimmed);
      } catch {
        return { ok: false, message: "args \u4E0D\u662F\u5408\u6CD5 JSON" };
      }
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, message: "args \u5FC5\u987B\u662F JSON \u5BF9\u8C61" };
    }
    return { ok: true, args: value };
  }
  function makeCall(raw, meta) {
    const name = String(raw.name || "").trim();
    if (!TOOL_NAME_RE.test(name)) {
      return { error: `\u5DE5\u5177\u540D\u65E0\u6548: ${name || "(\u7A7A)"}` };
    }
    const parsedArgs = unwrapArgs(raw.args, meta.explicit);
    if (!parsedArgs.ok) return { error: parsedArgs.message };
    return {
      call: {
        id: typeof raw.id === "string" && raw.id ? raw.id : makeCallId(),
        name,
        args: parsedArgs.args,
        source: meta.source,
        lang: meta.lang,
        raw: meta.raw
      }
    };
  }
  function parseJsonPayload(payload, { lang, raw, explicitOnly }) {
    const calls = [];
    const errors = [];
    const isExplicit = (value) => value && typeof value === "object" && !Array.isArray(value) && (Object.prototype.hasOwnProperty.call(value, "tool") || Object.prototype.hasOwnProperty.call(value, "calls"));
    const items = [];
    if (Array.isArray(payload)) {
      items.push(...payload.map((item) => ({ item, explicit: true })));
    } else if (payload && typeof payload === "object" && Array.isArray(payload.calls)) {
      items.push(...payload.calls.map((item) => ({ item, explicit: true })));
    } else if (payload && typeof payload === "object") {
      const explicit = isExplicit(payload);
      if (explicitOnly && !explicit) {
        return { calls, errors };
      }
      items.push({ item: payload, explicit });
    } else {
      errors.push({ message: "\u5DE5\u5177\u4EE3\u7801\u5757\u5FC5\u987B\u5305\u542B JSON \u5BF9\u8C61\u6216\u6570\u7EC4", raw, lang });
      return { calls, errors };
    }
    for (const { item, explicit } of items) {
      const value = item && typeof item === "object" && !Array.isArray(item) && item.call && typeof item.call === "object" ? item.call : item;
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        errors.push({ message: "\u5DE5\u5177\u8C03\u7528\u9879\u5FC5\u987B\u662F JSON \u5BF9\u8C61", raw, lang });
        continue;
      }
      const name = value.tool || value.name || value.toolName;
      if (!name) {
        errors.push({ message: "\u7F3A\u5C11 tool \u5B57\u6BB5", raw, lang });
        continue;
      }
      const args = value.args ?? value.arguments ?? value.params ?? value.input ?? {};
      const made = makeCall(
        { id: value.id, name, args },
        { source: "json", lang, raw, explicit: explicit || isToolLang(lang) }
      );
      if (made.error) errors.push({ message: made.error, raw, lang });
      else calls.push(made.call);
    }
    return { calls, errors };
  }
  function decodeXml(value) {
    const text = String(value || "").trim();
    const cdata = text.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
    if (cdata) return cdata[1];
    return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  }
  function hasDsmlMarkers(text) {
    return DSML_ANY_TAG_RE.test(String(text || ""));
  }
  function findRegexRanges(source, regex) {
    const ranges = [];
    const re = new RegExp(regex.source, "gi");
    let match;
    while (match = re.exec(source)) {
      ranges.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
      if (!match[0].length) re.lastIndex++;
    }
    return ranges;
  }
  function findDsmlInvokeRanges(text) {
    return findRegexRanges(String(text || ""), DSML_INVOKE_BLOCK_RE);
  }
  function findDsmlCallRanges(text) {
    const source = String(text || "");
    const ranges = [
      ...findRegexRanges(source, DSML_CALLS_BLOCK_RE),
      ...findRegexRanges(source, DSML_INVOKE_BLOCK_RE)
    ].sort((a, b) => a.start - b.start || b.end - a.end);
    const merged = [];
    for (const range of ranges) {
      if (merged.some((existing) => range.start >= existing.start && range.end <= existing.end)) continue;
      merged.push(range);
    }
    return merged;
  }
  function parseDsmlAttributes(raw) {
    const attrs = {};
    for (const match of String(raw || "").matchAll(
      /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g
    )) {
      const key = match[1].toLowerCase();
      attrs[key] = decodeXml(match[2] ?? match[3] ?? match[4] ?? "");
    }
    return attrs;
  }
  function decodeDsmlValue(raw, stringFlag) {
    const text = String(raw ?? "");
    const flag = String(stringFlag ?? "").trim().toLowerCase();
    if (flag === "false") {
      try {
        return JSON.parse(text.trim());
      } catch {
        return text.trim();
      }
    }
    const decoded = decodeXml(text);
    if (flag === "true") return decoded;
    try {
      const parsed = JSON.parse(decoded);
      if (parsed === null || typeof parsed !== "string") return parsed;
    } catch {
    }
    return decoded;
  }
  function parseDsmlInvoke(text, meta) {
    const block = String(text || "").trim();
    const open = block.match(DSML_INVOKE_OPEN_RE);
    if (!open) {
      return {
        calls: [],
        errors: [{ message: "DSML \u5DE5\u5177\u8C03\u7528\u7F3A\u5C11 invoke \u6807\u7B7E", raw: block.slice(0, 4e3), lang: meta.lang }]
      };
    }
    const attrs = parseDsmlAttributes(open[1]);
    const name = String(attrs.name || "").trim();
    if (!name) {
      return {
        calls: [],
        errors: [{ message: "DSML invoke \u7F3A\u5C11 name \u5C5E\u6027", raw: block.slice(0, 4e3), lang: meta.lang }]
      };
    }
    const errors = [];
    const args = {};
    let inner = block.slice(open[0].length).replace(new RegExp(DSML_INVOKE_CLOSE_RE.source, "i"), "");
    const paramRe = new RegExp(DSML_PARAM_RE.source, "gi");
    let paramMatch;
    while (paramMatch = paramRe.exec(inner)) {
      const paramAttrs = parseDsmlAttributes(paramMatch[1]);
      const paramName = String(paramAttrs.name || "").trim();
      if (!paramName) {
        errors.push({
          message: "DSML parameter \u7F3A\u5C11 name \u5C5E\u6027",
          raw: paramMatch[0].slice(0, 4e3),
          lang: meta.lang
        });
        continue;
      }
      args[paramName] = decodeDsmlValue(paramMatch[2], paramAttrs.string);
    }
    const remainder = inner.replace(new RegExp(DSML_PARAM_RE.source, "gi"), "").trim();
    if (remainder.startsWith("{")) {
      try {
        const direct = JSON.parse(remainder);
        if (direct && typeof direct === "object" && !Array.isArray(direct)) Object.assign(args, direct);
      } catch (error) {
        errors.push({
          message: "DSML invoke \u5185\u7684 JSON \u53C2\u6570\u89E3\u6790\u5931\u8D25: " + error.message,
          raw: block.slice(0, 4e3),
          lang: meta.lang
        });
      }
    }
    const made = makeCall(
      { id: attrs.id, name, args },
      { source: "dsml", lang: meta.lang, raw: block.slice(0, 4e3), explicit: true }
    );
    if (made.error) errors.push({ message: made.error, raw: block.slice(0, 4e3), lang: meta.lang });
    else return { calls: [made.call], errors };
    return { calls: [], errors };
  }
  function parseDsmlBlocks(text, meta) {
    const calls = [];
    const errors = [];
    const ranges = findDsmlCallRanges(text);
    if (!ranges.length) {
      if (hasDsmlMarkers(text)) {
        errors.push({
          message: "\u68C0\u6D4B\u5230 DSML \u5DE5\u5177\u8C03\u7528\u6807\u8BB0\uFF0C\u4F46\u6CA1\u6709\u5B8C\u6574\u7684 calls/invoke \u7ED3\u6784",
          raw: String(text).slice(0, 4e3),
          lang: meta.lang
        });
      }
      return { calls, errors };
    }
    for (const range of ranges) {
      const block = range.text;
      if (DSML_CALLS_OPEN_RE.test(block)) {
        const invokes = findDsmlInvokeRanges(block);
        if (!invokes.length) {
          errors.push({
            message: "DSML calls \u5757\u4E2D\u6CA1\u6709\u5B8C\u6574\u7684 invoke",
            raw: block.slice(0, 4e3),
            lang: meta.lang
          });
          continue;
        }
        for (const invoke of invokes) {
          const parsed = parseDsmlInvoke(invoke.text, meta);
          calls.push(...parsed.calls);
          errors.push(...parsed.errors);
        }
      } else {
        const parsed = parseDsmlInvoke(block, meta);
        calls.push(...parsed.calls);
        errors.push(...parsed.errors);
      }
    }
    if (!calls.length && !errors.length && hasDsmlMarkers(text)) {
      errors.push({
        message: "\u68C0\u6D4B\u5230 DSML \u5DE5\u5177\u8C03\u7528\u6807\u8BB0\uFF0C\u4F46\u65E0\u6CD5\u89E3\u6790\u51FA\u5DE5\u5177\u8C03\u7528",
        raw: String(text).slice(0, 4e3),
        lang: meta.lang
      });
    }
    return { calls, errors };
  }
  function maskCdata(text) {
    const values = [];
    const masked = String(text).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, value) => {
      const token = `\0CDATA${values.length}\0`;
      values.push(value);
      return token;
    });
    return { masked, values };
  }
  function unmaskValue(value, values) {
    return String(value).replace(/\u0000CDATA(\d+)\u0000/g, (_, index) => values[Number(index)] ?? "");
  }
  function extractXmlToolcalls(text) {
    const source = String(text || "");
    const results = [];
    let cursor = 0;
    while (cursor < source.length) {
      const startMatch = /<toolcall(?:\s[^>]*)?>/i.exec(source.slice(cursor));
      if (!startMatch) break;
      const start = cursor + startMatch.index;
      let index = start + startMatch[0].length;
      let depth = 1;
      let end = -1;
      while (index < source.length) {
        if (source.startsWith("<![CDATA[", index)) {
          const close = source.indexOf("]]>", index + 9);
          if (close < 0) break;
          index = close + 3;
          continue;
        }
        if (/^<toolcall(?:\s[^>]*)?>/i.test(source.slice(index))) {
          depth++;
          index += source.slice(index).match(/^<toolcall(?:\s[^>]*)?>/i)[0].length;
          continue;
        }
        if (/^<\/toolcall\s*>/i.test(source.slice(index))) {
          depth--;
          if (depth === 0) {
            end = index + source.slice(index).match(/^<\/toolcall\s*>/i)[0].length;
            break;
          }
          index += source.slice(index).match(/^<\/toolcall\s*>/i)[0].length;
          continue;
        }
        index++;
      }
      if (end > 0) {
        results.push(source.slice(start, end));
        cursor = end;
      } else {
        cursor = start + startMatch[0].length;
      }
    }
    return results;
  }
  function parseXmlBlock(xml, meta) {
    const calls = [];
    const errors = [];
    for (const block of extractXmlToolcalls(xml)) {
      const open = block.match(/^<toolcall(?:\s[^>]*)?>/i);
      const close = block.match(/<\/toolcall\s*>$/i);
      const inner = block.slice(open ? open[0].length : 0, close ? block.length - close[0].length : block.length);
      const { masked, values } = maskCdata(inner);
      const withoutOptions = masked.replace(/<options\b[^>]*>[\s\S]*?<\/options\s*>/gi, "");
      const opMatch = withoutOptions.match(/<(op|tool|name)\b[^>]*>([\s\S]*?)<\/\1\s*>/i);
      if (!opMatch) {
        errors.push({ message: "toolcall \u7F3A\u5C11 op \u6807\u7B7E", raw: block, lang: meta.lang });
        continue;
      }
      const name = decodeXml(unmaskValue(opMatch[2], values).trim());
      const args = {};
      const optionBlock = masked.match(/<options\b[^>]*>([\s\S]*?)<\/options\s*>/i);
      if (optionBlock) {
        const options = [];
        for (const match of optionBlock[1].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option\s*>/gi)) {
          options.push(decodeXml(unmaskValue(match[1], values).trim()));
        }
        if (options.length) args.options = options;
      }
      for (const match of withoutOptions.matchAll(/<([a-zA-Z][a-zA-Z0-9_-]*)\b[^>]*>([\s\S]*?)<\/\1\s*>/g)) {
        const tag = match[1];
        if (["op", "tool", "name", "options", "option", "toolcall"].includes(tag.toLowerCase())) continue;
        const value = decodeXml(unmaskValue(match[2], values).trim());
        if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(tag)) args[tag] = value;
      }
      const made = makeCall({ name, args }, { source: "xml", lang: meta.lang, raw: block, explicit: true });
      if (made.error) errors.push({ message: made.error, raw: block, lang: meta.lang });
      else calls.push(made.call);
    }
    return { calls, errors };
  }
  function parseToolBlocks(blocks = []) {
    const calls = [];
    const errors = [];
    for (const block of blocks) {
      if (!block || typeof block.text !== "string") continue;
      const lang = normalizeLang(block.lang);
      const text = block.text.trim();
      if (!text) continue;
      const toolLang = isToolLang(lang);
      const hasDsml = hasDsmlMarkers(text);
      if (hasDsml && (toolLang || !lang)) {
        const parsed2 = parseDsmlBlocks(text, { lang });
        calls.push(...parsed2.calls);
        errors.push(...parsed2.errors);
        continue;
      }
      if (/<toolcall(?:\s[^>]*)?>/i.test(text) && (toolLang || !lang && text.startsWith("<toolcall"))) {
        const parsed2 = parseXmlBlock(text, { lang });
        calls.push(...parsed2.calls);
        errors.push(...parsed2.errors);
        continue;
      }
      const startsJson = text.startsWith("{") || text.startsWith("[");
      if (!startsJson) {
        if (toolLang) {
          errors.push({ message: "\u5DE5\u5177\u4EE3\u7801\u5757\u4E0D\u662F\u5408\u6CD5 JSON\uFF0C\u4E5F\u6CA1\u6709\u627E\u5230 <toolcall> \u6807\u7B7E", raw: text, lang });
        }
        continue;
      }
      let payload;
      try {
        payload = JSON.parse(text);
      } catch (error) {
        if (toolLang) errors.push({ message: "JSON \u89E3\u6790\u5931\u8D25: " + error.message, raw: text, lang });
        continue;
      }
      const explicit = Array.isArray(payload) || payload && typeof payload === "object" && (Object.prototype.hasOwnProperty.call(payload, "tool") || Object.prototype.hasOwnProperty.call(payload, "calls"));
      if (!toolLang && !explicit) continue;
      const parsed = parseJsonPayload(payload, { lang, raw: text, explicitOnly: !toolLang });
      calls.push(...parsed.calls);
      errors.push(...parsed.errors);
    }
    return { calls, errors };
  }
  function findCodeLanguage(pre) {
    const block = pre.closest(".md-code-block");
    if (!block) return "";
    const banner = block.querySelector(".md-code-block-banner") || block.querySelector('[class*="banner"]');
    if (!banner) return "";
    const candidates = [...banner.querySelectorAll("*")].filter((el) => el.children.length === 0);
    for (const el of candidates) {
      const value = (el.textContent || "").trim();
      if (/^[a-zA-Z0-9_+#.-]{1,24}$/.test(value) && !/^(copy|download|run|复制|下载|运行)$/i.test(value)) {
        return value;
      }
    }
    return "";
  }
  function extractBlocksFromAssistant(contentEl, host) {
    const blocks = [];
    if (!contentEl) return blocks;
    const pres = [...contentEl.querySelectorAll("pre")];
    for (const pre of pres) {
      if (pre.closest("[data-dsh-ui]")) continue;
      blocks.push({ text: pre.textContent || "", lang: host?.codeLanguage?.(pre) || findCodeLanguage(pre) });
    }
    if (!blocks.length) {
      const raw = contentEl.innerText || "";
      for (const match of raw.matchAll(/```([^\n`]*)\n([\s\S]*?)```/g)) {
        blocks.push({ text: match[2], lang: match[1].trim() });
      }
    }
    try {
      const clone = contentEl.cloneNode(true);
      clone.querySelectorAll("pre, .md-code-block, [data-dsh-ui]").forEach((node) => node.remove());
      const loose = (clone.textContent || "").replace(/```[\s\S]*?```/g, "");
      const ranges = findDsmlCallRanges(loose);
      if (ranges.length && !loose.slice(ranges[ranges.length - 1].end).trim()) {
        blocks.push({ text: loose, lang: "dsml" });
      }
    } catch {
    }
    return blocks;
  }

  // src/client/runtime.js
  var RESULT_PREFIX = "\u3010\u672C\u5730\u5DE5\u5177\u7ED3\u679C\u3011";
  var TASK_PREFIX = "\u3010\u672C\u5730\u667A\u80FD\u4F53\u4EFB\u52A1\u3011";
  var RESUME_PREFIX = "\u3010\u672C\u5730\u667A\u80FD\u4F53\u7EED\u884C\u3011";
  var QUIET_MS = 900;
  var MAX_RESULT_CHARS = 12e4;
  var TASK_STORAGE_KEY = "dsh.activeTask";
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function makeId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  function timeLabel(date = /* @__PURE__ */ new Date()) {
    return date.toLocaleTimeString("zh-CN", { hour12: false });
  }
  function truncated(text, max = MAX_RESULT_CHARS) {
    const value = String(text ?? "");
    if (value.length <= max) return value;
    return value.slice(0, max) + `
... (\u7ED3\u679C\u5DF2\u622A\u65AD\uFF0C\u539F\u59CB\u957F\u5EA6 ${value.length} \u5B57\u7B26)`;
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
    return String(value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  }
  var Runtime = class {
    constructor({ host, store, bridge, ui }) {
      this.host = host;
      this.store = store;
      this.bridge = bridge;
      this.ui = ui;
      this.settings = store.settings;
      this.workspace = store.workspace;
      this.serverWorkspace = "";
      this.token = store.token;
      this.armed = false;
      this.running = false;
      this.paused = false;
      this.phase = "off";
      this.interjectQueue = [];
      this.tools = /* @__PURE__ */ new Map();
      this.toolCount = 0;
      this.localTools = [
        {
          name: "ui.ask",
          title: "\u8BE2\u95EE\u7528\u6237",
          description: "\u5411\u7528\u6237\u5C55\u793A\u95EE\u9898\u5E76\u7B49\u5F85\u9009\u62E9\u6216\u8F93\u5165\u3002\u82E5\u95EE\u9898\u6216\u9009\u9879\u6D89\u53CA\u505C\u6B62\u3001\u7ED3\u675F\u6216\u662F\u5426\u7EE7\u7EED\u64CD\u4F5C\uFF0C\u4E0D\u8981\u5728\u63D0\u95EE\u4E2D\u9644\u5E26\u6267\u884C\u603B\u7ED3\uFF1B\u5148\u786E\u8BA4\u7528\u6237\u662F\u5426\u505C\u6B62\u6216\u7EE7\u7EED\uFF0C\u7B49\u7B54\u590D\u540E\u518D\u5355\u72EC\u51B3\u5B9A\u662F\u5426\u53D1\u9001\u603B\u7ED3\u3002",
          args: [
            { name: "question", type: "string", required: true, description: "\u8981\u95EE\u7528\u6237\u7684\u95EE\u9898" },
            { name: "options", type: "array", required: false, description: "\u53EF\u9009\u7B54\u6848\u6570\u7EC4" }
          ],
          risk: "ui",
          source: "local",
          local: true,
          execute: async (args) => {
            const result = await this.ui.ask(String(args.question || ""), Array.isArray(args.options) ? args.options.map(String) : []);
            if (result.cancelled) return "\u7528\u6237\u53D6\u6D88\u4E86\u8FD9\u6B21\u9009\u62E9\u3002";
            return `\u7528\u6237\u7684\u9009\u62E9: ${result.choice}`;
          }
        },
        {
          name: "chat.attach",
          title: "\u6DFB\u52A0\u9644\u4EF6",
          description: "\u628A\u5DE5\u4F5C\u533A\u6587\u4EF6\u653E\u5165 DeepSeek \u539F\u8F93\u5165\u6846\u7684\u9644\u4EF6\u533A\u3002\u8FD9\u662F\u8BA9 AI \u770B\u5230\u56FE\u7247\u5185\u5BB9\u7684\u552F\u4E00\u65B9\u5F0F\uFF1Bfs.read\u3001ui.show_image\u3001open_file \u7B49\u5DE5\u5177\u90FD\u4E0D\u4F1A\u628A\u56FE\u7247\u89C6\u89C9\u5185\u5BB9\u63D0\u4F9B\u7ED9 AI\u3002",
          args: [{ name: "path", type: "string", required: true, description: "\u5DE5\u4F5C\u533A\u6587\u4EF6\u8DEF\u5F84" }],
          risk: "ui",
          source: "local",
          local: true,
          execute: (args) => this.attachFile(String(args.path || ""))
        },
        {
          name: "ui.show_image",
          title: "\u5728\u804A\u5929\u5185\u5C55\u793A\u56FE\u7247",
          description: "\u8BFB\u53D6\u5DE5\u4F5C\u533A\u56FE\u7247\u5E76\u5728\u5F53\u524D\u804A\u5929\u4E2D\u5411\u7528\u6237\u5C55\u793A\u81EA\u5B9A\u4E49\u56FE\u7247\u5361\u7247\u3002\u53EA\u5F71\u54CD\u7528\u6237\u754C\u9762\uFF0CAI \u770B\u4E0D\u5230\u56FE\u7247\u5185\u5BB9\uFF1B\u8981\u8BA9 AI \u8BFB\u53D6\u56FE\u7247\u5185\u5BB9\u5FC5\u987B\u4F7F\u7528 chat.attach\u3002",
          args: [
            { name: "path", type: "string", required: true, description: "\u5DE5\u4F5C\u533A\u56FE\u7247\u8DEF\u5F84" },
            { name: "caption", type: "string", required: false, description: "\u56FE\u7247\u8BF4\u660E" }
          ],
          risk: "ui",
          source: "local",
          local: true,
          execute: async (args) => {
            const relativePath = String(args.path || "").trim();
            if (!relativePath) throw new Error("\u7F3A\u5C11 path");
            const { blob, filename } = await this.bridge.fetchFile(relativePath);
            const type = String(blob?.type || "").toLowerCase();
            const imageExtension = /\.(apng|avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(filename || relativePath);
            if (!type.startsWith("image/") && !imageExtension) {
              throw new Error(`\u4E0D\u662F\u53EF\u5C55\u793A\u7684\u56FE\u7247\u6587\u4EF6: ${filename || relativePath}`);
            }
            const url = URL.createObjectURL(blob);
            const shown = this.ui.addImageCard(this.currentTurn?.key, {
              url,
              filename,
              caption: String(args.caption || "").trim()
            });
            if (!shown) {
              URL.revokeObjectURL(url);
              throw new Error("\u65E0\u6CD5\u5728\u5F53\u524D\u804A\u5929\u4E2D\u63D2\u5165\u56FE\u7247\u5361\u7247");
            }
            return `\u5DF2\u5728\u804A\u5929\u5185\u5411\u7528\u6237\u5C55\u793A\u56FE\u7247 ${filename}\u3002\u8FD9\u53EA\u8BA9\u7528\u6237\u770B\u5230\uFF0CAI \u770B\u4E0D\u5230\u56FE\u7247\u5185\u5BB9\uFF1B\u8981\u8BA9 AI \u8BFB\u53D6\u56FE\u7247\u5FC5\u987B\u4F7F\u7528 chat.attach\u3002`;
          }
        },
        {
          name: "ui.open_url",
          title: "\u6253\u5F00\u7F51\u9875",
          description: "\u5728\u6D4F\u89C8\u5668\u65B0\u6807\u7B7E\u9875\u6253\u5F00\u4E00\u4E2A http/https \u7F51\u9875\u3002\u53EA\u6253\u5F00\u9875\u9762\uFF0C\u4E0D\u4F1A\u628A\u7F51\u9875\u5185\u5BB9\u52A0\u5165 AI \u4E0A\u4E0B\u6587\uFF1B\u5F39\u7A97\u88AB\u963B\u6B62\u65F6\u4F1A\u5728\u804A\u5929\u5185\u7559\u4E0B\u94FE\u63A5\u5361\u7247\u3002",
          args: [{ name: "url", type: "string", required: true, description: "http/https \u7F51\u5740" }],
          risk: "ui",
          source: "local",
          local: true,
          execute: (args) => {
            const raw = String(args.url || "").trim();
            let parsed;
            try {
              parsed = new URL(raw);
            } catch {
              throw new Error("\u7F51\u5740\u683C\u5F0F\u65E0\u6548");
            }
            if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("\u53EA\u5141\u8BB8 http/https \u7F51\u5740");
            if (this.tryOpenTab(parsed.href)) {
              return `\u5DF2\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00 ${parsed.href}\u3002AI \u4E0D\u4F1A\u81EA\u52A8\u8BFB\u53D6\u7F51\u9875\u5185\u5BB9\u3002`;
            }
            this.ui.addLinkCard(this.currentTurn?.key, {
              url: parsed.href,
              label: parsed.href,
              caption: "\u6D4F\u89C8\u5668\u963B\u6B62\u4E86\u81EA\u52A8\u6253\u5F00\uFF0C\u8BF7\u70B9\u51FB\u6253\u5F00\u3002"
            });
            return `\u6D4F\u89C8\u5668\u963B\u6B62\u4E86\u81EA\u52A8\u6253\u5F00 ${parsed.href}\uFF0C\u5DF2\u5728\u804A\u5929\u5185\u653E\u7F6E\u94FE\u63A5\u5361\u7247\u3002`;
          }
        },
        {
          name: "ui.open_file",
          title: "\u6253\u5F00\u5DE5\u4F5C\u533A\u6587\u4EF6",
          description: "\u628A\u5DE5\u4F5C\u533A\u6587\u4EF6\u6253\u5F00\u6216\u9884\u89C8\u5728\u6D4F\u89C8\u5668\u65B0\u6807\u7B7E\u9875\u3002\u53EA\u5F71\u54CD\u7528\u6237\u754C\u9762\uFF0C\u4E0D\u4F1A\u628A\u6587\u4EF6\u5185\u5BB9\u8BFB\u5165 AI \u4E0A\u4E0B\u6587\uFF1B\u5F39\u7A97\u88AB\u963B\u6B62\u65F6\u4F1A\u5728\u804A\u5929\u5185\u7559\u4E0B\u6587\u4EF6\u94FE\u63A5\u5361\u7247\u3002",
          args: [{ name: "path", type: "string", required: true, description: "\u5DE5\u4F5C\u533A\u6587\u4EF6\u8DEF\u5F84" }],
          risk: "ui",
          source: "local",
          local: true,
          execute: async (args) => {
            const relativePath = String(args.path || "").trim();
            if (!relativePath) throw new Error("\u7F3A\u5C11 path");
            const { blob, filename } = await this.bridge.fetchFile(relativePath);
            const url = URL.createObjectURL(blob);
            if (this.tryOpenTab(url)) {
              return `\u5DF2\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00\u6587\u4EF6 ${filename}\u3002AI \u4E0D\u4F1A\u81EA\u52A8\u8BFB\u53D6\u6587\u4EF6\u5185\u5BB9\u3002`;
            }
            this.ui.addLinkCard(this.currentTurn?.key, {
              url,
              label: filename,
              caption: "\u6D4F\u89C8\u5668\u963B\u6B62\u4E86\u81EA\u52A8\u6253\u5F00\uFF0C\u8BF7\u70B9\u51FB\u6253\u5F00\u6587\u4EF6\u3002"
            });
            return `\u6D4F\u89C8\u5668\u963B\u6B62\u4E86\u81EA\u52A8\u6253\u5F00\u6587\u4EF6 ${filename}\uFF0C\u5DF2\u5728\u804A\u5929\u5185\u653E\u7F6E\u6587\u4EF6\u94FE\u63A5\u5361\u7247\u3002`;
          }
        },
        {
          name: "task.plan",
          title: "\u66F4\u65B0\u4EFB\u52A1\u8BA1\u5212",
          description: "\u8BBE\u7F6E\u6216\u66F4\u65B0\u5F53\u524D\u4EFB\u52A1\u7684\u6B65\u9AA4\u6E05\u5355\uFF0C\u4FBF\u4E8E\u6309\u6B65\u9AA4\u63A8\u8FDB\u548C\u5411\u7528\u6237\u5C55\u793A\u8FDB\u5EA6\u3002",
          args: [
            { name: "steps", type: "array", required: true, description: "\u6B65\u9AA4\u6570\u7EC4\uFF1B\u6BCF\u9879\u53EF\u4EE5\u662F\u5B57\u7B26\u4E32\u6216 {text,status}" },
            { name: "note", type: "string", required: false, description: "\u53EF\u9009\u7684\u8BA1\u5212\u8BF4\u660E" }
          ],
          risk: "ui",
          source: "local",
          local: true,
          execute: (args) => {
            const steps = (Array.isArray(args.steps) ? args.steps : []).map((step, index) => {
              if (typeof step === "string") return { id: index + 1, text: step, status: "pending" };
              return {
                id: index + 1,
                text: String(step?.text || step?.title || "").trim(),
                status: ["pending", "active", "done", "blocked"].includes(step?.status) ? step.status : "pending"
              };
            }).filter((step) => step.text);
            this.plan = steps;
            this.planNote = String(args.note || "").trim();
            this.saveTask();
            this.emit();
            return `\u8BA1\u5212\u5DF2\u66F4\u65B0\uFF0C\u5171 ${steps.length} \u6B65\u3002`;
          }
        }
      ];
      this.handledTurns = /* @__PURE__ */ new Set();
      this.turnStates = /* @__PURE__ */ new Map();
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
      this.planNote = "";
      this.goal = "";
      this.totalToolCalls = 0;
      this.startedAt = 0;
      this.taskChatUrl = "";
      this.toolExecCount = 0;
      this.idleSince = Date.now();
      this.lastUrl = location.href;
      this.ignoreNextRoute = false;
      this.routeGraceUntil = 0;
      this.programmaticSend = false;
      this.captchaDetected = false;
      this.connectionState = { ok: null, message: "", checkedAt: 0 };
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
          elapsedMs: this.startedAt ? Math.max(0, Date.now() - this.startedAt) : 0
        },
        connectionState: this.connectionState,
        resumable: this.canResume(),
        currentTurn: this.currentTurn ? { key: this.currentTurn.key, busy: this.currentTurnBusy } : null
      };
    }
    emit() {
      this.ui.update(this.snapshot());
    }
    log(text, level = "info") {
      const entry = { time: timeLabel(), level, text: String(text) };
      this.ui.appendLog(entry);
      if (level === "error") console.warn("[WebtoHarness]", text);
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
      window.addEventListener("beforeunload", this.beforeUnloadHandler);
      this.emit();
      if (this.store.token) {
        this.bridge.call("bridge.info", {}, { timeoutMs: 3500 }).then((info) => {
          if (!this.workspace) {
            this.workspace = info.workspace;
            this.store.workspace = info.workspace;
            this.store.addRecent(info.workspace);
          }
          this.serverWorkspace = info.workspace;
          this.connectionState = this.connectionStateFromInfo(info);
          this.emit();
        }).catch(() => {
        });
      }
      if (this.canResume() && !this.resumeToastShown) {
        this.resumeToastShown = true;
        this.ui.toast("\u53D1\u73B0\u4E0A\u6B21\u672A\u5B8C\u6210\u7684\u672C\u5730\u4EFB\u52A1\uFF0C\u53EF\u5728\u201C\u672C\u5730\u4E92\u8054\u201D\u83DC\u5355\u4E2D\u6062\u590D\u3002", "info", 5e3);
      }
    }
    installSendCapture() {
      if (this.sendCaptureInstalled) return;
      this.sendCaptureInstalled = true;
      const handle = (event, source) => {
        if (this.programmaticSend) return;
        const composer = this.host.getComposer();
        if (!composer) return;
        if (source === "key") {
          if (event.target !== composer) return;
          if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
          if (event.isComposing || event.keyCode === 229) return;
        } else {
          const targetButton = event.target?.closest?.('[role="button"]');
          if (!targetButton || targetButton !== this.host.getSendButton(composer)) return;
        }
        if (this.compressing) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          this.ui.toast("\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587\uFF0C\u8BF7\u7A0D\u5019", "info", 3e3);
          return;
        }
        const text = (composer.value || "").trim();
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
        if (this.submitInterject(text)) this.setComposerValue(composer, "");
      };
      document.addEventListener("click", (event) => handle(event, "click"), true);
      document.addEventListener("keydown", (event) => handle(event, "key"), true);
    }
    isBusyForInterjection() {
      if (!this.running) return false;
      if (this.currentTurn || this.processing || this.sendingMessage || this.flushingInterject) return true;
      if (this.host.isGenerating()) return true;
      return ["running", "cooling", "waiting", "thinking", "returning"].includes(this.phase);
    }
    readSavedTask() {
      try {
        const raw = localStorage.getItem(TASK_STORAGE_KEY);
        if (!raw) return null;
        const value = JSON.parse(raw);
        return value && typeof value === "object" ? value : null;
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
          handledTurns: [...this.handledTurns].slice(-1e3),
          interjectQueue: this.interjectQueue.map((item) => ({ id: item.id, text: item.text, at: item.at })),
          plan: this.plan,
          planNote: this.planNote,
          totalToolCalls: this.totalToolCalls,
          startedAt: this.startedAt,
          currentTurn: this.currentTurn,
          workspace: this.workspace,
          savedAt: Date.now()
        };
        localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(data));
      } catch {
      }
    }
    clearSavedTask() {
      try {
        localStorage.removeItem(TASK_STORAGE_KEY);
      } catch {
      }
    }
    canResume() {
      if (this.running) return false;
      const saved = this.readSavedTask();
      if (!saved?.chatUrl) return false;
      const normalize = (value) => String(value || "").replace(/\/+$/, "");
      return normalize(saved.chatUrl) === normalize(location.href);
    }
    async testConnection() {
      const token = this.store.token;
      if (!token) {
        this.connectionState = { ok: false, message: "\u5C1A\u672A\u586B\u5199\u6865\u63A5 Key", checkedAt: Date.now() };
        this.emit();
        return false;
      }
      try {
        const info = await this.bridge.call("bridge.info", {}, { timeoutMs: 8e3 });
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
          message: error.code === "FORBIDDEN" ? "Key \u65E0\u6548" : error.message,
          checkedAt: Date.now()
        };
        this.emit();
        return false;
      }
    }
    connectionStateFromInfo(info) {
      const hasFeatureList = Array.isArray(info?.features) && info.features.length > 0;
      const features = hasFeatureList ? info.features : [];
      const missing = hasFeatureList ? ["plugins.setEnabled", "plugins.client", "memory.read", "memory.append"].filter(
        (feature) => !features.includes(feature)
      ) : [];
      return {
        ok: true,
        message: missing.length ? `\u5DF2\u8FDE\u63A5 ${info.name} ${info.version}\uFF0C\u4F46\u670D\u52A1\u7AEF\u7248\u672C\u8F83\u65E7\uFF08\u7F3A\u5C11 ${missing.join("\u3001")}\uFF09` : `\u5DF2\u8FDE\u63A5 ${info.name} ${info.version}`,
        features,
        missing,
        checkedAt: Date.now()
      };
    }
    setBaseUrl(value) {
      this.store.baseUrl = value;
      this.connectionState = { ok: null, message: "", checkedAt: 0 };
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
        if (this.currentTurn && !this.paused && !this.currentTurnBusy && Date.now() >= (this.currentTurnRetryAt || 0)) {
          this.runCurrentTurn().catch((error) => this.log("\u7EED\u8DD1\u5F53\u524D\u56DE\u5408\u5931\u8D25: " + error.message, "error"));
        }
        this.maybeIdleActions();
      }
    }
    detectHumanVerification() {
      const text = document.body?.innerText || "";
      const found = /请完成真人验证后继续|Please complete the human verification/i.test(text);
      if (found && !this.captchaDetected) {
        this.captchaDetected = true;
        this.log("\u68C0\u6D4B\u5230 DeepSeek \u771F\u4EBA\u9A8C\u8BC1\uFF0C\u8BF7\u5728\u9875\u9762\u4E0A\u5B8C\u6210\u9A8C\u8BC1\uFF1B\u5F53\u524D\u4EFB\u52A1\u548C\u65AD\u70B9\u4F1A\u4FDD\u7559\u3002", "warning");
        this.ui.toast("\u68C0\u6D4B\u5230\u771F\u4EBA\u9A8C\u8BC1\uFF0C\u8BF7\u5728\u9875\u9762\u4E0A\u5B8C\u6210\u540E\u7EE7\u7EED", "warning", 5e3);
      } else if (!found && this.captchaDetected) {
        this.captchaDetected = false;
        this.log("\u771F\u4EBA\u9A8C\u8BC1\u5DF2\u5173\u95ED\uFF0C\u7EE7\u7EED\u5904\u7406\u4EFB\u52A1\u3002", "success");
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
      const hasBridgeMessage = [...document.querySelectorAll(".fbb737a4")].some(
        (bubble) => /^【本地(?:智能体任务|工具结果|智能体续行)】/.test((bubble.textContent || "").trim())
      );
      if (hasBridgeMessage) {
        this.taskChatUrl = url;
        this.saveTask();
        return;
      }
      this.log("\u68C0\u6D4B\u5230\u5BF9\u8BDD\u5207\u6362\uFF0C\u5DF2\u81EA\u52A8\u505C\u6B62\u672C\u5730\u4E92\u8054\u4EE5\u4FDD\u62A4\u5F53\u524D\u5BF9\u8BDD\u3002", "warning");
      this.saveTask();
      this.abortSilently({ keepTask: true });
      this.ui.toast("\u5BF9\u8BDD\u5DF2\u5207\u6362\uFF0C\u672C\u5730\u4E92\u8054\u5DF2\u65AD\u5F00", "warning");
    }
    async refreshTools(quiet = true) {
      try {
        const remote = await this.bridge.call("tools.list", {}, { timeoutMs: 15e3 });
        const merged = /* @__PURE__ */ new Map();
        for (const tool of this.localTools) merged.set(tool.name, tool);
        for (const tool of remote) merged.set(tool.name, { ...tool, local: false });
        this.tools = merged;
        this.toolCount = remote.length;
        if (!quiet) this.log(`\u5DF2\u52A0\u8F7D ${remote.length} \u4E2A\u670D\u52A1\u7AEF\u5DE5\u5177\u3002`);
        return true;
      } catch (error) {
        if (!quiet) this.log(`\u52A0\u8F7D\u5DE5\u5177\u6E05\u5355\u5931\u8D25: ${error.message}`, "error");
        return false;
      }
    }
    async ensureWorkspace() {
      if (this.store.workspace) {
        try {
          const result2 = await this.bridge.call("workspace.set", { path: this.store.workspace }, { timeoutMs: 1e4 });
          this.workspace = result2.cwd;
          this.serverWorkspace = result2.cwd;
          this.store.workspace = result2.cwd;
          this.store.addRecent(result2.cwd);
          return true;
        } catch (error) {
          this.log(`\u65E0\u6CD5\u6062\u590D\u4E0A\u6B21\u5DE5\u4F5C\u533A: ${error.message}`, "warning");
        }
      }
      const result = await this.bridge.call("workspace.get", {}, { timeoutMs: 1e4 });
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
        } catch {
        }
        await sleep(interval);
      }
      return false;
    }
    async ensureReadyForTask() {
      if (!this.store.token) throw new Error("\u8BF7\u5148\u5728\u8F93\u5165\u533A Key \u6309\u94AE\u4E2D\u586B\u5199\u6865\u63A5 Key");
      this.token = this.store.token;
      const info = await this.bridge.call("bridge.info", {}, { timeoutMs: 8e3 });
      await this.ensureWorkspace();
      if (!await this.refreshTools(false)) throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u5DE5\u5177\u6E05\u5355");
      this.connectionState = this.connectionStateFromInfo(info);
      return true;
    }
    async readMemory() {
      try {
        const value = await this.bridge.call(
          "tools.invoke",
          { name: "memory.read", args: {} },
          { timeoutMs: 8e3 }
        );
        return typeof value === "string" ? value.trim() : "";
      } catch {
        return "";
      }
    }
    async setArmed(value) {
      if (this.compressing) {
        this.ui.toast("\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587\uFF0C\u8BF7\u7A0D\u5019", "info", 3e3);
        return false;
      }
      if (this.running) {
        this.ui.openMenu?.();
        return false;
      }
      const next = !!value;
      if (next) {
        if (!this.store.token) {
          this.ui.toast("\u8BF7\u5148\u5728\u8F93\u5165\u533A Key \u6309\u94AE\u4E2D\u586B\u5199\u6865\u63A5 Key", "warning", 3500);
          this.ui.openKeyPopover?.();
          return false;
        }
        const ok = await this.testConnection();
        if (!ok) {
          this.ui.toast(this.connectionState.message || "\u65E0\u6CD5\u8FDE\u63A5\u672C\u5730\u6865\u63A5\u670D\u52A1", "error", 4e3);
          return false;
        }
        this.armed = true;
        this.log("\u672C\u5730\u4E92\u8054\u5DF2\u542F\u7528\uFF0C\u5728\u539F\u8F93\u5165\u6846\u5199\u4EFB\u52A1\u5E76\u70B9\u51FB\u539F\u53D1\u9001\u6309\u94AE\u5373\u53EF\u5F00\u59CB\u3002");
        this.ui.toast("\u672C\u5730\u4E92\u8054\u5DF2\u542F\u7528\uFF1A\u5728\u539F\u8F93\u5165\u6846\u53D1\u9001\u4EFB\u52A1\u5373\u53EF\u5F00\u59CB", "success", 2500);
      } else {
        this.armed = false;
        this.log("\u672C\u5730\u4E92\u8054\u5DF2\u5173\u95ED\u3002");
      }
      this.emit();
      return true;
    }
    toggleArmed() {
      return this.setArmed(!this.armed);
    }
    async startFromNativeComposer() {
      if (this.compressing) {
        this.ui.toast("\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587\uFF0C\u8BF7\u7A0D\u5019", "info", 3e3);
        return false;
      }
      if (this.running || this.starting || !this.armed) return false;
      const composer = this.host.getComposer();
      const goal = (composer?.value || "").trim();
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
        this.planNote = "";
        this.totalToolCalls = 0;
        this.toolExecCount = 0;
        this.startedAt = Date.now();
        this.paused = false;
        this.processing = false;
        this.flushingInterject = false;
        this.sendingMessage = false;
        this.running = true;
        this.armed = false;
        this.phase = "thinking";
        this.idleSince = Date.now();
        this.lastUrl = location.href;
        this.taskChatUrl = location.href;
        this.routeGraceUntil = Date.now() + 8e3;
        const memory = await this.readMemory();
        const prompt = this.buildTaskPrompt(memory);
        this.setComposerValue(composer, "");
        this.saveTask();
        this.emit();
        this.log(`\u672C\u5730\u4EFB\u52A1\u5DF2\u5F00\u59CB\uFF0C\u5DE5\u4F5C\u533A ${this.workspace}`, "success");
        const ok = await this.sendViaComposer(prompt, { kind: "prompt" });
        if (!ok) throw new Error("\u521D\u59CB\u5316\u6D88\u606F\u53D1\u9001\u5931\u8D25");
        sent = true;
        this.phase = "thinking";
        this.saveTask();
        this.emit();
        this.scheduleScan();
        return true;
      } catch (error) {
        this.log(`\u542F\u52A8\u5931\u8D25: ${error.message}`, "error");
        this.ui.toast(error.message, "error", 4500);
        if (!sent) {
          const current = this.host.getComposer();
          if (current && !current.value.trim()) this.setComposerValue(current, goal);
        }
        this.running = false;
        this.armed = false;
        this.phase = "off";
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
        this.ui.toast("\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587\uFF0C\u8BF7\u7A0D\u5019", "info", 3e3);
        return false;
      }
      if (this.running) return false;
      const saved = this.readSavedTask();
      if (!saved?.chatUrl) {
        this.ui.toast("\u6CA1\u6709\u53EF\u6062\u590D\u7684\u4EFB\u52A1", "info");
        return false;
      }
      const normalize = (value) => String(value || "").replace(/\/+$/, "");
      if (normalize(saved.chatUrl) !== normalize(location.href)) {
        this.ui.toast("\u4E0A\u6B21\u4EFB\u52A1\u5C5E\u4E8E\u53E6\u4E00\u4E2A\u5BF9\u8BDD\uFF0C\u8BF7\u5148\u56DE\u5230\u90A3\u4E2A\u5BF9\u8BDD\u518D\u6062\u590D", "warning", 3500);
        return false;
      }
      this.starting = true;
      try {
        await this.ensureReadyForTask();
        if (saved.workspace) {
          try {
            const result = await this.bridge.call("workspace.set", { path: saved.workspace }, { timeoutMs: 1e4 });
            this.workspace = result.cwd;
            this.store.workspace = result.cwd;
          } catch (error) {
            this.log("\u6062\u590D\u4EFB\u52A1\u65F6\u65E0\u6CD5\u5207\u56DE\u539F\u5DE5\u4F5C\u533A: " + error.message, "warning");
          }
        }
        this.goal = saved.goal || "";
        this.phase = saved.phase || "idle";
        this.paused = !!saved.paused;
        this.handledTurns = new Set(Array.isArray(saved.handledTurns) ? saved.handledTurns : []);
        this.turnStates.clear();
        this.interjectQueue = Array.isArray(saved.interjectQueue) ? saved.interjectQueue : [];
        this.plan = Array.isArray(saved.plan) ? saved.plan : [];
        this.planNote = saved.planNote || "";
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
        this.taskChatUrl = normalize(saved.chatUrl) === normalize(location.href) ? location.href : saved.chatUrl;
        this.lastUrl = location.href;
        this.routeGraceUntil = Date.now() + 5e3;
        if (this.currentTurn) this.phase = "running";
        else if (this.host.isGenerating()) this.phase = "thinking";
        this.emit();
        this.log("\u5DF2\u6062\u590D\u4E0A\u6B21\u4EFB\u52A1\u3002", "success");
        this.ui.toast("\u5DF2\u6062\u590D\u4E0A\u6B21\u4EFB\u52A1", "success", 2500);
        if (this.currentTurn && !this.paused) {
          this.runCurrentTurn({ recover: true });
        } else {
          this.scheduleScan();
          this.maybeIdleActions();
        }
        return true;
      } catch (error) {
        this.log("\u6062\u590D\u4EFB\u52A1\u5931\u8D25: " + error.message, "error");
        this.ui.toast(error.message, "error", 4e3);
        return false;
      } finally {
        this.starting = false;
      }
    }
    async disconnect() {
      if (!this.running) return;
      const confirmed = await this.ui.confirm(
        "\u65AD\u5F00\u672C\u5730\u4E92\u8054",
        "\u65AD\u5F00\u540E\u4F1A\u505C\u6B62\u81EA\u52A8\u6267\u884C\u5E76\u6E05\u7A7A\u5F85\u53D1\u9001\u63D2\u8BDD\uFF1B\u5DF2\u7ECF\u53D1\u51FA\u7684\u6D88\u606F\u4E0D\u4F1A\u64A4\u56DE\u3002",
        { confirmLabel: "\u65AD\u5F00", danger: true }
      );
      if (!confirmed) return;
      this.clearSavedTask();
      this.abortSilently({ keepTask: true });
      this.log("\u5DF2\u65AD\u5F00\u8FDE\u63A5\u3002", "info");
    }
    abortSilently({ keepTask = false } = {}) {
      if (!keepTask) this.clearSavedTask();
      this.running = false;
      this.armed = false;
      this.paused = false;
      this.phase = "off";
      this.starting = false;
      this.handledTurns.clear();
      this.turnStates.clear();
      this.interjectQueue = [];
      this.pendingResult = null;
      this.currentTurn = null;
      this.currentTurnBusy = false;
      this.currentTurnRetryAt = 0;
      this.plan = [];
      this.planNote = "";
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
      this.log(this.paused ? "\u5DF2\u6682\u505C\u81EA\u52A8\u6267\u884C\u3002" : "\u5DF2\u7EE7\u7EED\u81EA\u52A8\u6267\u884C\u3002", this.paused ? "warning" : "info");
      if (this.paused) {
        this.setPhase("paused");
        this.saveTask();
      } else {
        this.phase = this.currentTurn ? "running" : this.host.isGenerating() ? "thinking" : "idle";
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
      this.connectionState = { ok: null, message: "", checkedAt: 0 };
      this.emit();
    }
    async setWorkspace(path) {
      if (!this.store.token) {
        this.ui.toast("\u8BF7\u5148\u5728\u8F93\u5165\u533A Key \u6309\u94AE\u4E2D\u586B\u5199\u6865\u63A5 Key", "warning");
        return;
      }
      try {
        const result = await this.bridge.call("workspace.set", { path }, { timeoutMs: 1e4 });
        this.workspace = result.cwd;
        this.serverWorkspace = result.cwd;
        this.store.workspace = result.cwd;
        this.store.addRecent(result.cwd);
        this.log(`\u5DE5\u4F5C\u533A\u5DF2\u5207\u6362: ${result.cwd}`);
        this.emit();
      } catch (error) {
        this.ui.toast("\u5207\u6362\u5DE5\u4F5C\u533A\u5931\u8D25: " + error.message, "error");
      }
    }
    async pickWorkspace() {
      if (!this.store.token) {
        this.ui.toast("\u8BF7\u5148\u5728\u8F93\u5165\u533A Key \u6309\u94AE\u4E2D\u586B\u5199\u6865\u63A5 Key", "warning");
        return;
      }
      try {
        const result = await this.bridge.call("workspace.pick", {}, { timeoutMs: 13e4 });
        this.workspace = result.cwd;
        this.serverWorkspace = result.cwd;
        this.store.workspace = result.cwd;
        this.store.addRecent(result.cwd);
        this.log(`\u5DF2\u9009\u62E9\u5DE5\u4F5C\u533A: ${result.cwd}`);
        this.emit();
      } catch (error) {
        if (error.code !== "CANCELLED") this.ui.toast("\u9009\u62E9\u76EE\u5F55\u5931\u8D25: " + error.message, "error");
      }
    }
    buildToolsPrompt() {
      const lines = [];
      for (const tool of [...this.tools.values()].sort((a, b) => a.name.localeCompare(b.name))) {
        const args = (tool.args || []).map((arg) => `${arg.name}:${arg.type}${arg.required ? "*" : "?"}`).join(", ");
        lines.push(`- ${tool.name}: ${tool.description}${args ? ` [\u53C2\u6570 ${args}]` : ""}`);
      }
      return lines.join("\n");
    }
    buildProtocol() {
      return `\u5728\u6700\u7EC8\u56DE\u7B54\u4E2D\u4F7F\u7528\u5E26 tool \u6807\u8BB0\u7684\u4EE3\u7801\u5757\u8C03\u7528\u5DE5\u5177\u3002\u6BCF\u4E2A\u4EE3\u7801\u5757\u7684\u5185\u5BB9\u662F\u4E00\u4E2A JSON \u5BF9\u8C61\uFF0C\u6216\u7531\u591A\u4E2A\u5BF9\u8C61\u7EC4\u6210\u7684\u6570\u7EC4\uFF1A

\`\`\`tool
{"tool":"fs.read","args":{"path":"README.md"}}
\`\`\`

\u4E5F\u53EF\u4EE5\u628A\u591A\u4E2A\u4E92\u4E0D\u4F9D\u8D56\u7684\u8C03\u7528\u653E\u5728\u4E00\u4E2A\u6570\u7EC4\u91CC\u3002\u7CFB\u7EDF\u4F1A\u81EA\u52A8\u6267\u884C\u3001\u5728\u539F\u6D88\u606F\u5185\u5C55\u793A\u7ED3\u679C\uFF0C\u5E76\u628A\u7ED3\u679C\u53D1\u56DE\u7ED9\u4F60\u3002\u4E0D\u8981\u628A\u5DE5\u5177\u8C03\u7528\u5199\u5728\u601D\u8003\u8FC7\u7A0B\u91CC\uFF0C\u4E0D\u8981\u4F7F\u7528\u81EA\u7136\u8BED\u8A00\u5047\u88C5\u8C03\u7528\u5DE5\u5177\uFF0C\u4E5F\u4E0D\u8981\u5728\u666E\u901A\u8BF4\u660E\u6587\u5B57\u4E2D\u8F93\u51FA\u88F8 XML\u3002

\u91CD\u8981\uFF1A\u4E0D\u8981\u8F93\u51FA DSML\u3001XML \u6216\u4EFB\u4F55\u5176\u4ED6\u539F\u751F\u5DE5\u5177\u8C03\u7528\u6807\u8BB0\uFF0C\u4E5F\u4E0D\u8981\u628A\u5DE5\u5177\u8C03\u7528\u5199\u6210\u666E\u901A\u6587\u672C\uFF1B\u5E94\u8BE5\u53EA\u8F93\u51FA\u4E0A\u9762\u7684 tool JSON \u4EE3\u7801\u5757\u3002`;
    }
    permissionMode() {
      const settings = this.settings || {};
      if (["readOnly", "confirm", "full"].includes(settings.permissionMode)) return settings.permissionMode;
      if (settings.readOnly) return "readOnly";
      if (settings.autoMode) return "full";
      return "confirm";
    }
    buildTaskPrompt(memoryText = "") {
      const goal = this.goal || "\u672A\u6307\u5B9A\u3002\u8BF7\u5148\u67E5\u770B\u5DE5\u4F5C\u533A\uFF0C\u63D0\u51FA\u4E00\u4E2A\u53EF\u9A8C\u8BC1\u7684\u5C0F\u76EE\u6807\u5E76\u6267\u884C\u3002";
      const permissionMode = this.permissionMode();
      const policy = permissionMode === "readOnly" ? "\u5F53\u524D\u662F\u53EA\u8BFB\u6A21\u5F0F\uFF1A\u7981\u6B62\u5199\u5165\u6587\u4EF6\u3001\u6267\u884C\u547D\u4EE4\u548C\u53D1\u8D77\u7F51\u7EDC\u8BF7\u6C42\u3002" : permissionMode === "full" ? "\u5F53\u524D\u662F\u5B8C\u5168\u6743\u9650\u6A21\u5F0F\uFF1A\u5199\u64CD\u4F5C\u548C\u547D\u4EE4\u4F1A\u76F4\u63A5\u6267\u884C\u3002" : "\u5F53\u524D\u662F\u786E\u8BA4\u6A21\u5F0F\uFF1A\u5199\u64CD\u4F5C\u3001\u547D\u4EE4\u548C\u7F51\u7EDC\u8BF7\u6C42\u5728\u771F\u6B63\u6267\u884C\u524D\u9700\u8981\u7528\u6237\u786E\u8BA4\uFF0C\u786E\u8BA4\u7ED3\u679C\u4F1A\u81EA\u52A8\u56DE\u4F20\u3002";
      const budget = `\u9884\u7B97\uFF1A\u6700\u591A ${Math.max(0, Number(this.settings.maxToolCalls) || 0) || "\u4E0D\u9650"} \u6B21\u5DE5\u5177\u8C03\u7528\uFF0C\u6700\u591A ${Math.max(0, Number(this.settings.maxMinutes) || 0) || "\u4E0D\u9650"} \u5206\u949F\u3002`;
      const memory = memoryText ? `
\u9879\u76EE\u8BB0\u5FC6:
${memoryText.slice(0, 4e3)}
` : "\n\u5F53\u524D\u6CA1\u6709\u9879\u76EE\u8BB0\u5FC6\u3002\u53EA\u6709\u786E\u5B9E\u957F\u671F\u6709\u7528\u7684\u7EA6\u5B9A\u624D\u4F7F\u7528 memory.append \u8BB0\u5F55\u3002\n";
      return `${TASK_PREFIX}

\u4F60\u6B63\u5728\u4F5C\u4E3A\u672C\u5730\u4E92\u8054\u667A\u80FD\u4F53\u5DE5\u4F5C\u3002\u4F60\u53EF\u4EE5\u901A\u8FC7\u5DE5\u5177\u8BBF\u95EE\u5F53\u524D\u5DE5\u4F5C\u533A\u3002

\u5DE5\u4F5C\u533A\u5DF2\u5C31\u7EEA\uFF1B\u6240\u6709\u6587\u4EF6\u8DEF\u5F84\u90FD\u4F7F\u7528\u76F8\u5BF9\u8DEF\u5F84\u3002
\u76EE\u6807: ${goal}
${policy}
${budget}
${memory}

\u89C4\u5219:
1. \u4E8B\u5B9E\u5FC5\u987B\u6765\u81EA\u5B9E\u9645\u5DE5\u5177\u8C03\u7528\uFF0C\u4E0D\u8981\u731C\u6D4B\u6587\u4EF6\u5185\u5BB9\u6216\u547D\u4EE4\u7ED3\u679C\u3002
2. \u4FEE\u6539\u6587\u4EF6\u524D\u5148\u8BFB\u53D6\uFF1B\u4F18\u5148\u4F7F\u7528\u552F\u4E00\u4E0A\u4E0B\u6587\u8FDB\u884C\u7CBE\u786E\u66FF\u6362\u3002
3. \u8DEF\u5F84\u90FD\u4F7F\u7528\u5DE5\u4F5C\u533A\u5185\u7684\u76F8\u5BF9\u8DEF\u5F84\u3002\u5199\u64CD\u4F5C\u548C\u547D\u4EE4\u9ED8\u8BA4\u9700\u8981\u7528\u6237\u786E\u8BA4\u3002
4. \u540C\u4E00\u8F6E\u4E2D\u4E92\u4E0D\u4F9D\u8D56\u7684\u8C03\u7528\u53EF\u4EE5\u5E76\u884C\u53D1\u51FA\uFF1B\u6709\u4F9D\u8D56\u7684\u8C03\u7528\u5206\u591A\u8F6E\u8FDB\u884C\u3002
5. \u591A\u6B65\u9AA4\u4EFB\u52A1\u5148\u7528 task.plan \u5236\u5B9A\u6216\u66F4\u65B0\u8BA1\u5212\uFF0C\u63A8\u8FDB\u65F6\u540C\u6B65\u66F4\u65B0\u72B6\u6001\uFF1B\u53EA\u505A\u548C\u5F53\u524D\u76EE\u6807\u6709\u5173\u7684\u5DE5\u4F5C\u3002
6. \u4FEE\u6539\u540E\u8FD0\u884C\u76F8\u5173\u6D4B\u8BD5\u3001\u6784\u5EFA\u6216\u68C0\u67E5\uFF0C\u5E76\u5728\u6700\u7EC8\u603B\u7ED3\u4E2D\u8BF4\u660E\u9A8C\u8BC1\u4E86\u4EC0\u4E48\uFF1B\u672A\u9A8C\u8BC1\u7684\u90E8\u5206\u8981\u660E\u786E\u8BF4\u660E\u3002
7. \u5DE5\u5177\u8F93\u51FA\u53EF\u80FD\u5F88\u957F\uFF0C\u4F18\u5148\u7528\u68C0\u7D22\u3001\u5206\u6BB5\u8BFB\u53D6\u548C\u6458\u8981\uFF0C\u907F\u514D\u53CD\u590D\u62C9\u53D6\u5927\u6BB5\u5185\u5BB9\u3002
8. \u4EFB\u52A1\u5B8C\u6210\u540E\u4E0D\u8981\u7EE7\u7EED\u8C03\u7528\u5DE5\u5177\uFF0C\u76F4\u63A5\u7ED9\u51FA\u7B80\u6D01\u3001\u53EF\u9A8C\u8BC1\u7684\u6700\u7EC8\u603B\u7ED3\u3002
9. \u9700\u8981\u7528\u6237\u505A\u51B3\u5B9A\u65F6\uFF0C\u8C03\u7528 ui.ask\uFF1B\u4E0D\u8981\u66FF\u7528\u6237\u7F16\u9020\u9009\u62E9\u3002
10. \u6240\u6709\u53D1\u9001\u90FD\u901A\u8FC7\u7528\u6237\u7684\u539F\u8F93\u5165\u6846\u5B8C\u6210\uFF1B\u5DE5\u5177\u7ED3\u679C\u4F1A\u81EA\u52A8\u56DE\u4F20\uFF0C\u4F60\u4E0D\u9700\u8981\u91CD\u590D\u53D1\u9001\u3002
11. \u5982\u679C\u4EFB\u52A1\u9700\u8981\u8BA9 AI \u770B\u5230\u56FE\u7247\u5185\u5BB9\uFF0C\u53EA\u80FD\u5148\u8C03\u7528 chat.attach \u628A\u56FE\u7247\u4F5C\u4E3A\u9644\u4EF6\uFF1Bfs.read\u3001ui.show_image\u3001ui.open_file \u7B49\u5176\u4ED6\u5DE5\u5177\u90FD\u4E0D\u4F1A\u8BA9 AI \u770B\u5230\u56FE\u50CF\u5185\u5BB9\u3002
12. \u8C03\u7528 ui.ask \u65F6\uFF0C\u5982\u679C\u95EE\u9898\u6216\u9009\u9879\u6D89\u53CA\u505C\u6B62\u3001\u7ED3\u675F\u3001\u4E0D\u518D\u7EE7\u7EED\u7B49\u64CD\u4F5C\uFF0C\u4E0D\u8981\u5728\u63D0\u95EE\u4E2D\u9644\u5E26\u6267\u884C\u603B\u7ED3\uFF1B\u5148\u786E\u8BA4\u771F\u5B9E\u610F\u56FE\uFF0C\u518D\u6839\u636E\u7B54\u590D\u51B3\u5B9A\u662F\u5426\u5355\u72EC\u53D1\u9001\u603B\u7ED3\u3002
13. \u5B89\u88C5\u3001\u66F4\u65B0\u3001\u5220\u9664\u6216\u542F\u505C\u63D2\u4EF6\u53EA\u4F7F\u7528 plugins.* \u5DE5\u5177\uFF1B\u957F\u671F\u8BB0\u5FC6\u53EA\u4F7F\u7528 memory.* \u5DE5\u5177\uFF1B\u4E0D\u8981\u641C\u7D22\u3001\u8BFB\u53D6\u6216\u4FEE\u6539\u670D\u52A1\u7AEF\u5B58\u50A8\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u8981\u731C\u6D4B\u8FD9\u4E9B\u6587\u4EF6\u7684\u4F4D\u7F6E\u3002
14. \u5DE5\u5177\u8C03\u7528\u53EA\u80FD\u5199\u5728\u6B63\u5F0F\u56DE\u7B54\u7684 tool JSON \u4EE3\u7801\u5757\u91CC\uFF1B\u4E0D\u8981\u5728\u601D\u8003/\u63A8\u7406\u4E2D\u8C03\u7528\uFF0C\u4E0D\u8981\u8F93\u51FA DSML\u3001XML \u6216\u4EFB\u4F55\u539F\u751F\u5DE5\u5177\u6807\u8BB0\u3002

\u8F93\u51FA\u534F\u8BAE:
${this.buildProtocol()}

\u53EF\u7528\u5DE5\u5177:
${this.buildToolsPrompt()}
`;
    }
    buildBriefPrompt() {
      return `${TASK_PREFIX}

\u672C\u5730\u5DE5\u5177\u5DF2\u8FDE\u63A5\uFF0C\u5DE5\u4F5C\u533A\u5DF2\u5C31\u7EEA\uFF08\u4F7F\u7528\u76F8\u5BF9\u8DEF\u5F84\uFF09
\u5F53\u524D\u76EE\u6807: ${this.goal || "\u7EE7\u7EED\u5F53\u524D\u4EFB\u52A1"}

\u8BF7\u7EE7\u7EED\u4F7F\u7528\u5E26 tool \u6807\u8BB0\u7684 JSON \u4EE3\u7801\u5757\u8C03\u7528\u5DE5\u5177\uFF0C\u4F8B\u5982:
\`\`\`tool
{"tool":"fs.list","args":{"path":"."}}
\`\`\`

\u4E0D\u8981\u8F93\u51FA DSML\u3001XML \u6216\u4EFB\u4F55\u539F\u751F\u5DE5\u5177\u8C03\u7528\u6807\u8BB0\uFF1B\u5E94\u8BE5\u53EA\u4F7F\u7528\u4E0A\u9762\u7684 tool JSON \u4EE3\u7801\u5757\u3002

\u5386\u53F2\u6D88\u606F\u4E2D\u7684\u65E7\u5DE5\u5177\u8C03\u7528\u4E0D\u4F1A\u91CD\u653E\u3002\u5B8C\u6210\u540E\u76F4\u63A5\u7ED9\u51FA\u6700\u7EC8\u56DE\u590D\uFF1B\u9700\u8981\u7528\u6237\u51B3\u5B9A\u65F6\u4F7F\u7528 ui.ask\u3002\u53EF\u7528\u5DE5\u5177: ${[...this.tools.keys()].join(", ")}`;
    }
    async attachFile(relativePath) {
      if (!relativePath) throw new Error("\u7F3A\u5C11 path");
      const input = this.host.getFileInput();
      if (!input) throw new Error("\u5F53\u524D\u9875\u9762\u6CA1\u6709\u627E\u5230\u9644\u4EF6\u8F93\u5165\u6846");
      const { blob, filename } = await this.bridge.fetchFile(relativePath);
      const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(250);
      return `\u5DF2\u628A ${relativePath} (${file.size} \u5B57\u8282) \u4EA4\u7ED9\u539F\u8F93\u5165\u6846\u7684\u9644\u4EF6\u63A7\u4EF6\u3002`;
    }
    tryOpenTab(url) {
      try {
        const win = window.open(url, "_blank");
        if (!win) return false;
        try {
          win.opener = null;
        } catch {
        }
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
      if (kind === "stop") return true;
      if (kind === "missing") return true;
      if (kind === "unknown") {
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
        this.log("\u5904\u7406\u56DE\u590D\u65F6\u51FA\u9519: " + (error?.message || error), "error");
        this.setPhase("error");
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
        this.ui.addErrorCard(turn, errors.map((err) => err.message).join("\n"));
        this.log(`\u89E3\u6790\u5DE5\u5177\u8C03\u7528\u5931\u8D25 ${errors.length} \u5904\u3002`, "warning");
      }
      if (!calls.length && !errors.length) {
        this.log("\u52A9\u624B\u672C\u8F6E\u6CA1\u6709\u5DE5\u5177\u8C03\u7528\u3002", "info");
        this.phase = "idle";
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
          risk: tool?.risk || "write",
          status: "pending",
          result: null
        };
      });
      if (decorated.length) this.ui.addToolCards(turn, decorated);
      this.currentTurn = {
        key: turn.key,
        calls: decorated,
        parseErrors: errors.map((error) => ({
          message: error.message,
          raw: error.raw ? String(error.raw).slice(0, 4e3) : ""
        })),
        startedAt: Date.now()
      };
      this.currentTurnBusy = false;
      this.currentTurnRetryAt = 0;
      this.phase = "running";
      this.saveTask();
      this.emit();
      await this.runCurrentTurn({ recover: false });
    }
    budgetExceeded() {
      const maxCalls = Number(this.settings.maxToolCalls);
      if (Number.isFinite(maxCalls) && maxCalls > 0 && this.totalToolCalls >= maxCalls) {
        return `\u5DF2\u8FBE\u5230\u5DE5\u5177\u8C03\u7528\u9884\u7B97\uFF08${maxCalls} \u6B21\uFF09`;
      }
      const maxMinutes = Number(this.settings.maxMinutes);
      if (Number.isFinite(maxMinutes) && maxMinutes > 0 && this.startedAt) {
        if (Date.now() - this.startedAt > maxMinutes * 6e4) {
          return `\u5DF2\u8D85\u8FC7\u8FD0\u884C\u65F6\u95F4\u9884\u7B97\uFF08${maxMinutes} \u5206\u949F\uFF09`;
        }
      }
      return "";
    }
    pauseForBudget(reason) {
      this.paused = true;
      this.phase = "paused";
      this.log("\u9884\u7B97\u6682\u505C\uFF1A" + reason, "warning");
      this.ui.toast("\u5DF2\u6682\u505C\uFF1A" + reason, "warning", 4500);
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
            status: ["success", "error", "cancelled", "uncertain"].includes(call.status) ? call.status === "uncertain" ? "error" : call.status : "pending",
            result: call.result || null
          }))
        );
      }
      if (Array.isArray(turnData.parseErrors) && turnData.parseErrors.length) {
        this.ui.addErrorCard(turn, turnData.parseErrors.map((error) => error.message).join("\n"));
      }
      return turn;
    }
    resultsFromCurrentTurn() {
      const turn = this.currentTurn;
      if (!turn) return [];
      const results = [];
      for (const call of turn.calls || []) {
        if (["pending", "started"].includes(call.status)) continue;
        results.push({
          call,
          status: call.status === "success" ? "success" : call.status === "cancelled" ? "cancelled" : "error",
          text: call.result || ""
        });
      }
      for (const error of turn.parseErrors || []) {
        results.push({
          call: { name: "\u89E3\u6790", title: "\u65E0\u6CD5\u6267\u884C\u5DE5\u5177\u8C03\u7528", args: {} },
          status: "error",
          text: error.message + (error.raw ? `

\u539F\u59CB\u5185\u5BB9:
${String(error.raw).slice(0, 2e3)}` : "")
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
            if (call.status !== "started") continue;
            call.status = "uncertain";
            call.result = "\u9875\u9762\u5728\u5DE5\u5177\u6267\u884C\u671F\u95F4\u5173\u95ED\uFF0C\u65E0\u6CD5\u786E\u8BA4\u8BE5\u64CD\u4F5C\u662F\u5426\u5B8C\u6210\uFF1B\u4E3A\u907F\u514D\u91CD\u590D\u526F\u4F5C\u7528\uFF0C\u672C\u6B21\u4E0D\u4F1A\u81EA\u52A8\u91CD\u8BD5\u3002";
            this.ui.setCallStatus(call.id, "error", call.result);
          }
          this.saveTask();
        }
        for (const call of turnData.calls || []) {
          if (!this.running) return;
          if (["success", "error", "cancelled", "uncertain"].includes(call.status)) continue;
          if (this.paused) {
            this.saveTask();
            return;
          }
          const overBudget = this.budgetExceeded();
          if (overBudget) {
            this.pauseForBudget(overBudget);
            return;
          }
          call.status = "started";
          this.saveTask();
          this.ui.setCallStatus(call.id, "running");
          this.setProgress({
            done: (turnData.calls || []).filter((item) => ["success", "error", "cancelled", "uncertain"].includes(item.status)).length,
            total: (turnData.calls || []).length,
            label: `\u6267\u884C ${call.title || call.name}`
          });
          try {
            const execution = await this.executeCall(call, this.tools.get(call.name));
            if (execution.cancelled) {
              call.status = "cancelled";
              call.result = execution.text || "\u7528\u6237\u53D6\u6D88\u4E86\u8FD9\u6B21\u64CD\u4F5C\u3002";
              this.ui.setCallStatus(call.id, "cancelled", call.result);
            } else {
              call.status = "success";
              call.result = execution.text;
              this.ui.setCallStatus(call.id, "success", call.result);
              this.log(`${call.title || call.name} \u6267\u884C\u6210\u529F\u3002`, "success");
            }
          } catch (error) {
            call.status = "error";
            call.result = error?.message || String(error);
            this.ui.setCallStatus(call.id, "error", call.result);
            this.log(`${call.name} \u5931\u8D25: ${call.result}`, "error");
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
            this.phase = "cooling";
            this.emit();
            this.log(`\u672C\u6279\u5DF2\u6267\u884C ${this.toolExecCount} \u4E2A\u5DE5\u5177\uFF0C\u51B7\u5374 ${seconds} \u79D2\u3002`, "info");
            const total = Math.max(1, Math.ceil(seconds));
            const start = Date.now();
            const until = start + seconds * 1e3;
            let lastShown = -1;
            while (this.running && Date.now() < until) {
              const elapsed = Math.min(seconds, (Date.now() - start) / 1e3);
              const done = Math.min(total, Math.floor(elapsed));
              if (done !== lastShown) {
                lastShown = done;
                this.setProgress({ label: "\u9632\u5C01\u63A7\u51B7\u5374\u4E2D", done, total, kind: "cooldown" });
              }
              await sleep(200);
            }
            this.setProgress(null);
          }
          this.toolExecCount = 0;
        }
        if (!this.running) return;
        this.phase = "returning";
        this.emit();
        const waitSeconds = Math.max(0, Number(this.settings.preReturnWaitSec) || 3);
        if (waitSeconds > 0 && this.running) {
          const until = Date.now() + waitSeconds * 1e3;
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
        const sent = await this.sendViaComposer(payload.text, { kind: "result" });
        if (!sent) {
          this.currentTurnRetryAt = Date.now() + 5e3;
          this.phase = "error";
          this.saveTask();
          this.emit();
          this.log("\u5DE5\u5177\u7ED3\u679C\u56DE\u4F20\u5931\u8D25\uFF0C\u5C06\u5728\u7A0D\u540E\u91CD\u8BD5\u3002", "error");
          return;
        }
        this.removeInterjections(payload.includedIds);
        this.currentTurn = null;
        this.currentTurnRetryAt = 0;
        this.phase = "thinking";
        this.saveTask();
        this.emit();
        this.log(`\u5DF2\u56DE\u4F20 ${results.length} \u9879\u5DE5\u5177\u7ED3\u679C\u3002`, "info");
      } catch (error) {
        this.log("\u6267\u884C\u5F53\u524D\u56DE\u5408\u5931\u8D25: " + (error?.message || error), "error");
        this.phase = "error";
        this.saveTask();
        this.emit();
      } finally {
        this.currentTurnBusy = false;
        this.setProgress(null);
      }
    }
    async executeCall(call, tool) {
      if (!tool) throw new Error(`\u672A\u77E5\u5DE5\u5177 ${call.name}`);
      const permissionMode = this.permissionMode();
      if (permissionMode === "readOnly" && ["write", "exec", "network"].includes(tool.risk)) {
        return { cancelled: true, text: "\u53EA\u8BFB\u6A21\u5F0F\u5DF2\u5F00\u542F\uFF0C\u5199\u64CD\u4F5C\u3001\u547D\u4EE4\u548C\u7F51\u7EDC\u8BF7\u6C42\u88AB\u963B\u6B62\u3002" };
      }
      let commandAllowedByList = false;
      if (call.name === "shell.run") {
        const command = String(call.args?.command || "").trim();
        const lower = command.toLowerCase();
        const denied = listSetting(this.settings.commandDenylist).find(
          (prefix) => prefix && lower.startsWith(prefix.toLowerCase())
        );
        if (denied) {
          return { cancelled: true, text: `\u547D\u4EE4\u88AB\u5168\u5C40\u62D2\u7EDD\u5217\u8868\u62E6\u622A\uFF08\u524D\u7F00: ${denied}\uFF09\u3002` };
        }
        commandAllowedByList = listSetting(this.settings.commandAllowlist).some(
          (prefix) => prefix && lower.startsWith(prefix.toLowerCase())
        );
      }
      const needsConfirmation = permissionMode === "confirm" && !commandAllowedByList && ["write", "exec", "network"].includes(tool.risk);
      if (needsConfirmation) {
        this.ui.setCallStatus(call.id, "waiting");
        this.phase = "waiting";
        this.emit();
        const preview = formatArgs(call.args).slice(0, 1600);
        const confirmed = await this.ui.confirm(
          `\u786E\u8BA4\u6267\u884C ${tool.title || tool.name}`,
          `\u667A\u80FD\u4F53\u8BF7\u6C42\u6267\u884C\u5DE5\u5177\u300C${tool.title || tool.name}\u300D\u3002

${preview}`,
          { confirmLabel: "\u6267\u884C", danger: tool.risk === "exec" }
        );
        if (!this.running) return { cancelled: true, text: "\u8FDE\u63A5\u5DF2\u65AD\u5F00\u3002" };
        this.phase = "running";
        this.emit();
        if (!confirmed) return { cancelled: true, text: "\u7528\u6237\u53D6\u6D88\u4E86\u8FD9\u6B21\u64CD\u4F5C\u3002" };
      }
      if (tool.local) {
        const result2 = await tool.execute(call.args || {});
        return { text: truncated(this.formatToolOutput(result2)) };
      }
      let timeoutMs = 6e4;
      if (call.name === "shell.run") {
        timeoutMs = Math.min(65e4, Math.max(4e4, Number(call.args?.timeout) || 3e4) + 5e3);
      } else if (call.name === "net.fetch") {
        timeoutMs = Math.min(15e4, Math.max(2e4, Number(call.args?.timeout) || 3e4) + 5e3);
      }
      const result = await this.bridge.call("tools.invoke", { name: call.name, args: call.args || {} }, { timeoutMs });
      if (["plugins.save", "plugins.remove", "plugins.reload", "plugins.setEnabled"].includes(call.name)) {
        await this.refreshTools(true);
        this.emit();
        await this.ui.pluginUi?.reload?.();
      }
      return { text: truncated(this.formatToolOutput(result)) };
    }
    formatToolOutput(result) {
      if (typeof result === "string") return result;
      if (result === null || result === void 0) return "\uFF08\u65E0\u8F93\u51FA\uFF09";
      if (typeof result === "object") {
        if (Object.prototype.hasOwnProperty.call(result, "output") && Object.prototype.hasOwnProperty.call(result, "exitCode")) {
          const lines = [`\u9000\u51FA\u7801: ${result.exitCode}`];
          if (result.background) lines.push(`\u8FDB\u7A0B\u5DF2\u8F6C\u5165\u540E\u53F0\uFF0CPID: ${result.pid}`);
          if (result.truncated) lines.push("\u8F93\u51FA\u5DF2\u622A\u65AD\uFF0C\u4EC5\u4FDD\u7559\u672B\u5C3E\u90E8\u5206\u3002");
          if (result.output) lines.push("", result.output);
          return lines.join("\n");
        }
        if (Object.prototype.hasOwnProperty.call(result, "status") && Object.prototype.hasOwnProperty.call(result, "contentType")) {
          const lines = [`HTTP ${result.status}`, `Content-Type: ${result.contentType || "(\u7A7A)"}`, `\u5B57\u8282: ${result.bytes}`];
          if (result.savedTo) lines.push(`\u5DF2\u4FDD\u5B58\u5230: ${result.savedTo}`);
          if (result.text !== void 0) lines.push("", result.text);
          else if (result.base64) lines.push("", `\u4E8C\u8FDB\u5236\u54CD\u5E94\uFF08base64 \u5DF2\u7701\u7565\uFF0C\u957F\u5EA6 ${result.base64.length}\uFF09`);
          return lines.join("\n");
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
        const label = result.status === "success" ? "\u6210\u529F" : result.status === "cancelled" ? "\u5DF2\u53D6\u6D88" : "\u5931\u8D25";
        lines.push("");
        lines.push(`[${label}] ${result.call.name}${target ? ` (${target})` : ""}`);
        lines.push(result.text || "\uFF08\u65E0\u8F93\u51FA\uFF09");
      }
      const includedIds = [];
      if (this.interjectQueue.length) {
        lines.push("", "\u3010\u7528\u6237\u63D2\u8BDD\u3011");
        this.interjectQueue.forEach((item, index) => {
          lines.push(`${index + 1}. ${item.text}`);
          includedIds.push(item.id);
        });
        lines.push("\uFF08\u4EE5\u4E0A\u662F\u7528\u6237\u5728\u5DE5\u5177\u6267\u884C\u671F\u95F4\u8865\u5145\u7684\u6307\u4EE4\uFF0C\u8BF7\u5728\u7EE7\u7EED\u64CD\u4F5C\u65F6\u7EB3\u5165\u8003\u8651\u3002\uFF09");
      }
      const usedDsml = results.some(
        (result) => result.call?.source === "dsml" || result.call?.name === "\u89E3\u6790" && /DSML/i.test(result.text || "")
      );
      lines.push(
        "",
        "\u3010\u683C\u5F0F\u3011",
        "\u5DE5\u5177\u8C03\u7528\u53EA\u5141\u8BB8\u5199\u5728\u6B63\u5F0F\u56DE\u7B54\u7684 ```tool JSON \u4EE3\u7801\u5757\u91CC\uFF1B\u4E0D\u8981\u5728\u601D\u8003/\u63A8\u7406\u4E2D\u8C03\u7528\uFF0C\u4E0D\u8981\u8F93\u51FA DSML\u3001XML \u6216\u4EFB\u4F55\u539F\u751F\u5DE5\u5177\u6807\u8BB0\u3002"
      );
      if (usedDsml) {
        lines.push("\u4E0A\u4E00\u8F6E\u51FA\u73B0\u4E86 DSML \u6807\u8BB0\uFF1B\u672C\u8F6E\u5FC5\u987B\u6539\u7528\u4E0A\u8FF0 tool JSON \u4EE3\u7801\u5757\u3002");
      }
      return { text: truncated(lines.join("\n")), includedIds };
    }
    callTarget(args) {
      if (!args || typeof args !== "object") return "";
      return String(args.path || args.command || args.url || args.pathA || args.name || args.query || "").slice(0, 120);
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
      const value = String(text || "").trim();
      if (!value) return false;
      this.interjectQueue.push({ id: makeId(), text: value, at: Date.now() });
      this.saveTask();
      this.log("\u5DF2\u628A\u5185\u5BB9\u52A0\u5165\u63D2\u8BDD\u7F13\u5B58\u3002");
      this.emit();
      this.maybeIdleActions();
      return true;
    }
    removeInterject(id) {
      const before = this.interjectQueue.length;
      this.interjectQueue = this.interjectQueue.filter((item) => item.id !== id);
      if (this.interjectQueue.length !== before) {
        this.saveTask();
        this.log("\u5DF2\u64A4\u56DE\u4E00\u6761\u63D2\u8BDD\u3002");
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
      if (this.phase !== "idle" || this.host.isGenerating() || this.hasReadyTurn()) return;
      if (!this.interjectQueue.length) return;
      this.flushingInterject = true;
      const items = this.interjectQueue.slice();
      const text = items.length === 1 ? items[0].text : items.map((item, index) => `${index + 1}. ${item.text}`).join("\n");
      try {
        this.phase = "thinking";
        this.emit();
        const sent = await this.sendViaComposer(text, { kind: "interject" });
        if (!this.running) return;
        if (!sent) {
          this.phase = "idle";
          this.emit();
          this.log("\u63D2\u8BDD\u53D1\u9001\u5931\u8D25\uFF0C\u6761\u76EE\u4ECD\u4FDD\u7559\u5728\u961F\u5217\u4E2D\u3002", "error");
          return;
        }
        const ids = new Set(items.map((item) => item.id));
        this.interjectQueue = this.interjectQueue.filter((item) => !ids.has(item.id));
        this.saveTask();
        this.log("\u63D2\u8BDD\u5DF2\u901A\u8FC7\u539F\u8F93\u5165\u6846\u76F4\u63A5\u53D1\u9001\u3002", "success");
        this.phase = "thinking";
        this.emit();
      } catch (error) {
        this.phase = "idle";
        this.emit();
        this.log("\u63D2\u8BDD\u53D1\u9001\u5931\u8D25: " + error.message, "error");
      } finally {
        this.flushingInterject = false;
      }
    }
    maybeEndlessExplore() {
      if (!this.settings.endlessExplore || !this.running || this.paused) return;
      if (this.processing || this.currentTurn || this.sendingMessage || this.flushingInterject || this.pendingResult) return;
      if (this.phase !== "idle" || this.interjectQueue.length || this.hasReadyTurn()) return;
      if (this.host.isGenerating()) return;
      const gap = Math.max(1, Number(this.settings.endlessGapSec) || 5) * 1e3;
      if (Date.now() - this.idleSince < gap) return;
      this.sendEndlessPrompt();
    }
    async sendEndlessPrompt() {
      if (!this.running || this.paused || this.phase !== "idle") return;
      this.phase = "thinking";
      this.idleSince = Date.now();
      this.emit();
      this.log("\u65E0\u5C3D\u63A2\u7D22\uFF1A\u53D1\u9001\u7EED\u884C\u63D0\u793A\u3002");
      const prompt = `${RESUME_PREFIX}

\u8BF7\u7EE7\u7EED\u81EA\u4E3B\u63A8\u8FDB\u5F53\u524D\u76EE\u6807\uFF0C\u4F18\u5148\u6267\u884C\u4E0B\u4E00\u6B65\u53EF\u9A8C\u8BC1\u7684\u64CD\u4F5C\u3002\u5FC5\u8981\u65F6\u5148\u68C0\u67E5\u5DE5\u4F5C\u533A\uFF1B\u4E0D\u8981\u91CD\u590D\u5DF2\u7ECF\u5B8C\u6210\u7684\u6B65\u9AA4\u3002\u5982\u679C\u4EFB\u52A1\u5DF2\u7ECF\u5B8C\u6210\uFF0C\u8BF7\u7ED9\u51FA\u7B80\u6D01\u7684\u6700\u7EC8\u603B\u7ED3\uFF0C\u4E0D\u518D\u8C03\u7528\u5DE5\u5177\u3002

\u5DE5\u5177\u8C03\u7528\u53EA\u80FD\u4F7F\u7528 \`\`\`tool JSON \u4EE3\u7801\u5757\uFF1B\u4E0D\u8981\u8F93\u51FA DSML\u3001XML \u6216\u4EFB\u4F55\u539F\u751F\u5DE5\u5177\u6807\u8BB0\uFF0C\u5E94\u8BE5\u53EA\u8F93\u51FA JSON \u4EE3\u7801\u5757\u3002`;
      const sent = await this.sendViaComposer(prompt, { kind: "resume" });
      if (!this.running) return;
      if (!sent) {
        this.phase = "idle";
        this.emit();
        this.log("\u7EED\u884C\u63D0\u793A\u53D1\u9001\u5931\u8D25\u3002", "error");
      }
    }
    async flushPendingResult() {
      const pending = this.pendingResult;
      if (!pending || Date.now() < pending.nextTry) return;
      if (!this.running || this.paused || this.processing || this.sendingMessage) return;
      if (this.host.isGenerating()) return;
      const sent = await this.sendViaComposer(pending.text, { kind: "result" });
      if (sent) {
        this.removeInterjections(pending.includedIds);
        this.pendingResult = null;
        this.phase = "thinking";
        this.log("\u5DE5\u5177\u7ED3\u679C\u5DF2\u91CD\u65B0\u56DE\u4F20\u3002", "success");
      } else {
        pending.nextTry = Date.now() + 8e3;
      }
      this.emit();
    }
    async sendViaComposer(text, options) {
      if (this.sendingMessage) return false;
      this.sendingMessage = true;
      try {
        return await this.sendThroughNativeComposer(text, options);
      } catch (error) {
        this.log("\u901A\u8FC7\u539F\u8F93\u5165\u6846\u53D1\u9001\u5931\u8D25: " + error.message, "error");
        return false;
      } finally {
        this.sendingMessage = false;
      }
    }
    async sendStandalone(text, label = "\u4E0A\u4E0B\u6587\u538B\u7F29") {
      if (this.sendingMessage) return false;
      this.sendingMessage = true;
      try {
        return await this.sendThroughNativeComposer(text, { kind: "standalone", standalone: true });
      } catch (error) {
        this.log(`${label}\u6D88\u606F\u53D1\u9001\u5931\u8D25: ${error.message}`, "error");
        return false;
      } finally {
        this.sendingMessage = false;
      }
    }
    buildCompressionPrompt() {
      return `\u3010\u4E0A\u4E0B\u6587\u538B\u7F29\u8BF7\u6C42\u3011

\u8BF7\u628A\u6211\u4EEC\u76EE\u524D\u7684\u5168\u90E8\u5BF9\u8BDD\u63D0\u70BC\u6210\u4E00\u4EFD\u53EF\u4EE5\u65E0\u7F1D\u7EE7\u7EED\u5DE5\u4F5C\u7684\u72B6\u6001\u6458\u8981\u3002\u7528 Markdown \u8F93\u51FA\u6458\u8981\u6B63\u6587\uFF0C\u4E0D\u8981\u8C03\u7528\u4EFB\u4F55\u5DE5\u5177\uFF0C\u4E5F\u4E0D\u8981\u8F93\u51FA tool \u4EE3\u7801\u5757\u3002

\u6458\u8981\u5305\u542B\uFF1A
1. \u5DF2\u5B8C\u6210\u7684\u5DE5\u4F5C\u3001\u5173\u952E\u6587\u4EF6\u4E0E\u4FEE\u6539\u70B9\uFF08\u6587\u4EF6\u8DEF\u5F84\u4F7F\u7528\u76F8\u5BF9\u4E8E\u5DE5\u4F5C\u533A\u7684\u8DEF\u5F84\uFF09
2. \u5C1A\u672A\u5B8C\u6210\u7684\u4EFB\u52A1\u3001\u5F53\u524D\u8FDB\u5EA6\u548C\u963B\u585E\u70B9
3. \u91CD\u8981\u7EA6\u5B9A\u3001\u5DF2\u8FD0\u884C\u547D\u4EE4\u3001\u6D4B\u8BD5\u6216\u6784\u5EFA\u7ED3\u679C
4. \u4E0B\u4E00\u6B65\u5EFA\u8BAE
5. \u7528\u6237\u504F\u597D\u4E2D\u503C\u5F97\u957F\u671F\u4FDD\u7559\u7684\u90E8\u5206

\u8BF7\u76F4\u63A5\u8F93\u51FA\u6458\u8981\u3002`;
    }
    buildCompressionContinuation(summary) {
      return `\u3010\u524D\u60C5\u63D0\u8981\uFF1A\u5386\u53F2\u5BF9\u8BDD\u538B\u7F29\u6458\u8981\u3011

${summary}

\u4EE5\u4E0A\u662F\u4E4B\u524D\u5BF9\u8BDD\u7684\u538B\u7F29\u6458\u8981\u3002\u8BF7\u9605\u8BFB\u5E76\u7B49\u5F85\u6211\u7684\u4E0B\u4E00\u6761\u6D88\u606F\uFF1B\u4E0D\u8981\u81EA\u52A8\u8C03\u7528\u672C\u5730\u5DE5\u5177\u3002`;
    }
    redactCompressionText(text) {
      let value = String(text || "");
      const paths = new Set([this.workspace, this.serverWorkspace, this.store.workspace].filter(Boolean));
      for (const target of paths) {
        for (const variant of /* @__PURE__ */ new Set([target, target.replace(/\\/g, "/"), target.replace(/\\/g, "\\\\")])) {
          value = value.split(variant).join("<workspace>");
        }
      }
      value = value.replace(/\.dsh[\\/]memory\.md/gi, "<memory-store>");
      value = value.replace(/\.dsh[\\/]plugins\.json/gi, "<plugin-store>");
      value = value.replace(/(^|[^A-Za-z0-9_])plugins[\\/]/g, "$1<plugin-store>/");
      return value;
    }
    async compressContext() {
      if (this.compressing) return false;
      if (this.starting) {
        this.ui.toast("\u6B63\u5728\u542F\u52A8\u672C\u5730\u4EFB\u52A1\uFF0C\u8BF7\u7A0D\u5019", "info", 3e3);
        return false;
      }
      if (this.running) {
        this.ui.toast("\u8BF7\u5148\u505C\u6B62\u5F53\u524D\u672C\u5730\u4EFB\u52A1\uFF0C\u518D\u538B\u7F29\u4E0A\u4E0B\u6587", "warning", 3500);
        return false;
      }
      if (!this.host.findNewChatButton()) {
        this.ui.toast("\u627E\u4E0D\u5230\u201C\u5F00\u542F\u65B0\u5BF9\u8BDD\u201D\u6309\u94AE\uFF0C\u65E0\u6CD5\u8F6C\u79FB\u6458\u8981", "error", 4e3);
        return false;
      }
      const hasConversation = this.host.getMessageTurns().length > 0 || document.querySelectorAll("[data-virtual-list-item-key]").length > 0;
      if (!hasConversation) {
        this.ui.toast("\u5F53\u524D\u5BF9\u8BDD\u6CA1\u6709\u53EF\u538B\u7F29\u7684\u5185\u5BB9", "info", 3e3);
        return false;
      }
      const wasArmed = this.armed;
      this.compressing = true;
      this.armed = false;
      this.emit();
      this.ui.setProgress({ label: "\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587", kind: "compression" });
      this.log("\u5F00\u59CB\u538B\u7F29\u4E0A\u4E0B\u6587\u5E76\u51C6\u5907\u8F6C\u79FB\u5230\u65B0\u5BF9\u8BDD\u3002", "info");
      try {
        const beforeSummaryKeys = new Set(this.host.getMessageTurns().map((turn) => turn.key));
        const sentPrompt = await this.sendStandalone(this.buildCompressionPrompt(), "\u538B\u7F29\u6458\u8981");
        if (!sentPrompt) throw new Error("\u538B\u7F29\u63D0\u793A\u53D1\u9001\u5931\u8D25");
        let lastSummaryText = "";
        let summaryStableAt = 0;
        const summaryReady = await this.waitFor(() => {
          const turns = this.host.getMessageTurns();
          const latest2 = turns[turns.length - 1];
          if (!latest2 || beforeSummaryKeys.has(latest2.key) || this.host.isGenerating()) return false;
          const text = (latest2.content?.innerText || "").trim();
          if (!text) return false;
          if (text !== lastSummaryText) {
            lastSummaryText = text;
            summaryStableAt = Date.now();
            return false;
          }
          return Date.now() - summaryStableAt >= 800;
        }, 18e4, 300);
        if (!summaryReady) throw new Error("\u7B49\u5F85\u6458\u8981\u751F\u6210\u8D85\u65F6");
        await sleep(500);
        const latest = this.host.getLatestAssistantTurn();
        const summary = (latest?.content?.innerText || "").trim();
        if (!summary) throw new Error("\u6CA1\u6709\u8BFB\u5230\u6458\u8981\u5185\u5BB9");
        const redacted = this.redactCompressionText(summary);
        const limited = redacted.length > 18e3 ? `${redacted.slice(0, 18e3)}

\uFF08\u6458\u8981\u5DF2\u622A\u65AD\uFF09` : redacted;
        const beforeNewChatKeys = new Set(this.host.getMessageTurns().map((turn) => turn.key));
        const newChatButton = this.host.findNewChatButton();
        if (!newChatButton) throw new Error("\u627E\u4E0D\u5230\u201C\u5F00\u542F\u65B0\u5BF9\u8BDD\u201D\u6309\u94AE");
        newChatButton.click();
        const cleared = await this.waitFor(() => {
          const turns = this.host.getMessageTurns();
          return turns.length === 0 || turns.every((turn) => !beforeNewChatKeys.has(turn.key));
        }, 2e4, 200);
        if (!cleared) throw new Error("\u65B0\u5BF9\u8BDD\u6CA1\u6709\u6253\u5F00\uFF0C\u65E0\u6CD5\u8F6C\u79FB\u6458\u8981");
        const ready = await this.waitFor(
          () => !!this.host.getComposer() && !this.host.isGenerating(),
          15e3,
          200
        );
        if (!ready) throw new Error("\u65B0\u5BF9\u8BDD\u8F93\u5165\u6846\u5C1A\u672A\u51C6\u5907\u597D");
        await sleep(600);
        const sentContinuation = await this.sendStandalone(
          this.buildCompressionContinuation(limited),
          "\u6458\u8981\u8F6C\u79FB"
        );
        if (!sentContinuation) throw new Error("\u6458\u8981\u53D1\u9001\u5230\u65B0\u5BF9\u8BDD\u5931\u8D25");
        this.lastUrl = location.href;
        this.taskChatUrl = location.href;
        this.goal = "";
        this.plan = [];
        this.planNote = "";
        this.totalToolCalls = 0;
        this.toolCount = 0;
        this.startedAt = 0;
        this.idleSince = Date.now();
        this.interjectQueue = [];
        this.pendingResult = null;
        this.currentTurn = null;
        this.phase = wasArmed ? "idle" : "off";
        this.ui.clearLogs?.();
        this.log("\u4E0A\u4E0B\u6587\u5DF2\u538B\u7F29\u5E76\u8F6C\u79FB\u5230\u65B0\u5BF9\u8BDD\u3002", "success");
        this.ui.toast("\u4E0A\u4E0B\u6587\u5DF2\u538B\u7F29\uFF0C\u5DF2\u5728\u65B0\u5BF9\u8BDD\u4E2D\u7EE7\u7EED", "success", 4500);
        return true;
      } catch (error) {
        this.log("\u538B\u7F29\u4E0A\u4E0B\u6587\u5931\u8D25: " + error.message, "error");
        this.ui.toast(error.message, "error", 5e3);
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
      const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
      if (descriptor?.set) descriptor.set.call(composer, text);
      else composer.value = text;
      composer.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      composer.dispatchEvent(new Event("change", { bubbles: true }));
    }
    async sendThroughNativeComposer(text, { kind = "message", standalone = false } = {}) {
      const waitStart = Date.now();
      while (Date.now() - waitStart < 12e4) {
        if (!this.running && !standalone) return false;
        if (this.host.getComposer() && !this.host.isGenerating()) break;
        await sleep(150);
      }
      if (!this.running && !standalone) return false;
      if (Date.now() - waitStart >= 12e4) throw new Error("\u7B49\u5F85 DeepSeek \u7A7A\u95F2\u8D85\u65F6");
      const composer = this.host.getComposer();
      if (!composer) throw new Error("\u627E\u4E0D\u5230\u539F\u8F93\u5165\u6846");
      const draft = composer.value || "";
      const selection = {
        start: composer.selectionStart,
        end: composer.selectionEnd,
        focused: document.activeElement === composer
      };
      this.setComposerValue(composer, text);
      const buttonReady = await this.waitFor(() => {
        const composerNow = this.host.getComposer();
        if (!composerNow) return false;
        const button2 = this.host.getSendButton(composerNow);
        if (!button2) return false;
        const kindNow = this.host.classifySendButton(button2);
        return (kindNow === "send" || kindNow === "unknown") && !button2.classList.contains("ds-button--disabled");
      }, 8e3, 120);
      if (!buttonReady) {
        this.setComposerValue(composer, draft);
        throw new Error("\u53D1\u9001\u6309\u94AE\u6CA1\u6709\u8FDB\u5165\u53EF\u53D1\u9001\u72B6\u6001");
      }
      if (!this.running && !standalone) {
        this.setComposerValue(composer, draft);
        return false;
      }
      const button = this.host.getSendButton();
      if (!button) {
        this.setComposerValue(composer, draft);
        throw new Error("\u627E\u4E0D\u5230\u539F\u53D1\u9001\u6309\u94AE");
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
        return current.value.trim() === "" || this.host.isGenerating();
      }, 5e3, 120);
      if (!accepted) {
        if ((this.host.getComposer()?.value || "") === text) this.setComposerValue(composer, draft);
        throw new Error("\u70B9\u51FB\u53D1\u9001\u540E\u8F93\u5165\u6846\u6CA1\u6709\u63D0\u4EA4");
      }
      if (draft) {
        await sleep(200);
        const current = this.host.getComposer();
        if (current && current.value === "") {
          this.setComposerValue(current, draft);
          if (selection.focused) {
            current.focus({ preventScroll: true });
            try {
              current.setSelectionRange(selection.start, selection.end);
            } catch {
            }
          }
        }
      }
      return true;
    }
  };

  // src/client/store.js
  var KEY = {
    settings: "dsh.settings",
    token: "dsh.token",
    workspace: "dsh.workspace",
    recents: "dsh.recents",
    baseUrl: "dsh.baseUrl"
  };
  var DEFAULT_SETTINGS = {
    permissionMode: "confirm",
    autoMode: false,
    readOnly: false,
    autoThrottle: true,
    batchLimit: 25,
    cooldownSec: 20,
    preReturnWaitSec: 3,
    endlessExplore: false,
    endlessGapSec: 5,
    maxToolCalls: 100,
    maxMinutes: 30,
    commandAllowlist: [],
    commandDenylist: [
      "format ",
      "shutdown",
      "restart-computer",
      "stop-computer",
      "rm -rf /",
      "del /f /s /q c:\\",
      "rd /s /q c:\\"
    ],
    activeTab: "connection"
  };
  function normalizeSettings(value) {
    const settings = { ...DEFAULT_SETTINGS, ...value || {} };
    let mode = ["readOnly", "confirm", "full"].includes(settings.permissionMode) ? settings.permissionMode : "";
    if (!mode) {
      if (settings.readOnly) mode = "readOnly";
      else if (settings.autoMode) mode = "full";
      else mode = "confirm";
    }
    settings.permissionMode = mode;
    settings.readOnly = mode === "readOnly";
    settings.autoMode = mode === "full";
    return settings;
  }
  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const value = JSON.parse(raw);
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }
  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }
  var Store = class {
    constructor() {
      this.settings = normalizeSettings(readJson(KEY.settings, {}));
      writeJson(KEY.settings, this.settings);
    }
    get token() {
      try {
        return localStorage.getItem(KEY.token) || "";
      } catch {
        return "";
      }
    }
    set token(value) {
      try {
        if (value) localStorage.setItem(KEY.token, value);
        else localStorage.removeItem(KEY.token);
      } catch {
      }
    }
    get workspace() {
      try {
        return localStorage.getItem(KEY.workspace) || "";
      } catch {
        return "";
      }
    }
    set workspace(value) {
      try {
        if (value) localStorage.setItem(KEY.workspace, value);
        else localStorage.removeItem(KEY.workspace);
      } catch {
      }
    }
    get recents() {
      const list = readJson(KEY.recents, []);
      return Array.isArray(list) ? list.filter((item) => typeof item === "string") : [];
    }
    addRecent(path) {
      if (!path) return;
      const next = [path, ...this.recents.filter((item) => item !== path)].slice(0, 8);
      writeJson(KEY.recents, next);
    }
    get baseUrl() {
      try {
        const saved = localStorage.getItem(KEY.baseUrl);
        return saved || "http://127.0.0.1:39999";
      } catch {
        return "http://127.0.0.1:39999";
      }
    }
    set baseUrl(value) {
      try {
        const next = String(value || "").trim();
        if (next) localStorage.setItem(KEY.baseUrl, next);
        else localStorage.removeItem(KEY.baseUrl);
      } catch {
      }
    }
    saveSettings(patch = {}) {
      const next = { ...this.settings, ...patch };
      if (!Object.prototype.hasOwnProperty.call(patch, "permissionMode")) {
        if (patch.readOnly === true) next.permissionMode = "readOnly";
        else if (patch.autoMode === true) next.permissionMode = "full";
        else if (patch.readOnly === false && patch.autoMode === false) next.permissionMode = "confirm";
      }
      this.settings = normalizeSettings(next);
      writeJson(KEY.settings, this.settings);
      return this.settings;
    }
  };

  // src/client/plugin-ui.js
  var SLOT_NAMES = /* @__PURE__ */ new Set(["composer", "chip", "menu", "status", "overlay", "options", "plugins"]);
  var ALLOWED_TAGS = /* @__PURE__ */ new Set([
    "a",
    "article",
    "button",
    "code",
    "div",
    "em",
    "footer",
    "header",
    "hr",
    "img",
    "input",
    "label",
    "li",
    "ol",
    "option",
    "p",
    "pre",
    "section",
    "select",
    "small",
    "span",
    "strong",
    "table",
    "tbody",
    "td",
    "textarea",
    "th",
    "thead",
    "tr",
    "ul",
    "br"
  ]);
  var ALLOWED_ATTRS = /* @__PURE__ */ new Set([
    "alt",
    "autocomplete",
    "checked",
    "class",
    "cols",
    "disabled",
    "for",
    "height",
    "hidden",
    "href",
    "id",
    "max",
    "min",
    "multiple",
    "name",
    "placeholder",
    "readonly",
    "rel",
    "role",
    "rows",
    "selected",
    "spellcheck",
    "src",
    "step",
    "tabindex",
    "target",
    "title",
    "type",
    "value",
    "width"
  ]);
  var ALLOWED_EVENTS = /* @__PURE__ */ new Set([
    "blur",
    "change",
    "click",
    "dblclick",
    "focus",
    "input",
    "keydown",
    "keypress",
    "keyup",
    "mouseenter",
    "mouseleave",
    "pointerdown",
    "pointerup",
    "submit"
  ]);
  var ALLOWED_STYLE_PROPS = /* @__PURE__ */ new Set([
    "alignItems",
    "alignSelf",
    "background",
    "backgroundColor",
    "border",
    "borderColor",
    "borderRadius",
    "borderStyle",
    "borderWidth",
    "bottom",
    "boxShadow",
    "color",
    "columnGap",
    "cursor",
    "display",
    "flex",
    "flexDirection",
    "flexWrap",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "gap",
    "gridColumn",
    "gridRow",
    "gridTemplateColumns",
    "gridTemplateRows",
    "height",
    "justifyContent",
    "left",
    "letterSpacing",
    "lineHeight",
    "margin",
    "marginBottom",
    "marginLeft",
    "marginRight",
    "marginTop",
    "maxHeight",
    "maxWidth",
    "minHeight",
    "minWidth",
    "opacity",
    "outline",
    "overflow",
    "overflowX",
    "overflowY",
    "padding",
    "paddingBottom",
    "paddingLeft",
    "paddingRight",
    "paddingTop",
    "pointerEvents",
    "position",
    "right",
    "rowGap",
    "textAlign",
    "textDecoration",
    "top",
    "transform",
    "transition",
    "whiteSpace",
    "width",
    "wordBreak",
    "zIndex"
  ]);
  var MAX_DEPTH = 8;
  var MAX_NODES = 240;
  var MAX_TEXT = 4e3;
  function pluginIframeBootstrap() {
    const metaNode = document.getElementById("dsh-plugin-meta");
    let meta = {};
    try {
      meta = JSON.parse(metaNode ? metaNode.textContent || "{}" : "{}");
    } catch {
      meta = {};
    }
    const pluginName = String(meta.name || "");
    const hostWindow = window.parent;
    const listeners = /* @__PURE__ */ new Map();
    const handlerStore = /* @__PURE__ */ new Map();
    let handlerSeq = 0;
    let mountSeq = 0;
    const post = (message) => {
      try {
        hostWindow.postMessage(Object.assign({ source: "dsh-plugin", plugin: pluginName }, message), "*");
      } catch {
      }
    };
    const reportError = (error) => {
      post({ kind: "error", message: String(error && error.message || error || "\u672A\u77E5\u9519\u8BEF") });
    };
    const safeCall = (fn, args) => {
      try {
        const result = fn(...args);
        if (result && typeof result.catch === "function") result.catch(reportError);
      } catch (error) {
        reportError(error);
      }
    };
    const addListener = (event, handler) => {
      if (typeof handler !== "function") return () => {
      };
      const type = String(event || "");
      if (!listeners.has(type)) listeners.set(type, /* @__PURE__ */ new Set());
      listeners.get(type).add(handler);
      return () => {
        const set = listeners.get(type);
        if (set) set.delete(handler);
      };
    };
    const removeListener = (event, handler) => {
      const set = listeners.get(String(event || ""));
      if (set) set.delete(handler);
    };
    const primitiveObject = (input) => {
      if (!input || typeof input !== "object" || Array.isArray(input)) return {};
      const output = {};
      for (const [key, value] of Object.entries(input)) {
        if (value === void 0 || value === null || typeof value === "function") continue;
        output[String(key)] = typeof value === "number" || typeof value === "boolean" || typeof value === "string" ? value : String(value);
      }
      return output;
    };
    const serializeNode = (input, mountHandlers, depth = 0) => {
      if (depth > 12) throw new Error("\u754C\u9762\u5C42\u7EA7\u8FC7\u6DF1");
      if (typeof input === "string" || typeof input === "number" || typeof input === "boolean") {
        return String(input);
      }
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("\u65E0\u6548\u7684\u754C\u9762\u8282\u70B9");
      const node = {};
      if (input.tag !== void 0) node.tag = String(input.tag);
      if (input.text !== void 0) node.text = String(input.text);
      if (input.attrs && typeof input.attrs === "object") node.attrs = primitiveObject(input.attrs);
      if (input.style && typeof input.style === "object") node.style = primitiveObject(input.style);
      if (input.on && typeof input.on === "object") {
        const on = {};
        for (const [event, fn] of Object.entries(input.on)) {
          if (typeof fn !== "function") continue;
          const id = "h" + ++handlerSeq;
          mountHandlers.set(id, fn);
          on[String(event)] = id;
        }
        if (Object.keys(on).length) node.on = on;
      }
      if (Array.isArray(input.children)) {
        node.children = input.children.map((child) => serializeNode(child, mountHandlers, depth + 1));
      }
      return node;
    };
    const updateMount = (id, spec) => {
      if (!handlerStore.has(id)) return;
      const mountHandlers = /* @__PURE__ */ new Map();
      const serialized = serializeNode(spec, mountHandlers);
      handlerStore.set(id, mountHandlers);
      post({ kind: "update", id, spec: serialized });
    };
    const removeMount = (id) => {
      if (!handlerStore.has(id)) return;
      handlerStore.delete(id);
      post({ kind: "remove", id });
    };
    const ctx = {
      plugin: { name: pluginName, version: String(meta.version || "") },
      ui: {
        mount(slot, spec) {
          const id = "m" + ++mountSeq;
          try {
            const mountHandlers = /* @__PURE__ */ new Map();
            const serialized = serializeNode(spec, mountHandlers);
            handlerStore.set(id, mountHandlers);
            post({ kind: "mount", id, slot: String(slot || ""), spec: serialized });
          } catch (error) {
            reportError(error);
          }
          return {
            id,
            update(nextSpec) {
              try {
                updateMount(id, nextSpec);
              } catch (error) {
                reportError(error);
              }
            },
            remove() {
              removeMount(id);
            }
          };
        },
        update(id, spec) {
          try {
            updateMount(String(id || ""), spec);
          } catch (error) {
            reportError(error);
          }
        },
        remove(id) {
          removeMount(String(id || ""));
        },
        toast(message, type) {
          post({ kind: "toast", message: String(message || ""), type: String(type || "info") });
        }
      },
      events: {
        on: addListener,
        off: removeListener
      }
    };
    ctx.on = ctx.events.on;
    ctx.off = ctx.events.off;
    try {
      window.alert = () => {
      };
      window.confirm = () => false;
      window.prompt = () => null;
    } catch {
    }
    window.addEventListener("message", (event) => {
      if (event.source !== hostWindow) return;
      const data = event.data;
      if (!data || data.source !== "dsh-plugin-host") return;
      if (data.kind === "event") {
        const handlers = handlerStore.get(String(data.id || ""));
        const handler = handlers && handlers.get(String(data.handlerId || ""));
        if (handler) safeCall(handler, [data.event || {}, ctx]);
        return;
      }
      if (data.kind === "state" || data.kind === "route" || data.kind === "log") {
        const payload = data.kind === "state" ? data.state : data.kind === "route" ? data.route : data.entry;
        const set = listeners.get(data.kind);
        if (set) {
          for (const handler of [...set]) safeCall(handler, [payload, ctx]);
        }
        return;
      }
      if (data.kind === "dispose") {
        const set = listeners.get("dispose");
        if (set) {
          for (const handler of [...set]) safeCall(handler, [ctx]);
        }
        listeners.clear();
        handlerStore.clear();
      }
    });
    post({ kind: "ready" });
    try {
      const runner = new Function("ctx", '"use strict";\n' + String(meta.source || ""));
      runner(ctx);
    } catch (error) {
      reportError(error);
    }
  }
  var IFRAME_BOOTSTRAP = `(${pluginIframeBootstrap.toString()})();`;
  function buildSrcdoc(manifest) {
    const meta = JSON.stringify({
      name: manifest.name,
      version: manifest.version,
      source: manifest.source
    }).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval';"><script id="dsh-plugin-meta" type="application/json">${meta}<\/script></head><body><script>${IFRAME_BOOTSTRAP}<\/script></body></html>`;
  }
  function isSafeUrl(value, { dataImage = false, imageSource = false } = {}) {
    const text = String(value || "").trim();
    if (!text) return true;
    let url;
    try {
      url = new URL(text, location.href);
    } catch {
      return false;
    }
    if (url.protocol === "http:" || url.protocol === "https:") return !imageSource;
    if (dataImage && /^data:image\//i.test(text)) return true;
    if (!dataImage && (url.protocol === "mailto:" || url.protocol === "tel:")) return true;
    return false;
  }
  var PluginUi = class {
    constructor({ ui, actions, host }) {
      this.ui = ui;
      this.actions = actions;
      this.host = host;
      this.records = /* @__PURE__ */ new Map();
      this.byWindow = /* @__PURE__ */ new Map();
      this.mounts = /* @__PURE__ */ new Map();
      this.slotContainers = /* @__PURE__ */ new Map();
      this.frameRoot = null;
      this.state = null;
      this.stateJson = "";
      this.loading = false;
      this.pendingReload = false;
      this.loaded = false;
      this.unavailable = false;
      this.retryAfter = 0;
      this.routeTimer = null;
      this.lastRouteHref = location.href;
      this.recentLogs = [];
      this.messageHandler = (event) => this.handleMessage(event);
      window.addEventListener("message", this.messageHandler);
    }
    async load() {
      if (!this.actions?.listPluginUi || this.unavailable) return false;
      if (!this.ui?.store?.token) return false;
      if (this.loading) {
        this.pendingReload = true;
        return false;
      }
      this.loading = true;
      try {
        const result = await this.actions.listPluginUi();
        const incoming = /* @__PURE__ */ new Map();
        for (const item of Array.isArray(result?.plugins) ? result.plugins : []) {
          if (!item || !item.name || typeof item.client !== "string" || !item.client.trim()) continue;
          incoming.set(String(item.name), {
            name: String(item.name),
            version: String(item.version || ""),
            source: item.client
          });
        }
        for (const [name, record] of [...this.records]) {
          const next = incoming.get(name);
          if (!next || next.source !== record.source || next.version !== record.version) {
            this.unloadRecord(record);
          }
        }
        for (const manifest of incoming.values()) {
          if (this.records.has(manifest.name)) continue;
          this.loadRecord(manifest);
        }
        this.loaded = true;
        this.retryAfter = 0;
        this.startRouteWatch();
        return true;
      } catch (error) {
        if (error?.code === "UNKNOWN_METHOD" || /未知\s*RPC|方法不存在|not found/i.test(error?.message || "")) {
          this.unavailable = true;
          console.warn("[dsh-plugin-ui] \u5F53\u524D\u6865\u63A5\u670D\u52A1\u4E0D\u652F\u6301 plugins.client");
        } else {
          this.retryAfter = Date.now() + 5e3;
          console.warn("[dsh-plugin-ui] \u8BFB\u53D6\u63D2\u4EF6\u754C\u9762\u5931\u8D25:", error?.message || error);
        }
        return false;
      } finally {
        this.loading = false;
        if (this.pendingReload) {
          this.pendingReload = false;
          setTimeout(() => this.load(), 0);
        }
      }
    }
    async reload() {
      this.unavailable = false;
      this.loaded = false;
      return this.load();
    }
    loadRecord(manifest) {
      if (!this.frameRoot) {
        this.frameRoot = document.createElement("div");
        this.frameRoot.className = "dsh-plugin-frames";
        this.frameRoot.setAttribute("data-dsh-ui", "1");
        this.frameRoot.setAttribute("aria-hidden", "true");
        this.frameRoot.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none;";
        document.body.append(this.frameRoot);
      }
      const iframe = document.createElement("iframe");
      iframe.setAttribute("sandbox", "allow-scripts");
      iframe.setAttribute("referrerpolicy", "no-referrer");
      iframe.tabIndex = -1;
      iframe.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none;";
      const record = {
        name: manifest.name,
        version: manifest.version,
        source: manifest.source,
        iframe,
        window: null,
        ready: false,
        lastErrorAt: 0
      };
      this.records.set(record.name, record);
      iframe.srcdoc = buildSrcdoc(manifest);
      this.frameRoot.append(iframe);
      record.window = iframe.contentWindow;
      if (record.window) this.byWindow.set(record.window, record);
    }
    unloadRecord(record) {
      for (const [id, mount] of [...this.mounts]) {
        if (mount.plugin !== record.name) continue;
        mount.el.remove();
        this.mounts.delete(id);
      }
      if (record.window) this.byWindow.delete(record.window);
      record.iframe.remove();
      this.records.delete(record.name);
      if (this.records.size === 0) {
        this.state = null;
        this.stateJson = "";
      }
    }
    unloadAll() {
      for (const record of [...this.records.values()]) this.unloadRecord(record);
    }
    handleMessage(event) {
      const record = this.byWindow.get(event.source);
      if (!record) return;
      const data = event.data;
      if (!data || data.source !== "dsh-plugin") return;
      if (data.kind === "ready") {
        record.ready = true;
        this.sendState(record);
        this.sendRoute(record);
        for (const entry of this.recentLogs) this.sendMessage(record, { kind: "log", entry });
        return;
      }
      if (data.kind === "mount") {
        this.mountPlugin(record, data);
        return;
      }
      if (data.kind === "update") {
        this.updatePlugin(record, data);
        return;
      }
      if (data.kind === "remove") {
        this.removePlugin(record, data);
        return;
      }
      if (data.kind === "toast") {
        this.ui.toast(String(data.message || "").slice(0, 600), data.type || "info", 3500);
        return;
      }
      if (data.kind === "error") {
        this.reportError(record, String(data.message || "\u672A\u77E5\u9519\u8BEF"));
      }
    }
    reportError(record, message) {
      const now = Date.now();
      console.warn(`[dsh-plugin-ui] ${record.name}: ${message}`);
      if (now - record.lastErrorAt > 4e3) {
        record.lastErrorAt = now;
        this.ui.toast(`\u63D2\u4EF6 ${record.name} \u754C\u9762\u51FA\u9519: ${message}`.slice(0, 700), "error", 5e3);
      }
    }
    sendMessage(record, message) {
      try {
        record.window?.postMessage({ source: "dsh-plugin-host", ...message }, "*");
      } catch {
      }
    }
    sendState(record) {
      const state = this.state || this.safeState(this.ui.state || {});
      this.sendMessage(record, { kind: "state", state });
    }
    sendRoute(record) {
      this.sendMessage(record, { kind: "route", route: this.routeInfo() });
    }
    broadcast(kind, payload) {
      for (const record of this.records.values()) {
        if (record.ready) this.sendMessage(record, { kind, ...payload });
      }
    }
    onState(state) {
      if (state?.connectionState?.ok === true && !this.loaded && !this.loading && this.unavailable === false && Date.now() >= this.retryAfter) {
        this.load();
      }
      if (this.records.size === 0) {
        this.state = null;
        this.stateJson = "";
        return;
      }
      const safe = this.safeState(state || {});
      const serialized = JSON.stringify(safe);
      if (serialized !== this.stateJson) {
        this.state = safe;
        this.stateJson = serialized;
        this.broadcast("state", { state: safe });
      }
    }
    emitLog(entry) {
      const safe = {
        time: String(entry?.time || ""),
        level: String(entry?.level || "info"),
        text: String(entry?.text || "").slice(0, 2e3)
      };
      this.recentLogs.push(safe);
      if (this.recentLogs.length > 60) this.recentLogs.shift();
      this.broadcast("log", { entry: safe });
    }
    clearLogs() {
      this.recentLogs = [];
    }
    safeState(state) {
      const plan = Array.isArray(state.plan) ? state.plan.map((step) => ({ text: String(step?.text || ""), status: String(step?.status || "pending") })) : [];
      const connection = state.connectionState || {};
      return {
        running: !!state.running,
        armed: !!state.armed,
        paused: !!state.paused,
        phase: String(state.phase || "off"),
        compressing: !!state.compressing,
        toolCount: Number(state.toolCount) || 0,
        plan,
        planNote: String(state.planNote || ""),
        usage: {
          toolCalls: Number(state.usage?.toolCalls) || 0
        },
        workspace: String(state.workspace || ""),
        connection: {
          ok: connection.ok === true ? true : connection.ok === false ? false : null,
          message: String(connection.message || "").slice(0, 500)
        },
        route: this.routeInfo()
      };
    }
    routeInfo() {
      return {
        href: location.href,
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      };
    }
    startRouteWatch() {
      if (this.routeTimer) return;
      this.lastRouteHref = location.href;
      this.routeTimer = setInterval(() => {
        if (location.href === this.lastRouteHref) return;
        this.lastRouteHref = location.href;
        this.broadcast("route", { route: this.routeInfo() });
      }, 800);
    }
    attachSlot(name, container) {
      if (!SLOT_NAMES.has(name) || !container) return;
      const current = this.slotContainers.get(name);
      if (current === container && current.isConnected) return;
      this.slotContainers.set(name, container);
      for (const mount of this.mounts.values()) {
        if (mount.slot === name) container.append(mount.el);
      }
    }
    mountPlugin(record, data) {
      const slot = String(data.slot || "");
      const localId = String(data.id || "");
      if (!SLOT_NAMES.has(slot)) return this.reportError(record, `\u4E0D\u652F\u6301\u7684\u754C\u9762\u69FD\u4F4D: ${slot}`);
      if (!localId || localId.length > 120) return this.reportError(record, "\u754C\u9762\u6302\u8F7D ID \u65E0\u6548");
      const uniqueId = `${record.name}:${localId}`;
      let spec;
      try {
        spec = this.sanitizeNode(data.spec, { nodes: 0 });
      } catch (error) {
        return this.reportError(record, error.message);
      }
      const el = this.createNode(spec, record, localId);
      const existing = this.mounts.get(uniqueId);
      if (existing) existing.el.remove();
      const mount = { id: uniqueId, localId, plugin: record.name, slot, el };
      this.mounts.set(uniqueId, mount);
      let container = this.slotContainers.get(slot);
      if (!container || !container.isConnected) {
        container = this.ui.ensurePluginSlot?.(slot) || null;
      }
      if (container) {
        if (container.isConnected && this.slotContainers.get(slot) !== container) {
          this.attachSlot(slot, container);
        }
        if (el.parentElement !== container && container.isConnected) container.append(el);
      }
    }
    updatePlugin(record, data) {
      const uniqueId = `${record.name}:${String(data.id || "")}`;
      const mount = this.mounts.get(uniqueId);
      if (!mount) return;
      let spec;
      try {
        spec = this.sanitizeNode(data.spec, { nodes: 0 });
      } catch (error) {
        return this.reportError(record, error.message);
      }
      const el = this.createNode(spec, record, mount.localId);
      if (mount.el.parentNode) mount.el.replaceWith(el);
      mount.el = el;
    }
    removePlugin(record, data) {
      const uniqueId = `${record.name}:${String(data.id || "")}`;
      const mount = this.mounts.get(uniqueId);
      if (!mount) return;
      mount.el.remove();
      this.mounts.delete(uniqueId);
    }
    sanitizeNode(node, state, depth = 0) {
      if (depth > MAX_DEPTH) throw new Error("\u754C\u9762\u5C42\u7EA7\u8FC7\u6DF1");
      if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") {
        const text = String(node);
        if (text.length > MAX_TEXT) throw new Error("\u754C\u9762\u6587\u672C\u8FC7\u957F");
        state.nodes += 1;
        if (state.nodes > MAX_NODES) throw new Error("\u754C\u9762\u8282\u70B9\u8FC7\u591A");
        return text;
      }
      if (!node || typeof node !== "object" || Array.isArray(node)) throw new Error("\u65E0\u6548\u7684\u754C\u9762\u8282\u70B9");
      const tag = String(node.tag || "span").toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) throw new Error(`\u4E0D\u652F\u6301\u7684\u6807\u7B7E: ${tag}`);
      state.nodes += 1;
      if (state.nodes > MAX_NODES) throw new Error("\u754C\u9762\u8282\u70B9\u8FC7\u591A");
      const out = { tag };
      if (node.text !== void 0) {
        const text = String(node.text);
        if (text.length > MAX_TEXT) throw new Error("\u754C\u9762\u6587\u672C\u8FC7\u957F");
        out.text = text;
      }
      if (node.attrs !== void 0) {
        if (!node.attrs || typeof node.attrs !== "object" || Array.isArray(node.attrs)) {
          throw new Error("\u754C\u9762\u5C5E\u6027\u65E0\u6548");
        }
        out.attrs = {};
        for (const [rawKey, rawValue] of Object.entries(node.attrs)) {
          const key = String(rawKey).toLowerCase();
          if (key.startsWith("on")) throw new Error(`\u4E0D\u5141\u8BB8\u5C5E\u6027: ${key}`);
          if (!ALLOWED_ATTRS.has(key) && !/^data-[a-z0-9_-]+$/.test(key) && !/^aria-[a-z0-9_-]+$/.test(key)) {
            throw new Error(`\u4E0D\u5141\u8BB8\u5C5E\u6027: ${key}`);
          }
          if (rawValue === void 0 || rawValue === null) continue;
          if (typeof rawValue === "function" || typeof rawValue === "object") {
            throw new Error(`\u5C5E\u6027 ${key} \u7684\u503C\u65E0\u6548`);
          }
          const value = typeof rawValue === "boolean" ? rawValue : String(rawValue);
          if (key === "href" && !isSafeUrl(value)) throw new Error("\u94FE\u63A5\u5730\u5740\u4E0D\u5141\u8BB8");
          if (key === "src" && !isSafeUrl(value, { dataImage: true, imageSource: true })) {
            throw new Error("\u8D44\u6E90\u5730\u5740\u4E0D\u5141\u8BB8");
          }
          if (key === "target" && String(value) !== "_blank") throw new Error("target \u53EA\u5141\u8BB8 _blank");
          out.attrs[key] = value;
        }
      }
      if (node.style !== void 0) {
        if (!node.style || typeof node.style !== "object" || Array.isArray(node.style)) {
          throw new Error("\u754C\u9762\u6837\u5F0F\u65E0\u6548");
        }
        out.style = {};
        for (const [rawProp, rawValue] of Object.entries(node.style)) {
          const prop = String(rawProp);
          if (!ALLOWED_STYLE_PROPS.has(prop)) throw new Error(`\u4E0D\u5141\u8BB8\u6837\u5F0F: ${prop}`);
          const value = String(rawValue);
          if (/(url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:)/i.test(value)) {
            throw new Error(`\u4E0D\u5141\u8BB8\u6837\u5F0F\u503C: ${prop}`);
          }
          out.style[prop] = value;
        }
      }
      if (node.on !== void 0) {
        if (!node.on || typeof node.on !== "object" || Array.isArray(node.on)) {
          throw new Error("\u754C\u9762\u4E8B\u4EF6\u65E0\u6548");
        }
        out.on = {};
        for (const [rawEvent, rawHandlerId] of Object.entries(node.on)) {
          const event = String(rawEvent).toLowerCase();
          if (!ALLOWED_EVENTS.has(event)) throw new Error(`\u4E0D\u5141\u8BB8\u4E8B\u4EF6: ${event}`);
          const handlerId = String(rawHandlerId || "");
          if (!handlerId || handlerId.length > 80) throw new Error("\u4E8B\u4EF6\u5904\u7406\u5668\u65E0\u6548");
          out.on[event] = handlerId;
        }
      }
      if (node.children !== void 0) {
        if (!Array.isArray(node.children)) throw new Error("\u754C\u9762\u5B50\u8282\u70B9\u5FC5\u987B\u662F\u6570\u7EC4");
        out.children = node.children.map((child) => this.sanitizeNode(child, state, depth + 1));
      }
      return out;
    }
    createNode(spec, record, mountId) {
      if (typeof spec === "string") return document.createTextNode(spec);
      const el = document.createElement(spec.tag);
      const attrs = spec.attrs || {};
      if (spec.tag === "button" && attrs.type === void 0) el.type = "button";
      if (spec.tag === "img" && attrs.alt === void 0) el.alt = "";
      for (const [key, value] of Object.entries(attrs)) {
        if (key === "class") {
          el.className = String(value);
          continue;
        }
        if (key === "value" && ["INPUT", "TEXTAREA", "SELECT", "OPTION", "BUTTON"].includes(el.tagName)) {
          el.value = String(value);
          continue;
        }
        if (key === "checked" || key === "disabled" || key === "selected" || key === "multiple" || key === "hidden") {
          el[key] = value === true || value === "true" || value === "";
          continue;
        }
        if (key === "readonly") {
          el.readOnly = value === true || value === "true" || value === "";
          continue;
        }
        if (key === "target") {
          el.setAttribute("target", String(value));
          if (String(value) === "_blank") el.setAttribute("rel", "noopener noreferrer");
          continue;
        }
        el.setAttribute(key, String(value));
      }
      if (spec.style) {
        for (const [prop, value] of Object.entries(spec.style)) {
          try {
            el.style[prop] = value;
          } catch {
          }
        }
      }
      if (spec.text !== void 0) el.append(document.createTextNode(spec.text));
      for (const child of spec.children || []) el.append(this.createNode(child, record, mountId));
      for (const [event, handlerId] of Object.entries(spec.on || {})) {
        el.addEventListener(event, (domEvent) => {
          this.sendMessage(record, {
            kind: "event",
            id: mountId,
            handlerId,
            event: this.eventPayload(domEvent)
          });
        });
      }
      return el;
    }
    eventPayload(event) {
      const target = event.target;
      return {
        type: String(event.type || ""),
        key: String(event.key || ""),
        code: String(event.code || ""),
        shiftKey: !!event.shiftKey,
        ctrlKey: !!event.ctrlKey,
        altKey: !!event.altKey,
        metaKey: !!event.metaKey,
        detail: typeof event.detail === "number" ? event.detail : null,
        value: target && "value" in target ? String(target.value ?? "") : void 0,
        checked: target && "checked" in target ? !!target.checked : void 0,
        target: target ? {
          tagName: String(target.tagName || ""),
          id: String(target.id || ""),
          name: String(target.name || ""),
          value: target.value !== void 0 ? String(target.value) : "",
          checked: target.checked !== void 0 ? !!target.checked : false
        } : null
      };
    }
    destroy() {
      window.removeEventListener("message", this.messageHandler);
      if (this.routeTimer) clearInterval(this.routeTimer);
      this.routeTimer = null;
      this.unloadAll();
      this.frameRoot?.remove();
    }
  };

  // src/client/ui.js
  var CLIENT_VERSION = true ? "4.1.1" : "dev";
  function compareVersionStrings(left, right) {
    const a = String(left || "0").split(".").map((part) => Number.parseInt(part, 10) || 0);
    const b = String(right || "0").split(".").map((part) => Number.parseInt(part, 10) || 0);
    const length = Math.max(a.length, b.length);
    for (let index = 0; index < length; index += 1) {
      const av = a[index] || 0;
      const bv = b[index] || 0;
      if (av > bv) return 1;
      if (av < bv) return -1;
    }
    return 0;
  }
  var ICONS = {
    terminal: '<rect x="2" y="2.75" width="12" height="10.5" rx="2.2"/><path d="M4.8 6.4 6.9 8 4.8 9.6M8.3 9.7h2.6"/>',
    close: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>',
    chat: '<path d="M2.7 3.8h10.6v7.1H6.6L3.4 13V3.8z"/><path d="M5.4 6.7h5.2M5.4 8.8h3.5"/>',
    folder: '<path d="M2.2 4.7c0-.7.6-1.3 1.3-1.3h3l1.2 1.3h4.8c.7 0 1.3.6 1.3 1.3v5.3c0 .7-.6 1.3-1.3 1.3H3.5c-.7 0-1.3-.6-1.3-1.3V4.7z"/>',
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
    spinner: '<circle cx="8" cy="8" r="5.4" opacity=".22"/><path d="M8 2.6a5.4 5.4 0 0 1 5.4 5.4"/>',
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
    compress: '<path d="M3 3h3.2v3.2M3 3l3.2 3.2"/><path d="M13 13H9.8V9.8M13 13l-3.2-3.2"/><path d="M3 13h3.2V9.8M3 13l3.2-3.2"/><path d="M13 3H9.8v3.2M13 3l-3.2 3.2"/>',
    dot: '<circle cx="8" cy="8" r="3" fill="currentColor" stroke="none"/>'
  };
  function svgIcon(name, size = 16) {
    const inner = ICONS[name] || ICONS.dot;
    const spin = name === "spinner" ? " dsh-spin" : "";
    return `<svg class="dsh-svg${spin}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }
  function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === void 0 || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "html") node.innerHTML = value;
      else if (key === "text") node.textContent = value;
      else if (key === "dataset") Object.assign(node.dataset, value);
      else if (key.startsWith("on") && typeof value === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (["value", "checked", "disabled", "selected"].includes(key)) {
        node[key] = value;
      } else {
        node.setAttribute(key, value === true ? "" : String(value));
      }
    }
    for (const child of children.flat(Infinity)) {
      if (child === void 0 || child === null || child === false) continue;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }
  function bindButton(node, handler) {
    node.addEventListener("click", (event) => {
      if (node.classList.contains("ds-button--disabled") || node.getAttribute("aria-disabled") === "true") return;
      handler(event);
    });
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (node.classList.contains("ds-button--disabled") || node.getAttribute("aria-disabled") === "true") return;
      handler(event);
    });
  }
  function bindToggle(node, handler) {
    bindButton(node, handler);
  }
  function setDisabled(node, disabled) {
    node.classList.toggle("ds-button--disabled", !!disabled);
    node.setAttribute("aria-disabled", disabled ? "true" : "false");
  }
  function makeSection(title, ...children) {
    return h("section", { class: "dsh-section" }, h("div", { class: "dsh-section-title", text: title }), ...children);
  }
  function makeField(label, control, help = "") {
    return h(
      "label",
      { class: "dsh-field" },
      h("span", { class: "dsh-label", text: label }),
      control,
      help ? h("span", { class: "dsh-help", text: help }) : null
    );
  }
  function nativeButton({ label, primary = false, iconName, onClick, disabled = false, title = "", className = "" }) {
    const node = h("div", {
      class: (primary ? "ds-button ds-button--primary ds-button--filled ds-button--capsule ds-button--m ds-button--icon-relative-m dsh-btn" : "ds-button ds-button--outlinedNeutral ds-button--borderless ds-button--capsule ds-button--m ds-button--icon-relative-m dsh-btn dsh-btn--secondary") + (className ? " " + className : ""),
      role: "button",
      tabindex: "0",
      title: title || null
    });
    node.append(h("div", { class: "ds-button__background" }));
    if (iconName) node.append(h("div", { class: "ds-button__icon", html: svgIcon(iconName, 16) }));
    const content = h("span", { class: "ds-button__content", text: label });
    node.append(content);
    if (onClick) bindButton(node, onClick);
    if (disabled) setDisabled(node, true);
    return node;
  }
  function nativeIconButton({ iconName, title = "", onClick, className = "", size = 16 }) {
    const node = h("div", {
      class: "ds-button ds-button--iconLabelPrimary ds-button--icon ds-button--capsule ds-button--xs ds-button--icon-relative-m dsh-icon-btn" + (className ? " " + className : ""),
      role: "button",
      tabindex: "0",
      title: title || null,
      "aria-label": title || null
    });
    node.append(h("div", { class: "ds-button__background" }));
    node.append(
      h("div", {
        class: "ds-button__icon ds-button__icon--last-child",
        html: `<div class="ds-icon" style="font-size: inherit;">${svgIcon(iconName, size)}</div>`
      })
    );
    if (onClick) bindButton(node, onClick);
    return node;
  }
  function nativeInput({ type = "text", value = "", placeholder = "", onInput, onChange, className = "", min, max, step }) {
    const input = h("input", {
      class: "ds-input__input",
      type,
      value: value ?? "",
      placeholder,
      autocomplete: "off",
      spellcheck: "false"
    });
    if (min !== void 0) input.setAttribute("min", String(min));
    if (max !== void 0) input.setAttribute("max", String(max));
    if (step !== void 0) input.setAttribute("step", String(step));
    if (onInput) input.addEventListener("input", () => onInput(input.value));
    if (onChange) input.addEventListener("change", () => onChange(input.value));
    const wrap = h(
      "div",
      {
        class: "ds-input ds-input--none ds-input--bordered ds-input--m ds-input--roundRect ds-input--transition dsh-input" + (className ? " " + className : "")
      },
      input
    );
    return { wrap, input };
  }
  function nativeTextarea({ value = "", placeholder = "", onInput, rows = 4 }) {
    const textarea = h("textarea", {
      class: "dsh-code-editor dsh-command-list",
      spellcheck: "false",
      placeholder,
      rows
    });
    textarea.value = value;
    if (onInput) textarea.addEventListener("input", () => onInput(textarea.value));
    return textarea;
  }
  function nativeSelect({ value = "", options = [], onChange }) {
    const select = h("select", { class: "ds-input__input dsh-select" });
    for (const option of options) {
      select.append(h("option", { value: option.value, selected: option.value === value }, option.label));
    }
    if (onChange) select.addEventListener("change", () => onChange(select.value));
    const wrap = h(
      "div",
      { class: "ds-input ds-input--none ds-input--bordered ds-input--m ds-input--roundRect ds-input--transition dsh-input" },
      select
    );
    return { wrap, select };
  }
  function createModalShell(title, dialogClass = "") {
    const wrapper = h("div", { class: "ds-theme ds-modal-wrapper dsh-modal-wrapper dsh-scope", "data-dsh-ui": "1" });
    const modal = h("div", { class: "ds-modal", "aria-modal": "true" });
    const lock = h("div", { class: "ds-modal-focus-lock" });
    const content = h("div", {
      class: "ds-modal-content ds-elevated dsh-panel-shell " + dialogClass,
      role: "dialog",
      "aria-modal": "true",
      "aria-label": title,
      tabindex: "-1"
    });
    const header = h("div", { class: "ds-modal-content__header-wrapper dsh-panel-header" });
    const titleEl = h("div", { class: "ds-modal-content__title", text: title });
    const closeButton = nativeIconButton({
      iconName: "close",
      title: "\u5173\u95ED",
      className: "ds-modal-content__close"
    });
    header.append(titleEl, closeButton);
    const main = h("div", { class: "ds-modal-content__main dsh-panel-main" });
    content.append(header, main);
    lock.append(content);
    modal.append(lock);
    wrapper.append(modal);
    return { wrapper, modal, content, header, titleEl, closeButton, main };
  }
  function statusLabel(state) {
    if (!state?.running) return "\u672A\u8FDE\u63A5";
    if (state.paused) return "\u5DF2\u6682\u505C";
    if (state.phase === "running") return "\u6267\u884C\u5DE5\u5177\u4E2D";
    if (state.phase === "cooling") return "\u51B7\u5374\u4E2D";
    if (state.phase === "waiting") return "\u7B49\u5F85\u786E\u8BA4";
    if (state.phase === "thinking") return "\u7B49\u5F85 DeepSeek \u56DE\u590D";
    if (state.phase === "returning") return "\u51C6\u5907\u56DE\u4F20\u7ED3\u679C";
    if (state.phase === "error") return "\u9700\u8981\u5904\u7406";
    return "\u5DF2\u8FDE\u63A5";
  }
  function connectionDotState(connection) {
    if (connection?.ok === true) return connection.missing?.length ? "warn" : "ok";
    if (connection?.ok === false) return "error";
    return "idle";
  }
  function switchControl({ checked = false, label = "", onChange } = {}) {
    const button = h("button", {
      class: "dsh-switch" + (checked ? " dsh-switch--on" : ""),
      type: "button",
      role: "switch",
      "aria-checked": checked ? "true" : "false",
      "aria-label": label || null
    });
    button.append(h("span", { class: "dsh-switch-thumb" }));
    button.addEventListener("click", () => {
      const next = button.getAttribute("aria-checked") !== "true";
      button.setAttribute("aria-checked", next ? "true" : "false");
      button.classList.toggle("dsh-switch--on", next);
      onChange?.(next);
    });
    return button;
  }
  function segmentedControl({ value, options = [], onChange, ariaLabel = "" } = {}) {
    const wrap = h("div", {
      class: "dsh-segmented",
      role: "radiogroup",
      "aria-label": ariaLabel || null
    });
    for (const option of options) {
      const button = h("button", {
        class: "dsh-segment" + (option.value === value ? " dsh-segment--active" : ""),
        type: "button",
        role: "radio",
        "aria-checked": option.value === value ? "true" : "false",
        title: option.description || null,
        text: option.label
      });
      button.dataset.value = option.value;
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-checked") === "true") return;
        for (const segment of wrap.querySelectorAll(".dsh-segment")) {
          const active = segment === button;
          segment.classList.toggle("dsh-segment--active", active);
          segment.setAttribute("aria-checked", active ? "true" : "false");
        }
        onChange?.(option.value);
      });
      wrap.append(button);
    }
    return wrap;
  }
  function tabButton({ label, active = false, onClick } = {}) {
    const button = h("button", {
      class: "dsh-tab" + (active ? " dsh-tab--active" : ""),
      type: "button",
      role: "tab",
      "aria-selected": active ? "true" : "false",
      text: label
    });
    button.addEventListener("click", () => {
      if (!active) onClick?.();
    });
    return button;
  }
  var UI = class {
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
      this.statusSignature = "";
      this.settingsPane = null;
      this.settingsModal = null;
      this.settingsContent = null;
      this.settingsTabsEl = null;
      this.settingsBodyEl = null;
      this.settingsVisible = false;
      this.settingsTab = ["connection", "runtime", "plugins", "logs"].includes(this.store.settings.activeTab) ? this.store.settings.activeTab : "connection";
      this.activeTab = this.settingsTab;
      this.panel = null;
      this.panelEntry = null;
      this.navEl = null;
      this.tabEl = null;
      this.optionsEntry = null;
      this.optionsBody = null;
      this.optionsTabsEl = null;
      this.optionsTab = "connection";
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
      this.statusLogsSignature = "";
      this.statusLogsScheduled = false;
      this.logsRevision = 0;
      this.compactData = /* @__PURE__ */ new WeakMap();
      this.artifactsByTurn = /* @__PURE__ */ new Map();
      this.nativeSettingsCleaned = false;
      this.pluginData = null;
      this.pluginLoading = false;
      this.pluginEditor = null;
      this.pluginBusy = false;
      this.cardsByTurn = /* @__PURE__ */ new Map();
      this.cardById = /* @__PURE__ */ new Map();
      this.logs = [];
      this.updateInfo = null;
      this.updateChecking = false;
      this.updateBusy = false;
      this.updateMessage = "";
      this.updateError = "";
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
        this.ensurePluginSlot("composer");
        this.cleanupNativeSettings();
        this.ensureStatusBar();
        this.ensurePluginSlot("chip");
        this.ensurePluginSlot("status");
        this.ensurePluginSlot("overlay");
        this.ensureCards();
        this.ensureArtifactCards();
        this.markSpecialMessages();
      });
    }
    cleanupNativeSettings() {
      if (this.nativeSettingsCleaned) return;
      this.nativeSettingsCleaned = true;
      for (const node of document.querySelectorAll(".dsh-native-settings-entry, .dsh-settings-pane")) {
        node.remove();
      }
      for (const node of document.querySelectorAll(".dsh-native-nav-pane-open")) {
        node.classList.remove("dsh-native-nav-pane-open");
      }
    }
    ensureChip() {
      const group = this.host.getModeGroup();
      if (!group) return;
      if (!this.chip) {
        this.chip = this.host.cloneToggle({
          label: "\u672C\u5730\u4E92\u8054",
          iconSvg: svgIcon("terminal", 14),
          title: "\u672C\u5730\u4E92\u8054"
        });
        this.chip.setAttribute("aria-label", "\u5207\u6362\u672C\u5730\u4E92\u8054\u6A21\u5F0F");
        bindToggle(this.chip, () => this.handleChipClick());
      }
      if (this.chip.parentElement !== group) {
        const toggles = this.host.getModeToggles();
        const last = toggles[toggles.length - 1];
        if (last) last.insertAdjacentElement("afterend", this.chip);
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
      const row = this.host.getActionRow() || send.closest(".bf38813a");
      const slot = row ? [...row.children].find((child) => child === send || child.contains(send)) : null;
      if (!this.menuButton) {
        this.menuButton = this.host.cloneIconAction({
          iconSvg: svgIcon("more", 16),
          title: "\u672C\u5730\u4E92\u8054\u83DC\u5355",
          ariaLabel: "\u6253\u5F00\u672C\u5730\u4E92\u8054\u83DC\u5355"
        });
        bindButton(this.menuButton, () => this.openMenu());
        this.menuButton.classList.add("dsh-scope", "dsh-menu-button");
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
          iconSvg: svgIcon("key", 16),
          title: "\u8FDE\u63A5 Key",
          ariaLabel: "\u6253\u5F00\u8FDE\u63A5 Key \u8BBE\u7F6E"
        });
        bindButton(this.keyButton, () => this.openKeyPopover());
        this.keyButton.classList.add("dsh-scope", "dsh-key-button");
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
          iconSvg: svgIcon("compress", 16),
          title: "\u538B\u7F29\u4E0A\u4E0B\u6587\u5E76\u8F6C\u79FB",
          ariaLabel: "\u538B\u7F29\u4E0A\u4E0B\u6587\u5E76\u8F6C\u79FB"
        });
        bindButton(this.compressButton, () => this.actions.compressContext());
        this.compressButton.classList.add("dsh-scope", "dsh-compress-button");
      }
      const anchor = this.menuButton?.parentElement ? this.menuButton : send;
      const parent = anchor.parentElement;
      if (!parent) return;
      if (this.compressButton.parentElement !== parent || this.compressButton.nextElementSibling !== anchor) {
        parent.insertBefore(this.compressButton, anchor);
      }
    }
    ensurePluginSlot(name) {
      if (!["composer", "chip", "status", "overlay"].includes(name)) return null;
      if (name === "composer") {
        const send = this.host.getSendButton();
        if (!send) return null;
        const row = this.host.getActionRow() || send.closest(".bf38813a");
        if (!row) return null;
        if (!this.pluginSlotComposer) {
          this.pluginSlotComposer = h("div", {
            class: "dsh-plugin-slot dsh-scope",
            "data-dsh-slot": "composer",
            "data-dsh-ui": "1"
          });
        }
        if (this.pluginSlotComposer.parentElement !== row) {
          const anchor = [this.keyButton, this.compressButton, this.menuButton].find(
            (button) => button?.parentElement === row
          ) || send;
          row.insertBefore(this.pluginSlotComposer, anchor);
        }
        this.pluginUi?.attachSlot("composer", this.pluginSlotComposer);
        return this.pluginSlotComposer;
      }
      if (name === "chip") {
        const group = this.host.getModeGroup();
        if (!group || !this.chip) return null;
        if (!this.pluginSlotChip) {
          this.pluginSlotChip = h("div", {
            class: "dsh-plugin-slot dsh-scope",
            "data-dsh-slot": "chip",
            "data-dsh-ui": "1"
          });
        }
        if (this.pluginSlotChip.parentElement !== group || this.pluginSlotChip.previousElementSibling !== this.chip) {
          this.chip.insertAdjacentElement("afterend", this.pluginSlotChip);
        }
        this.pluginUi?.attachSlot("chip", this.pluginSlotChip);
        return this.pluginSlotChip;
      }
      if (name === "status") {
        if (!this.statusBar) this.ensureStatusBar();
        if (!this.statusActionsEl) return null;
        if (!this.pluginSlotStatus) {
          this.pluginSlotStatus = h("div", {
            class: "dsh-plugin-slot dsh-scope",
            "data-dsh-slot": "status",
            "data-dsh-ui": "1"
          });
        }
        if (this.pluginSlotStatus.parentElement !== this.statusActionsEl) {
          this.statusActionsEl.append(this.pluginSlotStatus);
        }
        this.pluginUi?.attachSlot("status", this.pluginSlotStatus);
        return this.pluginSlotStatus;
      }
      if (name === "overlay") {
        if (!this.pluginSlotOverlay || !this.pluginSlotOverlay.isConnected) {
          this.pluginSlotOverlay = h("div", {
            class: "dsh-plugin-slot dsh-scope",
            "data-dsh-slot": "overlay",
            "data-dsh-ui": "1"
          });
          document.body.append(this.pluginSlotOverlay);
        }
        this.pluginUi?.attachSlot("overlay", this.pluginSlotOverlay);
        return this.pluginSlotOverlay;
      }
      return null;
    }
    connectionText() {
      const state = this.state || {};
      const connection = state.connectionState || {};
      if (connection.ok === true) return connection.message || "\u8FDE\u63A5\u6B63\u5E38";
      if (connection.ok === false) return connection.message || "\u8FDE\u63A5\u5931\u8D25";
      return this.store.token ? "Key \u5DF2\u4FDD\u5B58\uFF0C\u5C1A\u672A\u6D4B\u8BD5\u8FDE\u63A5" : "\u5C1A\u672A\u586B\u5199\u6865\u63A5 Key";
    }
    closeKeyPopover() {
      if (this.keyCloseHandler) {
        document.removeEventListener("mousedown", this.keyCloseHandler, true);
        document.removeEventListener("keydown", this.keyCloseHandler, true);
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
        type: "password",
        value: this.store.token || "",
        placeholder: "\u542F\u52A8\u672C\u5730\u6865\u63A5\u65F6\u6253\u5370\u7684 Key",
        onInput: (value) => this.actions.setToken(value)
      });
      this.keyStatusDotEl = h("span", {
        class: "dsh-connection-dot",
        "data-state": connectionDotState(this.state?.connectionState)
      });
      this.keyStatusEl = h("span", { class: "dsh-key-status-text", text: this.connectionText() });
      const closeButton = h("button", {
        class: "dsh-key-close",
        type: "button",
        title: "\u5173\u95ED",
        "aria-label": "\u5173\u95ED",
        html: svgIcon("close", 14)
      });
      closeButton.addEventListener("click", () => this.closeKeyPopover());
      const testButton = nativeButton({
        label: "\u6D4B\u8BD5\u8FDE\u63A5",
        iconName: "refresh",
        onClick: async () => {
          if (this.keyStatusEl) this.keyStatusEl.textContent = "\u6B63\u5728\u6D4B\u8BD5\u8FDE\u63A5\u2026";
          await this.actions.testConnection();
          this.refreshKeyPopover();
        }
      });
      const optionsButton = nativeButton({
        label: "\u8FDE\u63A5\u8BBE\u7F6E",
        iconName: "sliders",
        onClick: () => {
          this.closeKeyPopover();
          this.openOptions("connection");
        }
      });
      const popover = h(
        "div",
        {
          class: "dsh-key-popover dsh-scope",
          "data-dsh-ui": "1",
          role: "dialog",
          "aria-label": "\u8FDE\u63A5 Key"
        },
        h(
          "div",
          { class: "dsh-key-popover-head" },
          h("span", { class: "dsh-key-popover-title", html: svgIcon("key", 14) + "<span>\u8FDE\u63A5 Key</span>" }),
          closeButton
        ),
        h("div", { class: "dsh-key-status" }, this.keyStatusDotEl, this.keyStatusEl),
        makeField("\u6865\u63A5 Key", input.wrap, "Key \u662F\u5168\u5C40\u8BBE\u7F6E\uFF0C\u4E0D\u4F1A\u5199\u5165\u4EFB\u52A1\u6587\u4EF6\uFF0C\u4E5F\u4E0D\u4F1A\u8FDB\u5165\u63D2\u4EF6\u4E0A\u4E0B\u6587\u3002"),
        h("div", { class: "dsh-key-actions" }, testButton, optionsButton)
      );
      popover.style.visibility = "hidden";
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
      popover.style.visibility = "visible";
      this.keyPopover = popover;
      this.keyCloseHandler = (event) => {
        if (event.type === "keydown") {
          if (event.key === "Escape") this.closeKeyPopover();
          return;
        }
        if (event.target === popover || popover.contains(event.target)) return;
        if (this.keyButton && (event.target === this.keyButton || this.keyButton.contains(event.target))) return;
        this.closeKeyPopover();
      };
      document.addEventListener("mousedown", this.keyCloseHandler, true);
      document.addEventListener("keydown", this.keyCloseHandler, true);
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
        this.statusBar?.classList.add("dsh-hidden");
        return;
      }
      if (!this.statusBar) {
        this.statusIconEl = h("span", { class: "dsh-status-icon" });
        this.statusTextEl = h("span", { class: "dsh-status-text" });
        this.statusExtraEl = h("span", { class: "dsh-status-extra" });
        this.statusPauseButton = h("button", {
          class: "dsh-status-btn dsh-status-btn--pause dsh-hidden",
          type: "button",
          title: "\u6682\u505C\u6267\u884C"
        });
        this.statusPauseButton.addEventListener("click", () => this.actions.togglePause());
        this.statusDisconnectButton = h("button", {
          class: "dsh-status-btn dsh-status-btn--disconnect dsh-hidden",
          type: "button",
          title: "\u65AD\u5F00\u8FDE\u63A5"
        });
        this.statusDisconnectButton.addEventListener("click", () => {
          if (this.state?.running) this.actions.disconnect();
          else if (this.state?.armed) this.actions.setArmed(false);
        });
        this.statusActionsEl = h(
          "div",
          { class: "dsh-status-actions" },
          this.statusPauseButton,
          this.statusDisconnectButton
        );
        this.statusProgressBar = h("div", { class: "dsh-progress-bar" });
        this.statusProgressTrack = h(
          "div",
          { class: "dsh-progress-track dsh-hidden" },
          this.statusProgressBar
        );
        this.statusLogsInner = h("div", { class: "dsh-status-logs-inner" });
        this.statusLogsWrap = h("div", { class: "dsh-status-logs-wrap" }, this.statusLogsInner);
        this.statusBar = h(
          "div",
          {
            class: "dsh-status-bar dsh-scope dsh-hidden",
            "data-dsh-ui": "1",
            "aria-live": "polite"
          },
          h(
            "div",
            { class: "dsh-status-row" },
            this.statusIconEl,
            this.statusTextEl,
            this.statusExtraEl,
            this.statusActionsEl
          ),
          this.statusProgressTrack,
          this.statusLogsWrap
        );
        this.statusSignature = "";
        this.statusLogsSignature = "";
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
        } catch {
        }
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
      let mode = "idle";
      let icon = "dot";
      let text = "";
      let extra = "";
      let showProgress = false;
      let pauseVisible = false;
      let pauseLabel = "";
      let pauseIcon = "pause";
      let disconnectVisible = false;
      let disconnectLabel = "";
      if (running) {
        visible = true;
        if (state.paused) {
          mode = "paused";
          icon = "pause";
          text = "\u5DF2\u6682\u505C";
          extra = "\u70B9\u51FB\u53F3\u4FA7\u6309\u94AE\u7EE7\u7EED";
        } else if (progress) {
          mode = progress.kind === "cooldown" ? "cooling" : "busy";
          icon = progress.kind === "cooldown" ? "clock" : "spinner";
          text = progress.label || "\u6267\u884C\u4E2D";
          if (progress.kind === "cooldown") {
            const remaining = Math.max(0, Math.ceil(Number(progress.total || 0) - Number(progress.done || 0)));
            extra = `\u5269\u4F59 ${remaining} \u79D2`;
          } else {
            extra = progress.total ? `${Number(progress.done) || 0}/${progress.total}` : "";
          }
          showProgress = !!progress.total;
        } else if (state.phase === "thinking") {
          mode = "busy";
          icon = "spinner";
          text = "\u7B49\u5F85 DeepSeek \u56DE\u590D\u2026";
        } else if (state.phase === "returning") {
          mode = "busy";
          icon = "spinner";
          text = "\u51C6\u5907\u56DE\u4F20\u5DE5\u5177\u7ED3\u679C\u2026";
        } else if (state.phase === "running") {
          mode = "busy";
          icon = "spinner";
          text = "\u6B63\u5728\u6267\u884C\u5DE5\u5177\u2026";
        } else if (state.phase === "cooling") {
          mode = "cooling";
          icon = "clock";
          text = "\u9632\u5C01\u63A7\u51B7\u5374\u4E2D\u2026";
        } else if (state.phase === "waiting") {
          mode = "waiting";
          icon = "info";
          text = "\u7B49\u5F85\u4F60\u786E\u8BA4\u5DE5\u5177\u64CD\u4F5C";
        } else if (state.phase === "error") {
          mode = "error";
          icon = "warning";
          text = "\u7B49\u5F85\u91CD\u8BD5\u2026";
        } else {
          mode = "idle";
          icon = "dot";
          text = "\u672C\u5730\u4E92\u8054\u8FD0\u884C\u4E2D";
          extra = "\u7B49\u5F85\u4E0B\u4E00\u6B65";
        }
      } else if (armed) {
        visible = true;
        mode = "armed";
        icon = "terminal";
        text = "\u672C\u5730\u4E92\u8054\u5DF2\u542F\u7528";
        extra = "\u5728\u539F\u8F93\u5165\u6846\u53D1\u9001\u4EFB\u52A1";
      } else if (progress) {
        visible = true;
        mode = "busy";
        icon = "spinner";
        text = progress.label || "\u6267\u884C\u4E2D";
        extra = progress.total ? `${Number(progress.done) || 0}/${progress.total}` : "";
        showProgress = !!progress.total;
      }
      pauseVisible = running;
      pauseLabel = state?.paused ? "\u7EE7\u7EED" : "\u6682\u505C";
      pauseIcon = state?.paused ? "play" : "pause";
      disconnectVisible = running || armed;
      disconnectLabel = running ? "\u65AD\u5F00" : "\u5173\u95ED";
      const total = Number(progress?.total) || 0;
      const percent = showProgress && total > 0 ? Math.max(0, Math.min(100, Math.round((Number(progress.done) || 0) / total * 100))) : 0;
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
        disconnectLabel
      ].join("|");
      if (signature === this.statusSignature) return;
      this.statusSignature = signature;
      this.statusBar.classList.toggle("dsh-hidden", !visible);
      if (!visible) return;
      this.statusBar.dataset.state = mode;
      this.statusIconEl.innerHTML = svgIcon(icon, 14);
      this.statusTextEl.textContent = text;
      this.statusExtraEl.textContent = extra;
      this.statusExtraEl.classList.toggle("dsh-hidden", !extra);
      this.statusProgressTrack.classList.toggle("dsh-hidden", !showProgress);
      if (showProgress) this.statusProgressBar.style.width = `${percent}%`;
      this.statusPauseButton.classList.toggle("dsh-hidden", !pauseVisible);
      this.statusPauseButton.innerHTML = `${svgIcon(pauseIcon, 14)}<span>${pauseLabel}</span>`;
      this.statusPauseButton.title = pauseLabel === "\u7EE7\u7EED" ? "\u7EE7\u7EED\u6267\u884C" : "\u6682\u505C\u6267\u884C";
      this.statusDisconnectButton.classList.toggle("dsh-hidden", !disconnectVisible);
      this.statusDisconnectButton.innerHTML = `${svgIcon("power", 14)}<span>${disconnectLabel}</span>`;
      this.statusDisconnectButton.title = running ? "\u65AD\u5F00\u8FDE\u63A5" : "\u5173\u95ED\u672C\u5730\u4E92\u8054";
      this.refreshStatusLogs();
    }
    refreshStatusLogs() {
      if (!this.statusLogsInner) return;
      const state = this.state || {};
      const plan = Array.isArray(state.plan) ? state.plan : [];
      const planSignature = plan.map((step) => `${step?.status || "pending"}:${step?.text || ""}`).join("|");
      const signature = `${this.logsRevision}|${state.planNote || ""}|${Number(state.usage?.toolCalls) || 0}|${planSignature}`;
      if (signature === this.statusLogsSignature && this.statusLogsEl?.isConnected) return;
      this.statusLogsSignature = signature;
      const stickToBottom = !this.statusLogsEl || this.statusLogsEl.scrollTop + this.statusLogsEl.clientHeight >= this.statusLogsEl.scrollHeight - 24;
      const content = [];
      if (plan.length) {
        const done = plan.filter((step) => step.status === "done").length;
        const planHead = h(
          "div",
          { class: "dsh-status-plan-head" },
          h("span", { class: "dsh-section-title", text: state.planNote || "\u4EFB\u52A1\u8BA1\u5212" }),
          h("span", { class: "dsh-help", text: `${done}/${plan.length} \xB7 \u5DE5\u5177 ${state.usage?.toolCalls || 0} \u6B21` })
        );
        const planList = h("div", { class: "dsh-plan-list" });
        for (const step of plan) {
          const status = step.status || "pending";
          const icon = status === "done" ? "check" : status === "active" ? "spinner" : status === "blocked" ? "warning" : "dot";
          planList.append(
            h(
              "div",
              { class: "dsh-plan-step dsh-plan-step--" + status },
              h("span", { class: "dsh-plan-icon", html: svgIcon(icon, 14) }),
              h("span", { class: "dsh-plan-text", text: step.text })
            )
          );
        }
        content.push(h("div", { class: "dsh-status-plan dsh-scroll" }, planHead, planList));
      }
      const copyButton = h("button", {
        class: "dsh-status-log-copy",
        type: "button",
        title: "\u590D\u5236\u65E5\u5FD7",
        html: svgIcon("copy", 13)
      });
      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(this.logs.map((entry) => `${entry.time} ${entry.text}`).join("\n"));
          this.toast("\u65E5\u5FD7\u5DF2\u590D\u5236", "success");
        } catch {
          this.toast("\u590D\u5236\u5931\u8D25\uFF0C\u6D4F\u89C8\u5668\u62D2\u7EDD\u4E86\u526A\u8D34\u677F\u8BBF\u95EE", "error");
        }
      });
      const logHead = h(
        "div",
        { class: "dsh-status-log-head" },
        h("span", { class: "dsh-section-title", text: "\u8FD0\u884C\u65E5\u5FD7" }),
        copyButton
      );
      this.statusLogsEl = h("div", { class: "dsh-status-logs-list dsh-scroll" });
      for (const entry of this.logs.slice(-200)) this.statusLogsEl.append(this.logRow(entry));
      if (!this.statusLogsEl.childElementCount) {
        this.statusLogsEl.append(h("div", { class: "dsh-empty dsh-empty-small", text: "\u6682\u65E0\u65E5\u5FD7\u3002" }));
      }
      content.push(logHead, this.statusLogsEl);
      this.statusLogsInner.replaceChildren(...content);
      if (stickToBottom) this.statusLogsEl.scrollTop = this.statusLogsEl.scrollHeight;
    }
    ensureNativeSettingsEntry() {
      const title = [...document.querySelectorAll(".ds-modal-content__title")].find(
        (node) => (node.textContent || "").trim() === "\u7CFB\u7EDF\u8BBE\u7F6E"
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
      const modal = title.closest(".ds-modal-content");
      if (!modal || modal.classList.contains("dsh-panel-shell")) return;
      const existing = modal.querySelector(".dsh-native-settings-entry");
      if (existing) {
        this.hookNativeSettingsNav(existing.parentElement);
        return;
      }
      const buttons = [...modal.querySelectorAll('[role="button"]')].filter(
        (node) => node.querySelector(".ds-button__content")
      );
      const template = buttons[1] || buttons[0];
      if (!template) return;
      const nav = template.parentElement;
      if (!nav) return;
      const item = template.cloneNode(true);
      item.classList.add("dsh-native-settings-entry");
      const content = item.querySelector(".ds-button__content");
      if (content) content.textContent = "\u672C\u5730\u4E92\u8054";
      const icon = item.querySelector(".ds-button__icon");
      if (icon) icon.innerHTML = svgIcon("terminal", 16);
      bindButton(item, () => {
        this.showSettingsPane(modal, this.settingsTab);
      });
      nav.append(item);
      this.hookNativeSettingsNav(nav);
      if (this.settingsVisible) this.showSettingsPane(modal, this.settingsTab);
    }
    hookNativeSettingsNav(nav) {
      if (!nav || nav.dataset.dshNavHooked === "1") return;
      nav.dataset.dshNavHooked = "1";
      nav.addEventListener(
        "click",
        (event) => {
          const button = event.target.closest('[role="button"]');
          if (!button || button.parentElement !== nav) return;
          if (button.classList.contains("dsh-native-settings-entry")) return;
          this.hideSettingsPane();
        },
        true
      );
    }
    findNativeSettingsContent(modal) {
      const entry = modal.querySelector(".dsh-native-settings-entry");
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
        this.settingsTabsEl = h("div", { class: "dsh-settings-tabs" });
        this.settingsBodyEl = h("div", { class: "dsh-settings-body" });
        this.settingsPane = h(
          "div",
          { class: "dsh-settings-pane dsh-scope", "data-dsh-ui": "1" },
          this.settingsTabsEl,
          this.settingsBodyEl
        );
      }
      if (content.style.position === "static") content.style.position = "relative";
      if (this.settingsPane.parentElement !== content) content.append(this.settingsPane);
      this.settingsModal = modal;
      this.settingsContent = content;
      this.settingsVisible = true;
      this.settingsPane.classList.remove("dsh-hidden");
      const entry = modal.querySelector(".dsh-native-settings-entry");
      entry?.parentElement?.classList.add("dsh-native-nav-pane-open");
      entry?.classList.add("dsh-native-settings-entry--active");
      const valid = ["connection", "runtime", "plugins", "logs"].includes(tab) ? tab : "connection";
      this.settingsTab = valid;
      this.activeTab = valid;
      this.renderSettingsPane();
    }
    hideSettingsPane() {
      this.settingsVisible = false;
      this.settingsPane?.classList.add("dsh-hidden");
      const entry = this.settingsModal?.querySelector(".dsh-native-settings-entry");
      entry?.parentElement?.classList.remove("dsh-native-nav-pane-open");
      entry?.classList.remove("dsh-native-settings-entry--active");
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
        this.settingsPane.classList.remove("dsh-hidden");
      }
    }
    async openNativeSettings(tab = "connection") {
      this.openOptions(tab === "runtime" ? "runtime" : "connection");
      return true;
    }
    applyChipState() {
      const state = this.state;
      if (this.chip) {
        const selected = !!state?.running || !!state?.armed;
        this.chip.classList.toggle("ds-toggle-button--selected", selected);
        this.chip.setAttribute("aria-pressed", selected ? "true" : "false");
        let mode = "off";
        if (state?.armed && !state?.running) {
          mode = "armed";
        } else if (state?.running) {
          if (state.paused) mode = "paused";
          else if (["running", "waiting", "cooling", "thinking", "returning"].includes(state.phase)) mode = "busy";
          else mode = "idle";
        }
        this.chip.dataset.state = mode;
        const suffix = state?.running ? statusLabel(state) : state?.armed ? "\u5DF2\u542F\u7528\uFF0C\u53D1\u9001\u4EFB\u52A1\u5373\u53EF\u5F00\u59CB" : state?.resumable ? "\u6709\u53EF\u6062\u590D\u4EFB\u52A1" : "\u672A\u8FDE\u63A5";
        this.chip.title = `\u672C\u5730\u4E92\u8054 \xB7 ${suffix}`;
      }
    }
    openMenu() {
      if (this.menuEl) {
        this.closeMenu();
        return;
      }
      const state = this.state || {};
      const menu = h("div", {
        class: "ds-dropdown-menu ds-elevated dsh-menu dsh-scope",
        role: "menu",
        "data-dsh-ui": "1"
      });
      const addItem = (label, iconName, onClick) => {
        const item = h(
          "div",
          {
            class: "ds-dropdown-menu-option ds-dropdown-menu-option--none",
            role: "menuitem",
            tabindex: "0"
          },
          h("div", { class: "ds-dropdown-menu-option__icon", html: svgIcon(iconName, 16) }),
          h("div", { class: "ds-dropdown-menu-option__label", text: label })
        );
        bindButton(item, () => {
          this.closeMenu();
          onClick();
        });
        menu.append(item);
      };
      if (state.armed && !state.running) {
        addItem("\u5173\u95ED\u672C\u5730\u4E92\u8054", "power", () => this.actions.toggleArmed());
      } else if (!state.running) {
        addItem("\u542F\u7528\u672C\u5730\u4E92\u8054", "play", () => this.actions.toggleArmed());
      }
      if (state.resumable) {
        addItem("\u6062\u590D\u4E0A\u6B21\u4EFB\u52A1", "refresh", () => this.actions.resume());
      }
      if (!state.running) {
        addItem("\u9009\u62E9\u5DE5\u4F5C\u533A", "folder", () => this.actions.pickWorkspace());
      }
      addItem("\u9009\u9879", "sliders", () => this.openOptions("connection"));
      addItem("\u63D2\u4EF6", "plugin", () => this.openPluginsPage());
      const pluginMenuSlot = h("div", {
        class: "dsh-plugin-slot dsh-scope",
        "data-dsh-slot": "menu",
        "data-dsh-ui": "1"
      });
      menu.append(pluginMenuSlot);
      this.pluginUi?.attachSlot("menu", pluginMenuSlot);
      menu.style.position = "fixed";
      menu.style.visibility = "hidden";
      menu.style.zIndex = "1300";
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
      menu.style.visibility = "visible";
      this.menuEl = menu;
      this.menuCloseHandler = (event) => {
        if (event.type === "keydown") {
          if (event.key === "Escape") this.closeMenu();
          return;
        }
        if (event.target === menu || menu.contains(event.target)) return;
        if (this.menuButton && (event.target === this.menuButton || this.menuButton.contains(event.target))) return;
        this.closeMenu();
      };
      document.addEventListener("mousedown", this.menuCloseHandler, true);
      document.addEventListener("keydown", this.menuCloseHandler, true);
    }
    closeMenu() {
      if (this.menuCloseHandler) {
        document.removeEventListener("mousedown", this.menuCloseHandler, true);
        document.removeEventListener("keydown", this.menuCloseHandler, true);
        this.menuCloseHandler = null;
      }
      this.menuEl?.remove();
      this.menuEl = null;
    }
    setSettingsTab(tab) {
      const valid = ["connection", "runtime", "plugins", "logs"].includes(tab) ? tab : "connection";
      this.settingsTab = valid;
      this.activeTab = valid;
      this.store.saveSettings({ activeTab: valid });
      if (this.settingsPane) this.renderSettingsPane();
    }
    renderSettingsPane() {
      if (!this.settingsTabsEl || !this.settingsBodyEl) return;
      this.settingsTabsEl.replaceChildren();
      const tabs = [
        ["connection", "\u8FDE\u63A5", "key"],
        ["runtime", "\u8FD0\u884C", "sliders"],
        ["plugins", "\u63D2\u4EF6", "plugin"],
        ["logs", "\u65E5\u5FD7", "logs"]
      ];
      for (const [id, label, iconName] of tabs) {
        const tab = this.choiceToggle({
          label,
          iconName,
          selected: id === this.settingsTab,
          onClick: () => this.setSettingsTab(id)
        });
        tab.classList.add("dsh-settings-tab");
        this.settingsTabsEl.append(tab);
      }
      this.settingsBodyEl.replaceChildren();
      this.logEl = null;
      this.progressEl = null;
      if (this.settingsTab === "connection") this.renderConnectionSettings(this.settingsBodyEl);
      else if (this.settingsTab === "runtime") this.renderRuntime(this.settingsBodyEl);
      else if (this.settingsTab === "plugins") this.renderPluginsTab(this.settingsBodyEl);
      else this.renderLogs(this.settingsBodyEl);
    }
    openOptions(tab = "connection") {
      const valid = ["connection", "runtime", "update"].includes(tab) ? tab : "connection";
      if (this.optionsEntry) {
        this.optionsTab = valid;
        this.renderOptionsPage();
        return;
      }
      this.closePluginsPage();
      this.closeKeyPopover();
      this.closeMenu();
      const shell = createModalShell("\u672C\u5730\u4E92\u8054\u9009\u9879", "dsh-options-page");
      this.optionsTabsEl = h("div", { class: "dsh-tabs", role: "tablist", "aria-label": "\u672C\u5730\u4E92\u8054\u9009\u9879" });
      this.optionsBody = h("div", { class: "dsh-page-body dsh-scroll" });
      shell.main.append(this.optionsTabsEl, this.optionsBody);
      shell.closeButton.addEventListener("click", () => this.closeOverlay(this.optionsEntry));
      this.optionsTab = valid;
      this.optionsEntry = this.mountOverlay(shell.wrapper, {
        onClose: () => {
          this.optionsEntry = null;
          this.optionsTabsEl = null;
          this.optionsBody = null;
        },
        focusEl: shell.closeButton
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
          label: "\u8FDE\u63A5",
          active: this.optionsTab === "connection",
          onClick: () => {
            this.optionsTab = "connection";
            this.renderOptionsPage();
          }
        }),
        tabButton({
          label: "\u8FD0\u884C",
          active: this.optionsTab === "runtime",
          onClick: () => {
            this.optionsTab = "runtime";
            this.renderOptionsPage();
          }
        }),
        tabButton({
          label: "\u66F4\u65B0",
          active: this.optionsTab === "update",
          onClick: () => {
            this.optionsTab = "update";
            this.renderOptionsPage();
          }
        })
      );
      this.optionsBody.replaceChildren();
      if (this.optionsTab === "update") this.renderUpdateSettings(this.optionsBody);
      else if (this.optionsTab === "runtime") this.renderRuntime(this.optionsBody);
      else this.renderConnectionSettings(this.optionsBody);
      const pluginSlot = h("div", {
        class: "dsh-plugin-slot dsh-scope",
        "data-dsh-slot": "options",
        "data-dsh-ui": "1"
      });
      this.optionsBody.append(pluginSlot);
      this.pluginUi?.attachSlot("options", pluginSlot);
      if (this.optionsTab === "update") this.maybeAutoUpdateCheck();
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
        this.updateError = "\u672A\u68C0\u6D4B\u5230\u5F15\u5BFC\u811A\u672C";
        if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
        return;
      }
      this.updateChecking = true;
      this.updateError = "";
      this.updateMessage = "\u6B63\u5728\u68C0\u67E5\u66F4\u65B0\u2026";
      if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      try {
        this.updateInfo = await api.check();
        this.updateMessage = "\u68C0\u67E5\u5B8C\u6210";
      } catch (error) {
        this.updateError = error?.message || String(error);
        this.updateMessage = "";
      } finally {
        this.updateChecking = false;
        if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      }
    }
    async cacheClientForUpdate() {
      if (this.updateBusy) return;
      const api = this.getUpdateApi();
      if (!api || !this.updateInfo) return;
      this.updateBusy = true;
      this.updateError = "";
      this.updateMessage = "\u6B63\u5728\u7F13\u5B58\u65B0\u7248\u672C\u2026";
      if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      try {
        const result = await api.cacheClientUpdate(this.updateInfo.manifest);
        const version = result?.version || this.updateInfo.latestClientVersion;
        this.updateInfo.cachedClientVersion = version;
        this.updateMessage = `\u5DF2\u7F13\u5B58 v${version}\uFF0C\u5237\u65B0\u9875\u9762\u540E\u751F\u6548`;
      } catch (error) {
        this.updateError = error?.message || String(error);
        this.updateMessage = "";
      } finally {
        this.updateBusy = false;
        if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      }
    }
    async downloadServerForUpdate() {
      if (this.updateBusy) return;
      const api = this.getUpdateApi();
      if (!api) return;
      this.updateBusy = true;
      this.updateError = "";
      this.updateMessage = "\u8BF7\u9009\u62E9 server.js \u7684\u4FDD\u5B58\u4F4D\u7F6E\u2026";
      if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      try {
        const result = await api.downloadServer(this.updateInfo?.manifest);
        if (result?.cancelled) this.updateMessage = "\u5DF2\u53D6\u6D88\u4E0B\u8F7D";
        else if (result?.saved) this.updateMessage = "server.js \u5DF2\u4FDD\u5B58\uFF0C\u8BF7\u66FF\u6362\u672C\u5730\u6587\u4EF6\u5E76\u91CD\u542F\u6865\u63A5";
        else if (result?.error) this.updateError = result.error;
        else this.updateMessage = "";
      } catch (error) {
        this.updateError = error?.message || String(error);
        this.updateMessage = "";
      } finally {
        this.updateBusy = false;
        if (this.optionsEntry && this.optionsTab === "update") this.renderOptionsPage();
      }
    }
    renderUpdateSettings(root) {
      const api = this.getUpdateApi();
      const info = this.updateInfo;
      const row = (label, value) => h(
        "div",
        { class: "dsh-update-row" },
        h("span", { class: "dsh-label", text: label }),
        h("span", { class: "dsh-help", text: value })
      );
      const rows = h(
        "div",
        { class: "dsh-update-rows" },
        row("\u5F53\u524D\u7528\u6237\u7AEF\u811A\u672C", `v${CLIENT_VERSION}`),
        row("\u5DF2\u7F13\u5B58\u7528\u6237\u7AEF\u811A\u672C", info?.cachedClientVersion ? `v${info.cachedClientVersion}` : "\u65E0"),
        row("\u6700\u65B0\u7528\u6237\u7AEF\u811A\u672C", info?.latestClientVersion ? `v${info.latestClientVersion}` : "\u672A\u68C0\u67E5"),
        row("\u672C\u5730\u670D\u52A1\u7AEF", info?.localServerVersion ? `v${info.localServerVersion}` : "\u672A\u68C0\u6D4B\u5230\u8FD0\u884C\u4E2D\u7684\u6865\u63A5"),
        row("\u6700\u65B0\u670D\u52A1\u7AEF", info?.latestServerVersion ? `v${info.latestServerVersion}` : "\u672A\u68C0\u67E5")
      );
      const latestClient = info?.latestClientVersion || "";
      const cachedClient = info?.cachedClientVersion || "";
      const localServer = info?.localServerVersion || "";
      const latestServer = info?.latestServerVersion || "";
      const clientOutdated = !!latestClient && compareVersionStrings(CLIENT_VERSION, latestClient) < 0;
      const cacheReady = !!latestClient && compareVersionStrings(cachedClient, latestClient) >= 0;
      const serverOutdated = !!localServer && !!latestServer && compareVersionStrings(localServer, latestServer) < 0;
      const actions = h("div", { class: "dsh-update-actions" });
      actions.append(
        nativeButton({
          label: "\u68C0\u67E5\u66F4\u65B0",
          iconName: "refresh",
          disabled: this.updateChecking || this.updateBusy,
          onClick: () => this.runUpdateCheck()
        })
      );
      if (clientOutdated) {
        if (cacheReady) {
          actions.append(
            nativeButton({
              label: "\u5237\u65B0\u9875\u9762",
              iconName: "refresh",
              primary: true,
              disabled: this.updateBusy,
              onClick: () => location.reload()
            })
          );
        } else {
          actions.append(
            nativeButton({
              label: "\u7F13\u5B58\u65B0\u7528\u6237\u7AEF\u811A\u672C",
              iconName: "arrowRight",
              primary: true,
              disabled: this.updateBusy || this.updateChecking,
              onClick: () => this.cacheClientForUpdate()
            })
          );
        }
      }
      if (serverOutdated) {
        actions.append(
          nativeButton({
            label: "\u4E0B\u8F7D server.js",
            iconName: "arrowRight",
            primary: true,
            disabled: this.updateBusy || this.updateChecking,
            onClick: () => this.downloadServerForUpdate()
          })
        );
      }
      const statusText = !api ? "\u672A\u68C0\u6D4B\u5230\u5F15\u5BFC\u811A\u672C\u3002\u8BF7\u5B89\u88C5 deepseek-webtoharness-bootstrap.user.js \u540E\u4F7F\u7528\u81EA\u52A8\u66F4\u65B0\u548C\u7F13\u5B58\u3002" : this.updateChecking ? "\u6B63\u5728\u68C0\u67E5\u66F4\u65B0\u2026" : this.updateError ? `\u68C0\u67E5\u5931\u8D25\uFF1A${this.updateError}` : this.updateMessage || (info && !clientOutdated && !serverOutdated ? "\u5F53\u524D\u5DF2\u662F\u6700\u65B0\u7248\u672C\u3002" : "\u70B9\u51FB\u201C\u68C0\u67E5\u66F4\u65B0\u201D\u8BFB\u53D6 GitHub \u7248\u672C\u6E05\u5355\u548C\u672C\u5730\u6865\u63A5\u7248\u672C\u3002");
      const status = h("div", { class: "dsh-help dsh-update-status", text: statusText });
      root.append(
        makeSection(
          "\u7248\u672C\u4E0E\u66F4\u65B0",
          rows,
          status,
          api ? actions : null,
          !api ? h("a", {
            class: "dsh-help dsh-update-link",
            href: "https://raw.githubusercontent.com/HanabiraMF/deepseek-webtoharness/main/deepseek-webtoharness-bootstrap.user.js",
            target: "_blank",
            rel: "noopener noreferrer",
            text: "\u5B89\u88C5\u5F15\u5BFC\u811A\u672C"
          }) : null
        )
      );
    }
    openPluginsPage() {
      if (this.pluginsEntry) return;
      this.closeOptions();
      this.closeKeyPopover();
      this.closeMenu();
      const shell = createModalShell("\u63D2\u4EF6", "dsh-plugins-page");
      this.pluginsBody = h("div", { class: "dsh-page-body dsh-scroll" });
      shell.main.append(this.pluginsBody);
      shell.closeButton.addEventListener("click", () => this.closeOverlay(this.pluginsEntry));
      this.pluginsEntry = this.mountOverlay(shell.wrapper, {
        onClose: () => {
          this.pluginsEntry = null;
          this.pluginsBody = null;
          this.pluginEditor = null;
        },
        focusEl: shell.closeButton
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
      const pluginSlot = h("div", {
        class: "dsh-plugin-slot dsh-scope",
        "data-dsh-slot": "plugins",
        "data-dsh-ui": "1"
      });
      this.pluginsBody.append(pluginSlot);
      this.pluginUi?.attachSlot("plugins", pluginSlot);
    }
    renderConnectionSettings(root) {
      const state = this.state || {};
      const connection = state.connectionState || {};
      const status = h(
        "div",
        { class: "dsh-connection-status" },
        h("span", {
          class: "dsh-connection-dot",
          "data-dsh-connection-dot": "1",
          "data-state": connectionDotState(connection)
        }),
        h("span", { class: "dsh-connection-text", "data-dsh-connection-text": "1", text: this.connectionText() })
      );
      const baseUrl = nativeInput({
        value: this.store.baseUrl,
        placeholder: "http://127.0.0.1:39999",
        onInput: (value) => this.actions.setBaseUrl(value)
      });
      const keySummary = h(
        "div",
        { class: "dsh-key-summary" },
        h("span", {
          class: "dsh-connection-dot",
          "data-dsh-key-dot": "1",
          "data-state": this.store.token ? "ok" : "idle"
        }),
        h("span", {
          class: "dsh-key-summary-text",
          "data-dsh-key-summary": "1",
          text: this.store.token ? "Key \u5DF2\u914D\u7F6E" : "Key \u672A\u914D\u7F6E"
        }),
        nativeButton({
          label: "\u8BBE\u7F6E Key",
          iconName: "key",
          onClick: () => this.openKeyPopover()
        })
      );
      const testButton = nativeButton({
        label: "\u6D4B\u8BD5\u8FDE\u63A5",
        iconName: "refresh",
        onClick: async () => {
          const buttonStatus = root.querySelector("[data-dsh-connection-text]");
          if (buttonStatus) buttonStatus.textContent = "\u6B63\u5728\u6D4B\u8BD5\u8FDE\u63A5\u2026";
          await this.actions.testConnection();
          this.refreshOptionsDynamic();
        }
      });
      const pathText = h("code", { class: "dsh-path", "data-dsh-workspace-path": "1", text: this.state?.workspace || this.store.workspace || "\uFF08\u5C1A\u672A\u9009\u62E9\uFF09" });
      const pickButton = nativeButton({
        label: "\u9009\u62E9\u76EE\u5F55",
        iconName: "folder",
        onClick: () => this.actions.pickWorkspace()
      });
      const recentOptions = (state.recents || []).filter((item) => item && item !== (state.workspace || this.store.workspace)).map((item) => ({ value: item, label: item }));
      const recent = nativeSelect({
        value: state.workspace || this.store.workspace || "",
        options: [{ value: "", label: "\u9009\u62E9\u6700\u8FD1\u4F7F\u7528\u7684\u5DE5\u4F5C\u533A" }, ...recentOptions],
        onChange: (value) => {
          if (value) this.actions.setWorkspace(value);
        }
      });
      const recentField = makeField("\u6700\u8FD1\u4F7F\u7528", recent.wrap);
      recentField.classList.toggle("dsh-hidden", !recentOptions.length);
      root.append(
        makeSection(
          "\u5168\u5C40\u8FDE\u63A5",
          status,
          makeField("\u6865\u63A5\u5730\u5740", baseUrl.wrap),
          keySummary,
          h("div", { class: "dsh-actions-row" }, testButton)
        ),
        makeSection(
          "\u9ED8\u8BA4\u5DE5\u4F5C\u533A",
          h("div", { class: "dsh-path-row" }, pathText, pickButton),
          recentField
        )
      );
    }
    refreshOptionsDynamic() {
      if (this.keyPopover) this.refreshKeyPopover();
      if (!this.optionsEntry || !this.optionsBody) return;
      const state = this.state || {};
      if (this.optionsTab === "connection") {
        const text = this.optionsBody.querySelector("[data-dsh-connection-text]");
        const dot = this.optionsBody.querySelector("[data-dsh-connection-dot]");
        const connection = state.connectionState || {};
        if (text) text.textContent = this.connectionText();
        if (dot) dot.dataset.state = connectionDotState(connection);
        const keySummary = this.optionsBody.querySelector("[data-dsh-key-summary]");
        const keyDot = this.optionsBody.querySelector("[data-dsh-key-dot]");
        if (keySummary) keySummary.textContent = this.store.token ? "Key \u5DF2\u914D\u7F6E" : "Key \u672A\u914D\u7F6E";
        if (keyDot) keyDot.dataset.state = this.store.token ? "ok" : "idle";
        for (const pathEl of this.optionsBody.querySelectorAll("[data-dsh-workspace-path]")) {
          pathEl.textContent = state.workspace || this.store.workspace || "\uFF08\u5C1A\u672A\u9009\u62E9\uFF09";
        }
      }
    }
    openPanel(tab) {
      if (this.panel) {
        if (tab) this.setTab(tab);
        return;
      }
      const desired = tab || this.store.settings.activeTab || "overview";
      const shell = createModalShell("\u672C\u5730\u4E92\u8054", "dsh-panel");
      this.panel = shell;
      this.navEl = h("nav", { class: "dsh-nav" });
      this.tabEl = h("div", { class: "dsh-tab-body" });
      shell.main.append(this.navEl, this.tabEl);
      shell.closeButton.addEventListener("click", () => this.closePanel());
      this.panelEntry = this.mountOverlay(shell.wrapper, {
        onClose: () => {
          this.panel = null;
          this.panelEntry = null;
          this.navEl = null;
          this.tabEl = null;
          this.logEl = null;
          this.progressEl = null;
        }
      });
      this.setTab(desired);
      shell.content.focus({ preventScroll: true });
    }
    closePanel() {
      if (this.panelEntry) this.closeOverlay(this.panelEntry);
    }
    setTab(tab) {
      const allowed = ["overview", "runtime", "logs", "plugins"];
      this.activeTab = allowed.includes(tab) ? tab : "overview";
      this.store.saveSettings({ activeTab: this.activeTab });
      this.renderNav();
      this.renderSettingsPane();
    }
    renderNav() {
      if (!this.navEl) return;
      this.navEl.replaceChildren();
      const tabs = [
        ["overview", "\u6982\u89C8", "home"],
        ["runtime", "\u8FD0\u884C", "sliders"],
        ["logs", "\u65E5\u5FD7", "logs"],
        ["plugins", "\u63D2\u4EF6", "plugin"]
      ];
      for (const [id, label, iconName] of tabs) {
        const active = id === this.activeTab;
        const item = h(
          "div",
          {
            class: "ds-button ds-button--outlinedNeutral ds-button--borderless ds-button--capsule ds-button--m ds-button--icon-relative-m ds-button--min-width dsh-nav-item" + (active ? " dsh-nav-item--active" : ""),
            role: "button",
            tabindex: "0",
            style: "--dsl-button-color: var(--dsw-alias-interactive-bg-hover); --dsl-button-text-color: var(--dsw-alias-label-primary); --dsl-button-padding: 0 10px 0 8px; --dsl-button-border-radius: 12px; --dsl-button-icon-gap: 8px; --dsl-button-color-hover: var(--dsw-alias-interactive-bg-hover); --dsl-button-text-color-hover: var(--dsw-alias-label-primary);"
          },
          h("div", { class: "ds-button__background" }),
          h("div", { class: "ds-button__icon", html: svgIcon(iconName, 16) }),
          h("span", { class: "ds-button__content", text: label })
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
      if (this.activeTab === "overview") this.renderOverview(this.tabEl);
      else if (this.activeTab === "runtime") this.renderRuntime(this.tabEl);
      else if (this.activeTab === "logs") this.renderLogs(this.tabEl);
      else this.renderPluginsTab(this.tabEl);
    }
    statusBanner() {
      const state = this.state;
      const dotState = !state?.running ? "off" : state.paused ? "paused" : ["running", "waiting", "cooling"].includes(state.phase) ? "busy" : "active";
      return h(
        "div",
        { class: "dsh-status-banner" },
        h("span", { class: "dsh-status-dot", "data-dsh-status-dot": "1", "data-state": dotState }),
        h(
          "div",
          { class: "dsh-status-copy" },
          h("div", { class: "dsh-status-title", "data-dsh-status-text": "1", text: statusLabel(this.state) })
        )
      );
    }
    renderOverview(root) {
      const state = this.state || {};
      root.append(this.statusBanner());
      if (!state.running) {
        const pathText = h("code", { class: "dsh-path", "data-dsh-workspace-path": "1", text: state.workspace || "\uFF08\u5C1A\u672A\u9009\u62E9\uFF09" });
        const pickButton = nativeButton({
          label: "\u9009\u62E9\u76EE\u5F55",
          iconName: "folder",
          onClick: () => this.actions.pickWorkspace()
        });
        const recentOptions = (state.recents || []).filter((item) => item && item !== state.workspace).map((item) => ({ value: item, label: item }));
        const recent = nativeSelect({
          value: state.workspace || "",
          options: [{ value: "", label: "\u9009\u62E9\u6700\u8FD1\u4F7F\u7528\u7684\u5DE5\u4F5C\u533A" }, ...recentOptions],
          onChange: (value) => {
            if (value) this.actions.setWorkspace(value);
          }
        });
        recent.wrap.classList.toggle("dsh-hidden", !recentOptions.length);
        const recentField = makeField("\u6700\u8FD1\u4F7F\u7528", recent.wrap);
        recentField.classList.toggle("dsh-hidden", !recentOptions.length);
        const tokenInput = nativeInput({
          type: "password",
          value: state.token || "",
          placeholder: "\u542F\u52A8\u670D\u52A1\u65F6\u6253\u5370\u7684 Token",
          onInput: (value) => this.actions.setToken(value)
        });
        const newMode = this.choiceToggle({
          label: "\u65B0\u5BF9\u8BDD",
          iconName: "plus",
          selected: state.settings?.startMode !== "here",
          onClick: () => this.selectStartMode("new")
        });
        const hereMode = this.choiceToggle({
          label: "\u5F53\u524D\u5BF9\u8BDD",
          iconName: "message",
          selected: state.settings?.startMode === "here",
          onClick: () => this.selectStartMode("here")
        });
        const skipToggle = this.choiceToggle({
          label: "\u4EC5\u53D1\u9001\u6781\u7B80\u5524\u9192",
          iconName: "arrowRight",
          selected: !!state.settings?.skipPrompt,
          onClick: () => {
            const next = !skipToggle.classList.contains("ds-toggle-button--selected");
            this.actions.updateSettings({ skipPrompt: next });
            this.applyToggle(skipToggle, next);
          }
        });
        skipToggle.classList.toggle("dsh-hidden", state.settings?.startMode !== "here");
        this.skipToggle = skipToggle;
        this.startModeNew = newMode;
        this.startModeHere = hereMode;
        const goalInput = nativeInput({
          value: state.settings?.goal || "",
          placeholder: "\u4F8B\u5982\uFF1A\u68C0\u67E5\u9879\u76EE\u5E76\u4FEE\u590D\u5931\u8D25\u7684\u6D4B\u8BD5",
          onInput: (value) => this.actions.updateSettings({ goal: value })
        });
        const startButton = nativeButton({
          label: "\u5F00\u542F\u6A21\u5F0F",
          primary: true,
          iconName: "play",
          onClick: () => this.actions.start()
        });
        this.startButton = startButton;
        setDisabled(startButton, !state.token);
        root.append(
          makeSection(
            "\u5DE5\u4F5C\u533A",
            h("div", { class: "dsh-path-row" }, pathText, pickButton),
            recentField,
            makeField("\u670D\u52A1 Token", tokenInput.wrap, "Token \u53EA\u4FDD\u5B58\u5728\u5F53\u524D\u6D4F\u89C8\u5668\u3002")
          ),
          makeSection(
            "\u542F\u52A8\u65B9\u5F0F",
            h("div", { class: "dsh-choice-row" }, newMode, hereMode),
            skipToggle,
            makeField("\u672C\u6B21\u4EFB\u52A1", goalInput.wrap)
          ),
          h("div", { class: "dsh-actions-row dsh-sticky-actions" }, startButton)
        );
      } else {
        const pathText = h("code", { class: "dsh-path", "data-dsh-workspace-path": "1", text: state.workspace || "\uFF08\u672A\u8BB0\u5F55\uFF09" });
        const pauseButton = nativeButton({
          label: state.paused ? "\u7EE7\u7EED\u6267\u884C" : "\u6682\u505C\u6267\u884C",
          iconName: state.paused ? "play" : "pause",
          onClick: () => this.actions.togglePause(),
          className: "dsh-pause-btn",
          title: state.paused ? "\u7EE7\u7EED\u81EA\u52A8\u6267\u884C\u5DE5\u5177" : "\u6682\u505C\u81EA\u52A8\u6267\u884C\u5DE5\u5177"
        });
        pauseButton.dataset.dshPause = "1";
        const disconnect = nativeButton({
          label: "\u65AD\u5F00\u8FDE\u63A5",
          iconName: "power",
          onClick: () => this.actions.disconnect(),
          className: "dsh-danger"
        });
        const goal = state.settings?.goal || "\u672A\u6307\u5B9A\uFF0C\u7531\u667A\u80FD\u4F53\u81EA\u4E3B\u63A2\u7D22";
        const queueBox = h("div", { class: "dsh-queue", "data-dsh-queue": "1" });
        this.fillQueueList(queueBox, state.interjectQueue || []);
        root.append(
          makeSection(
            "\u5F53\u524D\u4EFB\u52A1",
            h("div", { class: "dsh-summary-row" }, h("span", { class: "dsh-label", text: "\u5DE5\u4F5C\u533A" }), pathText),
            h("div", { class: "dsh-goal", "data-dsh-goal": "1", text: goal }),
            h("div", { class: "dsh-actions-row" }, pauseButton, disconnect)
          ),
          makeSection(
            "\u63D2\u8BDD\u961F\u5217",
            h("div", {
              class: "dsh-help",
              text: "\u5728\u5F53\u524D\u8F93\u5165\u6846\u8F93\u5165\u5185\u5BB9\uFF0C\u70B9\u51FB\u53F3\u4FA7\u7684\u63D2\u8BDD\u6309\u94AE\u3002\u7A7A\u95F2\u65F6\u7ACB\u5373\u53D1\u9001\uFF1B\u5FD9\u788C\u65F6\u8FDB\u5165\u961F\u5217\uFF0C\u968F\u4E0B\u4E00\u6B21\u5DE5\u5177\u7ED3\u679C\u6216\u7A7A\u95F2\u65F6\u53D1\u9001\u3002"
            }),
            queueBox
          )
        );
      }
    }
    renderRuntime(root) {
      const settings = this.state?.settings || {};
      const permissionMode = settings.permissionMode || (settings.readOnly ? "readOnly" : settings.autoMode ? "full" : "confirm");
      const makeSwitchRow = (key, label, description) => {
        const control = switchControl({
          checked: !!settings[key],
          label,
          onChange: (next) => this.actions.updateSettings({ [key]: next })
        });
        return h(
          "div",
          { class: "dsh-setting-row" },
          control,
          h(
            "div",
            { class: "dsh-setting-desc" },
            h("div", { class: "dsh-label", text: label }),
            h("div", { class: "dsh-help", text: description })
          )
        );
      };
      const permissionControl = segmentedControl({
        value: permissionMode,
        ariaLabel: "\u6743\u9650\u6A21\u5F0F",
        options: [
          { value: "readOnly", label: "\u53EA\u8BFB", description: "\u7981\u6B62\u5199\u5165\u6587\u4EF6\u3001\u6267\u884C\u547D\u4EE4\u548C\u7F51\u7EDC\u8BF7\u6C42" },
          { value: "confirm", label: "\u786E\u8BA4\u6267\u884C", description: "\u9AD8\u98CE\u9669\u64CD\u4F5C\u6267\u884C\u524D\u8BE2\u95EE" },
          { value: "full", label: "\u5B8C\u5168\u6743\u9650", description: "\u8DF3\u8FC7\u5199\u64CD\u4F5C\u3001\u547D\u4EE4\u548C\u7F51\u7EDC\u8BF7\u6C42\u7684\u786E\u8BA4" }
        ],
        onChange: (value) => this.actions.updateSettings({ permissionMode: value })
      });
      root.append(
        makeSection(
          "\u6743\u9650\u6A21\u5F0F",
          permissionControl,
          h("div", { class: "dsh-help", text: "\u53EA\u8BFB\u548C\u5B8C\u5168\u6743\u9650\u4E92\u65A5\uFF1B\u786E\u8BA4\u6A21\u5F0F\u4F1A\u5728\u5199\u5165\u3001\u547D\u4EE4\u548C\u7F51\u7EDC\u8BF7\u6C42\u6267\u884C\u524D\u8BE2\u95EE\u3002" })
        ),
        makeSection(
          "\u8FD0\u884C\u7B56\u7565",
          makeSwitchRow("autoThrottle", "\u9632\u5C01\u63A7\u51B7\u5374", "\u8FDE\u7EED\u8C03\u7528\u8FBE\u5230\u9608\u503C\u540E\u6682\u505C\uFF0C\u518D\u7EE7\u7EED\u56DE\u4F20\u3002"),
          makeSwitchRow("endlessExplore", "\u65E0\u5C3D\u63A2\u7D22", "\u52A9\u624B\u505C\u624B\u65F6\uFF0C\u81EA\u52A8\u5728\u539F\u8F93\u5165\u6846\u53D1\u9001\u201C\u7EE7\u7EED\u201D\u63D0\u793A\u3002")
        ),
        makeSection(
          "\u4EFB\u52A1\u9884\u7B97",
          this.numberSetting("maxToolCalls", "\u6700\u591A\u5DE5\u5177\u8C03\u7528\u6B21\u6570", settings.maxToolCalls, 0, 1e3, 1),
          this.numberSetting("maxMinutes", "\u6700\u957F\u8FD0\u884C\u5206\u949F", settings.maxMinutes, 0, 1440, 1),
          h("div", { class: "dsh-help", text: "0 \u8868\u793A\u4E0D\u9650\u5236\u3002\u5230\u8FBE\u9884\u7B97\u540E\u4EFB\u52A1\u4F1A\u6682\u505C\uFF0C\u5F53\u524D\u56DE\u5408\u548C\u7ED3\u679C\u4F1A\u4FDD\u7559\u5728\u65AD\u70B9\u4E2D\u3002" })
        ),
        makeSection(
          "\u8282\u6D41\u53C2\u6570",
          this.numberSetting("batchLimit", "\u8FDE\u7EED\u8C03\u7528\u6B21\u6570", settings.batchLimit, 1, 200, 1),
          this.numberSetting("cooldownSec", "\u51B7\u5374\u65F6\u957F\uFF08\u79D2\uFF09", settings.cooldownSec, 0, 600, 1),
          this.numberSetting("preReturnWaitSec", "\u56DE\u4F20\u524D\u7B49\u5F85\uFF08\u79D2\uFF09", settings.preReturnWaitSec, 0, 600, 1),
          this.numberSetting("endlessGapSec", "\u65E0\u5C3D\u63A2\u7D22\u95F4\u9694\uFF08\u79D2\uFF09", settings.endlessGapSec, 1, 600, 1)
        ),
        makeSection(
          "\u547D\u4EE4\u7B56\u7565",
          makeField(
            "\u5141\u8BB8\u514D\u786E\u8BA4\u7684\u547D\u4EE4\u524D\u7F00",
            nativeTextarea({
              value: (settings.commandAllowlist || []).join("\n"),
              placeholder: "\u6BCF\u884C\u4E00\u4E2A\u524D\u7F00\uFF0C\u4F8B\u5982 node -v",
              onInput: (value) => this.actions.updateSettings({
                commandAllowlist: value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
              })
            }),
            "\u53EA\u5BF9 shell.run \u751F\u6548\u3002\u5339\u914D\u524D\u7F00\u7684\u547D\u4EE4\u8DF3\u8FC7\u786E\u8BA4\u3002"
          ),
          makeField(
            "\u7981\u6B62\u7684\u547D\u4EE4\u524D\u7F00",
            nativeTextarea({
              value: (settings.commandDenylist || []).join("\n"),
              placeholder: "\u6BCF\u884C\u4E00\u4E2A\u524D\u7F00",
              onInput: (value) => this.actions.updateSettings({
                commandDenylist: value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
              })
            }),
            "\u547D\u4E2D\u4EFB\u4E00\u524D\u7F00\u7684 shell \u547D\u4EE4\u4F1A\u88AB\u76F4\u63A5\u62D2\u7EDD\uFF0C\u4F18\u5148\u7EA7\u9AD8\u4E8E\u5141\u8BB8\u5217\u8868\u3002"
          )
        )
      );
    }
    numberSetting(key, label, value, min, max, step) {
      const input = nativeInput({
        type: "number",
        value: value ?? "",
        min,
        max,
        step,
        className: "dsh-number",
        onChange: (raw) => {
          const parsed = Number(raw);
          if (!Number.isFinite(parsed)) return;
          const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
          input.input.value = String(clamped);
          this.actions.updateSettings({ [key]: clamped });
        }
      });
      return h(
        "div",
        { class: "dsh-number-row" },
        h("span", { class: "dsh-label", text: label }),
        input.wrap
      );
    }
    renderLogs(root) {
      const state = this.state || {};
      const plan = Array.isArray(state.plan) ? state.plan : [];
      if (plan.length) {
        const usage = state.usage || {};
        const header = h(
          "div",
          { class: "dsh-plan-head" },
          state.planNote ? h("span", { class: "dsh-help", text: state.planNote }) : null,
          h("span", {
            class: "dsh-help",
            text: `${plan.filter((step) => step.status === "done").length}/${plan.length} \xB7 \u5DE5\u5177 ${usage.toolCalls || 0} \u6B21`
          })
        );
        const list = h("div", { class: "dsh-plan-list" });
        for (const step of plan) {
          const status = step.status || "pending";
          const icon = status === "done" ? "check" : status === "active" ? "spinner" : status === "blocked" ? "warning" : "dot";
          list.append(
            h(
              "div",
              { class: "dsh-plan-step dsh-plan-step--" + status },
              h("span", { class: "dsh-plan-icon", html: svgIcon(icon, 14) }),
              h("span", { class: "dsh-plan-text", text: step.text })
            )
          );
        }
        root.append(
          makeSection(
            "\u4EFB\u52A1\u8BA1\u5212",
            header,
            list
          )
        );
      }
      const toolbar = h("div", { class: "dsh-log-toolbar" });
      const copyButton = nativeButton({
        label: "\u590D\u5236\u65E5\u5FD7",
        iconName: "copy",
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(this.logs.map((entry) => `${entry.time} ${entry.text}`).join("\n"));
            this.toast("\u65E5\u5FD7\u5DF2\u590D\u5236", "success");
          } catch {
            this.toast("\u590D\u5236\u5931\u8D25\uFF0C\u6D4F\u89C8\u5668\u62D2\u7EDD\u4E86\u526A\u8D34\u677F\u8BBF\u95EE", "error");
          }
        }
      });
      toolbar.append(copyButton);
      this.progressEl = h("div", { class: "dsh-progress dsh-hidden" });
      this.logEl = h("div", { class: "dsh-log" });
      for (const entry of this.logs) this.logEl.append(this.logRow(entry));
      root.append(toolbar, this.progressEl, this.logEl);
      this.renderProgress();
      this.logEl.scrollTop = this.logEl.scrollHeight;
    }
    renderPluginsTab(root) {
      const header = h("div", { class: "dsh-log-toolbar" });
      header.append(
        nativeButton({
          label: "\u5237\u65B0",
          iconName: "refresh",
          onClick: () => this.loadPlugins(true)
        }),
        nativeButton({
          label: "\u65B0\u5EFA\u63D2\u4EF6",
          iconName: "plus",
          onClick: async () => {
            let code = "";
            try {
              code = await this.actions.getPluginTemplate?.() || "";
            } catch (error) {
              this.toast("\u8BFB\u53D6\u6A21\u677F\u5931\u8D25: " + error.message, "error");
            }
            this.openPluginEditor("", code);
          }
        })
      );
      root.append(header);
      if (this.pluginLoading) {
        root.append(h("div", { class: "dsh-empty", text: "\u6B63\u5728\u8BFB\u53D6\u63D2\u4EF6\u2026" }));
        return;
      }
      if (!this.pluginData) {
        this.loadPlugins();
        root.append(h("div", { class: "dsh-empty", text: "\u6B63\u5728\u8BFB\u53D6\u63D2\u4EF6\u2026" }));
        return;
      }
      if (this.pluginData.errors?.length) {
        const errors = h("div", { class: "dsh-errors" });
        for (const error of this.pluginData.errors) {
          errors.append(
            h("div", { class: "dsh-error-item" }, h("strong", { text: error.file || "\u63D2\u4EF6" }), h("span", { text: error.message }))
          );
        }
        root.append(errors);
      }
      if (this.pluginData.plugins?.length) {
        const list = h("div", { class: "dsh-plugin-list" });
        for (const plugin of this.pluginData.plugins) {
          const enabled = plugin.enabled !== false;
          const enableToggle = switchControl({
            checked: enabled,
            label: `${plugin.name} \u542F\u7528\u5F00\u5173`,
            onChange: async (next) => {
              try {
                this.pluginData = await this.actions.setPluginEnabled(plugin.name, next);
                this.renderPluginsPageContent();
              } catch (error) {
                this.toast(error.message, "error");
                this.renderPluginsPageContent();
              }
            }
          });
          const card = h(
            "div",
            { class: "dsh-plugin-card" },
            h(
              "div",
              { class: "dsh-plugin-head" },
              h("div", { class: "dsh-plugin-name", text: plugin.name }),
              h("span", { class: "dsh-plugin-version", text: plugin.version || "" }),
              h("span", { class: "dsh-plugin-state", text: enabled ? "\u5DF2\u542F\u7528" : "\u5DF2\u505C\u7528" }),
              enableToggle,
              nativeIconButton({
                iconName: "trash",
                title: "\u5220\u9664\u63D2\u4EF6",
                onClick: () => this.deletePlugin(plugin.name)
              })
            ),
            plugin.description ? h("div", { class: "dsh-help", text: plugin.description }) : null,
            plugin.capabilities?.length ? h(
              "div",
              { class: "dsh-plugin-tools" },
              ...plugin.capabilities.map((capability) => h("span", { class: "dsh-tool-chip", text: "\u80FD\u529B:" + capability }))
            ) : null,
            h(
              "div",
              { class: "dsh-plugin-tools" },
              plugin.hasUi ? h("span", { class: "dsh-tool-chip", text: "\u754C\u9762" }) : null,
              ...(plugin.tools || []).map((tool) => h("span", { class: "dsh-tool-chip", text: tool.name }))
            )
          );
          list.append(card);
        }
        root.append(list);
      } else {
        root.append(h("div", { class: "dsh-empty", text: "\u8FD8\u6CA1\u6709\u63D2\u4EF6\u3002\u53EF\u4EE5\u65B0\u5EFA\uFF0C\u6216\u8BA9\u667A\u80FD\u4F53\u4F7F\u7528 plugins.save \u81EA\u4E3E\u3002" }));
      }
      if (this.pluginEditor) {
        root.append(this.renderPluginEditor());
      }
    }
    renderPluginEditor() {
      const editor = this.pluginEditor;
      const nameInput = nativeInput({
        value: editor.name,
        placeholder: "plugin-name",
        onInput: (value) => {
          editor.name = value;
        }
      });
      const textarea = h("textarea", {
        class: "dsh-code-editor",
        spellcheck: "false",
        value: editor.code,
        placeholder: "\u5728\u6B64\u7C98\u8D34\u6216\u7F16\u5199 ESM \u63D2\u4EF6\u6E90\u7801\u3002"
      });
      textarea.value = editor.code;
      textarea.addEventListener("input", () => {
        editor.code = textarea.value;
      });
      const save = nativeButton({
        label: "\u4FDD\u5B58\u5E76\u70ED\u52A0\u8F7D",
        primary: true,
        iconName: "check",
        onClick: () => this.savePluginFromEditor()
      });
      const cancel = nativeButton({
        label: "\u53D6\u6D88",
        iconName: "x",
        onClick: () => {
          this.pluginEditor = null;
          this.renderPluginsPageContent();
        }
      });
      return h(
        "section",
        { class: "dsh-plugin-editor" },
        h("div", { class: "dsh-section-title", text: editor.isNew ? "\u65B0\u5EFA\u63D2\u4EF6" : `\u7F16\u8F91 ${editor.name || "\u63D2\u4EF6"}` }),
        makeField("\u63D2\u4EF6\u540D", nameInput.wrap, "\u4F7F\u7528\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u70B9\u3001\u4E0B\u5212\u7EBF\u548C\u8FDE\u5B57\u7B26\u3002"),
        textarea,
        h("div", { class: "dsh-actions-row" }, save, cancel)
      );
    }
    openPluginEditor(name, code) {
      this.pluginEditor = { name: name || "", code: code || "", isNew: !name };
      this.renderPluginsPageContent();
    }
    async loadPlugins(force = false) {
      if (this.pluginLoading) return;
      this.pluginLoading = true;
      if (force) this.renderPluginsPageContent();
      try {
        this.pluginData = await this.actions.listPlugins();
      } catch (error) {
        this.pluginData = { plugins: [], errors: [{ file: "bridge", message: error.message }] };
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
        this.toast("\u8BF7\u586B\u5199\u63D2\u4EF6\u540D", "warning");
        return;
      }
      if (!code.trim()) {
        this.toast("\u63D2\u4EF6\u6E90\u7801\u4E0D\u80FD\u4E3A\u7A7A", "warning");
        return;
      }
      this.pluginBusy = true;
      try {
        const result = await this.actions.savePlugin(name, code);
        this.pluginData = result;
        this.pluginEditor = null;
        this.toast(`\u63D2\u4EF6 ${name} \u5DF2\u4FDD\u5B58\u5E76\u70ED\u52A0\u8F7D`, "success");
        this.renderPluginsPageContent();
      } catch (error) {
        this.toast(error.message, "error");
      } finally {
        this.pluginBusy = false;
      }
    }
    async deletePlugin(name) {
      const ok = await this.confirm("\u5220\u9664\u63D2\u4EF6", `\u786E\u5B9A\u5220\u9664\u63D2\u4EF6\u300C${name}\u300D\u5417\uFF1F\u5176\u6CE8\u518C\u7684\u5DE5\u5177\u4F1A\u7ACB\u5373\u5378\u8F7D\u3002`, { danger: true, confirmLabel: "\u5220\u9664" });
      if (!ok) return;
      try {
        this.pluginData = await this.actions.deletePlugin(name);
        if (this.pluginEditor?.name === name) this.pluginEditor = null;
        this.toast(`\u63D2\u4EF6 ${name} \u5DF2\u5220\u9664`, "success");
        this.renderPluginsPageContent();
      } catch (error) {
        this.toast(error.message, "error");
      }
    }
    choiceToggle({ label, iconName, selected, onClick }) {
      const toggle = this.host.cloneToggle({
        label,
        iconSvg: svgIcon(iconName, 14),
        className: "dsh-choice",
        dot: false
      });
      toggle.classList.add("dsh-scope");
      bindToggle(toggle, () => {
        if (onClick) onClick();
      });
      this.applyToggle(toggle, selected);
      return toggle;
    }
    applyToggle(toggle, selected) {
      if (!toggle) return;
      toggle.classList.toggle("ds-toggle-button--selected", !!selected);
      toggle.setAttribute("aria-pressed", selected ? "true" : "false");
    }
    selectStartMode(mode) {
      this.actions.updateSettings({ startMode: mode });
      this.applyToggle(this.startModeNew, mode !== "here");
      this.applyToggle(this.startModeHere, mode === "here");
      if (this.skipToggle) this.skipToggle.classList.toggle("dsh-hidden", mode !== "here");
    }
    fillQueueList(container, items) {
      container.replaceChildren();
      if (!items.length) {
        container.append(h("div", { class: "dsh-empty dsh-empty-small", text: "\u5F53\u524D\u6CA1\u6709\u5F85\u53D1\u9001\u63D2\u8BDD\u3002" }));
        return;
      }
      for (const item of items) {
        container.append(
          h(
            "div",
            { class: "dsh-queue-item" },
            h("span", { class: "dsh-queue-text", text: item.text }),
            nativeIconButton({
              iconName: "x",
              title: "\u64A4\u56DE\u8FD9\u6761\u63D2\u8BDD",
              onClick: () => this.actions.removeInterject(item.id)
            })
          )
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
      this.statusLogsSignature = "";
      this.pluginUi?.clearLogs?.();
      this.queueStatusLogsRefresh();
    }
    queueStatusLogsRefresh() {
      if (this.statusLogsScheduled) return;
      this.statusLogsScheduled = true;
      requestAnimationFrame(() => {
        this.statusLogsScheduled = false;
        if (this.statusBar && !this.statusBar.classList.contains("dsh-hidden")) {
          this.refreshStatusLogs();
        }
      });
    }
    logRow(entry) {
      return h(
        "div",
        { class: "dsh-log-row dsh-log-" + (entry.level || "info") },
        h("span", { class: "dsh-log-time", text: entry.time }),
        h("span", { class: "dsh-log-text", text: entry.text })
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
        this.progressEl.classList.add("dsh-hidden");
        return;
      }
      this.progressEl.classList.remove("dsh-hidden");
      const percent = progress.total > 0 ? Math.round(progress.done / progress.total * 100) : 0;
      const extra = progress.kind === "cooldown" ? `\u5269\u4F59 ${Math.max(0, Math.ceil((Number(progress.total) || 0) - (Number(progress.done) || 0)))} \u79D2` : `${progress.done}/${progress.total}`;
      this.progressEl.replaceChildren(
        h(
          "div",
          { class: "dsh-progress-label" },
          h("span", { text: progress.label || "\u6267\u884C\u4E2D" }),
          h("span", { text: extra })
        ),
        h("div", { class: "dsh-progress-track" }, h("div", { class: "dsh-progress-bar", style: `width:${percent}%` }))
      );
    }
    toast(text, type = "info", duration = 3e3) {
      if (!this.toastRoot) {
        this.toastRoot = h("div", { class: "dsh-toasts", "data-dsh-ui": "1" });
        document.body.append(this.toastRoot);
      }
      const icon = type === "error" ? "close" : type === "warning" ? "warning" : type === "success" ? "check" : "info";
      const item = h(
        "div",
        { class: "dsh-toast dsh-scope dsh-toast--" + type },
        h("span", { class: "dsh-toast-icon", html: svgIcon(icon, 16) }),
        h("span", { class: "dsh-toast-text", text })
      );
      this.toastRoot.append(item);
      requestAnimationFrame(() => item.classList.add("dsh-toast--show"));
      setTimeout(() => {
        item.classList.remove("dsh-toast--show");
        setTimeout(() => item.remove(), 220);
      }, duration);
    }
    mountOverlay(wrapper, { onClose, focusEl } = {}) {
      const previousFocus = document.activeElement;
      const entry = { wrapper, onClose, previousFocus, closed: false };
      const keyHandler = (event) => {
        if (event.key !== "Escape") return;
        if (this.overlays[this.overlays.length - 1] !== entry) return;
        event.preventDefault();
        event.stopPropagation();
        this.closeOverlay(entry);
      };
      wrapper.addEventListener("mousedown", (event) => {
        if (event.target === wrapper && this.overlays[this.overlays.length - 1] === entry) this.closeOverlay(entry);
      });
      document.addEventListener("keydown", keyHandler, true);
      entry.keyHandler = keyHandler;
      this.overlays.push(entry);
      document.body.append(wrapper);
      const target = focusEl || wrapper.querySelector('[tabindex="0"]');
      requestAnimationFrame(() => {
        try {
          target?.focus({ preventScroll: true });
        } catch {
        }
      });
      return entry;
    }
    closeOverlay(entry) {
      if (!entry || entry.closed) return;
      entry.closed = true;
      document.removeEventListener("keydown", entry.keyHandler, true);
      this.overlays = this.overlays.filter((item) => item !== entry);
      entry.wrapper.remove();
      try {
        entry.onClose?.();
      } catch {
      }
      try {
        entry.previousFocus?.focus?.({ preventScroll: true });
      } catch {
      }
    }
    confirm(title, message, { confirmLabel = "\u786E\u8BA4", cancelLabel = "\u53D6\u6D88", danger = false } = {}) {
      return new Promise((resolve) => {
        let result = false;
        let entry = null;
        const shell = createModalShell(title, "dsh-dialog");
        shell.main.append(
          h("div", { class: "dsh-dialog-message", text: message }),
          h(
            "div",
            { class: "dsh-dialog-actions" },
            nativeButton({
              label: cancelLabel,
              onClick: () => {
                result = false;
                this.closeOverlay(entry);
              }
            }),
            nativeButton({
              label: confirmLabel,
              primary: !danger,
              iconName: danger ? "warning" : "check",
              className: danger ? "dsh-danger" : "",
              onClick: () => {
                result = true;
                this.closeOverlay(entry);
              }
            })
          )
        );
        shell.closeButton.addEventListener("click", () => this.closeOverlay(entry));
        entry = this.mountOverlay(shell.wrapper, {
          onClose: () => resolve(result),
          focusEl: shell.main.querySelector('[role="button"]')
        });
      });
    }
    ask(question, options = []) {
      return new Promise((resolve) => {
        let result = { cancelled: true };
        let entry = null;
        const shell = createModalShell("\u9700\u8981\u4F60\u7684\u9009\u62E9", "dsh-dialog");
        const custom = nativeInput({ placeholder: "\u8F93\u5165\u81EA\u5B9A\u4E49\u56DE\u590D" });
        shell.main.append(h("div", { class: "dsh-dialog-message", text: question }));
        const optionBox = h("div", { class: "dsh-ask-options" });
        (options || []).forEach((option) => {
          optionBox.append(
            nativeButton({
              label: option,
              className: "dsh-ask-option",
              onClick: () => {
                result = { choice: option, cancelled: false };
                this.closeOverlay(entry);
              }
            })
          );
        });
        if (optionBox.childElementCount) shell.main.append(optionBox);
        shell.main.append(
          h("div", { class: "dsh-ask-custom" }, custom.wrap),
          h(
            "div",
            { class: "dsh-dialog-actions" },
            nativeButton({
              label: "\u53D6\u6D88",
              onClick: () => {
                result = { cancelled: true };
                this.closeOverlay(entry);
              }
            }),
            nativeButton({
              label: "\u53D1\u9001",
              primary: true,
              iconName: "arrowRight",
              onClick: () => {
                const value = custom.input.value.trim();
                if (!value) {
                  this.toast("\u8BF7\u8F93\u5165\u56DE\u590D\u5185\u5BB9", "warning");
                  return;
                }
                result = { choice: value, cancelled: false };
                this.closeOverlay(entry);
              }
            })
          )
        );
        shell.closeButton.addEventListener("click", () => this.closeOverlay(entry));
        entry = this.mountOverlay(shell.wrapper, {
          onClose: () => resolve(result),
          focusEl: custom.input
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
        container = h("div", { class: "dsh-cards dsh-scope", "data-dsh-ui": "1", "data-dsh-turn": turn.key });
        this.cardsByTurn.set(turn.key, container);
      }
      for (const call of calls) {
        if (this.cardById.has(call.id)) continue;
        const item = h("details", { class: "dsh-call", "data-dsh-ui": "1", "data-call-id": call.id });
        item.dataset.status = call.status || "pending";
        const summary = h(
          "summary",
          { class: "dsh-call-summary" },
          h("span", { class: "dsh-call-status", html: this.statusIcon(call.status || "pending") }),
          h("span", { class: "dsh-call-title", text: call.title || call.name }),
          h("span", { class: "dsh-call-target", text: this.callTarget(call.args) }),
          h("span", { class: "dsh-call-chevron", html: svgIcon("chevron", 14) })
        );
        const argsCode = h("pre", { class: "dsh-code", text: this.formatArgs(call.args) });
        const resultCode = h("pre", { class: "dsh-call-result", text: call.result || "\u7B49\u5F85\u6267\u884C\u2026" });
        const body = h("div", { class: "dsh-call-body" }, h("div", { class: "dsh-call-label", text: "\u53C2\u6570" }), argsCode, h("div", { class: "dsh-call-label", text: "\u7ED3\u679C" }), resultCode);
        item.append(summary, body);
        container.append(item);
        this.cardById.set(call.id, { item, resultCode });
      }
      if (isNew) turn.content.insertAdjacentElement("afterend", container);
    }
    addErrorCard(turn, message) {
      const id = "parse-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
      const call = {
        id,
        name: "\u89E3\u6790",
        title: "\u65E0\u6CD5\u6267\u884C\u5DE5\u5177\u8C03\u7528",
        args: {},
        status: "error",
        result: message
      };
      this.addToolCards(turn, [call]);
      const row = this.cardById.get(id);
      if (row) row.item.open = true;
    }
    setCallStatus(id, status, result) {
      const row = this.cardById.get(id);
      if (!row) return;
      row.item.dataset.status = status;
      const statusEl = row.item.querySelector(".dsh-call-status");
      if (statusEl) statusEl.innerHTML = this.statusIcon(status);
      if (result !== void 0) row.resultCode.textContent = result;
      if (status === "error" || status === "waiting") row.item.open = true;
    }
    statusIcon(status) {
      if (status === "success") return svgIcon("check", 16);
      if (status === "error") return svgIcon("close", 16);
      if (status === "cancelled") return svgIcon("x", 16);
      if (status === "running") return svgIcon("spinner", 16);
      if (status === "waiting") return svgIcon("info", 16);
      return svgIcon("dot", 16);
    }
    callTarget(args) {
      if (!args || typeof args !== "object") return "";
      const target = args.path || args.command || args.url || args.pathA || args.name || args.query || "";
      return String(target).replace(/\s+/g, " ").slice(0, 80);
    }
    formatArgs(args) {
      try {
        return JSON.stringify(args || {}, null, 2).slice(0, 6e3);
      } catch {
        return String(args);
      }
    }
    artifactBucket(turnKey) {
      if (!this.artifactsByTurn.has(turnKey)) {
        this.artifactsByTurn.set(turnKey, { items: [], el: null, signature: "" });
      }
      return this.artifactsByTurn.get(turnKey);
    }
    addImageCard(turnKey, { url, caption = "", filename = "" } = {}) {
      if (!turnKey || !url) return false;
      this.artifactBucket(turnKey).items.push({ type: "image", url, caption, filename });
      this.syncArtifactCards(turnKey);
      return !!this.artifactsByTurn.get(turnKey)?.el;
    }
    addLinkCard(turnKey, { url, label = "", caption = "" } = {}) {
      if (!turnKey || !url) return false;
      this.artifactBucket(turnKey).items.push({ type: "link", url, label: label || url, caption });
      this.syncArtifactCards(turnKey);
      return true;
    }
    artifactCard(item) {
      if (item.type === "image") {
        return h(
          "figure",
          { class: "dsh-artifact-card dsh-artifact-card--image" },
          h(
            "a",
            {
              class: "dsh-artifact-image-link",
              href: item.url,
              target: "_blank",
              rel: "noopener noreferrer",
              title: "\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00\u539F\u56FE"
            },
            h("img", {
              class: "dsh-artifact-image",
              src: item.url,
              alt: item.caption || item.filename || "\u56FE\u7247",
              loading: "lazy"
            })
          ),
          item.caption || item.filename ? h(
            "figcaption",
            { class: "dsh-artifact-caption" },
            h("span", { text: item.caption || item.filename }),
            h("a", {
              class: "dsh-artifact-open",
              href: item.url,
              target: "_blank",
              rel: "noopener noreferrer",
              html: svgIcon("external", 13) + "<span>\u6253\u5F00</span>"
            })
          ) : null
        );
      }
      return h(
        "div",
        { class: "dsh-artifact-card dsh-artifact-card--link" },
        h(
          "a",
          {
            class: "dsh-artifact-link",
            href: item.url,
            target: "_blank",
            rel: "noopener noreferrer"
          },
          h("span", { class: "dsh-artifact-link-icon", html: svgIcon("external", 14) }),
          h("span", { class: "dsh-artifact-link-label", text: item.label })
        ),
        item.caption ? h("div", { class: "dsh-artifact-caption", text: item.caption }) : null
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
        bucket.el = h("div", {
          class: "dsh-artifacts dsh-scope",
          "data-dsh-ui": "1",
          "data-dsh-artifacts-turn": turnKey
        });
        bucket.signature = "";
      }
      if (bucket.el.previousElementSibling !== anchor) {
        anchor.insertAdjacentElement("afterend", bucket.el);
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
          turn.content.insertAdjacentElement("afterend", container);
        }
      }
    }
    compactRawText(bubble) {
      return [...bubble.childNodes].filter(
        (node) => !(node.nodeType === 1 && (node.classList.contains("dsh-result-card") || node.classList.contains("dsh-compact-toggle")))
      ).map((node) => node.textContent || "").join("").trim();
    }
    compactLabel(text) {
      if (text.startsWith("\u3010\u672C\u5730\u5DE5\u5177\u7ED3\u679C\u3011")) return "\u5DE5\u5177\u7ED3\u679C\u5DF2\u56DE\u4F20\uFF08\u5DF2\u6298\u53E0\uFF09";
      if (text.startsWith("\u3010\u672C\u5730\u667A\u80FD\u4F53\u4EFB\u52A1\u3011")) return "\u672C\u5730\u4E92\u8054\u4EFB\u52A1\u5DF2\u542F\u52A8\uFF08\u4EFB\u52A1\u5185\u5BB9\u5DF2\u6298\u53E0\uFF09";
      if (text.startsWith("\u3010\u672C\u5730\u667A\u80FD\u4F53\u7EED\u884C\u3011")) return "\u7EE7\u7EED\u81EA\u4E3B\u63A8\u8FDB";
      return "";
    }
    compactCleanText(text) {
      return String(text || "").replace(/^【本地(?:工具结果|智能体任务|智能体续行)】\s*/, "").trim();
    }
    findResultCard(bubble) {
      return [...bubble.children].find((child) => child.classList?.contains("dsh-result-card")) || null;
    }
    markSpecialMessages() {
      for (const bubble of document.querySelectorAll(".fbb737a4")) {
        let data = this.compactData.get(bubble);
        if (!data) {
          const text = this.compactRawText(bubble);
          const label = this.compactLabel(text);
          if (!label) continue;
          data = { label, raw: this.compactCleanText(text) };
          this.compactData.set(bubble, data);
        }
        bubble.dataset.dshLabel = data.label;
        bubble.dataset.dshCompact = "1";
        bubble.classList.add("dsh-compact-message");
        bubble.classList.remove("dsh-compact-expanded");
        bubble.closest(".ds-message")?.classList.add("dsh-compact-message-wrap");
        bubble.closest("[data-virtual-list-item-key]")?.classList.add("dsh-compact-turn");
        let card = this.findResultCard(bubble);
        if (!card) card = this.createResultCard(bubble, data);
        this.updateResultCard(bubble, card, data.label);
      }
    }
    createResultCard(bubble, data) {
      const iconName = data.label.startsWith("\u5DE5\u5177\u7ED3\u679C") ? "logs" : data.label.startsWith("\u672C\u5730\u4E92\u8054\u4EFB\u52A1") ? "terminal" : "sparkles";
      const card = h("div", { class: "dsh-result-card dsh-scope", "data-dsh-ui": "1" });
      const head = h("button", { class: "dsh-result-head", type: "button", "aria-expanded": "false" });
      head.append(
        h("span", { class: "dsh-result-icon", html: svgIcon(iconName, 14) }),
        h("span", { class: "dsh-result-label" }),
        h("span", { class: "dsh-result-chevron", html: svgIcon("chevron", 14) })
      );
      head.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        bubble.dataset.dshExpanded = bubble.dataset.dshExpanded === "1" ? "0" : "1";
        this.updateResultCard(bubble, card, data.label);
      });
      const pre = h("pre", { class: "dsh-result-text dsh-scroll" });
      pre.textContent = data.raw || "\uFF08\u65E0\u5185\u5BB9\uFF09";
      card.append(
        head,
        h(
          "div",
          { class: "dsh-result-body-wrap" },
          h("div", { class: "dsh-result-body-inner" }, pre)
        )
      );
      bubble.append(card);
      return card;
    }
    updateResultCard(bubble, card, label) {
      const expanded = bubble.dataset.dshExpanded === "1";
      card.classList.toggle("dsh-result-card--expanded", expanded);
      const head = card.querySelector(".dsh-result-head");
      if (head) {
        const aria = expanded ? "true" : "false";
        if (head.getAttribute("aria-expanded") !== aria) head.setAttribute("aria-expanded", aria);
        const title = expanded ? "\u6536\u8D77\u5185\u5BB9" : "\u5C55\u5F00\u67E5\u770B";
        if (head.title !== title) head.title = title;
      }
      const labelEl = card.querySelector(".dsh-result-label");
      const baseLabel = label.replace(/（[^）]*）/g, "").trim();
      const text = expanded ? `${baseLabel}\uFF08\u70B9\u51FB\u6536\u8D77\uFF09` : label;
      if (labelEl && labelEl.textContent !== text) labelEl.textContent = text;
    }
    hideToolBlocks(contentEl) {
      if (!contentEl) return;
      for (const pre of contentEl.querySelectorAll("pre")) {
        const text = (pre.textContent || "").trim();
        if (!text) continue;
        const lang = findCodeLanguage(pre);
        const toolLang = /^(tool|tools|toolcall|tool-call|tool_call|dsh-tool|dsh_tool|dshtool)$/i.test(lang);
        const xml = /<toolcall(?:\s[^>]*)?>/i.test(text);
        const dsml = /DSML/i.test(text) && findDsmlCallRanges(text).length > 0;
        const json = (text.startsWith("{") || text.startsWith("[")) && /"tool"\s*:/.test(text);
        if (!toolLang && !xml && !dsml && !(json && (!lang || /^(json|javascript|js)$/i.test(lang)))) continue;
        const block = pre.closest(".md-code-block") || pre;
        block.classList.add("dsh-hidden-tool-block");
      }
    }
    hideDsmlText(contentEl) {
      if (!contentEl || !document.createTreeWalker) return;
      const walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, {
        acceptNode(node2) {
          const parent = node2.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (parent.closest("[data-dsh-ui], pre, .md-code-block")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const nodes = [];
      let text = "";
      let node;
      while (node = walker.nextNode()) {
        nodes.push(node);
        text += node.nodeValue || "";
      }
      if (!text.includes("DSML")) return;
      const ranges = findDsmlCallRanges(text);
      if (!ranges.length) return;
      let offset = 0;
      for (const textNode of nodes) {
        const value = textNode.nodeValue || "";
        const start = offset;
        const end = offset + value.length;
        offset = end;
        let next = "";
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
  };

  // src/client/index.js
  function injectStyles() {
    if (document.getElementById("dsh-style")) return;
    const style = document.createElement("style");
    style.id = "dsh-style";
    style.textContent = styles_default;
    (document.head || document.documentElement).append(style);
  }
  function boot() {
    if (window.__DSH_WEBTOHARNESS_BOOTED__) return;
    try {
      if (typeof unsafeWindow !== "undefined" && unsafeWindow !== window && unsafeWindow.__DSH_WEBTOHARNESS_BOOTED__) {
        return;
      }
    } catch {
    }
    window.__DSH_WEBTOHARNESS_BOOTED__ = true;
    try {
      if (typeof unsafeWindow !== "undefined" && unsafeWindow !== window) {
        unsafeWindow.__DSH_WEBTOHARNESS_BOOTED__ = true;
      }
    } catch {
    }
    injectStyles();
    const store = new Store();
    const host = new Host();
    const bridge = new BridgeClient(store);
    let runtime = null;
    let ui = null;
    const actions = {
      toggleArmed: () => runtime.toggleArmed(),
      setArmed: (value) => runtime.setArmed(value),
      resume: () => runtime.resume(),
      testConnection: () => runtime.testConnection(),
      setBaseUrl: (value) => runtime.setBaseUrl(value),
      disconnect: () => runtime.disconnect(),
      togglePause: () => runtime.togglePause(),
      pickWorkspace: () => runtime.pickWorkspace(),
      setWorkspace: (path) => runtime.setWorkspace(path),
      setToken: (token) => runtime.setToken(token),
      updateSettings: (patch) => runtime.updateSettings(patch),
      compressContext: () => runtime.compressContext(),
      submitInterject: (text) => runtime.submitInterject(text),
      clearComposer: () => {
        const composer = host.getComposer();
        if (composer) runtime.setComposerValue(composer, "");
      },
      removeInterject: (id) => runtime.removeInterject(id),
      listPlugins: () => bridge.call("plugins.list", {}, { timeoutMs: 15e3 }),
      listPluginUi: () => bridge.call("plugins.client", {}, { timeoutMs: 15e3 }),
      savePlugin: async (name, code) => {
        const result = await bridge.call("plugins.save", { name, code }, { timeoutMs: 3e4 });
        await runtime.refreshTools(true);
        runtime.emit();
        await ui?.pluginUi?.reload?.();
        return result;
      },
      deletePlugin: async (name) => {
        const result = await bridge.call("plugins.remove", { name }, { timeoutMs: 3e4 });
        await runtime.refreshTools(true);
        runtime.emit();
        await ui?.pluginUi?.reload?.();
        return result;
      },
      reloadPlugins: async () => {
        const result = await bridge.call("plugins.reload", {}, { timeoutMs: 3e4 });
        await runtime.refreshTools(true);
        runtime.emit();
        await ui?.pluginUi?.reload?.();
        return result;
      },
      setPluginEnabled: async (name, enabled) => {
        let result;
        try {
          result = await bridge.call("plugins.setEnabled", { name, enabled }, { timeoutMs: 3e4 });
        } catch (error) {
          if (error.code === "UNKNOWN_METHOD" || /未知\s*RPC\s*方法|方法不存在|not found/i.test(error.message || "")) {
            throw new Error(
              "\u5F53\u524D\u6865\u63A5\u670D\u52A1\u4E0D\u652F\u6301\u63D2\u4EF6\u542F\u505C\uFF08plugins.setEnabled\uFF09\u3002\u8BF7\u786E\u8BA4\u662F\u4ECE webtodsh2 \u76EE\u5F55\u542F\u52A8\u7684\u6865\u63A5\u670D\u52A1\uFF0C\u5E76\u91CD\u542F\u5B83\u3002"
            );
          }
          throw error;
        }
        await runtime.refreshTools(true);
        runtime.emit();
        await ui?.pluginUi?.reload?.();
        return result;
      },
      getPluginTemplate: async () => (await bridge.call("plugins.template", {}, { timeoutMs: 1e4 })).code
    };
    ui = new UI({ host, store, actions });
    runtime = new Runtime({ host, store, bridge, ui });
    window.DSHWebtoHarness = { runtime, ui, store, host, bridge };
    ui.start();
    runtime.initialize();
  }
  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot, { once: true });
})();

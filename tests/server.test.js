import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from '../src/server/app.js';

let app;
let server;
let base;
let workspaceDir;

async function rpc(method, params = {}) {
  const response = await fetch(base + '/api/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-dsh-token': 'test-token' },
    body: JSON.stringify({ method, params }),
  });
  return { status: response.status, body: await response.json() };
}

async function invoke(name, args = {}) {
  return rpc('tools.invoke', { name, args });
}

before(async () => {
  workspaceDir = fs.mkdtempSync(path.join(process.cwd(), '.tmp-bridge-test-'));
  fs.mkdirSync(path.join(workspaceDir, 'plugins'), { recursive: true });
  fs.copyFileSync(
    path.join(process.cwd(), 'plugins', 'system-info.mjs'),
    path.join(workspaceDir, 'plugins', 'system-info.mjs'),
  );
  fs.writeFileSync(path.join(workspaceDir, 'hello.txt'), 'hello world\nsecond line\n', 'utf8');
  fs.mkdirSync(path.join(workspaceDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(workspaceDir, 'src', 'sample.js'), 'export const value = 42;\n', 'utf8');
  app = await createApp({
    token: 'test-token',
    initialWorkspace: workspaceDir,
    pluginDir: path.join(workspaceDir, 'plugins'),
    allowedOrigins: new Set(['https://chat.deepseek.com']),
  });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server?.close(resolve) || app.server.close(resolve));
  fs.rmSync(workspaceDir, { recursive: true, force: true });
});

test('health endpoint is public', async () => {
  const response = await fetch(base + '/api/health');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.data.version, '4.1.0');
});

test('rpc requires the bridge token', async () => {
  const response = await fetch(base + '/api/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'workspace.get', params: {} }),
  });
  assert.equal(response.status, 403);
  const body = await response.json();
  assert.equal(body.error.code, 'FORBIDDEN');
});

test('tools.list exposes builtin and plugin tools', async () => {
  const result = await rpc('tools.list');
  assert.equal(result.body.ok, true);
  const names = result.body.data.map((tool) => tool.name);
  assert.ok(names.includes('fs.read'));
  assert.ok(names.includes('shell.run'));
  assert.ok(names.includes('system-info.overview'));
});

test('bridge advertises the RPC features required by the current client', async () => {
  const result = await rpc('bridge.info');
  assert.equal(result.body.ok, true);
  assert.ok(result.body.data.features.includes('plugins.setEnabled'));
  assert.ok(result.body.data.features.includes('plugins.client'));
  assert.ok(result.body.data.features.includes('memory.read'));
  assert.ok(result.body.data.features.includes('memory.append'));
});

test('UI-only plugins are served to the page but not exposed to AI tools', async () => {
  const code = `export default {
    name: 'ui-demo',
    version: '1.0.0',
    client: "ctx.ui.mount('composer', { tag: 'button', text: 'Hi' });",
  };`;
  let result = await rpc('plugins.save', { name: 'ui-demo', code });
  assert.equal(result.body.ok, true);

  result = await rpc('plugins.client');
  assert.equal(result.body.ok, true);
  const uiPlugin = result.body.data.plugins.find((plugin) => plugin.name === 'ui-demo');
  assert.ok(uiPlugin);
  assert.match(uiPlugin.client, /ctx\.ui\.mount/);

  result = await invoke('plugins.list');
  assert.equal(result.body.ok, true);
  const aiPlugin = result.body.data.plugins.find((plugin) => plugin.name === 'ui-demo');
  assert.equal(aiPlugin.hasUi, true);
  assert.equal('client' in aiPlugin, false);

  await rpc('plugins.setEnabled', { name: 'ui-demo', enabled: false });
  result = await rpc('plugins.client');
  assert.equal(result.body.data.plugins.some((plugin) => plugin.name === 'ui-demo'), false);
  await rpc('plugins.setEnabled', { name: 'ui-demo', enabled: true });
  await rpc('plugins.remove', { name: 'ui-demo' });
});

test('AI tool results hide server paths and plugin storage details', async () => {
  let result = await invoke('workspace.info');
  assert.equal(result.body.ok, true);
  assert.equal(String(result.body.data).includes(workspaceDir), false);

  result = await invoke('shell.run', { command: 'node -e "console.log(process.cwd())"' });
  assert.equal(result.body.ok, true);
  assert.equal(String(result.body.data.output).includes(workspaceDir), false);
  assert.match(String(result.body.data.output), /<workspace>/);

  result = await invoke('plugins.list');
  assert.equal(result.body.ok, true);
  assert.equal(result.body.data.dir, undefined);
  assert.ok(result.body.data.plugins.every((plugin) => !('file' in plugin)));

  result = await invoke('plugins.help');
  assert.equal(result.body.ok, true);
  assert.equal(String(result.body.data).includes('plugins/'), false);

  result = await invoke('fs.write', { path: '.dsh/memory.md', content: 'x' });
  assert.equal(result.body.ok, false);
  assert.equal(String(result.body.error.message).includes('.dsh'), false);
});

test('file write, read, backup and restore round trip', async () => {
  const file = path.join(workspaceDir, 'notes.txt');
  let result = await invoke('fs.write', { path: 'notes.txt', content: 'first' });
  assert.equal(result.body.ok, true);
  assert.equal(fs.readFileSync(file, 'utf8'), 'first');
  result = await invoke('fs.write', { path: 'notes.txt', content: 'second' });
  assert.equal(result.body.ok, true);
  result = await invoke('fs.read', { path: 'notes.txt', raw: true });
  assert.equal(result.body.data, 'second');
  result = await invoke('fs.backups', { path: 'notes.txt' });
  assert.match(result.body.data, /notes\.txt/);
  result = await invoke('fs.backups', {});
  assert.match(result.body.data, /notes\.txt/);
  result = await invoke('fs.restore', { path: 'notes.txt' });
  assert.equal(result.body.ok, true);
  assert.equal(fs.readFileSync(file, 'utf8'), 'first');
});

test('file download endpoint streams workspace files only with the token', async () => {
  const response = await fetch(base + '/api/file?path=hello.txt', {
    headers: { 'x-dsh-token': 'test-token' },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/plain/);
  assert.equal(await response.text(), 'hello world\nsecond line\n');
  const denied = await fetch(base + '/api/file?path=hello.txt');
  assert.equal(denied.status, 403);
  const outside = await fetch(base + '/api/file?path=../outside.txt', {
    headers: { 'x-dsh-token': 'test-token' },
  });
  assert.equal(outside.status, 400);
});

test('path traversal and symlink escapes are rejected', async () => {
  let result = await invoke('fs.read', { path: '../outside.txt' });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.error.code, 'OUTSIDE_WORKSPACE');
  const link = path.join(workspaceDir, 'escape-link');
  try {
    fs.symlinkSync(os.tmpdir(), link, 'junction');
  } catch {
    return;
  }
  result = await invoke('fs.read', { path: 'escape-link/not-allowed.txt' });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.error.code, 'OUTSIDE_WORKSPACE');
});

test('grep and edit work', async () => {
  await invoke('fs.write', { path: 'src/edit-me.txt', content: 'alpha\nbeta\ngamma\n' });
  let result = await invoke('fs.grep', { pattern: 'beta', path: 'src' });
  assert.match(result.body.data, /edit-me\.txt:2/);
  result = await invoke('fs.edit', { path: 'src/edit-me.txt', oldText: 'beta', newText: 'BETA' });
  assert.equal(result.body.ok, true);
  result = await invoke('fs.read', { path: 'src/edit-me.txt', raw: true });
  assert.match(result.body.data, /BETA/);
});

test('shell.run executes commands in the workspace', async () => {
  const result = await invoke('shell.run', {
    command: process.platform === 'win32' ? 'echo bridge-ok' : 'printf bridge-ok',
  });
  assert.equal(result.body.ok, true);
  assert.match(result.body.data.output, /bridge-ok/);
  assert.equal(result.body.data.exitCode, 0);
});

test('plugin save validates, hot loads and unloads', async () => {
  const code = `export default {
  name: 'test-plugin',
  version: '1.0.0',
  description: 'test plugin',
  tools: [{
    name: 'echo',
    description: 'echo input',
    args: [{ name: 'value', type: 'string', required: true }],
    async execute({ value }, ctx) { return value + '@' + ctx.workspace; }
  }]
};
`;
  let result = await rpc('plugins.save', { name: 'test-plugin', code });
  assert.equal(result.body.ok, true, JSON.stringify(result.body));
  result = await invoke('test-plugin.echo', { value: 'ping' });
  assert.equal(result.body.ok, true);
  assert.match(result.body.data, /^ping@/);

  result = await invoke('plugins.save', {
    name: 'test-plugin',
    code: "export default { name: 'test-plugin', tools: [{ name: 'bad', execute() { throw new Error('boom'); } }] };",
  });
  assert.equal(result.body.ok, true);
  result = await invoke('test-plugin.bad');
  assert.equal(result.body.ok, false);
  assert.equal(result.body.error.code, 'TOOL_FAILED');

  result = await rpc('plugins.remove', { name: 'test-plugin' });
  assert.equal(result.body.ok, true);
  result = await invoke('test-plugin.bad');
  assert.equal(result.body.ok, false);
  assert.equal(result.body.error.code, 'UNKNOWN_TOOL');
});

test('bad plugin source is rejected and previous version stays active', async () => {
  const good = `export default { name: 'stable-plugin', tools: [{ name: 'version', execute: () => 'v1' }] };`;
  let result = await rpc('plugins.save', { name: 'stable-plugin', code: good });
  assert.equal(result.body.ok, true);
  result = await rpc('plugins.save', { name: 'stable-plugin', code: 'export default {' });
  assert.equal(result.body.ok, false);
  result = await invoke('stable-plugin.version');
  assert.equal(result.body.ok, true);
  assert.equal(result.body.data, 'v1');
  await rpc('plugins.remove', { name: 'stable-plugin' });
});

test('plugins can be disabled and capabilities are enforced', async () => {
  const code = `export default {
  name: 'cap-plugin',
  capabilities: [],
  tools: [{
    name: 'read-hello',
    async execute(_args, ctx) { return ctx.fs.readText('hello.txt'); }
  }]
};
`;
  let result = await rpc('plugins.save', { name: 'cap-plugin', code });
  assert.equal(result.body.ok, true, JSON.stringify(result.body));
  result = await invoke('cap-plugin.read-hello');
  assert.equal(result.body.ok, false);
  assert.match(result.body.error.message, /未声明 fs 能力/);

  const allowed = `export default {
  name: 'cap-plugin',
  capabilities: ['fs'],
  tools: [{
    name: 'read-hello',
    async execute(_args, ctx) { return ctx.fs.readText('hello.txt'); }
  }]
};
`;
  result = await rpc('plugins.save', { name: 'cap-plugin', code: allowed });
  assert.equal(result.body.ok, true);
  result = await invoke('cap-plugin.read-hello');
  assert.equal(result.body.ok, true);
  assert.match(result.body.data, /hello world/);

  result = await rpc('plugins.setEnabled', { name: 'cap-plugin', enabled: false });
  assert.equal(result.body.ok, true);
  const listed = result.body.data.plugins.find((plugin) => plugin.name === 'cap-plugin');
  assert.equal(listed.enabled, false);
  result = await invoke('cap-plugin.read-hello');
  assert.equal(result.body.ok, false);
  assert.equal(result.body.error.code, 'UNKNOWN_TOOL');

  result = await rpc('plugins.setEnabled', { name: 'cap-plugin', enabled: true });
  assert.equal(result.body.ok, true);
  result = await invoke('cap-plugin.read-hello');
  assert.equal(result.body.ok, true);
  await rpc('plugins.remove', { name: 'cap-plugin' });
});

test('project memory can be appended and read', async () => {
  let result = await invoke('memory.append', { text: '构建前先运行 npm test' });
  assert.equal(result.body.ok, true);
  result = await invoke('memory.read');
  assert.equal(result.body.ok, true);
  assert.match(result.body.data, /构建前先运行 npm test/);
  assert.equal(fs.existsSync(path.join(workspaceDir, '.dsh', 'memory.md')), true);
});

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const sha256 = (file) => createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');

test('release manifest matches the built client and standalone server', () => {
  const pkg = JSON.parse(read('package.json'));
  const manifest = JSON.parse(read('version.json'));
  const configVersion = /APP_VERSION\s*=\s*'([^']+)'/.exec(read('src/server/config.js'))?.[1];
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.client.version, pkg.version);
  assert.equal(manifest.server.version, configVersion);
  assert.equal(manifest.client.file, 'deepseek-webtoharness.user.js');
  assert.equal(manifest.server.file, 'server.js');
  assert.equal(manifest.client.sha256, sha256(manifest.client.file));
  assert.equal(manifest.server.sha256, sha256(manifest.server.file));
  assert.equal(manifest.client.size, fs.statSync(path.join(root, manifest.client.file)).size);
  assert.equal(manifest.server.size, fs.statSync(path.join(root, manifest.server.file)).size);
  assert.match(manifest.client.url, /\/deepseek-webtoharness\.user\.js$/);
  assert.match(manifest.server.url, /\/server\.js$/);
});

test('bootstrap script is syntactically valid and points at the release files', () => {
  const bootstrap = read('deepseek-webtoharness-bootstrap.user.js');
  assert.doesNotThrow(() => new Function(bootstrap));
  assert.match(bootstrap, /@version\s+1\.1\.0/);
  assert.match(bootstrap, /@updateURL\s+https:\/\/raw\.githubusercontent\.com\/HanabiraMF\/deepseek-webtoharness\/main\/deepseek-webtoharness-bootstrap\.user\.js/);
  assert.match(bootstrap, /deepseek-webtoharness\.user\.js/);
  assert.match(bootstrap, /GM_download/);
});

test('server.js is a standalone bundle', () => {
  const server = read('server.js');
  assert.doesNotMatch(server, /from\s+['"]\.\/src\//);
  assert.match(server, /createApp/);
});

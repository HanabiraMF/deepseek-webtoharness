import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const clientName = 'deepseek-webtoharness.user.js';
const serverName = 'server.js';
const repository = 'HanabiraMF/deepseek-webtoharness';
const branch = 'main';
const rawBase = `https://raw.githubusercontent.com/${repository}/${branch}`;

const configSource = await readFile(path.join(root, 'src', 'server', 'config.js'), 'utf8');
const configVersion = /APP_VERSION\s*=\s*'([^']+)'/.exec(configSource)?.[1];
if (configVersion !== pkg.version) {
  throw new Error(
    `APP_VERSION (${configVersion || 'missing'}) must match package.json version (${pkg.version})`,
  );
}

const header = `// ==UserScript==
// @name         DeepSeek WebtoHarness
// @namespace    https://github.com/${repository}
// @version      ${pkg.version}
// @description  Local tools for DeepSeek Web, rendered with the page's own UI primitives.
// @match        https://chat.deepseek.com/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
`;

await mkdir(path.join(root, 'dist'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'src', 'client', 'index.js')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome110', 'edge110', 'firefox110', 'safari16'],
  legalComments: 'none',
  sourcemap: false,
  minify: false,
  loader: { '.css': 'text' },
  banner: { js: header },
  outfile: path.join(root, 'dist', clientName),
  logLevel: 'info',
});
await copyFile(path.join(root, 'dist', clientName), path.join(root, clientName));

await build({
  entryPoints: [path.join(root, 'src', 'server', 'main.js')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: ['node20'],
  legalComments: 'none',
  sourcemap: false,
  minify: false,
  banner: { js: '// DeepSeek WebtoHarness standalone server. Built from src/server/main.js.' },
  outfile: path.join(root, 'dist', serverName),
  logLevel: 'info',
});
await copyFile(path.join(root, 'dist', serverName), path.join(root, serverName));

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
const clientBuffer = await readFile(path.join(root, clientName));
const serverBuffer = await readFile(path.join(root, serverName));
const manifest = {
  version: pkg.version,
  repository: `https://github.com/${repository}`,
  client: {
    version: pkg.version,
    file: clientName,
    url: `${rawBase}/${clientName}`,
    sha256: sha256(clientBuffer),
    size: clientBuffer.length,
  },
  server: {
    version: pkg.version,
    file: serverName,
    url: `${rawBase}/${serverName}`,
    sha256: sha256(serverBuffer),
    size: serverBuffer.length,
    archive: `https://github.com/${repository}/archive/refs/heads/${branch}.zip`,
  },
};
await writeFile(path.join(root, 'version.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

for (const stale of ['用户端脚本.js', path.join('dist', '用户端脚本.js')]) {
  await rm(path.join(root, stale), { force: true });
}

console.log(`built ${clientName}`);
console.log(`built ${serverName}`);
console.log('built version.json');

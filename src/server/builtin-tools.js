import { createFsTools } from './fs-tools.js';
import { createNetTools } from './net-tools.js';
import { toolError } from './errors.js';

const arg = (name, type, required, description) => ({ name, type, required: !!required, description });

function fsTool(name, risk, title, description, args, handler) {
  return {
    name: `fs.${name}`,
    title,
    description,
    args,
    risk,
    source: 'builtin',
    execute: (input) => handler(input),
  };
}

export function registerBuiltins(registry, { workspace, backups, exec, net }) {
  const fsTools = createFsTools({ workspace, backups });

  const definitions = [
    fsTool('list', 'read', '列出目录', '列出目录或（设置 tree=true）查看目录树。', [
      arg('path', 'string', false, '相对工作区的路径，默认 "."'),
      arg('tree', 'boolean', false, '是否返回目录树'),
      arg('depth', 'number', false, '目录树深度，默认 3'),
    ], fsTools.list),
    fsTool('read', 'read', '读取文件', '读取文本文件；默认按行返回带行号的内容。', [
      arg('path', 'string', true, '文件路径'),
      arg('start', 'number', false, '起始行，默认 1'),
      arg('lines', 'number', false, '读取行数，默认 200'),
      arg('raw', 'boolean', false, '为 true 时只返回原始文本'),
    ], fsTools.read),
    fsTool('write', 'write', '写入文件', '覆盖写入文本文件；已存在文件会自动备份。', [
      arg('path', 'string', true, '文件路径'),
      arg('content', 'string', true, '完整文件内容'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.write),
    fsTool('append', 'write', '追加文件', '向文件末尾追加文本；已存在文件会自动备份。', [
      arg('path', 'string', true, '文件路径'),
      arg('content', 'string', true, '追加内容'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.append),
    fsTool('mkdir', 'write', '创建目录', '递归创建目录。', [
      arg('path', 'string', true, '目录路径'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.mkdir),
    fsTool('remove', 'write', '删除路径', '删除文件或目录（目录会递归删除）。', [
      arg('path', 'string', true, '待删除路径'),
      arg('force', 'boolean', false, '允许删除系统敏感目录'),
    ], fsTools.remove),
    fsTool('move', 'write', '移动/重命名', '移动文件或目录；目标已存在时拒绝。', [
      arg('from', 'string', true, '源路径'),
      arg('to', 'string', true, '目标路径'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.move),
    fsTool('copy', 'write', '复制路径', '复制文件或目录；目标已存在时拒绝。', [
      arg('from', 'string', true, '源路径'),
      arg('to', 'string', true, '目标路径'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.copy),
    fsTool('edit', 'write', '精确替换', '要求 oldText 在文件中唯一出现，然后替换为 newText。', [
      arg('path', 'string', true, '文件路径'),
      arg('oldText', 'string', true, '仅出现一次的旧文本'),
      arg('newText', 'string', true, '新文本'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.edit),
    fsTool('replace', 'write', '批量替换', '在一批文本文件中替换字面量字符串。', [
      arg('path', 'string', false, '搜索根路径，默认 "."'),
      arg('find', 'string', true, '待替换的字面量'),
      arg('replacement', 'string', false, '替换文本，默认空字符串'),
      arg('include', 'string', false, '可选 glob 过滤器，例如 "**/*.js"'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.replace),
    fsTool('grep', 'read', '内容检索', '按正则或字面量检索文件内容并返回 路径:行号:内容。', [
      arg('pattern', 'string', true, '检索表达式'),
      arg('path', 'string', false, '检索根路径，默认 "."'),
      arg('regex', 'boolean', false, '是否按正则解析，默认 true'),
      arg('ignoreCase', 'boolean', false, '是否忽略大小写'),
      arg('limit', 'number', false, '最大结果数'),
      arg('include', 'string', false, '可选 glob 过滤器'),
    ], fsTools.grep),
    fsTool('glob', 'read', '文件名匹配', '按 glob 模式查找工作区内的文件。', [
      arg('pattern', 'string', true, '例如 "src/**/*.js"'),
      arg('limit', 'number', false, '最大结果数'),
    ], fsTools.glob),
    fsTool('stat', 'read', '路径信息', '查看路径的类型、大小和修改时间。', [
      arg('path', 'string', true, '路径'),
    ], fsTools.stat),
    fsTool('tree', 'read', '目录树', '查看目录树，最多 8 层。', [
      arg('path', 'string', false, '目录，默认 "."'),
      arg('depth', 'number', false, '深度，默认 4'),
    ], fsTools.tree),
    fsTool('search', 'read', '名称与内容搜索', '按文件名和文本内容做不区分大小写的快速搜索。', [
      arg('query', 'string', true, '搜索词'),
      arg('path', 'string', false, '搜索根路径，默认 "."'),
      arg('limit', 'number', false, '最大结果数'),
    ], fsTools.search),
    fsTool('batch', 'write', '批量文件操作', '顺序执行一组文件操作；遇到失败立即停止并返回已完成项。', [
      arg('actions', 'array', true, '数组，每项形如 {"op":"write","args":{...}}'),
    ], fsTools.batch),
    fsTool('diff', 'read', '文本差异', '对两个文本文件生成行级差异，过大时截断。', [
      arg('pathA', 'string', true, '旧文件路径'),
      arg('pathB', 'string', true, '新文件路径'),
    ], fsTools.diff),
    fsTool('hash', 'read', '文件哈希', '计算文件哈希，默认 sha256。', [
      arg('path', 'string', true, '文件路径'),
      arg('algorithm', 'string', false, '哈希算法，默认 sha256'),
    ], fsTools.hash),
    fsTool('backups', 'read', '列出备份', '列出某个路径或工作区下的自动备份。', [
      arg('path', 'string', false, '路径，默认工作区根目录'),
      arg('limit', 'number', false, '最大条数'),
    ], fsTools.backups),
    fsTool('restore', 'write', '恢复备份', '用最近一次备份覆盖指定文件。', [
      arg('path', 'string', true, '文件路径'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ], fsTools.restore),
    fsTool('audit', 'read', '审计日志', '查看最近的操作审计记录。', [
      arg('limit', 'number', false, '最大条数'),
    ], fsTools.audit),
  ];

  registry.registerMany(definitions);

  registry.register({
    name: 'workspace.info',
    title: '工作区信息',
    description: '返回当前平台、Node 版本和工作区是否就绪。',
    args: [],
    risk: 'read',
    source: 'builtin',
    execute: () =>
      [
        '工作区: 已就绪（使用相对路径）',
        `平台: ${process.platform} ${process.arch}`,
        `Node: ${process.version}`,
      ].join('\n'),
  });

  registry.register({
    name: 'shell.run',
    title: '执行命令',
    description: '执行 shell/cmd 命令并返回合并输出；超时后进程继续在后台运行并返回 PID。',
    args: [
      arg('command', 'string', true, '要执行的命令'),
      arg('cwd', 'string', false, '工作区内的工作目录，默认工作区根目录'),
      arg('timeout', 'number', false, '毫秒，默认 30000'),
    ],
    risk: 'exec',
    source: 'builtin',
    execute: (input) => exec.run(input),
  });

  registry.register({
    name: 'shell.kill',
    title: '终止进程',
    description: '按 PID 终止进程（Windows 会同时终止子进程）。',
    args: [arg('pid', 'number', true, '进程 PID')],
    risk: 'exec',
    source: 'builtin',
    execute: (input) => exec.kill(input),
  });

  registry.register({
    name: 'net.fetch',
    title: '网络请求',
    description: '请求 http/https 地址；文本直接返回，二进制可加 saveTo 保存到工作区。',
    args: [
      arg('url', 'string', true, 'http/https 地址'),
      arg('method', 'string', false, 'HTTP 方法，默认 GET'),
      arg('headers', 'object', false, '请求头对象'),
      arg('body', 'string', false, '请求体'),
      arg('saveTo', 'string', false, '把响应保存到工作区路径'),
      arg('timeout', 'number', false, '毫秒'),
      arg('force', 'boolean', false, '允许写入系统敏感目录'),
    ],
    risk: 'network',
    source: 'builtin',
    execute: (input) => net.fetch(input),
  });

  return { fsTools };
}

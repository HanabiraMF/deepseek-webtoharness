import os from 'node:os';

export default {
  name: 'system-info',
  version: '1.0.0',
  description: '读取当前主机和运行环境的基础信息。',
  tools: [
    {
      name: 'overview',
      description: '返回操作系统、CPU 架构、主机名和 Node 版本。',
      args: [],
      async execute(_args, ctx) {
        return {
          platform: process.platform,
          arch: process.arch,
          node: process.version,
          hostname: os.hostname(),
        };
      },
    },
    {
      name: 'env',
      description: '读取一个环境变量的值。',
      args: [{ name: 'key', type: 'string', required: true, description: '环境变量名' }],
      async execute({ key }) {
        return process.env[key] ?? '';
      },
    },
  ],
};

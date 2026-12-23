import { createApp } from './app.js';
import { readConfig } from './config.js';

const config = readConfig();
const app = await createApp(config);

app.server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`端口 ${config.port} 已被占用。可以设置 DSH_BRIDGE_PORT 后重试，例如:`);
    console.error('  set DSH_BRIDGE_PORT=40000 && start.bat');
  } else {
    console.error('服务启动失败:', error.message);
  }
  process.exitCode = 1;
});

app.server.listen(config.port, config.host, () => {
  console.log('');
  console.log('  DeepSeek WebtoHarness 本地桥接');
  console.log('  ----------------------------------------');
  console.log(`  地址 : http://${config.host}:${config.port}`);
  console.log(`  工作区: ${app.workspace.root}`);
  console.log(`  插件  : ${config.pluginDir}`);
  console.log('');
  console.log('  请把下面的 Key 填入网页端输入区的 Key 按钮:');
  console.log(`  ${config.token}`);
  console.log('');
  console.log('  关闭本窗口或按 Ctrl+C 停止服务。');
});

process.on('SIGINT', () => {
  app.server.close(() => process.exit(0));
});
process.on('SIGTERM', () => {
  app.server.close(() => process.exit(0));
});

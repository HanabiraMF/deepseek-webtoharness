# DeepSeek 本地互联（WebtoHarness 4.1.1）

把 DeepSeek 网页端变成可操作本地工作区的智能体，同时尽量融入原生页面视觉。输入区保留原生开关、发送按钮和更多菜单；工具结果、状态条和独立设置页使用宿主主题变量。

界面入口叫“本地互联”：输入区有“本地互联”开关、Key 按钮和“更多”菜单。选项页和插件页独立打开，日志放在状态条下面，不再把设置塞进 DeepSeek 原生系统设置。

![浅色选项页](docs/options-light.png)
![深色选项页](docs/options-dark.png)

## 特性

- **引导脚本与自动更新**：`deepseek-webtoharness-bootstrap.user.js` 动态加载并缓存 `deepseek-webtoharness.user.js`，每次整页加载检查 GitHub 上的版本清单；客户端有新版本时更新缓存并提示刷新，本地服务端版本落后时提示下载新的单文件 `server.js`。
- **用原发送按钮开始和插话**：启用“本地互联”后，在原输入框写任务，点击原发送按钮或按 Enter，任务以结构化提示发出。运行忙碌时再次用原发送按钮提交，会进入插话队列，不会打断正在生成的回答。
- **状态提示条**：输入区上方显示当前阶段；冷却时显示倒计时、进度条和“剩余 N 秒”，等待确认、准备回传、暂停等状态也会直接说明。暂停/继续、断开在状态条右侧，日志固定显示在状态条内部下方。
- **自定义工具结果卡片**：工具结果回传、任务提示和续行提示默认折叠；展开后使用我们自己的带边框卡片和滚动正文，而不是直接显示原生用户消息。
- **收拢的菜单**：发送按钮左侧的“更多”菜单提供启用/关闭、恢复上次任务、选择工作区、选项和插件；暂停/断开在状态条上，Key 在输入区单独按钮里。
- **压缩上下文并转移**：菜单按钮左侧的压缩按钮会请当前对话生成状态摘要，自动开启新对话并发送摘要；压缩前如果本地互联已启用，转移后会恢复启用。摘要发送前会按当前工作区做路径脱敏。
- **独立选项页和插件页**：选项页有“连接 / 运行 / 更新”普通标签页，使用普通开关和圆角方形分段控件；插件单独一页。系统设置不再注入“本地互联”。
- **全局连接**：桥接地址、默认工作区、权限策略、预算和插件配置是全局设置；Key 从输入区 Key 按钮弹出输入，对话、插件管理、日志、附件和工具调用共用同一份 Key。Key 不写入任务文件，也不传给插件上下文。
- **任务持久化与恢复**：任务目标、已处理回合、插话队列、计划、预算计数和当前工具批次保存在浏览器本地。刷新或重新打开同一对话后，可从菜单手动“恢复上次任务”。
- **工具执行日志**：每个工具调用记录 `pending → started → success/error/cancelled`。恢复时，已完成的保留结果；未开始的可以继续；已经 `started` 但没有结果的标记为“状态未知”，不会自动重试，避免重复副作用。
- **权限和预算**：权限分为“只读 / 确认执行 / 完全权限”三段互斥选择；只读阻止写入、命令和网络，确认模式在高风险操作前询问，完全权限跳过确认。命令支持允许/拒绝前缀，预算支持最大工具调用次数和最长运行分钟数。
- **任务计划**：内置本地工具 `task.plan`，助手会为多步任务维护步骤清单，进度显示在状态条下方日志区的顶部。
- **项目记忆**：服务端提供 `memory.read` / `memory.append`，初始提示会注入项目记忆，适合保存长期约定，不用于记录流水账。AI 只通过这两个语义工具读写记忆。
- **统一工具注册表**：文件、命令、网络和插件工具共用同一份清单、执行策略和消息卡片。插件可以声明 `capabilities` 来限制可用的 `ctx` 能力，并在插件页启用/停用。
- **强化的输出解析**：只解析正式回答，排除思考区；支持 JSON 代码块、一次多个调用、数组/`calls` 包装、插件自定义参数，以及旧式 `<toolcall>` XML 与 CDATA。格式错误、未知工具和缺参数会作为可读结果回传给模型。
- **DSML 格式兜底**：模型偶尔会漏出 `<｜DSML｜ calls>` 等原生工具标记。客户端会识别并转换成正常工具调用，执行后隐藏这些标记；每轮回传都会强调“只在正式回答的 tool JSON 代码块中调用、不要在思考中调用、不要输出 DSML/XML”，提示中也明确写着“不要输出 DSML、XML 或原生工具标记，应该只输出 tool JSON 代码块”。
- **展示工具**：`ui.show_image` 在聊天内展示工作区图片，`ui.open_url` / `ui.open_file` 打开网页或文件；这些只影响用户界面，不会把图像内容提供给 AI。要让 AI 看到图片，只能使用 `chat.attach`。
- **AI 视角的安全边界**：提示词、工具描述和 AI 工具输出不暴露服务端根目录、插件存储和记忆存储位置；服务端工具结果会对这些路径脱敏。AI 只通过 `plugins.*`、`memory.*` 等有限工具操作插件和记忆。
- **插件界面接口**：插件可选的 `client` 字段运行在沙箱 iframe 中，通过 `ctx.ui.mount` 把元素挂到输入区、开关栏、菜单、状态条、浮层或选项/插件页底部，并通过 `ctx.events.on` 监听状态、路由和日志；外层 DOM 不可直接访问。
- **本地桥接安全**：只绑定 `127.0.0.1`、需要 Key、限制 Origin、工作区越界与符号链接逃逸保护、敏感目录写保护、自动备份和审计日志。

## 快速开始

### 1. 启动本地桥接

需要 Node.js 20 或更高版本。双击 `start.bat`，或在项目目录执行：

```powershell
node server.js
```

启动后会打印地址、工作区、Key。保持窗口运行。

根目录的 `server.js` 是构建生成的单文件服务端入口，不需要 `src/` 也能单独运行；更新服务端时替换它并重启桥接即可。

可用环境变量：

| 变量 | 说明 |
| --- | --- |
| `DSH_BRIDGE_PORT` | 端口，默认 `39999` |
| `DSH_BRIDGE_TOKEN` | 固定 Key；不设置则每次随机生成 |
| `DSH_WORKSPACE` | 初始工作区，默认当前目录 |
| `DSH_PLUGIN_DIR` | 插件目录，默认 `<工作区>/plugins` |
| `DSH_ALLOWED_ORIGINS` | 逗号分隔的允许来源，默认包含 `https://chat.deepseek.com` |

### 2. 安装引导脚本（推荐）

在 Tampermonkey 中新建脚本，粘贴根目录的 [deepseek-webtoharness-bootstrap.user.js](deepseek-webtoharness-bootstrap.user.js) 全部内容并保存。打开 `https://chat.deepseek.com/` 后刷新。

引导脚本会：

1. 从仓库的 `version.json` 读取客户端和服务端版本。
2. 动态加载 `deepseek-webtoharness.user.js`，并把脚本正文缓存到 Tampermonkey 存储；之后优先从缓存启动。
3. 每次整页加载检查客户端版本和 SHA-256；发现更新时先写入缓存，再提示刷新页面。
4. 读取本地桥接的 `/api/health` 版本；如果本地 `server.js` 落后于仓库版本，就提示下载新的单文件 `server.js`。下载会直接弹出保存位置选择框。

首次加载需要访问 `raw.githubusercontent.com`；成功缓存后，后续离线也能从缓存启动。引导脚本自身也配置了 `@updateURL`，支持 Tampermonkey 检查引导脚本更新。

版本清单分别记录客户端和服务端版本。这次发布客户端为 `4.1.1`，服务端仍为 `4.1.0`，因此只会更新用户端脚本，不会重复提示下载 `server.js`。

也可以直接安装 [deepseek-webtoharness.user.js](deepseek-webtoharness.user.js)（不经过引导脚本）；直接安装时没有缓存和自动更新检查。

引导脚本和直接版不要同时启用：直接版会先占用启动标记，引导脚本检测到后只能跳过自身加载和更新检查。请在 Tampermonkey 中只保留其中一个。

“稍后”只会关闭当前自动提醒，不会移除更新检查。之后可以在“更多 → 选项 → 更新”里重新检查、缓存用户端脚本或下载 `server.js`。

### 3. 配置 Key 和选项

1. 点击输入区动作行的 Key 图标，填写启动窗口打印的 Key，点击“测试连接”。
2. 点击发送按钮左侧“更多” → “选项”，在“连接”页填写桥接地址。
3. 在“默认工作区”选择目录。
4. 关闭选项页。Key 是全局设置，插件、日志、附件和工具调用共用这份配置。

### 4. 开始任务

1. 点击输入区的“本地互联”开关，进入待命状态。
2. 在原输入框写下任务目标。
3. 点击原发送按钮或按 Enter。任务提示通过原输入链路发送，随后助手开始调用本地工具。

运行中：

- 再点原发送按钮或按 Enter，输入内容会进入插话队列，随下一次工具结果或空闲时发送。
- 状态条右侧可以暂停/继续和断开；日志固定在状态条内部下方，高度固定，内容超出时在内部滚动。
- 点击发送按钮左侧的“更多”按钮，可以启用/关闭本地互联、恢复上次任务、切换工作区，或打开“选项”“插件”。
- “断开”会清空当前任务；刷新页面或意外切换对话会保留断点，回到原对话后可手动恢复。
- 如果 DeepSeek 弹出真人验证，任务会保留，完成验证后继续；工具不会绕过验证。

### 5. 压缩上下文并转移

1. 当前不要运行本地任务（运行中会拒绝压缩）。
2. 点击“更多”菜单按钮左侧的压缩按钮。
3. 它会先在当前对话中请 AI 输出状态摘要，然后点击“开启新对话”，把摘要作为第一条消息发到新对话。
4. 压缩前如果本地互联处于启用状态，转移完成后会重新启用；否则保持关闭。

压缩请求会要求只输出摘要、不调用工具。摘要中的当前工作区路径、插件路径和记忆路径会被替换为占位符，不把服务端文件位置带进新对话。

## 选项、插件和日志

### 选项

“更多” → “选项”打开独立页面，使用普通标签页，不再嵌入原生系统设置。

- **连接**：桥接地址、默认工作区、最近使用和测试连接。Key 输入在输入区的 Key 按钮弹层中，选项页只显示 Key 是否已配置。
- **运行**：权限模式为“只读 / 确认执行 / 完全权限”圆角方形三段选择，互斥生效；其余布尔项使用普通开关。
  - **只读**：阻止写入、命令执行和网络请求。
  - **确认执行**：高风险操作执行前询问。
  - **完全权限**：跳过写操作、命令和网络请求确认。
  - **防封控冷却**：连续调用达到阈值后暂停一段时间再继续。
  - **任务预算**：最多工具调用次数和最长运行分钟数；`0` 表示不限制。
  - **命令策略**：只对 `shell.run` 生效；命中拒绝前缀直接拦截，命中允许前缀跳过确认。拒绝优先。
- **更新**：显示当前/已缓存/最新用户端脚本版本，以及本地/最新服务端版本；可以手动检查更新、缓存新的用户端脚本、刷新页面或下载 `server.js`。自动提醒被“稍后”关闭后，仍可在这里重新进入。

### 插件

- “更多” → “插件”打开独立页面，不在选项页里。
- 插件页里启用、停用、新建、删除和热加载插件；启用/停用使用普通开关。
- 插件状态保存在工作区的 `.dsh/plugins.json`。
- 声明了 `capabilities` 的插件只能使用对应的 `ctx.fs` / `ctx.exec` / `ctx.fetch`；未声明的插件默认保留全部能力，兼容旧插件。
- **`capabilities` 不是安全沙箱**。插件仍是受信任的本地 Node.js 代码，请只安装你信任的插件。
- 内置 `plugins.help` 会返回当前服务端生成的最小模板；AI 只看到插件名、能力、工具和错误摘要，不看到存储路径。

### 日志

日志固定显示在状态条内部下方，高度固定，不随日志数量自动增长；内容超出时在内部滚动。日志区顶部是任务计划和工具调用次数，日志支持复制；任务状态和断点不在这里修改，只展示事实。状态条在待命、运行、暂停时显示。

## 输出协议

助手在最终回答中用 `tool` 代码块输出 JSON：

````markdown
```tool
{"tool":"fs.read","args":{"path":"README.md"}}
```
````

一次可以写多个互不依赖的调用：

````markdown
```tool
[
  {"tool":"fs.list","args":{"path":"src"}},
  {"tool":"fs.grep","args":{"pattern":"TODO","path":"src"}}
]
```
````

解析器还接受 `{"calls":[...]}` 包装，并兼容旧式：

````markdown
```tool
<toolcall><op>fs.read</op><path>README.md</path></toolcall>
```
````

普通 JSON 代码块不会被当作工具调用；必须带 `tool` 标记、位于 tool 代码块中，或明确带有 `tool` / `calls` 字段。思考区中的内容不会被执行。

AI 每轮工具结果都会收到一条格式提醒，强调只在正式回答的 tool JSON 代码块中调用、不要在思考中调用。需要用户决策时使用 `ui.ask`；如果问题/选项涉及停止或结束操作，不要在提问中附带执行总结，先确认用户意图，再单独决定是否发送总结。图片内容只能通过 `chat.attach` 让 AI 看到；`ui.show_image`、`ui.open_file` 和 `fs.read` 都不会提供视觉内容。

## 插件

在 `plugins/` 中放置 `.mjs` 文件，默认导出一个对象：

```js
export default {
  name: 'demo',
  version: '1.0.0',
  description: '一个最小插件',
  capabilities: ['fs'],
  tools: [
    {
      name: 'hello',
      description: '向某人问好',
      args: [
        { name: 'who', type: 'string', required: false, description: '称呼' },
      ],
      async execute({ who = 'world' }, ctx) {
        return 'hello ' + who;
      },
    },
  ],
};
```

插件中的 `hello` 会以 `demo.hello` 注册。它和内置工具一样自动出现在工具清单、消息卡片和执行确认里。

`capabilities` 可包含 `fs`、`exec`、`net`。不声明时默认全部可用；声明后 `ctx` 上未授权的能力会抛出错误。

`execute(args, ctx)` 可用的上下文：

- `ctx.workspace`：工作区根路径。
- `ctx.fs.resolve / readText / readBytes / writeText / writeBytes / exists / stat / list / mkdir / remove`：带工作区边界保护的便捷文件接口。
- `ctx.exec(command, options)`：返回命令结果对象。
- `ctx.fetch(options)`：网络请求。
- `ctx.log(...)`：写入服务端日志。
- `ctx.metadata`：插件名称、版本和描述。

插件会在保存后热加载；可以在“更多 → 插件”里管理，也可以让助手调用 `plugins.save` 自举。

### 插件界面（client）

插件可以额外导出一个浏览器端字符串 `client`，用来向页面添加界面并监听状态。只写界面、不提供服务端工具的插件也是合法的：

```js
export default {
  name: 'demo-ui',
  version: '1.0.0',
  client: `
    const status = ctx.ui.mount('status', {
      tag: 'button',
      attrs: { class: 'dsh-plugin-button' },
      text: '本地互联',
      on: {
        click() {
          ctx.ui.toast('来自插件');
        },
      },
    });

    ctx.events.on('state', (state) => {
      status.update({
        tag: 'button',
        attrs: { class: 'dsh-plugin-button' },
        text: state.armed ? '本地互联：开' : '本地互联：关',
        on: {
          click() {
            ctx.ui.toast('来自插件');
          },
        },
      });
    });
  `,
};
```

`client` 直接作为函数体在一个没有同源权限的沙箱 iframe 中执行，直接使用 `ctx`，不要写 `export`/`import` 或顶层 DOM 操作。它只能通过下面的接口操作宿主页面，不能直接访问外层 `document`：

- 槽位：`composer`（输入区动作栏）、`chip`（模式开关旁）、`menu`（本地互联菜单）、`status`（状态条右侧）、`overlay`（固定浮层）、`options`（选项页底部）、`plugins`（插件页底部）。
- `ctx.ui.mount(slot, spec)`：返回 `{ id, update(spec), remove() }`；也可以用 `ctx.ui.update(id, spec)` 和 `ctx.ui.remove(id)`。
- `spec` 支持 `tag`、`text`、`children`、`attrs`、`style`、`on`。`on` 的键可以是 `click`、`input`、`change`、`keydown`、`focus`、`blur`、`submit` 等事件，值必须是函数。
- `ctx.events.on('state', fn)`：得到 `{ running, armed, paused, phase, plan, planNote, toolCount, usage, workspace, connection, route, compressing }` 状态快照。
- `ctx.events.on('route', fn)`：路由变化；`ctx.events.on('log', fn)`：运行日志增量。
- `ctx.ui.toast(text, type)`：在宿主页面弹出提示。

宿主会校验标签、属性、URL 和样式白名单，只创建有限的元素，不执行 `innerHTML`。可用属性包括 `class`、`title`、`value`、`placeholder`、`disabled`、`href`、`src`、`type`、`role`、`aria-*`、`data-*` 等；不允许 `on*` 行内属性。样式只允许常见布局和视觉属性，并拒绝 `url()`、`expression()`、`javascript:` 等值。`img` 的 `src` 仅允许 `data:image/`，外部地址只能作为需要用户点击的 `href`。

插件界面只对已启用插件生效；在插件页启停、保存或重载后会自动刷新。直接 RPC `plugins.client` 只返回启用插件的 `client` 源码，AI 工具列表只看到 `hasUi` 摘要，不返回源码。

更完整的接口约定也可以让助手调用 `plugins.help` 查看。

## 本地桥接 API

客户端只使用两个 HTTP 入口：

- `POST /api/rpc`，请求头 `x-dsh-token`，请求体 `{ "method": "...", "params": {...} }`。
- `GET /api/file?path=...`，同样需要 `x-dsh-token`，用于把工作区文件交给原输入框的附件控件。

主要 RPC 方法：`bridge.info`、`workspace.get`、`workspace.set`、`workspace.pick`、`tools.list`、`tools.invoke`、`plugins.list`、`plugins.client`、`plugins.save`、`plugins.remove`、`plugins.reload`、`plugins.setEnabled`、`plugins.template`、`memory.read`、`memory.append`。

## 目录结构

```text
server.js                 构建生成的单文件服务端入口
src/server/               HTTP 路由、工作区、文件、命令、网络、插件和注册表
src/server/main.js        服务端开发入口（被构建进 server.js）
src/client/               用户脚本源码、样式、页面适配、运行时和界面
scripts/build.mjs         构建用户端脚本、单文件服务端和 version.json
plugins/                  插件示例
tests/                    服务端和解析器测试
docs/                     界面截图
legacy/                   旧版文件归档，不参与运行
deepseek-webtoharness.user.js            构建生成的用户端脚本
deepseek-webtoharness-bootstrap.user.js  引导脚本（动态加载、缓存和更新检查）
version.json              客户端/服务端版本、下载地址和哈希清单
```

## 开发

```powershell
npm install
npm run build
npm test
```

`npm run build` 会完成三件事：

- 从 `src/client/index.js` 生成 `dist/deepseek-webtoharness.user.js`，并复制到根目录同名文件。
- 从 `src/server/main.js` 生成可独立运行的单文件 `dist/server.js`，并复制到根目录 `server.js`。
- 生成 `version.json`，包含客户端/服务端版本、下载地址、文件大小和 SHA-256。

服务端运行时不需要任何 npm 依赖。

## 安全说明

- 本地桥接只监听 `127.0.0.1`，不接受远程连接。
- 除健康检查外，RPC 和文件读取都需要 Key。
- 页面来源必须在允许列表中；目录选择框要求从已授权网页发起。
- 文件工具只能访问当前工作区；符号链接逃逸会被拒绝。
- Windows 系统目录和常见敏感位置写入要求显式 `force`；`.dsh` 元数据目录受保护。
- 写文件和执行命令默认弹出确认；命令允许/拒绝前缀、只读模式和预算在此基础上生效。
- 插件 `capabilities` 用于减少误用和明确依赖，不构成隔离沙箱。
- 插件的 `client` 界面代码运行在没有同源权限的沙箱 iframe 中，带 CSP 限制；它只能通过验证过的 `ctx` 接口添加有限的元素和监听事件，不能直接读外层 DOM。服务端插件代码本身仍是受信任的本地 Node.js 代码。
- 引导脚本只从固定 GitHub 仓库读取版本清单和客户端脚本，并缓存到 Tampermonkey 存储；服务端更新检查只访问本机 `/api/health`。
- AI 可见的提示、工具描述和工具结果不暴露服务端根目录、插件存储和记忆存储路径；桥接会在 AI 工具结果中脱敏这些路径。人类 UI 仍可看到真实路径。
- AI 操作插件和记忆时只使用 `plugins.*`、`memory.*` 等有限工具；提示要求它不要寻找或修改服务端存储文件。文件工具仍可访问当前工作区，这不是独立的强隔离沙箱。
- Key、工作区路径、设置和当前任务断点保存在浏览器 localStorage；不要将本地端口暴露到公网。

## 已知边界

- 页面结构变化时，控件定位失败会在日志中显示，不会静默执行。
- 原输入框是单线程的：自动化发送会等待输入框空闲；发送结果时会尽量保留用户草稿。
- DeepSeek 的真人验证不会被绕过；检测到验证时任务保留，需要用户手动完成。
- 恢复任务时，“执行中”但未写入结果的工具调用会标为状态未知，不会自动重放。
- 状态条只在待命、运行、暂停时显示；日志区固定显示在状态条内部下方，高度固定不自动增长。空闲时隐藏状态条。
- 压缩上下文依赖当前页面存在“开启新对话”按钮和可用的原输入框；页面结构变化时会提示失败，不会强行清空当前对话。
- 引导脚本首次加载和更新检查需要访问 GitHub；离线时使用上次缓存，首次离线无法加载。直接安装 `deepseek-webtoharness.user.js` 时没有缓存和自动更新。
- 服务端更新提示需要桥接正在运行，并能从本地 `/api/health` 读到版本；桥接未运行时不会提示下载。
- 旧版 `legacy/` 仅作归档，不会被新脚本或服务端加载。

## 后续计划（对照 DSH）

这轮先完成界面收拢、权限模式、自定义结果卡片、状态条日志、压缩上下文、插件界面接口、图片/链接/文件展示工具和 AI 可见路径清理。按 DSH 的能力对照，后续还可以补：

- 后台任务面板（服务端已有后台执行和 `shell.kill`，缺作业列表/取消 UI）。
- 检查点、diff 和回滚界面（已有备份，缺一键查看与恢复）。
- 任务历史和多会话命名（目前只保留一个当前断点任务）。
- 每工具授权、本次任务内“始终允许”等细粒度审批。
- 更后一步再考虑 Skills、网页搜索、子代理/workflow、定时任务和外部连接器。

## 常见问题

**插件启停提示“方法不存在”**：通常是客户端和桥接服务不是同一版本。请确认：

1. 桥接从包含 `server.js`、`src/` 和 `plugins/` 的项目根目录启动；不要混用旧版 `server.js` / `start.bat`。
2. `39999` 上的旧桥接窗口已经关闭并重新启动。
3. Tampermonkey 里安装的是新版 [deepseek-webtoharness-bootstrap.user.js](deepseek-webtoharness-bootstrap.user.js) 或 [deepseek-webtoharness.user.js](deepseek-webtoharness.user.js)，保存后刷新 DeepSeek 页面。

新版如果连接到的桥接缺少 `plugins.setEnabled`、`plugins.client`、memory 等能力，连接状态和插件操作会直接提示版本不匹配，插件界面也不会加载。

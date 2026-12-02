<p align="center">
  <img src="./assets/logo.svg" width="84" height="84" alt="Token Pulse Logo" />
</p>

<h1 align="center">Token Pulse</h1>

<p align="center">
  <strong>免重启、永不被更新覆盖的 Google Antigravity 原生 Token 增量遥测面板</strong><br/>
  基于 Antigravity 官方 Plugin + MCP App 架构，只读增量追加本地账本，Linear / Apple HIG 精工界面。
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/preview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/preview-light.png" />
    <img src="./assets/preview-dark.png" alt="Token Pulse 界面预览" width="100%" />
  </picture>
</p>

---

## 为什么做 Token Pulse？

目前社区里大多数 Antigravity 2.x 用量统计插件都需要**魔改客户端的 `app.asar`** —— 每次 Antigravity 自动更新就会被覆盖失效，且安装/恢复都需要重启客户端。

**Token Pulse** 完全走官方原生插件标准（**Plugin + MCP App**）：

| 特性 | 改 `app.asar` 补丁类工具 | **Token Pulse（官方原生插件）** |
| :--- | :---: | :---: |
| Antigravity 客户端自动更新后 | ❌ 被覆盖失效，需反复恢复 | ✅ **永不被覆盖** |
| 安装与启用 | ❌ 需要重启客户端 | ✅ **免重启自动热发现** |
| 是否修改宿主程序文件 | ⚠️ 改写 `app.asar` | ✅ **100% 只读零侵入** |
| 删除旧对话后历史数据 | ⚠️ 依赖原会话库 | ✅ **独立追加账本，历史永不丢失** |
| 运行时依赖 | 常需额外依赖/脚本 | ✅ **零 `npm install`（内置 `node:sqlite`）** |

---

## 核心功能

- **按日期分布可视化**：交互式堆叠柱状图，直观区分**缓存命中 / 新增输入 / 模型输出**，支持 `近 7 天 / 近 30 天 / 全部` 丝滑切换与点击/悬停单日聚焦。
- **增量追加永久账本**：只读扫描 `~/.gemini/antigravity/conversations/*.db`，按 `cascadeId#stepIndex`、`callId`、`responseId` 多重去重后增量写入 `${PLUGIN_DATA}/ledger.json`。
- **按模型分布排行**：自动从本地会话元数据学习模型名称，统计各模型调用次数与 Token 占比。
- **Precision UI 精工美学**：克制的 90/9/1 中性灰阶、毛玻璃吸顶顶栏、弹簧滑动分段器，自动适配 Antigravity 亮/暗双主题，全屏/侧边栏自适应撑满。
- **多入口随时查看**：支持**左侧导航栏全屏打开**、**右侧辅助面板 `+` 菜单打开**，以及在对话中直接问「今天/至今用了多少 Token」。

---

## 快速安装

### 环境要求
- **Google Antigravity 2.x**
- **Node.js >= 22.5**（直接使用内置 `node:sqlite`，运行时零外部依赖）

### 方式一：通过 Antigravity CLI 一键安装
```bash
agy plugin install https://github.com/YONAGIE/antigravity-token-pulse
```

### 方式二：直接克隆到插件目录（免重启即生效）

**Windows (PowerShell)：**
```powershell
git clone https://github.com/YONAGIE/antigravity-token-pulse.git "$env:USERPROFILE\.gemini\config\plugins\token-pulse"
```

**macOS / Linux：**
```bash
git clone https://github.com/YONAGIE/antigravity-token-pulse.git ~/.gemini/config/plugins/token-pulse
```

放入后 Antigravity 会自动发现并加载，无需重启。直接在左侧栏 **Plugins → Token Pulse**（或右侧辅助面板 **`+` → Token Pulse**）即可打开。

---

## 工作原理

1. Antigravity 客户端原生会将每一轮对话的精确 Token 统计（输入、输出、缓存命中、思考、模型枚举与时间戳）写入 `~/.gemini/antigravity/conversations/*.db`。
2. 每次打开 **Token Pulse**、点击「同步」或在对话中查询用量时，`server/ledger.js` 仅以只读模式增量扫描发生变化的 `.db` / `-wal` 新增行，纯 JS 解析 Protobuf 字段并追加到 `${PLUGIN_DATA}/ledger.json`。
3. 所有计算与存储完全在本地完成，零联网、零遥测、零侵入。

---

## 二次开发

仓库已内置打包好的单文件 `ui/app.html`，普通用户无需任何构建步骤。如需修改前端界面：

```bash
cd web
npm install
npm run build
```

## 开源协议

[MIT](./LICENSE) © 2026 [YONAGIE](https://github.com/YONAGIE)

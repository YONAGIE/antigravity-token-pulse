<p align="center">
  <img src="./assets/logo.svg" width="84" height="84" alt="Token Pulse Logo" />
</p>

<h1 align="center">Token Pulse</h1>

<p align="center">
  <strong>Zero-patch, zero-restart, never-overwritten Token Telemetry for Google Antigravity.</strong><br/>
  Native Antigravity Plugin + MCP App with an append-only local ledger and Precision UI dashboard.
</p>

<p align="center">
  <a href="./README.md">English</a> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg" />
  <img alt="Node.js >= 22.5" src="https://img.shields.io/badge/node-%3E%3D22.5-brightgreen.svg" />
  <img alt="Zero Patch" src="https://img.shields.io/badge/app.asar-untouched-success.svg" />
  <img alt="MCP App" src="https://img.shields.io/badge/MCP%20App-native-6c8cff.svg" />
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/preview-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/preview-light.png" />
    <img src="./assets/preview-dark.png" alt="Token Pulse Dashboard Preview" width="100%" />
  </picture>
</p>

---

## Why Token Pulse?

Most Antigravity 2.x token monitors patch `app.asar` directly — which breaks every time Antigravity auto-updates and requires restarting the desktop client.

**Token Pulse** takes the official native path (**Antigravity Plugin + MCP App**):

| Capability | ASAR Patch Monitors | **Token Pulse (Native Plugin)** |
| :--- | :---: | :---: |
| Survives Antigravity auto-updates | ❌ Overwritten on update | ✅ **Never overwritten** |
| Restart required to install | ❌ Full restart required | ✅ **Zero-restart live discovery** |
| Modifies host binary / `app.asar` | ⚠️ Modifies app bundle | ✅ **100% read-only & non-invasive** |
| Survives deleted conversations | ⚠️ Depends on active DB | ✅ **Append-only persistent ledger** |
| Runtime dependencies | Often Python / native binaries | ✅ **Zero `npm install` (uses Node `node:sqlite`)** |

---

## Features

- **Daily Distribution Chart**: Interactive stacked bar chart breaking down **Cache Hit**, **Input**, and **Output** tokens per day, with hover/click focus and `7d / 30d / All` sliding range switch.
- **Append-Only Local Ledger**: Reads `~/.gemini/antigravity/conversations/*.db` in read-only mode, deduplicates every model call by `cascadeId#stepIndex`, `callId`, and `responseId`, and appends to `${PLUGIN_DATA}/ledger.json`. Deleting old chats will never erase your historical stats.
- **Per-Model Breakdown**: Automatically learns model labels from local conversation metadata and ranks usage across Gemini / Claude models.
- **Precision UI**: Inspired by Linear & Apple HIG — adaptive light/dark theme synced with Antigravity, hairline surfaces, tabular numerals, and spring micro-interactions.
- **Multi-Surface Access**: Open full-page from the **Left Sidebar**, dock in the **Side Pane (`+` menu)**, or simply ask the agent *"How many tokens have I used today?"*.

---

## Quick Install

### Prerequisites
- **Google Antigravity 2.x**
- **Node.js >= 22.5** (uses built-in `node:sqlite`, zero external dependencies required at runtime)

### Option 1: Install via Antigravity CLI
```bash
agy plugin install https://github.com/YONAGIE/antigravity-token-pulse
```

### Option 2: Clone directly into the plugins directory (Zero Restart)

**macOS / Linux:**
```bash
git clone https://github.com/YONAGIE/antigravity-token-pulse.git ~/.gemini/config/plugins/token-pulse
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/YONAGIE/antigravity-token-pulse.git "$env:USERPROFILE\.gemini\config\plugins\token-pulse"
```

Antigravity automatically discovers new plugins without restarting. Click **Token Pulse** under **Plugins** in the left sidebar (or `+ → Token Pulse` in the side pane).

---

## How It Works

1. Antigravity natively writes per-step token metadata (`inputTokens`, `outputTokens`, `cacheReadTokens`, `thinkingTokens`, `modelEnum`, and timestamps) into local SQLite files under `~/.gemini/antigravity/conversations/*.db`.
2. When you open **Token Pulse**, click **Sync**, or query stats in chat, `server/ledger.js` scans only modified `.db` / `-wal` files in read-only mode (`idx > maxIdx`), decodes the protobuf wire fields directly in pure JavaScript, and appends newly discovered calls to `${PLUGIN_DATA}/ledger.json`.
3. `server/mcp-server.js` exposes:
   - `open_token_ledger` — Launches the interactive MCP App (`ui://token-ledger/app.html`) in the sidebar or side pane.
   - `get_token_stats` — Returns structured + plain-text daily stats for agent chat responses.
   - `sync_token_ledger` — App-only tool used by the UI's Sync button and time-range switcher.

---

## Development

The repository ships with a pre-bundled single-file `ui/app.html`, so end users never need to build anything.

If you want to customize the frontend UI:
```bash
cd web
npm install
npm run build
```
This bundles `web/src/app.js` + `@modelcontextprotocol/ext-apps` into `ui/app.html`.

---

## Privacy & Security

- **100% Local**: Zero telemetry, zero external network requests.
- **Read-Only Access**: Conversation databases are opened strictly with `{ readOnly: true }`.
- **Safe Persistence**: All aggregated data lives locally in `${PLUGIN_DATA}/ledger.json`.

## License

[MIT](./LICENSE) © 2026 [YONAGIE](https://github.com/YONAGIE)

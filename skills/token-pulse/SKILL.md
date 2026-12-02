---
name: token-pulse
description: Query and visualize cumulative and daily Antigravity token usage via an append-only local ledger (zero-patch, zero-restart, never overwritten by client updates). Use when the user asks how many tokens they used today/recently/in total, asks for daily token distribution, or asks to open Token Pulse.
---

# Token Pulse

Token Pulse is a native Antigravity plugin & MCP App that reads local Antigravity conversation SQLite databases (`~/.gemini/antigravity/conversations/*.db`) in read-only mode, deduplicates every model call, and appends them into a persistent ledger (`ledger.json`) under `${PLUGIN_DATA}`.

## Usage
- **Interactive Dashboard**: Call `open_token_ledger` from `token-pulse_token-pulse` to open the Precision UI dashboard (daily stacked chart, daily table, and model distribution).
- **Quick Text Summary**: Call `get_token_stats` to sync the latest calls and report exact numbers directly in chat.
- Users can also launch **Token Pulse** anytime from the left sidebar or the side pane **`+`** menu without restarting Antigravity.

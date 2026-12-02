'use strict';

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { TokenLedger } = require('./ledger');

const APP_URI = 'ui://token-ledger/app.html';
const UI_HTML_PATH = path.join(__dirname, '..', 'ui', 'app.html');

function parseArgs(argv) {
  let dataDir = '';
  for (const arg of argv) {
    if (arg.startsWith('--data_dir=')) {
      dataDir = arg.slice('--data_dir='.length);
    }
  }
  return { dataDir };
}

const { dataDir } = parseArgs(process.argv.slice(2));
const ledger = new TokenLedger(dataDir || undefined);

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtShort(n) {
  const v = Number(n || 0);
  if (v >= 1e8) return `${(v / 1e8).toFixed(2)} 亿`;
  if (v >= 1e4) return `${(v / 1e4).toFixed(1)} 万`;
  return fmtNum(v);
}

function formatSummaryText(summary) {
  const o = summary.overview;
  const lines = [
    `Antigravity Token 累计账本（${o.firstDay || '-'} ~ ${o.lastDay || '-'}，共 ${o.activeDays} 天）`,
    `- 累计总 Token：${fmtNum(o.totalTokens)}（${fmtShort(o.totalTokens)}），共 ${fmtNum(o.calls)} 次调用`,
    `- 今日（${o.todayDay}）：${fmtNum(o.todayTokens)}（${fmtShort(o.todayTokens)}），${fmtNum(o.todayCalls)} 次调用`,
    `- 组成：新增输入 ${fmtNum(o.inputTokens)} | 输出 ${fmtNum(o.outputTokens)}（思考 ${fmtNum(o.thinkingTokens)}）| 缓存命中 ${fmtNum(o.cacheTokens)}`,
    '',
    '按日期分布（最新在前）：',
  ];
  const recent = [...summary.byDay].reverse();
  for (const d of recent) {
    lines.push(
      `  ${d.day}: ${fmtNum(d.total)}（${fmtShort(d.total)}）| 输入 ${fmtNum(d.input)} | 输出 ${fmtNum(d.output)} | 缓存 ${fmtNum(d.cache)} | ${d.calls} 次`
    );
  }
  return lines.join('\n');
}

const TOOLS = [
  {
    name: 'open_token_ledger',
    title: 'Token Pulse',
    description:
      '打开 Antigravity Token Pulse 可视化面板，按日期和模型展示历史与今日实时追加的 Token 消耗。',
    inputSchema: {
      type: 'object',
      properties: {
        days: {
          type: 'integer',
          description: '可选：展示最近 N 天（0 或省略表示全部历史日期）',
        },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Token Pulse' },
          { type: 'global', title: 'Token Pulse' },
        ],
      },
    },
  },
  {
    name: 'get_token_stats',
    title: '查询 Token 用量统计',
    description:
      '同步最新 Antigravity 本地会话记录并增量追加到持久化账本，返回按日期和按模型分布的 Token 统计。',
    inputSchema: {
      type: 'object',
      properties: {
        days: {
          type: 'integer',
          description: '可选：仅返回最近 N 天（0 或省略表示全部历史）',
        },
      },
    },
  },
  {
    name: 'sync_token_ledger',
    title: '同步 Token 账本',
    description: '供看板界面调用的后台同步工具，增量读取最新会话并返回按日分布数据。',
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'integer' },
      },
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
];

const RESOURCES = [
  {
    uri: APP_URI,
    name: 'Antigravity Token 账本看板',
    description: '按日期分布与按模型分布的 Antigravity Token 增量统计界面',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: { prefersBorder: false },
    },
  },
];

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function handleRequest(req) {
  const { id, method, params } = req;

  // Notifications have no id
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === 'initialize') {
      const protocolVersion = (params && params.protocolVersion) || '2025-03-26';
      return sendResult(id, {
        protocolVersion,
        capabilities: {
          tools: {},
          resources: {},
        },
        serverInfo: {
          name: 'token-ledger',
          version: '1.0.0',
        },
      });
    }

    if (method === 'ping') {
      return sendResult(id, {});
    }

    if (method === 'tools/list') {
      return sendResult(id, { tools: TOOLS });
    }

    if (method === 'resources/list') {
      return sendResult(id, { resources: RESOURCES });
    }

    if (method === 'resources/read') {
      const uri = params && params.uri;
      if (uri !== APP_URI) {
        return sendError(id, -32602, `Unknown resource URI: ${uri}`);
      }
      const html = fs.readFileSync(UI_HTML_PATH, 'utf8');
      return sendResult(id, {
        contents: [
          {
            uri: APP_URI,
            mimeType: 'text/html;profile=mcp-app',
            text: html,
            _meta: {
              ui: { prefersBorder: false },
            },
          },
        ],
      });
    }

    if (method === 'tools/call') {
      const toolName = params && params.name;
      const args = (params && params.arguments) || {};
      const days = Number(args.days || 0) || 0;

      if (
        toolName === 'open_token_ledger' ||
        toolName === 'get_token_stats' ||
        toolName === 'sync_token_ledger'
      ) {
        const summary = ledger.getSummary(days);
        return sendResult(id, {
          content: [{ type: 'text', text: formatSummaryText(summary) }],
          structuredContent: summary,
        });
      }

      return sendError(id, -32602, `Unknown tool: ${toolName}`);
    }

    return sendError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    return sendError(id, -32603, err && err.message ? err.message : String(err));
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const req = JSON.parse(trimmed);
    handleRequest(req);
  } catch {
    // Ignore malformed lines
  }
});

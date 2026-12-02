'use strict';

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const outHtml = path.join(__dirname, '..', 'ui', 'app.html');

const bundled = esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'src', 'app.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2022'],
  write: false,
});

const jsCode = bundled.outputFiles[0].text;

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Token Pulse</title>
<style>
  :root {
    color-scheme: light dark;
    --ease-spring: cubic-bezier(0.22, 1, 0.36, 1);
    --canvas: var(--color-background-primary, #f7f8fa);
    --surface: var(--color-background-secondary, #ffffff);
    --surface-subtle: var(--color-background-tertiary, #f1f3f5);
    --glass: rgba(247, 248, 250, 0.82);
    --hairline: rgba(15, 23, 42, 0.07);
    --hairline-strong: rgba(15, 23, 42, 0.12);
    --ink: var(--color-text-primary, #111318);
    --ink-2: var(--color-text-secondary, #525965);
    --ink-3: var(--color-text-tertiary, #7a8290);
    --accent: #4f6ef7;
    --accent-soft: rgba(79, 110, 247, 0.11);
    --bar-cache: rgba(100, 116, 139, 0.34);
    --bar-cache-focus: rgba(79, 110, 247, 0.44);
    --bar-in: #4f6ef7;
    --bar-out: #10b981;
    --shadow-card: 0 1px 3px rgba(15, 23, 42, 0.045), 0 0 0 1px var(--hairline);
    --shadow-pill: 0 1px 3px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(15, 23, 42, 0.04);
  }

  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --canvas: var(--color-background-primary, #0c0d10);
      --surface: var(--color-background-secondary, #13151a);
      --surface-subtle: var(--color-background-tertiary, #1b1e25);
      --glass: rgba(12, 13, 16, 0.82);
      --hairline: rgba(255, 255, 255, 0.075);
      --hairline-strong: rgba(255, 255, 255, 0.13);
      --ink: var(--color-text-primary, #f1f3f7);
      --ink-2: var(--color-text-secondary, #a0a7b5);
      --ink-3: var(--color-text-tertiary, #757d8c);
      --accent: #6c8cff;
      --accent-soft: rgba(108, 140, 255, 0.15);
      --bar-cache: rgba(148, 163, 184, 0.26);
      --bar-cache-focus: rgba(108, 140, 255, 0.42);
      --bar-in: #6c8cff;
      --bar-out: #34d399;
      --shadow-card: 0 1px 3px rgba(0, 0, 0, 0.28), 0 0 0 1px var(--hairline);
      --shadow-pill: 0 1px 4px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.07);
    }
  }

  :root[data-theme="dark"] {
    --canvas: var(--color-background-primary, #0c0d10);
    --surface: var(--color-background-secondary, #13151a);
    --surface-subtle: var(--color-background-tertiary, #1b1e25);
    --glass: rgba(12, 13, 16, 0.82);
    --hairline: rgba(255, 255, 255, 0.075);
    --hairline-strong: rgba(255, 255, 255, 0.13);
    --ink: var(--color-text-primary, #f1f3f7);
    --ink-2: var(--color-text-secondary, #a0a7b5);
    --ink-3: var(--color-text-tertiary, #757d8c);
    --accent: #6c8cff;
    --accent-soft: rgba(108, 140, 255, 0.15);
    --bar-cache: rgba(148, 163, 184, 0.26);
    --bar-cache-focus: rgba(108, 140, 255, 0.42);
    --bar-in: #6c8cff;
    --bar-out: #34d399;
    --shadow-card: 0 1px 3px rgba(0, 0, 0, 0.28), 0 0 0 1px var(--hairline);
    --shadow-pill: 0 1px 4px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.07);
  }

  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    min-height: 100%;
  }
  body {
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "PingFang SC", "Microsoft YaHei", sans-serif);
    font-size: 15px;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  #app {
    width: 100%;
    min-height: 100vh;
  }

  .ico { width: 16px; height: 16px; flex-shrink: 0; }

  .loading-shell {
    min-height: 300px;
    display: flex; align-items: center; justify-content: center; gap: 12px;
    color: var(--ink-2); font-size: 15px;
  }
  .spinner {
    width: 16px; height: 16px; border-radius: 50%;
    border: 2px solid var(--hairline-strong);
    border-top-color: var(--accent);
    animation: spin 0.7s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* Full-bleed responsive container */
  .page {
    width: 100%;
    min-height: 100vh;
    padding: 0 clamp(16px, 2.4vw, 32px) 32px;
    display: flex;
    flex-direction: column;
  }

  /* Glass Sticky Topbar */
  .topbar {
    position: sticky; top: 0; z-index: 20;
    display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;
    padding: 18px 2px 14px;
    margin-bottom: 18px;
    background: var(--glass);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--hairline);
  }
  .topbar-left { display: flex; align-items: center; gap: 12px; }
  .brand-mark {
    width: 38px; height: 38px; border-radius: 11px;
    display: grid; place-items: center;
    background: var(--surface);
    color: var(--accent);
    box-shadow: var(--shadow-pill);
  }
  .brand-mark .ico { width: 19px; height: 19px; }
  .brand-copy h1 {
    margin: 0; font-size: 20px; font-weight: 680;
    letter-spacing: -0.02em; line-height: 1.25;
  }
  .meta-line {
    display: flex; align-items: center; gap: 7px; flex-wrap: wrap;
    margin-top: 2px; font-size: 13.5px; color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }
  .live-dot {
    width: 7px; height: 7px; border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
  }
  .sep { color: var(--ink-3); }
  .delta { color: var(--accent); font-weight: 600; }

  .topbar-right { display: flex; align-items: center; gap: 10px; }

  /* Sliding Segmented Control */
  .seg {
    position: relative; display: inline-flex; align-items: center;
    padding: 3px; border-radius: 11px;
    background: var(--surface-subtle);
    box-shadow: inset 0 0 0 1px var(--hairline);
  }
  .seg-indicator {
    position: absolute; top: 3px; left: 3px; bottom: 3px;
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow-pill);
    transition: transform 220ms var(--ease-spring), width 220ms var(--ease-spring);
    pointer-events: none;
  }
  .seg-btn {
    position: relative; z-index: 1;
    border: none; background: transparent;
    color: var(--ink-2); font-family: inherit; font-size: 13.5px; font-weight: 500;
    padding: 6px 14px; border-radius: 8px; cursor: pointer;
    transition: color 160ms ease;
  }
  .seg-btn:hover { color: var(--ink); }
  .seg-btn.active { color: var(--ink); font-weight: 600; }

  .sync-btn {
    display: inline-flex; align-items: center; gap: 6px;
    height: 36px; padding: 0 14px; border-radius: 10px;
    border: none; background: var(--surface); color: var(--ink);
    font-family: inherit; font-size: 13.5px; font-weight: 550; cursor: pointer;
    box-shadow: var(--shadow-pill);
    transition: transform 120ms var(--ease-spring), background 160ms ease, opacity 160ms ease;
  }
  .sync-btn:hover:not(:disabled) { background: var(--surface-subtle); }
  .sync-btn:active:not(:disabled) { transform: scale(0.97); }
  .sync-btn:disabled { opacity: 0.55; cursor: default; }
  .sync-btn.spinning .ico { animation: spin 0.75s linear infinite; }

  .content { display: flex; flex-direction: column; gap: 18px; width: 100%; flex: 1; }

  /* Unified KPI Strip */
  .kpi-strip {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));
    background: var(--surface);
    border-radius: 16px;
    box-shadow: var(--shadow-card);
    overflow: hidden;
    width: 100%;
  }
  @media (max-width: 820px) {
    .kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .kpi-cell {
    padding: 20px 24px;
    position: relative;
  }
  .kpi-cell + .kpi-cell::before {
    content: ''; position: absolute; left: 0; top: 22px; bottom: 22px;
    width: 1px; background: var(--hairline);
  }
  @media (max-width: 820px) {
    .kpi-cell:nth-child(3)::before { display: none; }
    .kpi-cell:nth-child(n+3) { border-top: 1px solid var(--hairline); }
  }
  .kpi-label {
    display: flex; align-items: center; gap: 7px;
    font-size: 13.5px; font-weight: 500; color: var(--ink-2);
  }
  .kpi-figure {
    margin: 8px 0 4px;
    font-size: clamp(28px, 2.6vw, 36px); font-weight: 700; line-height: 1.12;
    letter-spacing: -0.03em; font-variant-numeric: tabular-nums;
  }
  .kpi-figure.accent-num { color: var(--accent); }
  .kpi-unit {
    font-size: 16px; font-weight: 500; color: var(--ink-2);
    margin-left: 4px; letter-spacing: 0;
  }
  .kpi-meta {
    font-size: 13px; color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .today-dot {
    display: inline-block; width: 6px; height: 6px; border-radius: 50%;
    background: var(--accent);
  }

  /* Surface Cards */
  .surface {
    background: var(--surface);
    border-radius: 16px;
    box-shadow: var(--shadow-card);
    padding: 20px 24px;
    width: 100%;
  }
  .section-head {
    display: flex; justify-content: space-between; align-items: center;
    gap: 12px; flex-wrap: wrap; margin-bottom: 16px;
  }
  .section-title-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; min-height: 26px; }
  h2 {
    margin: 0; font-size: 16px; font-weight: 640;
    letter-spacing: -0.015em;
  }
  .section-hint { font-size: 13px; color: var(--ink-3); }

  .inspect-inline {
    display: inline-flex; align-items: center; gap: 10px; flex-wrap: wrap;
    font-size: 13.5px; padding: 4px 11px; border-radius: 8px;
    background: var(--surface-subtle);
    font-variant-numeric: tabular-nums;
    animation: fadeSlide 180ms var(--ease-spring);
  }
  @keyframes fadeSlide {
    from { opacity: 0; transform: translateY(2px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .inspect-date { font-weight: 600; color: var(--ink); }
  .inspect-total { font-weight: 650; color: var(--accent); }
  .inspect-detail { color: var(--ink-2); }
  .icon-clear {
    border: none; background: transparent; color: var(--ink-3);
    display: inline-flex; padding: 3px; border-radius: 5px; cursor: pointer;
  }
  .icon-clear:hover { color: var(--ink); background: var(--hairline); }

  .legend { display: flex; align-items: center; gap: 16px; font-size: 13px; color: var(--ink-2); }
  .swatch {
    display: inline-block; width: 9px; height: 9px; border-radius: 3px;
    margin-right: 6px; vertical-align: -1px;
  }
  .sw-cache { background: var(--bar-cache-focus); }
  .sw-in { background: var(--bar-in); }
  .sw-out { background: var(--bar-out); }

  /* Bar Chart */
  .chart-stage {
    display: flex; align-items: flex-end; gap: clamp(6px, 1vw, 14px);
    height: 256px; padding: 10px 4px 4px; overflow-x: auto;
    width: 100%;
  }
  .bar-col {
    flex: 1 0 58px; height: 100%;
    border: none; background: transparent; color: inherit; font-family: inherit;
    display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
    padding: 6px 4px; border-radius: 10px; cursor: pointer;
    transition: opacity 180ms ease, background 160ms ease, transform 120ms var(--ease-spring);
  }
  .bar-col:active { transform: scale(0.98); }
  .chart-stage.has-focus .bar-col:not(.focused) { opacity: 0.4; }
  .bar-col.pinned { background: var(--surface-subtle); }
  .bar-val {
    font-size: 12.5px; color: var(--ink-2); margin-bottom: 8px;
    font-variant-numeric: tabular-nums; white-space: nowrap;
    transition: color 160ms ease;
  }
  .bar-col.focused .bar-val, .bar-col.is-today .bar-val { color: var(--ink); font-weight: 600; }

  .bar-track {
    width: clamp(26px, 3.2vw, 46px); flex: 1; display: flex; align-items: flex-end;
    background: var(--surface-subtle);
    border-radius: 8px; overflow: hidden;
  }
  .bar-stack {
    width: 100%; display: flex; flex-direction: column; justify-content: flex-end;
    border-radius: 8px; overflow: hidden;
    transform-origin: bottom;
    animation: growUp 340ms var(--ease-spring) backwards;
    animation-delay: calc(min(var(--i, 0), 12) * 18ms);
  }
  @keyframes growUp {
    from { transform: scaleY(0.15); opacity: 0.4; }
    to { transform: scaleY(1); opacity: 1; }
  }
  .seg-out { background: var(--bar-out); width: 100%; }
  .seg-in { background: var(--bar-in); width: 100%; }
  .seg-cache { background: var(--bar-cache); width: 100%; flex: 1; transition: background 160ms ease; }
  .bar-col.focused .seg-cache { background: var(--bar-cache-focus); }

  .bar-date {
    margin-top: 9px; font-size: 13px; color: var(--ink-2);
    font-variant-numeric: tabular-nums; white-space: nowrap;
  }
  .bar-col.is-today .bar-date { color: var(--accent); font-weight: 650; }

  /* Lower Split Grid */
  .split-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 18px; width: 100%; }
  @media (max-width: 920px) { .split-grid { grid-template-columns: 1fr; } }

  .table-scroll { overflow-x: auto; width: 100%; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
  th {
    padding: 0 10px 11px; font-size: 12.5px; font-weight: 550;
    color: var(--ink-3); text-align: left;
    border-bottom: 1px solid var(--hairline);
    white-space: nowrap;
  }
  td {
    padding: 12px 10px;
    border-bottom: 1px solid var(--hairline);
    white-space: nowrap;
  }
  tbody tr:last-child td { border-bottom: none; }
  th.num, td.num { text-align: right; }
  .date-cell { display: flex; align-items: center; gap: 7px; font-weight: 550; }
  .strong { font-weight: 640; }
  .muted { color: var(--ink-2); }

  tbody tr {
    cursor: pointer;
    transition: background 140ms ease;
  }
  tbody tr:hover { background: var(--surface-subtle); }
  tbody tr.row-pinned { background: var(--accent-soft); }

  .val-with-bar { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 4px; }
  .mini-track {
    width: 82px; height: 3px; border-radius: 99px;
    background: var(--surface-subtle); overflow: hidden;
  }
  .mini-fill { display: block; height: 100%; border-radius: 99px; background: var(--accent); opacity: 0.78; }

  /* Models */
  .model-list { display: flex; flex-direction: column; gap: 16px; }
  .model-row-top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .model-name {
    font-size: 14.5px; font-weight: 600; color: var(--ink);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .model-nums { display: inline-flex; align-items: baseline; gap: 8px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .model-total { font-size: 14.5px; font-weight: 640; }
  .model-pct { font-size: 13px; color: var(--ink-2); min-width: 42px; text-align: right; }
  .model-rail {
    margin: 7px 0 5px; height: 6px; border-radius: 99px;
    background: var(--surface-subtle); overflow: hidden;
  }
  .model-fill { height: 100%; border-radius: 99px; background: var(--ink-3); opacity: 0.55; }
  .model-fill.primary-fill { background: var(--accent); opacity: 0.92; }
  .model-sub { font-size: 12.5px; color: var(--ink-3); font-variant-numeric: tabular-nums; }

  /* Subtle Footer */
  .footer {
    display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
    padding: 6px 2px 0; font-size: 13px; color: var(--ink-3);
  }
  .path-btn {
    display: inline-flex; align-items: center; gap: 6px;
    border: none; background: transparent; color: var(--ink-2);
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12.5px;
    padding: 4px 9px; border-radius: 7px; cursor: pointer;
    transition: background 140ms ease, color 140ms ease;
  }
  .path-btn:hover { background: var(--surface-subtle); color: var(--ink); }
  .empty { width: 100%; text-align: center; padding: 56px 0; color: var(--ink-3); font-size: 14px; }
</style>
</head>
<body>
  <div id="app"></div>
  <script>${jsCode}</script>
</body>
</html>`;

fs.writeFileSync(outHtml, html, 'utf8');
console.log(`Built ${outHtml} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);

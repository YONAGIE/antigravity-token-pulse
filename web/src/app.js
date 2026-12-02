import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const state = {
  data: null,
  daysFilter: 0, // 0 = all, 7, 30
  selectedDay: null,
  hoveredDay: null,
  loading: false,
  copiedPath: false,
};

const ICONS = {
  refresh: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
  x: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  pulse: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  copy: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  check: `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
};

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtCompactParts(n) {
  const v = Number(n || 0);
  if (v >= 1e8) return { num: (v / 1e8).toFixed(2), unit: '亿' };
  if (v >= 1e4) return { num: (v / 1e4).toFixed(1), unit: '万' };
  return { num: fmtNum(v), unit: '' };
}

function fmtCompact(n) {
  const { num, unit } = fmtCompactParts(n);
  return unit ? `${num}${unit}` : num;
}

function fmtPct(part, total) {
  if (!total) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

function fmtTime(iso) {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleTimeString('zh-CN', { hour12: false });
  } catch {
    return iso;
  }
}

function updateSegmentIndicator() {
  const seg = document.querySelector('.seg');
  const indicator = document.querySelector('.seg-indicator');
  const active = document.querySelector('.seg-btn.active');
  if (!seg || !indicator || !active) return;
  const segRect = seg.getBoundingClientRect();
  const actRect = active.getBoundingClientRect();
  indicator.style.width = `${actRect.width}px`;
  indicator.style.transform = `translateX(${actRect.left - segRect.left - 3}px)`;
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  if (!state.data) {
    root.innerHTML = `
      <div class="loading-shell">
        <div class="spinner"></div>
        <span>正在读取本地 Token 账本</span>
      </div>
    `;
    return;
  }

  const { overview, byDay, byModel } = state.data;
  const maxDayTotal = Math.max(1, ...byDay.map((d) => d.total));
  const netTokens = overview.inputTokens + overview.outputTokens;
  const cacheRate = fmtPct(overview.cacheTokens, overview.totalTokens);

  const totalParts = fmtCompactParts(overview.totalTokens);
  const todayParts = fmtCompactParts(overview.todayTokens);
  const netParts = fmtCompactParts(netTokens);

  const activeDayKey = state.hoveredDay || state.selectedDay;
  const activeDayObj = activeDayKey ? byDay.find((d) => d.day === activeDayKey) : null;

  root.innerHTML = `
    <div class="page">
      <header class="topbar">
        <div class="topbar-left">
          <div class="brand-mark">${ICONS.pulse}</div>
          <div class="brand-copy">
            <h1>Token Pulse</h1>
            <div class="meta-line">
              <span class="live-dot"></span>
              <span>${overview.firstDay || '-'} 至 ${overview.lastDay || '-'}</span>
              <span class="sep">·</span>
              <span>${overview.activeDays} 天</span>
              <span class="sep">·</span>
              <span>同步于 ${fmtTime(overview.lastSyncAt)}</span>
              ${overview.newCallsAdded > 0 ? `<span class="sep">·</span><span class="delta">+${overview.newCallsAdded} 条新增</span>` : ''}
            </div>
          </div>
        </div>

        <div class="topbar-right">
          <div class="seg" role="tablist" aria-label="时间范围">
            <div class="seg-indicator" aria-hidden="true"></div>
            <button class="seg-btn ${state.daysFilter === 7 ? 'active' : ''}" data-days="7" role="tab">近 7 天</button>
            <button class="seg-btn ${state.daysFilter === 30 ? 'active' : ''}" data-days="30" role="tab">近 30 天</button>
            <button class="seg-btn ${state.daysFilter === 0 ? 'active' : ''}" data-days="0" role="tab">全部</button>
          </div>
          <button id="refreshBtn" class="sync-btn ${state.loading ? 'spinning' : ''}" ${state.loading ? 'disabled' : ''}>
            ${ICONS.refresh}
            <span>${state.loading ? '同步中' : '同步'}</span>
          </button>
        </div>
      </header>

      <main class="content">
        <section class="kpi-strip" aria-label="核心指标">
          <div class="kpi-cell">
            <div class="kpi-label">累计总消耗</div>
            <div class="kpi-figure">${totalParts.num}<span class="kpi-unit">${totalParts.unit}</span></div>
            <div class="kpi-meta">${fmtNum(overview.totalTokens)} · ${fmtNum(overview.calls)} 次调用</div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-label">今日消耗 <span class="today-dot" title="今日"></span></div>
            <div class="kpi-figure accent-num">${todayParts.num}<span class="kpi-unit">${todayParts.unit}</span></div>
            <div class="kpi-meta">${fmtNum(overview.todayTokens)} · ${fmtNum(overview.todayCalls)} 次调用</div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-label">净输入 + 输出</div>
            <div class="kpi-figure">${netParts.num}<span class="kpi-unit">${netParts.unit}</span></div>
            <div class="kpi-meta">输入 ${fmtCompact(overview.inputTokens)} · 输出 ${fmtCompact(overview.outputTokens)}</div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-label">缓存命中率</div>
            <div class="kpi-figure">${cacheRate}</div>
            <div class="kpi-meta">缓存 ${fmtCompact(overview.cacheTokens)} · 思考 ${fmtCompact(overview.thinkingTokens)}</div>
          </div>
        </section>

        <section class="surface chart-section">
          <div class="section-head">
            <div class="section-title-group">
              <h2>每日用量分布</h2>
              ${
                activeDayObj
                  ? `<div class="inspect-inline">
                      <span class="inspect-date">${activeDayObj.day}</span>
                      <span class="inspect-total">${fmtNum(activeDayObj.total)}</span>
                      <span class="inspect-detail">输入 ${fmtCompact(activeDayObj.input)} · 输出 ${fmtCompact(activeDayObj.output)} · 缓存 ${fmtCompact(activeDayObj.cache)} · ${activeDayObj.calls} 次</span>
                      ${state.selectedDay ? `<button class="icon-clear" id="clearDayBtn" title="取消固定">${ICONS.x}</button>` : ''}
                    </div>`
                  : `<span class="section-hint">悬停或点击任意日期查看明细</span>`
              }
            </div>
            <div class="legend">
              <span><i class="swatch sw-cache"></i>缓存</span>
              <span><i class="swatch sw-in"></i>输入</span>
              <span><i class="swatch sw-out"></i>输出</span>
            </div>
          </div>

          <div class="chart-stage ${activeDayKey ? 'has-focus' : ''}">
            ${
              byDay.length === 0
                ? '<div class="empty">暂无记录</div>'
                : byDay
                    .map((d, idx) => {
                      const totalPct = Math.max(4, Math.round((d.total / maxDayTotal) * 100));
                      const cacheH = d.total ? (d.cache / d.total) * 100 : 0;
                      const inH = d.total ? (d.input / d.total) * 100 : 0;
                      const outH = d.total ? (d.output / d.total) * 100 : 0;
                      const isToday = d.day === overview.todayDay;
                      const isFocused = d.day === activeDayKey;
                      const isPinned = d.day === state.selectedDay;
                      return `
                        <button type="button" class="bar-col ${isFocused ? 'focused' : ''} ${isPinned ? 'pinned' : ''} ${isToday ? 'is-today' : ''}" data-day="${d.day}" style="--i:${idx}">
                          <span class="bar-val">${fmtCompact(d.total)}</span>
                          <span class="bar-track">
                            <span class="bar-stack" style="height:${totalPct}%">
                              <span class="seg-out" style="height:${Math.max(outH, d.output > 0 ? 2.5 : 0)}%"></span>
                              <span class="seg-in" style="height:${Math.max(inH, d.input > 0 ? 3 : 0)}%"></span>
                              <span class="seg-cache" style="height:${cacheH}%"></span>
                            </span>
                          </span>
                          <span class="bar-date">${d.day.slice(5)}</span>
                        </button>
                      `;
                    })
                    .join('')
            }
          </div>
        </section>

        <section class="split-grid">
          <div class="surface">
            <div class="section-head">
              <h2>每日明细</h2>
              <span class="section-hint">按日期倒序</span>
            </div>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>日期</th>
                    <th class="num">调用</th>
                    <th class="num">总 Token</th>
                    <th class="num">输入</th>
                    <th class="num">输出</th>
                    <th class="num">缓存</th>
                  </tr>
                </thead>
                <tbody>
                  ${[...byDay]
                    .reverse()
                    .map((d) => {
                      const isToday = d.day === overview.todayDay;
                      const isSel = d.day === state.selectedDay;
                      const ratio = Math.round((d.total / maxDayTotal) * 100);
                      return `
                        <tr class="${isSel ? 'row-pinned' : ''} ${isToday ? 'row-today' : ''}" data-day="${d.day}">
                          <td class="date-cell">
                            <span>${d.day}</span>
                            ${isToday ? '<span class="today-dot" title="今天"></span>' : ''}
                          </td>
                          <td class="num muted">${fmtNum(d.calls)}</td>
                          <td class="num strong">
                            <div class="val-with-bar">
                              <span>${fmtNum(d.total)}</span>
                              <span class="mini-track"><span class="mini-fill" style="width:${ratio}%"></span></span>
                            </div>
                          </td>
                          <td class="num muted">${fmtCompact(d.input)}</td>
                          <td class="num muted">${fmtCompact(d.output)}</td>
                          <td class="num muted">${fmtCompact(d.cache)}</td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="surface">
            <div class="section-head">
              <h2>模型分布</h2>
              <span class="section-hint">${byModel.length} 个模型</span>
            </div>
            <div class="model-list">
              ${byModel
                .map((m, idx) => {
                  const pct = overview.totalTokens ? (m.total / overview.totalTokens) * 100 : 0;
                  return `
                    <div class="model-item">
                      <div class="model-row-top">
                        <span class="model-name" title="${m.model}">${m.model}</span>
                        <span class="model-nums">
                          <span class="model-total">${fmtCompact(m.total)}</span>
                          <span class="model-pct">${pct.toFixed(1)}%</span>
                        </span>
                      </div>
                      <div class="model-rail">
                        <div class="model-fill ${idx === 0 ? 'primary-fill' : ''}" style="width:${Math.max(1.5, pct)}%"></div>
                      </div>
                      <div class="model-sub">${fmtNum(m.calls)} 次调用 · 输入 ${fmtCompact(m.input)} · 输出 ${fmtCompact(m.output)}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        </section>

        <footer class="footer">
          <span class="footer-note">原生只读插件 · 客户端升级不覆盖</span>
          <button type="button" class="path-btn" id="copyPathBtn" title="${overview.storePath || ''}">
            ${state.copiedPath ? ICONS.check : ICONS.copy}
            <span>${state.copiedPath ? '已复制账本路径' : 'ledger.json'}</span>
          </button>
        </footer>
      </main>
    </div>
  `;

  requestAnimationFrame(updateSegmentIndicator);

  root.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const days = Number(btn.getAttribute('data-days') || 0);
      if (days !== state.daysFilter) {
        state.daysFilter = days;
        state.selectedDay = null;
        state.hoveredDay = null;
        refreshData();
      }
    });
  });

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) refreshBtn.addEventListener('click', refreshData);

  const clearBtn = document.getElementById('clearDayBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selectedDay = null;
      state.hoveredDay = null;
      render();
    });
  }

  const copyBtn = document.getElementById('copyPathBtn');
  if (copyBtn && overview.storePath) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(overview.storePath);
        state.copiedPath = true;
        render();
        setTimeout(() => {
          state.copiedPath = false;
          render();
        }, 1600);
      } catch {}
    });
  }

  root.querySelectorAll('.bar-col').forEach((el) => {
    const day = el.getAttribute('data-day');
    el.addEventListener('mouseenter', () => {
      if (state.hoveredDay !== day) {
        state.hoveredDay = day;
        render();
      }
    });
    el.addEventListener('mouseleave', () => {
      if (state.hoveredDay === day) {
        state.hoveredDay = null;
        render();
      }
    });
    el.addEventListener('click', () => {
      state.selectedDay = state.selectedDay === day ? null : day;
      render();
    });
  });

  root.querySelectorAll('tbody tr').forEach((el) => {
    el.addEventListener('click', () => {
      const day = el.getAttribute('data-day');
      state.selectedDay = state.selectedDay === day ? null : day;
      render();
    });
  });
}

window.addEventListener('resize', () => requestAnimationFrame(updateSegmentIndicator));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.selectedDay) {
    state.selectedDay = null;
    render();
  }
});

const app = new App({ name: 'Antigravity Token Ledger', version: '1.1.0' }, {});

async function refreshData() {
  state.loading = true;
  render();
  try {
    const res = await app.callServerTool({
      name: 'sync_token_ledger',
      arguments: { days: state.daysFilter },
    });
    if (res && res.structuredContent) {
      state.data = res.structuredContent;
    }
  } catch (err) {
    console.error('sync failed', err);
  } finally {
    state.loading = false;
    render();
  }
}

app.ontoolinput = ({ arguments: args }) => {
  if (args && typeof args.days === 'number') {
    state.daysFilter = args.days;
  }
  render();
};

app.ontoolresult = (result) => {
  if (result && result.structuredContent) {
    state.data = result.structuredContent;
    render();
  }
};

function applyThemeAttrs(ctx) {
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx?.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

app.onhostcontextchanged = (ctx) => {
  applyThemeAttrs(ctx);
};

async function init() {
  render();
  await app.connect();
  applyThemeAttrs(app.getHostContext());
  if (!state.data) {
    await refreshData();
  }
}

init();

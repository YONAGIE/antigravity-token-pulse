'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DatabaseSync } = require('node:sqlite');

const ANTIGRAVITY_HOME = path.join(os.homedir(), '.gemini', 'antigravity');
const CONV_DIR = path.join(ANTIGRAVITY_HOME, 'conversations');
const LEGACY_LEDGER_PATH = path.join(ANTIGRAVITY_HOME, 'pricing_ledger_v1.json');

// Built-in known model enum map (auto-extended from legacy ledger & gen_metadata)
const DEFAULT_MODEL_MAP = {
  '1532': 'Gemini 4 Neon (High)',
  '1533': 'Gemini 4 Neon (Medium)',
  '1534': 'Gemini 4 Neon (Low)',
  '1535': 'Gemini 4 Neon (XHigh)',
};

function formatLocalDay(tsMs) {
  const d = new Date(tsMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readVarint(buf, pos) {
  let val = 0n;
  let shift = 0n;
  while (pos < buf.length) {
    const b = buf[pos++];
    val |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) return [val, pos];
    shift += 7n;
    if (shift > 70n) throw new Error('varint overflow');
  }
  throw new Error('truncated varint');
}

function decodeFields(buf) {
  const fields = [];
  let pos = 0;
  while (pos < buf.length) {
    const [tag, p1] = readVarint(buf, pos);
    pos = p1;
    const field = Number(tag >> 3n);
    const wire = Number(tag & 7n);
    if (wire === 0) {
      const [v, p2] = readVarint(buf, pos);
      pos = p2;
      fields.push({ field, wire, val: Number(v) });
    } else if (wire === 1) {
      if (pos + 8 > buf.length) break;
      pos += 8;
    } else if (wire === 2) {
      const [len, p2] = readVarint(buf, pos);
      pos = p2;
      const n = Number(len);
      if (n < 0 || pos + n > buf.length) break;
      fields.push({ field, wire, buf: buf.subarray(pos, pos + n) });
      pos += n;
    } else if (wire === 5) {
      if (pos + 4 > buf.length) break;
      pos += 4;
    } else {
      break;
    }
  }
  return fields;
}

function parseStepMetadata(blob) {
  if (!blob || blob.length === 0) return null;
  const buf = Buffer.isBuffer(blob) ? blob : Buffer.from(blob);
  let top;
  try {
    top = decodeFields(buf);
  } catch {
    return null;
  }

  let tsSec = 0;
  let usageBuf = null;
  let fallbackModelEnum = 0;

  for (const f of top) {
    if (f.field === 1 && f.wire === 2 && !tsSec) {
      try {
        for (const sf of decodeFields(f.buf)) {
          if (sf.field === 1 && sf.wire === 0) {
            tsSec = sf.val;
            break;
          }
        }
      } catch {}
    } else if (f.field === 9 && f.wire === 2) {
      usageBuf = f.buf;
    } else if (f.field === 11 && f.wire === 0) {
      fallbackModelEnum = f.val;
    }
  }

  if (!usageBuf) return null;

  let modelEnum = fallbackModelEnum;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheTokens = 0;
  let thinkingTokens = 0;
  let responseId = '';
  let callId = '';

  try {
    for (const uf of decodeFields(usageBuf)) {
      if (uf.field === 1 && uf.wire === 0) modelEnum = uf.val;
      else if (uf.field === 2 && uf.wire === 0) inputTokens = uf.val;
      else if (uf.field === 3 && uf.wire === 0) outputTokens = uf.val;
      else if (uf.field === 5 && uf.wire === 0) cacheTokens = uf.val;
      else if (uf.field === 7 && uf.wire === 2) responseId = uf.buf.toString('utf8');
      else if (uf.field === 9 && uf.wire === 0) thinkingTokens = uf.val;
      else if (uf.field === 11 && uf.wire === 2) callId = uf.buf.toString('utf8');
    }
  } catch {
    return null;
  }

  const totalTokens = inputTokens + outputTokens + cacheTokens;
  if (totalTokens <= 0) return null;

  return {
    ts: tsSec > 0 ? tsSec * 1000 : 0,
    modelEnum: modelEnum ? String(modelEnum) : '',
    inputTokens,
    outputTokens,
    cacheTokens,
    thinkingTokens,
    totalTokens,
    responseId,
    callId,
  };
}

function learnModelsFromDb(db, modelMap) {
  try {
    const rows = db.prepare('SELECT data FROM gen_metadata ORDER BY idx DESC LIMIT 20').all();
    for (const r of rows) {
      if (!r.data) continue;
      const buf = Buffer.isBuffer(r.data) ? r.data : Buffer.from(r.data);
      const top = decodeFields(buf);
      for (const f of top) {
        if (f.field === 3 && f.wire === 2) {
          let enumId = '';
          let label = '';
          let key = '';
          for (const sf of decodeFields(f.buf)) {
            if (sf.field === 1 && sf.wire === 0) enumId = String(sf.val);
            else if (sf.field === 19 && sf.wire === 2) key = sf.buf.toString('utf8');
            else if (sf.field === 21 && sf.wire === 2) label = sf.buf.toString('utf8');
          }
          if (enumId && (label || key)) {
            modelMap[enumId] = label || key;
          }
        }
      }
    }
  } catch {
    // Ignore read errors on active DB
  }
}

class TokenLedger {
  constructor(dataDir) {
    this.dataDir = dataDir || path.join(ANTIGRAVITY_HOME, 'plugin_data', 'token-ledger');
    this.storePath = path.join(this.dataDir, 'ledger.json');
    this.state = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
        parsed.modelMap = { ...DEFAULT_MODEL_MAP, ...(parsed.modelMap || {}) };
        parsed.fileState = parsed.fileState || {};
        parsed.calls = parsed.calls || {};
        return parsed;
      }
    } catch {
      // Fall back to fresh ledger
    }
    return {
      version: 1,
      updatedAt: null,
      legacyImported: false,
      modelMap: { ...DEFAULT_MODEL_MAP },
      fileState: {},
      calls: {},
    };
  }

  _save() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.state.updatedAt = new Date().toISOString();
    const tmp = `${this.storePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state), 'utf8');
    fs.renameSync(tmp, this.storePath);
  }

  _importLegacyIfNeeded() {
    if (this.state.legacyImported) return 0;
    let added = 0;
    try {
      if (fs.existsSync(LEGACY_LEDGER_PATH)) {
        const pl = JSON.parse(fs.readFileSync(LEGACY_LEDGER_PATH, 'utf8'));
        for (const [id, c] of Object.entries(pl.calls || {})) {
          if (!c) continue;
          // Learn enum -> label mapping from modelExactId like MODEL_PLACEHOLDER_M532 -> 1532
          if (c.modelExactId && c.modelLabel) {
            const m = String(c.modelExactId).match(/M(\d+)$/);
            if (m) {
              const num = Number(m[1]);
              if (num > 0) this.state.modelMap[String(1000 + num)] = c.modelLabel;
            }
          }
          const cascadeId = c.cascadeId || '';
          const stepIndex = c.stepIndex != null ? String(c.stepIndex) : '';
          const key = cascadeId && stepIndex ? `${cascadeId}#${stepIndex}` : (c.callId || id);
          if (this.state.calls[key]) continue;
          const inp = Number(c.inputTokens || 0);
          const out = Number(c.outputTokens || 0);
          const cache = Number(c.cacheTokens || c.cacheReadTokens || 0);
          const think = Number(c.thinkingTokens || 0);
          const total = Number(c.totalTokens || inp + out + cache);
          if (total <= 0) continue;
          const ts = Number(c.timestamp || Date.parse(c.createdAt || c.updatedAt || '') || 0);
          if (!ts) continue;
          this.state.calls[key] = {
            ts,
            day: formatLocalDay(ts),
            model: c.modelLabel || c.model || 'Unknown',
            in: inp,
            out,
            cache,
            think,
            total,
            cascadeId,
            rawCallId: c.callId || '',
            responseId: c.responseId || '',
          };
          added++;
        }
      }
    } catch {
      // Ignore legacy parse errors
    }
    this.state.legacyImported = true;
    return added;
  }

  sync() {
    let added = this._importLegacyIfNeeded();
    let scannedFiles = 0;
    const errors = [];

    if (fs.existsSync(CONV_DIR)) {
      const entries = fs.readdirSync(CONV_DIR).filter((f) => f.endsWith('.db'));
      for (const fileName of entries) {
        const fullPath = path.join(CONV_DIR, fileName);
        let stat;
        try {
          stat = fs.statSync(fullPath);
        } catch {
          continue;
        }
        // Check WAL file mtime too, because active conversations write to -wal first
        let latestMtime = stat.mtimeMs;
        let latestSize = stat.size;
        try {
          const walStat = fs.statSync(`${fullPath}-wal`);
          if (walStat.mtimeMs > latestMtime) latestMtime = walStat.mtimeMs;
          latestSize += walStat.size;
        } catch {}

        const prev = this.state.fileState[fileName];
        if (prev && prev.mtimeMs === latestMtime && prev.size === latestSize) {
          continue;
        }

        const cascadeId = fileName.replace(/\.db$/i, '');
        const startIdx = prev ? Number(prev.maxIdx || -1) : -1;
        let db;
        try {
          db = new DatabaseSync(fullPath, { readOnly: true });
          const rows = db
            .prepare('SELECT idx, metadata FROM steps WHERE idx > ? AND metadata IS NOT NULL ORDER BY idx ASC')
            .all(startIdx);
          scannedFiles++;

          let maxIdx = startIdx;
          let needModelLearn = false;
          const pending = [];

          for (const row of rows) {
            if (row.idx > maxIdx) maxIdx = row.idx;
            const parsed = parseStepMetadata(row.metadata);
            if (!parsed) continue;
            if (parsed.modelEnum && !this.state.modelMap[parsed.modelEnum]) {
              needModelLearn = true;
            }
            pending.push({ idx: row.idx, parsed });
          }

          if (needModelLearn) {
            learnModelsFromDb(db, this.state.modelMap);
          }

          const existingRawIds = new Set();
          for (const existing of Object.values(this.state.calls)) {
            if (existing.rawCallId) existingRawIds.add(existing.rawCallId);
            if (existing.responseId) existingRawIds.add(existing.responseId);
          }

          for (const { idx, parsed } of pending) {
            const key = `${cascadeId}#${idx}`;
            if (this.state.calls[key]) continue;
            if (parsed.callId && existingRawIds.has(parsed.callId)) continue;
            if (parsed.responseId && existingRawIds.has(parsed.responseId)) continue;
            const ts = parsed.ts || Math.floor(latestMtime);
            const model =
              (parsed.modelEnum && this.state.modelMap[parsed.modelEnum]) ||
              (parsed.modelEnum ? `Model #${parsed.modelEnum}` : 'Unknown');
            this.state.calls[key] = {
              ts,
              day: formatLocalDay(ts),
              model,
              in: parsed.inputTokens,
              out: parsed.outputTokens,
              cache: parsed.cacheTokens,
              think: parsed.thinkingTokens,
              total: parsed.totalTokens,
              cascadeId,
              rawCallId: parsed.callId || '',
              responseId: parsed.responseId || '',
            };
            if (parsed.callId) existingRawIds.add(parsed.callId);
            if (parsed.responseId) existingRawIds.add(parsed.responseId);
            added++;
          }

          this.state.fileState[fileName] = {
            mtimeMs: latestMtime,
            size: latestSize,
            maxIdx,
          };
        } catch (err) {
          errors.push(`${fileName}: ${err.message}`);
        } finally {
          if (db) {
            try {
              db.close();
            } catch {}
          }
        }
      }
    }

    if (added > 0 || scannedFiles > 0 || !fs.existsSync(this.storePath)) {
      this._save();
    }

    return { added, scannedFiles, errors };
  }

  getSummary(daysLimit = 0) {
    const syncInfo = this.sync();
    const allCalls = Object.values(this.state.calls);
    const todayStr = formatLocalDay(Date.now());

    const dayMap = new Map();
    const modelMap = new Map();

    let totalTokens = 0;
    let inputTokens = 0;
    let outputTokens = 0;
    let cacheTokens = 0;
    let thinkingTokens = 0;
    let todayTokens = 0;
    let todayCalls = 0;

    for (const c of allCalls) {
      totalTokens += c.total;
      inputTokens += c.in;
      outputTokens += c.out;
      cacheTokens += c.cache;
      thinkingTokens += c.think || 0;

      if (c.day === todayStr) {
        todayTokens += c.total;
        todayCalls++;
      }

      let d = dayMap.get(c.day);
      if (!d) {
        d = { day: c.day, total: 0, input: 0, output: 0, cache: 0, thinking: 0, calls: 0 };
        dayMap.set(c.day, d);
      }
      d.total += c.total;
      d.input += c.in;
      d.output += c.out;
      d.cache += c.cache;
      d.thinking += c.think || 0;
      d.calls++;

      const mName = c.model || 'Unknown';
      let m = modelMap.get(mName);
      if (!m) {
        m = { model: mName, total: 0, input: 0, output: 0, cache: 0, thinking: 0, calls: 0 };
        modelMap.set(mName, m);
      }
      m.total += c.total;
      m.input += c.in;
      m.output += c.out;
      m.cache += c.cache;
      m.thinking += c.think || 0;
      m.calls++;
    }

    let byDay = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));
    if (daysLimit > 0 && byDay.length > daysLimit) {
      byDay = byDay.slice(-daysLimit);
    }

    const byModel = Array.from(modelMap.values()).sort((a, b) => b.total - a.total);

    return {
      overview: {
        totalTokens,
        inputTokens,
        outputTokens,
        cacheTokens,
        thinkingTokens,
        calls: allCalls.length,
        activeDays: dayMap.size,
        firstDay: byDay.length ? byDay[0].day : null,
        lastDay: byDay.length ? byDay[byDay.length - 1].day : null,
        todayDay: todayStr,
        todayTokens,
        todayCalls,
        lastSyncAt: this.state.updatedAt,
        newCallsAdded: syncInfo.added,
        scannedFiles: syncInfo.scannedFiles,
        storePath: this.storePath,
      },
      byDay,
      byModel,
    };
  }
}

module.exports = { TokenLedger };

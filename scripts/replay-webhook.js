#!/usr/bin/env node
/**
 * 三好感恩共好日記｜LINE Webhook 本機重放腳本
 *
 * 用途：
 *   在沒有真實 LINE Messaging Channel（或 ngrok tunnel）的情況下，
 *   直接構造 LINE 事件 payload 並以正確的 HMAC-SHA256 簽章打到 `npm run dev:api` 本機後端，
 *   快速驗證 webhook.js 的所有分支（follow / text / audio / group join / 群組進度）。
 *
 * 用法：
 *   node scripts/replay-webhook.js --preset follow
 *   node scripts/replay-webhook.js --preset demo
 *   node scripts/replay-webhook.js --preset checkin --text "今天幫同學修好程式"
 *   node scripts/replay-webhook.js --preset group-join
 *   node scripts/replay-webhook.js --preset group-progress
 *   node scripts/replay-webhook.js --file path/to/event.json
 *
 * 需求：
 *   .env.local 已設 LINE_CHANNEL_SECRET（用來產生正確簽章）
 *   後端已啟動（`npm run dev:api`，預設 http://localhost:3000）
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

function loadLocalEnv() {
  const envPath = path.join(PROJECT_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    }
  }
}

loadLocalEnv();

const SECRET = process.env.LINE_CHANNEL_SECRET;
if (!SECRET) {
  console.error('❌ 缺少 LINE_CHANNEL_SECRET，請於 .env.local 設定後再試。');
  process.exit(1);
}

const args = process.argv.slice(2);
function getArg(name, fallback = '') {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1) return fallback;
  return args[idx + 1] || fallback;
}

const endpoint = getArg('endpoint', 'http://localhost:3000/api/webhook');
const preset = getArg('preset', 'checkin');
const text = getArg('text', '今天很感謝室友幫我帶了一碗熱湯回來。');
const filePath = getArg('file', '');
const userId = getArg('user', 'U_DEMO_REPLAY_000000000000000000000000');
const groupId = getArg('group', 'C_DEMO_REPLAY_000000000000000000000000');

function makeReplyToken() {
  return crypto.randomBytes(16).toString('hex');
}

function buildPayload() {
  if (filePath) {
    return JSON.parse(fs.readFileSync(path.resolve(filePath), 'utf-8'));
  }

  const common = {
    destination: 'U_DEMO_BOT_DESTINATION_0000000000000000'
  };

  switch (preset) {
    case 'follow':
      return {
        ...common,
        events: [
          {
            type: 'follow',
            replyToken: makeReplyToken(),
            timestamp: Date.now(),
            source: { type: 'user', userId }
          }
        ]
      };

    case 'demo':
      return {
        ...common,
        events: [
          {
            type: 'message',
            replyToken: makeReplyToken(),
            timestamp: Date.now(),
            source: { type: 'user', userId },
            message: { id: 'm1', type: 'text', text: '/demo' }
          }
        ]
      };

    case 'checkin':
      return {
        ...common,
        events: [
          {
            type: 'message',
            replyToken: makeReplyToken(),
            timestamp: Date.now(),
            source: { type: 'user', userId },
            message: { id: 'm1', type: 'text', text }
          }
        ]
      };

    case 'group-join':
      return {
        ...common,
        events: [
          {
            type: 'message',
            replyToken: makeReplyToken(),
            timestamp: Date.now(),
            source: { type: 'group', groupId, userId },
            message: { id: 'm1', type: 'text', text: '加入共好' }
          }
        ]
      };

    case 'group-progress':
      return {
        ...common,
        events: [
          {
            type: 'message',
            replyToken: makeReplyToken(),
            timestamp: Date.now(),
            source: { type: 'group', groupId, userId },
            message: { id: 'm1', type: 'text', text: '今日進度' }
          }
        ]
      };

    default:
      console.error(`❌ 未知的 preset：${preset}`);
      console.error('   可用：follow / demo / checkin / group-join / group-progress，或 --file <path>');
      process.exit(1);
  }
}

const payload = buildPayload();
const body = JSON.stringify(payload);
const signature = crypto.createHmac('sha256', SECRET).update(body).digest('base64');

console.log(`🚀 送出事件到：${endpoint}`);
console.log(`   preset: ${preset}`);
console.log(`   signature (base64): ${signature}`);
console.log(`   payload:`);
console.log(JSON.stringify(payload, null, 2));
console.log('');

try {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-line-signature': signature,
      'user-agent': 'three-good-diary-replay/1.0'
    },
    body
  });
  const resText = await res.text();
  console.log(`📬 回應狀態：${res.status} ${res.statusText}`);
  console.log(`📬 回應內容：${resText}`);
  if (!res.ok) process.exit(1);
} catch (err) {
  console.error(`❌ 送出失敗：${err.message}`);
  console.error('   請確認已先執行 `npm run dev:api` 並監聽 port 3000');
  process.exit(1);
}

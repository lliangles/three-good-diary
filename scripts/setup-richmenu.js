#!/usr/bin/env node
/**
 * 三好感恩共好日記｜Rich Menu 一鍵部署腳本
 *
 * 用法：
 *   1. 確認 .env.local 已填妥 LINE_CHANNEL_ACCESS_TOKEN、LIFF_ID（或 VITE_LIFF_ID）
 *   2. 將 Rich Menu 底圖放在 assets/richmenu.png（2500x1686 推薦尺寸）
 *      若尚未準備，可先執行 `npm run setup:richmenu:image` 產生預設 SVG→PNG 底圖
 *   3. node scripts/setup-richmenu.js
 *
 * 流程：建立 Rich Menu → 上傳底圖 → 設為預設 Rich Menu → 顯示 Rich Menu ID
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

// 嘗試讀取 .env.local（簡易解析，不引入 dotenv 以保持零依賴）
function loadLocalEnv() {
  const envPath = path.join(PROJECT_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    }
  }
}

loadLocalEnv();

const ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const LIFF_ID = process.env.LIFF_ID || process.env.VITE_LIFF_ID;

if (!ACCESS_TOKEN) {
  console.error('❌ 缺少 LINE_CHANNEL_ACCESS_TOKEN，請於 .env.local 或執行環境中設定後再試。');
  process.exit(1);
}

if (!LIFF_ID) {
  console.error('❌ 缺少 LIFF_ID / VITE_LIFF_ID，請於 .env.local 或執行環境中設定後再試。');
  process.exit(1);
}

const LIFF_BASE = `https://liff.line.me/${LIFF_ID}`;

// Rich Menu 版型定義：寬 2500 × 高 843（LINE 支援的 compact 標準），3 欄等寬
const richMenuPayload = {
  size: { width: 2500, height: 843 },
  selected: true,
  name: 'three-good-diary-main',
  chatBarText: '🌱 三好善念選單',
  areas: [
    {
      bounds: { x: 0, y: 0, width: 833, height: 843 },
      action: {
        type: 'message',
        label: '寫今日感恩',
        text: '我想寫今天的感恩日記'
      }
    },
    {
      bounds: { x: 833, y: 0, width: 834, height: 843 },
      action: {
        type: 'uri',
        label: '三好日曆',
        uri: `${LIFF_BASE}`
      }
    },
    {
      bounds: { x: 1667, y: 0, width: 833, height: 843 },
      action: {
        type: 'uri',
        label: '共好夥伴',
        uri: `${LIFF_BASE}/friends`
      }
    }
  ]
};

function authHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
    ...extra
  };
}

async function callLine(method, url, body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: authHeaders(headers),
    body
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`LINE API ${method} ${url} failed: ${res.status} ${text}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function deleteOldDefaultMenu() {
  try {
    const current = await callLine('GET', 'https://api.line.me/v2/bot/user/all/richmenu');
    if (current?.richMenuId) {
      console.log(`🧹 偵測到既有預設 Rich Menu (${current.richMenuId})，先行解除綁定並刪除…`);
      await callLine('DELETE', 'https://api.line.me/v2/bot/user/all/richmenu').catch(() => {});
      await callLine(
        'DELETE',
        `https://api.line.me/v2/bot/richmenu/${encodeURIComponent(current.richMenuId)}`
      ).catch(() => {});
    }
  } catch (err) {
    if (!String(err.message).includes('404')) {
      console.warn(`⚠️ 讀取既有預設 Rich Menu 時出現警告（可忽略）：${err.message}`);
    }
  }
}

async function createRichMenu() {
  const result = await callLine(
    'POST',
    'https://api.line.me/v2/bot/richmenu',
    JSON.stringify(richMenuPayload),
    { 'Content-Type': 'application/json' }
  );
  if (!result?.richMenuId) {
    throw new Error(`建立 Rich Menu 失敗：${JSON.stringify(result)}`);
  }
  return result.richMenuId;
}

async function uploadRichMenuImage(richMenuId, imagePath) {
  if (!fs.existsSync(imagePath)) {
    throw new Error(
      `找不到底圖：${imagePath}\n請執行 \`npm run setup:richmenu:image\` 產生預設底圖，或手動放一張 2500x843 的 PNG。`
    );
  }
  const buffer = fs.readFileSync(imagePath);
  const url = `https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`;
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'image/png' }),
    body: buffer
  });
  if (!res.ok) {
    throw new Error(`上傳 Rich Menu 底圖失敗：${res.status} ${await res.text()}`);
  }
}

async function setDefault(richMenuId) {
  await callLine(
    'POST',
    `https://api.line.me/v2/bot/user/all/richmenu/${encodeURIComponent(richMenuId)}`
  );
}

(async () => {
  console.log('🌱 三好感恩共好日記 Rich Menu 一鍵部署啟動…');
  const imagePath = path.join(PROJECT_ROOT, 'assets', 'richmenu.png');

  await deleteOldDefaultMenu();
  const richMenuId = await createRichMenu();
  console.log(`✅ Rich Menu 建立成功：${richMenuId}`);

  await uploadRichMenuImage(richMenuId, imagePath);
  console.log('✅ 底圖上傳完成');

  await setDefault(richMenuId);
  console.log('✅ 已設為所有使用者的預設 Rich Menu');

  console.log(`\n🎉 完成！Rich Menu ID：${richMenuId}`);
  console.log('   請用你的個人 LINE 加入官方帳號後重啟聊天室，即可看見拇指區三格選單。');
})().catch((err) => {
  console.error(`\n❌ 部署失敗：${err.message}`);
  process.exit(1);
});

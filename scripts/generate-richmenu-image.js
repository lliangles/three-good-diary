#!/usr/bin/env node
/**
 * 三好感恩共好日記｜Rich Menu 底圖生成器
 *
 * 用法：
 *   node scripts/generate-richmenu-image.js
 *
 * 輸出：
 *   assets/richmenu.svg（人類可編輯的向量原始檔）
 *   assets/richmenu.png（LINE Rich Menu 用；若環境缺 sharp 則提供 SVG → PNG 手動指引）
 *
 * 設計：2500 x 843（LINE compact 標準），三格等寬，與三好色系完全一致。
 *   ┌─────────────┬─────────────┬─────────────┐
 *   │ ✍️ 寫今日感恩 │ 📅 三好日曆   │ 💞 共好夥伴 │
 *   └─────────────┴─────────────┴─────────────┘
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(PROJECT_ROOT, 'assets');

const WIDTH = 2500;
const HEIGHT = 843;
const COL_W = WIDTH / 3;

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFBEB"/>
      <stop offset="1" stop-color="#FEF3C7"/>
    </linearGradient>
    <linearGradient id="cta" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F59E0B"/>
      <stop offset="1" stop-color="#D97706"/>
    </linearGradient>
    <linearGradient id="btnCalendar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#FEF3C7"/>
    </linearGradient>
    <linearGradient id="btnFriends" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ECFDF5"/>
      <stop offset="1" stop-color="#D1FAE5"/>
    </linearGradient>
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%">
      <feGaussianBlur stdDeviation="8"/>
    </filter>
  </defs>

  <!-- 全幅背景 -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>

  <!-- 欄 1：寫今日感恩（主 CTA） -->
  <rect x="0" y="0" width="${COL_W}" height="${HEIGHT}" fill="url(#cta)"/>
  <circle cx="${COL_W / 2}" cy="320" r="150" fill="#FFFFFF" opacity="0.18"/>
  <text x="${COL_W / 2}" y="370" text-anchor="middle" font-size="200" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">✍️</text>
  <text x="${COL_W / 2}" y="580" text-anchor="middle" font-size="120" font-weight="900" fill="#FFFFFF" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">寫今日感恩</text>
  <text x="${COL_W / 2}" y="720" text-anchor="middle" font-size="60" fill="#FFF8E7" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">AI 暖心回應・佛光菜根譚</text>

  <!-- 欄 2：三好日曆 -->
  <rect x="${COL_W}" y="0" width="${COL_W}" height="${HEIGHT}" fill="url(#btnCalendar)"/>
  <circle cx="${COL_W * 1.5}" cy="320" r="150" fill="#F59E0B" opacity="0.12"/>
  <text x="${COL_W * 1.5}" y="370" text-anchor="middle" font-size="200" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">📅</text>
  <text x="${COL_W * 1.5}" y="580" text-anchor="middle" font-size="120" font-weight="900" fill="#78350F" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">三好日曆</text>
  <text x="${COL_W * 1.5}" y="720" text-anchor="middle" font-size="60" fill="#B45309" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">月曆・雷達圖・蓮花</text>

  <!-- 欄 3：共好夥伴 -->
  <rect x="${COL_W * 2}" y="0" width="${COL_W}" height="${HEIGHT}" fill="url(#btnFriends)"/>
  <circle cx="${COL_W * 2.5}" cy="320" r="150" fill="#10B981" opacity="0.14"/>
  <text x="${COL_W * 2.5}" y="370" text-anchor="middle" font-size="200" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">💞</text>
  <text x="${COL_W * 2.5}" y="580" text-anchor="middle" font-size="120" font-weight="900" fill="#065F46" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">共好夥伴</text>
  <text x="${COL_W * 2.5}" y="720" text-anchor="middle" font-size="60" fill="#047857" font-family="PingFang TC, Noto Sans TC, Microsoft JhengHei, sans-serif">只見燈號不曝原文</text>

  <!-- 分隔線 -->
  <line x1="${COL_W}" y1="80" x2="${COL_W}" y2="${HEIGHT - 80}" stroke="#FDE68A" stroke-width="4"/>
  <line x1="${COL_W * 2}" y1="80" x2="${COL_W * 2}" y2="${HEIGHT - 80}" stroke="#D1FAE5" stroke-width="4"/>
</svg>`;

if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });
const svgPath = path.join(ASSETS_DIR, 'richmenu.svg');
fs.writeFileSync(svgPath, svg, 'utf-8');
console.log(`✅ 已輸出 SVG 原始檔：${svgPath}`);

// 嘗試用 sharp 轉 PNG；若環境未安裝則給出手動指引（避免強制新增依賴）
let sharpModule = null;
try {
  sharpModule = await import('sharp').then((m) => m.default || m);
} catch {
  sharpModule = null;
}

const pngPath = path.join(ASSETS_DIR, 'richmenu.png');

if (sharpModule) {
  await sharpModule(Buffer.from(svg)).png().toFile(pngPath);
  console.log(`✅ 已輸出 PNG 底圖：${pngPath}`);
} else {
  console.log('\nℹ️  目前環境未安裝 sharp，請選擇以下任一方式產出 PNG：');
  console.log('   A) 一次性安裝：npm i -D sharp，然後再次執行此腳本');
  console.log('   B) 線上轉檔：把 assets/richmenu.svg 上傳到 https://svgtopng.com');
  console.log('   C) 本機轉檔：用瀏覽器開啟 SVG → 截圖 2500x843 → 另存為 assets/richmenu.png');
  console.log('\n   完成後執行：npm run setup:richmenu');
}

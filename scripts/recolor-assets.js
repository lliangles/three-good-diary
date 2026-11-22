#!/usr/bin/env node
/**
 * 批次把 assets/*.svg 從原本的「鮮金 + 翠綠 + 桃粉」替換為
 * Japandi 暖色系：「陶土 + 松葉 + 粉櫻 + 亞麻米」。
 *
 * 保留的品牌錨點（僅在 architecture.svg 出現，不列入替換表）：
 *   #06C755 / #05A848  → LINE
 *   #3ECF8E / #249361  → Supabase
 *   #4285F4 / #1A73E8  → Google Gemini
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const map = [
  // Amber / 鮮金 → 陶土蜜金
  ['#F59E0B', '#BC8F5A'],
  ['#FBBF24', '#D4B896'],
  ['#D97706', '#9B6B3F'],
  ['#B45309', '#7A5533'],
  ['#78350F', '#4A3A2E'],
  ['#92400E', '#6B5A4A'],
  ['#FDE68A', '#E8D4B0'],
  ['#FEF3C7', '#F3E9D7'],
  ['#FFFBEB', '#FAF5EC'],
  ['#FFF8E7', '#FFF8E1'],
  ['#FEF08A', '#FFF3C4'],

  // Pink/Rose → 粉櫻
  ['#DB2777', '#9C6B6B'],
  ['#EC4899', '#B88585'],
  ['#F472B6', '#C99090'],
  ['#F9A8D4', '#D4A5A5'],
  ['#FDA4AF', '#D4A5A5'],
  ['#9D174D', '#7A4A4A'],
  ['#FDF2F8', '#F6EDE7'],
  ['#FBCFE8', '#D4A5A5'],
  ['#B91C1C', '#9C4040'],

  // Emerald / 翠綠 → 松葉
  ['#059669', '#4F6B47'],
  ['#10B981', '#7A9471'],
  ['#34D399', '#9BB593'],
  ['#065F46', '#3F5137'],
  ['#047857', '#4F6B47'],
  ['#ECFDF5', '#EDF2E7'],
  ['#D1FAE5', '#D6DFCE'],
  ['#A7F3D0', '#C3CFBB'],
  ['#F0FDF4', '#ECF0E5'],

  // 藍色系（Gemini info 卡）
  ['#1D4ED8', '#3F5A8C'],
  ['#EFF6FF', '#EDF0F5'],

  // Gray（暖化；Vercel 漸層也會跟著變暖褐，與整體更一致）
  ['#1F2937', '#3F352C'],
  ['#111827', '#2A2219'],
  ['#374151', '#4A4238'],
  ['#6B7280', '#7A6B5A'],
  ['#9CA3AF', '#A89B86'],
  ['#F9FAFB', '#F8F5EE'],
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function recolor(filePath) {
  let src = fs.readFileSync(filePath, 'utf8');
  let hits = 0;
  for (const [oldHex, newHex] of map) {
    const re = new RegExp(escapeRegex(oldHex), 'gi');
    const matches = src.match(re);
    if (matches) {
      hits += matches.length;
      src = src.replace(re, newHex);
    }
  }
  fs.writeFileSync(filePath, src, 'utf8');
  return hits;
}

const assetsDir = path.resolve(__dirname, '..', 'assets');
const svgs = fs.readdirSync(assetsDir).filter(f => f.endsWith('.svg'));

console.log('Japandi palette v2 recolor');
console.log('  砂陶土 + 松葉 + 粉櫻 + 亞麻米');
console.log('-'.repeat(60));

let total = 0;
for (const f of svgs) {
  const fp = path.join(assetsDir, f);
  const hits = recolor(fp);
  total += hits;
  console.log(`  ${f.padEnd(28)} ${hits} 處換色`);
}

console.log('-'.repeat(60));
console.log(`完成：${svgs.length} 個 SVG，${total} 處換色`);
console.log('\n下一步：npm run render:assets 重新生成 PNG');

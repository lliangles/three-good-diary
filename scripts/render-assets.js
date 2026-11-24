#!/usr/bin/env node
/**
 * 三好感恩共好日記｜SVG → PNG 批次渲染腳本
 *
 * 用途：讀取 assets/*.svg，產出對應尺寸的 PNG 檔供：
 *   - LINE OA 頭貼（avatar）
 *   - LINE OA 封面（cover）
 *   - LIFF App Icon
 *   - Rich Menu 底圖
 *   - 瀏覽器 Favicon（若環境支援）
 *
 * 用法：node scripts/render-assets.js
 * 需求：sharp（已列入 devDependencies）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS = path.resolve(__dirname, '..', 'assets');

// (svgName, pngName, targetSize)
const targets = [
  { svg: 'oa-avatar.svg',  png: 'oa-avatar.png',  width: 640,  height: 640  },
  { svg: 'oa-cover.svg',   png: 'oa-cover.png',   width: 1500, height: 600  },
  { svg: 'liff-icon.svg',  png: 'liff-icon.png',  width: 1024, height: 1024 },
  { svg: 'richmenu.svg',   png: 'richmenu.png',   width: 2500, height: 843  },
  { svg: 'favicon.svg',    png: 'favicon.png',    width: 180,  height: 180  },
  { svg: 'architecture.svg', png: 'architecture.png', width: 1600, height: 900 },
  { svg: 'user-journey.svg', png: 'user-journey.png', width: 1600, height: 900 },
  { svg: 'user-guide.svg', png: 'user-guide.png', width: 1080, height: 1080 },
  { svg: 'user-guide-wide.svg', png: 'user-guide-wide.png', width: 1920, height: 1080 }
];

let ok = 0;
let skipped = 0;
let failed = 0;

for (const t of targets) {
  const svgPath = path.join(ASSETS, t.svg);
  const pngPath = path.join(ASSETS, t.png);
  if (!fs.existsSync(svgPath)) {
    console.log(`⏭️  略過 ${t.svg}（尚未存在）`);
    skipped += 1;
    continue;
  }
  try {
    await sharp(svgPath, { density: 384 })
      .resize(t.width, t.height, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png({ quality: 95 })
      .toFile(pngPath);
    const size = fs.statSync(pngPath).size;
    console.log(`✅ ${t.png.padEnd(24)} ${t.width}×${t.height}  (${Math.round(size / 1024)} KB)`);
    ok += 1;
  } catch (err) {
    console.error(`❌ ${t.svg}: ${err.message}`);
    failed += 1;
  }
}

console.log(`\n完成：${ok} 張成功，${skipped} 張略過，${failed} 張失敗`);

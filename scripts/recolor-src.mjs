import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const map = [
  ['#F59E0B','#BC8F5A'],['#FBBF24','#D4B896'],['#D97706','#9B6B3F'],['#B45309','#7A5533'],
  ['#78350F','#4A3A2E'],['#92400E','#6B5A4A'],['#FDE68A','#E8D4B0'],['#FEF3C7','#F3E9D7'],
  ['#FFFBEB','#FAF5EC'],['#FFF8E7','#FFF8E1'],['#FEF08A','#FFF3C4'],
  ['#DB2777','#9C6B6B'],['#EC4899','#B88585'],['#F472B6','#C99090'],['#F9A8D4','#D4A5A5'],
  ['#FDA4AF','#D4A5A5'],['#9D174D','#7A4A4A'],['#FDF2F8','#F6EDE7'],['#FBCFE8','#D4A5A5'],
  ['#B91C1C','#9C4040'],
  ['#059669','#4F6B47'],['#10B981','#7A9471'],['#34D399','#9BB593'],['#065F46','#3F5137'],
  ['#047857','#4F6B47'],['#ECFDF5','#EDF2E7'],['#D1FAE5','#D6DFCE'],['#A7F3D0','#C3CFBB'],
  ['#F0FDF4','#ECF0E5'],
  ['#1D4ED8','#3F5A8C'],['#EFF6FF','#EDF0F5'],
  ['#1F2937','#3F352C'],['#111827','#2A2219'],['#374151','#4A4238'],
  ['#6B7280','#7A6B5A'],['#9CA3AF','#A89B86'],['#F9FAFB','#F8F5EE'],['#DC2626','#9C4040']
];

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function recolor(fp) {
  let src = fs.readFileSync(fp, 'utf8');
  let hits = 0;
  for (const [o, n] of map) {
    const re = new RegExp(escapeRegex(o), 'gi');
    const m = src.match(re);
    if (m) { hits += m.length; src = src.replace(re, n); }
  }
  fs.writeFileSync(fp, src, 'utf8');
  return hits;
}

function walk(dir) {
  const files = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...walk(fp));
    else if (/\.(vue|css|js)$/.test(e.name)) files.push(fp);
  }
  return files;
}

const root = path.resolve(__dirname, '..', 'src');
let total = 0;
for (const f of walk(root)) {
  const h = recolor(f);
  if (h > 0) { console.log(`  ${h.toString().padStart(3)} x ${path.relative(root, f)}`); total += h; }
}
console.log(`\n共 ${total} 處換色`);

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const map = [
  ['#F59E0B','#BC8F5A'],['#FBBF24','#D4B896'],['#D97706','#9B6B3F'],['#B45309','#7A5533'],
  ['#78350F','#4A3A2E'],['#92400E','#6B5A4A'],['#FDE68A','#E8D4B0'],['#FEF3C7','#F3E9D7'],
  ['#FFFBEB','#FAF5EC'],['#FFF8E7','#FFF8E1'],
  ['#DB2777','#9C6B6B'],['#EC4899','#B88585'],['#F472B6','#C99090'],['#F9A8D4','#D4A5A5'],
  ['#9D174D','#7A4A4A'],['#FDF2F8','#F6EDE7'],['#B91C1C','#9C4040'],['#be185d','#9C6B6B'],
  ['#059669','#4F6B47'],['#10B981','#7A9471'],['#34D399','#9BB593'],['#065F46','#3F5137'],
  ['#047857','#4F6B47'],['#ECFDF5','#EDF2E7'],['#D1FAE5','#D6DFCE'],['#A7F3D0','#C3CFBB'],
  ['#F0FDF4','#ECF0E5'],
  ['#1F2937','#3F352C'],['#374151','#4A4238'],['#6B7280','#7A6B5A'],['#9CA3AF','#A89B86'],
  ['#E5E7EB','#D8CEBE'],['#F3F4F6','#F0E9DC']
];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function walk(d){const r=[];for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())r.push(...walk(p));else if(/\.(js|json)$/.test(e.name))r.push(p);}return r;}
const target = path.resolve(__dirname, '..', 'api');
let total=0;
for (const f of walk(target)) {
  let s = fs.readFileSync(f,'utf8');
  let hits = 0;
  for (const [o,n] of map) { const re = new RegExp(esc(o),'gi'); const m=s.match(re); if (m){hits+=m.length; s=s.replace(re,n);} }
  if (hits>0) { fs.writeFileSync(f,s,'utf8'); console.log(`  ${hits.toString().padStart(3)} x ${path.relative(target, f)}`); total+=hits; }
}
console.log(`\n共 ${total} 處`);

// 检查风物志每一条是否有解锁的地方（在 src 里被 unlockLore / sight / lore 数组等引用）
// 用法：node tools/audit_lore.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { LORE, LORE_HIDDEN } = await import(pathToFileURL(path.join(ROOT, 'src', 'lore.js')).href);
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js') && f !== 'lore.js') files.push(p); } };
walk(path.join(ROOT, 'src'));
const text = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const missing = [];
for (const [id, L] of Object.entries(LORE)) {
  if (LORE_HIDDEN.includes(L.cat)) continue;
  if (!new RegExp(`['"\`]${id}['"\`]`).test(text)) missing.push(`${id}\t${L.cat}\t${L.title}`);
}
console.log(missing.length ? missing.join('\n') : '全部有解锁的地方');

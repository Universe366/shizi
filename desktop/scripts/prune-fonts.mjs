// 打包后裁掉 KaTeX 的 ttf/woff，只保留 woff2。
// Chromium/Chrome 110+ 一律优先加载 woff2，其余格式只是历史兜底。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.resolve(here, '..', 'out', 'renderer', 'assets');

if (!fs.existsSync(assets)) {
  console.log('[prune-fonts] 缺少 out/renderer/assets，跳过');
  process.exit(0);
}

let removed = 0;
let bytes = 0;
for (const name of fs.readdirSync(assets)) {
  if (!/\.(ttf|woff)$/i.test(name)) continue;
  const file = path.join(assets, name);
  bytes += fs.statSync(file).size;
  fs.rmSync(file);
  removed += 1;
}
console.log(`[prune-fonts] 删除 ${removed} 个字体文件，节省 ${(bytes / 1024 / 1024).toFixed(2)} MB`);

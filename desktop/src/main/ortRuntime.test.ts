import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
  app: { getPath: () => process.cwd(), getAppPath: () => process.cwd() },
  session: { defaultSession: { fetch: vi.fn() } }
}));

import { ortRuntimeFiles, ortRuntimeVersion } from './ortRuntime';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function sha256(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

describe('onnx 运行时清单', () => {
  it('与本地安装的 onnxruntime 版本一致', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(root, 'node_modules', 'onnxruntime-node', 'package.json'), 'utf8')
    ) as { version: string };
    expect(ortRuntimeVersion).toBe(pkg.version);
  });

  it('每个文件都能在 node_modules 里按哈希对上（防止清单漂移）', () => {
    expect(ortRuntimeFiles.length).toBeGreaterThan(25);
    for (const file of ortRuntimeFiles) {
      const installed = path.join(root, 'node_modules', file.pkg, file.path);
      expect(fs.existsSync(installed), installed).toBe(true);
      expect(fs.statSync(installed).size, installed).toBe(file.size);
      expect(sha256(installed), installed).toBe(file.sha256);
    }
  });

  it('不包含 DirectML / dxcompiler（本地向量化只走 CPU）', () => {
    const names = ortRuntimeFiles.map((file) => file.path.toLowerCase());
    expect(names.some((name) => name.includes('directml') || name.includes('dxcompiler'))).toBe(false);
  });
});

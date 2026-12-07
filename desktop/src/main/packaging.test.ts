import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 打包体积约束：以下排除项是 0.220.x 安装包瘦身（207MB → 137MB）的结果。
 * 删掉任何一条都会让体积反弹，原因见 desktop/AGENTS.md「打包体积约束」。
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  fs.readFileSync(path.resolve(here, '..', '..', 'package.json'), 'utf8')
) as {
  scripts?: Record<string, string>;
  build?: {
    files?: string[];
    extraResources?: Array<{ filter?: string[] }>;
    asarUnpack?: string[];
    compression?: string;
    electronLanguages?: string[];
  };
};
const build = pkg.build ?? {};

describe('packaging budget', () => {
  it('keeps the electron-builder size guards', () => {
    const files = build.files ?? [];
    for (const pattern of [
      '!node_modules/onnxruntime-node/bin/napi-v6/darwin/**',
      '!node_modules/onnxruntime-node/bin/napi-v6/linux/**',
      '!node_modules/onnxruntime-node/bin/napi-v6/win32/arm64/**',
      '!node_modules/onnxruntime-node/bin/napi-v6/win32/x64/DirectML.dll',
      '!node_modules/onnxruntime-node/bin/napi-v6/win32/x64/dxcompiler.dll',
      '!node_modules/katex/**',
      '!node_modules/ffmpeg-static/**',
      '!node_modules/onnxruntime-node/**',
      '!node_modules/onnxruntime-common/**',
      '!node_modules/**/*.map',
      '!node_modules/pdf-parse/test/**',
      '!node_modules/opencc-js/dist/esm/**'
    ]) {
      expect(files).toContain(pattern);
    }
  });

  it('ships only the two UI locales', () => {
    expect(build.electronLanguages).toEqual(['zh-CN', 'en-US']);
  });

  it('uses maximum compression', () => {
    expect(build.compression).toBe('maximum');
  });

  it('does not bundle yt-dlp (downloaded on first use)', () => {
    const filters = (build.extraResources ?? []).flatMap((entry) => entry.filter ?? []);
    expect(filters).toContain('!yt-dlp/**');
  });

  it('keeps native runtimes out of the package (downloaded on first use)', () => {
    expect(build.asarUnpack ?? []).toEqual([]);
  });

  it('keeps the postbuild font prune wired', () => {
    expect(pkg.scripts?.postbuild ?? '').toContain('prune-fonts');
  });
});

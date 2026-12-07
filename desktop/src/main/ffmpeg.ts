import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { app } from 'electron';
import { downloadTo, type RemoteFile } from './localAsrSetup';
import { toolsDir } from './toolsDir';

/**
 * FFmpeg 运行时：安装包里不再带 100MB+ 的 ffmpeg.exe，首次用到时从 npm 镜像
 * 下载固定版本的 gzip 包（约 40MB），校验后解出 ffmpeg.exe。
 *
 * 版本：FFmpeg 9.0.2 essentials（gyan.dev 构建，GPLv3；经 @seankit/ffmpeg-win32-x64 重打包）。
 */
const VERSION = '9.0.2';
const PACKAGE = '@seankit/ffmpeg-win32-x64';
const EXE_SIZE = 105_423_872;
const EXE_SHA256 = '3256173f3f8bffd7df12227c68adf68025edb1832273a9530688a7bb1ed8edec';
const ARCHIVE: RemoteFile = {
  size: 39_620_338,
  sha256: '9a037451895b21fbfe839d7c95ec2cb314d57ad2a682126b160f1feb1cbf432f',
  urls: [
    `https://registry.npmmirror.com/${PACKAGE}/-/${PACKAGE.split('/').pop()}-${VERSION}.tgz`,
    `https://registry.npmjs.org/${PACKAGE}/-/${PACKAGE.split('/').pop()}-${VERSION}.tgz`
  ]
};

let pending: Promise<string> | null = null;

function sizeOf(file: string): number {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
}

function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/** 已有可用的 FFmpeg 时直接返回路径；不会触发下载。 */
export function cachedFfmpeg(): string {
  const candidates: string[] = [];
  try {
    if (process.resourcesPath) candidates.push(path.join(process.resourcesPath, 'ffmpeg', 'ffmpeg.exe'));
  } catch {
    // 测试环境没有 resourcesPath
  }
  const devBinary = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  try {
    candidates.push(path.join(app.getAppPath(), 'node_modules', 'ffmpeg-static', devBinary));
  } catch {
    // 测试环境没有 app
  }
  try {
    // 只有开发/测试才认工作目录里的 ffmpeg-static；安装版必须用下载缓存。
    if (!app.isPackaged) {
      candidates.push(path.join(process.cwd(), 'node_modules', 'ffmpeg-static', devBinary));
    }
  } catch {
    candidates.push(path.join(process.cwd(), 'node_modules', 'ffmpeg-static', devBinary));
  }
  try {
    candidates.push(path.join(toolsDir(), `ffmpeg-${VERSION}.exe`));
  } catch {
    // 测试环境没有 userData
  }
  for (const candidate of candidates) {
    const size = sizeOf(candidate);
    const isDevBinary = candidate.split(path.sep).includes('ffmpeg-static');
    if (size === EXE_SIZE || (isDevBinary && size > 10 * 1024 * 1024)) {
      return candidate;
    }
  }
  return '';
}

/** 返回可执行的 FFmpeg 路径；缺失时下载并校验（并发调用共享同一次下载）。 */
export function ensureFfmpeg(
  onProgress?: (percent: number, message: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const hit = cachedFfmpeg();
  if (hit) return Promise.resolve(hit);
  if (!pending) {
    pending = install(onProgress, signal).finally(() => {
      pending = null;
    });
  }
  return pending;
}

function readTarString(header: Buffer, offset: number, length: number): string {
  const end = header.indexOf(0, offset);
  const stop = end === -1 || end > offset + length ? offset + length : end;
  return header.subarray(offset, stop).toString('utf8');
}

/** 从 npm tarball 里取出 package/bin/ffmpeg.exe（完整解压会占两倍内存）。 */
function extractFfmpeg(gz: Buffer): Buffer {
  const tar = gunzipSync(gz);
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const name = readTarString(header, 0, 100);
    const size = Number.parseInt(readTarString(header, 124, 12).trim(), 8) || 0;
    const type = String.fromCharCode(header[156] || 48);
    const dataStart = offset + 512;
    if ((type === '0' || type === '\0') && name.endsWith('/ffmpeg.exe')) {
      return Buffer.from(tar.subarray(dataStart, dataStart + size));
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  throw new Error('FFmpeg 压缩包里没有 ffmpeg.exe');
}

async function install(
  onProgress: ((percent: number, message: string) => void) | undefined,
  signal: AbortSignal | undefined
): Promise<string> {
  const dir = toolsDir();
  const exe = path.join(dir, `ffmpeg-${VERSION}.exe`);
  if (sizeOf(exe) === EXE_SIZE && sha256(fs.readFileSync(exe)) === EXE_SHA256) return exe;
  fs.rmSync(exe, { force: true });
  const archive = path.join(dir, `ffmpeg-${VERSION}.tgz`);
  if (!(sizeOf(archive) === ARCHIVE.size && sha256(fs.readFileSync(archive)) === ARCHIVE.sha256)) {
    try {
      await downloadTo(
        ARCHIVE,
        archive,
        'ffmpeg',
        (progress) => onProgress?.(Math.min(92, progress.percent), progress.message),
        signal
      );
    } catch (error) {
      throw new Error(
        `FFmpeg 下载失败（首次使用需要联网，约 40MB）：${(error as Error)?.message || error}`,
        { cause: error }
      );
    }
  }
  onProgress?.(94, '解压 FFmpeg…');
  const data = extractFfmpeg(fs.readFileSync(archive));
  if (data.length !== EXE_SIZE || sha256(data) !== EXE_SHA256) {
    fs.rmSync(archive, { force: true });
    throw new Error('FFmpeg 校验失败，请重试');
  }
  const temp = `${exe}.tmp`;
  fs.writeFileSync(temp, data, { mode: 0o755 });
  fs.renameSync(temp, exe);
  fs.rmSync(archive, { force: true });
  onProgress?.(100, 'FFmpeg 就绪');
  return exe;
}

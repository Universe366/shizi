import fs from 'node:fs';
import path from 'node:path';
import { downloadTo, type RemoteFile } from './localAsrSetup';
import { toolsDir } from './toolsDir';

/**
 * 本地向量推理运行时（onnxruntime-node，win32-x64）。
 * 模型本来就是按需下载；运行时也不再随安装包分发，首次用到时从 npm 镜像按文件下载。
 * 版本与文件哈希固定，下载后逐个校验。
 */
const VERSION = '1.31.1';

interface OrtFile {
  pkg: string;
  path: string;
  size: number;
  sha256: string;
}

const FILES: OrtFile[] = [
  { pkg: 'onnxruntime-node', path: 'package.json', size: 1593, sha256: '41aedb3e877786245ab4dc0f533cda63f7d971b5c5fec171eafca9fb9572a8d5' },
  { pkg: 'onnxruntime-node', path: 'dist/index.js', size: 1602, sha256: '019eb02133b94b1f7fdf2d89eb93b590ce1288d271f7b280647fb3978e6391fa' },
  { pkg: 'onnxruntime-node', path: 'dist/backend.js', size: 6316, sha256: '67e1c8bf72817a4dd0d598aa660ba431a9b3e90c6504e002a902e13bee523cf2' },
  { pkg: 'onnxruntime-node', path: 'dist/binding.js', size: 1590, sha256: '2a85ac5de943c7222aae5ca2897f52d73891f528d4295b701fab077470c668c0' },
  { pkg: 'onnxruntime-node', path: 'dist/version.js', size: 361, sha256: 'd83ca5483dba1d108ec2cac1b6d0f3e11d865546e897683a6ec825c93193723c' },
  { pkg: 'onnxruntime-node', path: 'bin/napi-v6/win32/x64/onnxruntime_binding.node', size: 358200, sha256: '8d9f996ff7dcc60c4899aa87aa7abe07d806f9c314882f44a001d0fd8a23d16f' },
  { pkg: 'onnxruntime-node', path: 'bin/napi-v6/win32/x64/onnxruntime.dll', size: 31736672, sha256: 'beb6e1edba0e74c132453fe4df113da2ea2b99ef8ea7dfc25696a872efd11c45' },
  { pkg: 'onnxruntime-common', path: 'package.json', size: 977, sha256: 'c8e59240260cd3d230f1417765e0dbe098323ef65a5785991059de1bd5d7cde0' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/backend-impl.js', size: 7357, sha256: '7ec5d5b37145f23fb776d11cb8dab749caa162fade9eddab100d8edfe56c3de4' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/backend.js', size: 433, sha256: '325aaee7a2649ea27629666f3ca01c0d80b9751e704ce502e43a8352390749b4' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/env-impl.js', size: 969, sha256: '35cd8cac33973538eab471b68622c86c35a6896f4307d1a74c9ca0eda7abbac6' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/env.js', size: 366, sha256: '22c7647f8ca1c1b83b437a92b95fee1457fcb72866fa029616b8f146dc609be8' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/index.js', size: 2008, sha256: '4c532c6b100d176594e0175757fe373d09e12abd5277695c376a40affddfaace' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/inference-session-impl.js', size: 9960, sha256: '80455e8b5278e66721c1f680765fb430502771edb2854683652cec696474d971' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/inference-session.js', size: 467, sha256: '458be26f316c5068d32a56ddbc30ca0aa687c636e079b3d161a69f0f14a683f1' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/lora-adapter-impl.js', size: 1104, sha256: '490c28348ae9681d8b73f5c15e31c093a3a27cb90af3d77e9a284b28899d4cad' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/lora-adapter.js', size: 432, sha256: '18c3f4b891c2a9f758fd223061f006b40b36cff39aed46c42cda50e9546d8668' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/onnx-model.js', size: 211, sha256: '667f5fdac4b6df25e17f8a864d4dc619507f541f9fa0aafb6d3572fcca1e25e5' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/onnx-value.js', size: 211, sha256: '8446854766f4955ce438a7338216f49223767ecc508bb502b73a3dc1a1f1998e' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-conversion-impl.js', size: 8067, sha256: '9815e72c0bb91896035de93b3113a2256a1a998bc53c7b5e6bf5fb4e93714766' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-conversion.js', size: 218, sha256: '28cc462d4a9ea556ecc86c0e6d16a51d61b58d5bc5b4b7b48976b14bc8035bdc' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-factory-impl.js', size: 11656, sha256: 'a3204838a2c14416e4e61c968dc17c663ab3c9b8b2c4a8b7f2a1c5b06e3e5173' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-factory.js', size: 215, sha256: '13b8d735350b828a49bda8aeec50b1dac888cf42268006efc4312f50a88b6906' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-impl-type-mapping.js', size: 2995, sha256: '333110edbbffdb7575ea340cb341bcaf691862d6594a649db28097f7d8cb19b7' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-impl.js', size: 16458, sha256: '11645352ba5d08971344717d3339f86aac560f84f29229b2ebe07f1ec8aa8905' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-utils-impl.js', size: 2213, sha256: 'e7b1db989d33d54bdd1807b080a0989ff0b10d5f7dd8c93b92bbf293103aa4d5' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor-utils.js', size: 213, sha256: 'd3f577e90dc2257c72ac728e5e6355c34af0342d971158d9f22b69d22aa97b8d' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/tensor.js', size: 393, sha256: '9097114de356750f36f28776fa6ccd08d13694f0f9aac9e7669c30b6c43153f7' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/trace.js', size: 2496, sha256: 'faecd0df94998d786e2085d56aa6003449f1ac3b35c350e0d2762498604e5d72' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/type-helper.js', size: 212, sha256: '7f786da8d2a611ad751c70a74edf4d9acfccd26be8e5c6b1cb730f982892bf32' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/version.js', size: 361, sha256: 'd83ca5483dba1d108ec2cac1b6d0f3e11d865546e897683a6ec825c93193723c' },
  { pkg: 'onnxruntime-common', path: 'dist/cjs/package.json', size: 20, sha256: '091a04fa67c7907b98e106fcff8b964e13129754fce72d24f3025b97c4887fa3' },
];

const TOTAL_BYTES = FILES.reduce((sum, file) => sum + file.size, 0);

export const ortRuntimeVersion = VERSION;
export const ortRuntimeFiles = FILES;

export function ortRuntimeDir(): string {
  return path.join(toolsDir(), 'onnxruntime', VERSION);
}

function installedPath(dir: string, file: OrtFile): string {
  return path.join(dir, 'node_modules', file.pkg, file.path);
}

function sizeOf(file: string): number {
  try {
    return fs.statSync(file).size;
  } catch {
    return 0;
  }
}

/** 运行时是否完整（只做体积检查，哈希在下载时校验）。 */
export function ortRuntimeReady(): boolean {
  const dir = ortRuntimeDir();
  if (!fs.existsSync(path.join(dir, '.ready'))) return false;
  return FILES.every((file) => sizeOf(installedPath(dir, file)) === file.size);
}

function remoteFor(file: OrtFile): RemoteFile {
  const npmmirror =
    'https://registry.npmmirror.com/' + file.pkg + '/' + VERSION + '/files/' + file.path;
  const unpkg = 'https://unpkg.com/' + file.pkg + '@' + VERSION + '/' + file.path;
  const jsdelivr = 'https://cdn.jsdelivr.net/npm/' + file.pkg + '@' + VERSION + '/' + file.path;
  // npmmirror 目前对 onnxruntime-common 的文件接口返回 403，优先走 unpkg；jsDelivr 只做兜底。
  const urls =
    file.pkg === 'onnxruntime-common' ? [unpkg, jsdelivr, npmmirror] : [npmmirror, unpkg, jsdelivr];
  return { size: file.size, sha256: file.sha256, urls };
}

let pending: Promise<string> | null = null;

/** 下载并校验运行时；并发调用共享同一次下载。 */
export function ensureOrtRuntime(
  onProgress?: (percent: number, message: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const dir = ortRuntimeDir();
  if (ortRuntimeReady()) return Promise.resolve(dir);
  if (!pending) {
    pending = install(dir, onProgress, signal).finally(() => {
      pending = null;
    });
  }
  return pending;
}

async function install(
  dir: string,
  onProgress: ((percent: number, message: string) => void) | undefined,
  signal: AbortSignal | undefined
): Promise<string> {
  let done = 0;
  for (let index = 0; index < FILES.length; index += 1) {
    const file = FILES[index];
    const target = installedPath(dir, file);
    if (sizeOf(target) === file.size) {
      done += file.size;
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const base = done;
    try {
      await downloadTo(
        remoteFor(file),
        target,
        'ort:' + file.pkg + ':' + file.path,
        (progress) =>
          onProgress?.(
            Math.min(99, Math.round(((base + progress.received) / TOTAL_BYTES) * 100)),
            '本地推理组件 ' + (index + 1) + '/' + FILES.length
          ),
        signal
      );
    } catch (error) {
      throw new Error(
        `本地推理组件下载失败（${file.path}，首次使用需要联网）：${(error as Error)?.message || error}`,
        { cause: error }
      );
    }
    done += file.size;
  }
  fs.writeFileSync(
    path.join(dir, '.ready'),
    JSON.stringify({ version: VERSION, files: FILES.length, at: Date.now() }),
    'utf8'
  );
  onProgress?.(100, '本地推理组件就绪');
  return dir;
}

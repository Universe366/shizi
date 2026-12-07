# vendor/ffmpeg

插件使用的 FFmpeg.wasm（单线程 core，GPL-2.0-or-later）。

- `ffmpeg-api.js` / `ffmpeg-worker.js` / `ffmpeg-core.js`：@ffmpeg/ffmpeg 0.12 包装层与官方 core，
  已按 [`verify/patch-ffmpeg-vendor.mjs`](../../../verify/patch-ffmpeg-vendor.mjs) 打过 MV3/CSP 补丁；
  重新安装官方包后必须重新执行该脚本，不要直接覆盖。
- `ffmpeg-core.wasm`：官方 core 经 binaryen `wasm-opt` 压缩（只影响体积，不改行为）：

  ```bash
  # binaryen 132.0.0
  wasm-opt -Oz --strip-debug ffmpeg-core.wasm -o ffmpeg-core.wasm
  ```

  原 32,232,419 B → 28,720,241 B（-10.9%）。
  **不要加 `--all-features`**：会启用 compact imports，Chrome 110 实例化时报
  `Invalid import kind 127`（已实测）。

- 验证：`node verify/ffmpeg-remux-test.mjs`（10/10，真实 Chrome 重封装）与
  `node verify/panel-test.js`（478 项）。

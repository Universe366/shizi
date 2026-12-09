# 文档索引

> 适用版本：桌面 0.221.0 / 插件 2.20.16。先读根目录 [AGENTS.md](../AGENTS.md) 与 [HANDOFF.md](../HANDOFF.md)。

## 当前文档

| 文档 | 用途 |
|---|---|
| [REPO-MAP.md](REPO-MAP.md) | 目录地图、文档选择、维护规则 |
| [UI-SYSTEM.md](UI-SYSTEM.md) | UI 设计变量、统一规则、迁移范围与 2026-12 复核 |
| [SETTINGS-IA.md](SETTINGS-IA.md) | 设置页信息架构：常用项、高级抽屉与分组映射 |
| [AI-NATIVE.md](AI-NATIVE.md) | AI 原生浏览路线图：三层 AI、浏览器差距矩阵、Phase 1–4 |
| [BROWSER-FLOW.md](BROWSER-FLOW.md) | 浏览闭环规划与落地 |
| [BROWSER-CLEANUP.md](BROWSER-CLEANUP.md) | 浏览器旧逻辑清理清单 |
| [UI-GUIDE.md](UI-GUIDE.md) | 起始页 / 设置 / 对话 / 成片 / 浏览器的界面结构与改动入口 |
| [DATA-MODEL.md](DATA-MODEL.md) | SQLite 表、迁移、备份与恢复 |
| [QUALITY.md](QUALITY.md) | 当前测试基线、技术债与拆分顺序 |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | 桌面/插件/桥/字幕/AI/ASR/更新/发布的故障排查 |
| [MAINTAINERS.md](MAINTAINERS.md) | 发布、签名、版本与 Release 检查 |
| [SIGNING.md](SIGNING.md) | Windows 签名与安装包说明 |
| [../desktop/docs/ARCHITECTURE.md](../desktop/docs/ARCHITECTURE.md) | 桌面端模块边界与数据流 |
| [../desktop/docs/SUMMARY-FLOW.md](../desktop/docs/SUMMARY-FLOW.md) | 字幕总结全流程 |
| [../desktop/docs/BRIDGE.md](../desktop/docs/BRIDGE.md) | 插件 ↔ 桌面桥协议 |
| [../desktop/docs/PLATFORM.md](../desktop/docs/PLATFORM.md) | 平台化子系统（扩展/插件/市场/Agent） |
| [../desktop/docs/PLUGINS.md](../desktop/docs/PLUGINS.md) | 应用插件与浏览器扩展 |
| [../desktop/docs/AGENT-API.md](../desktop/docs/AGENT-API.md) | 本地 Agent HTTP/MCP |
| [EXTENSION-DESKTOP-ALIGNMENT.md](EXTENSION-DESKTOP-ALIGNMENT.md) | 插件与桌面端对齐：连接/数据/能力三层与分阶段计划 |
| [EXTENSION-REFACTOR-PLAN.md](EXTENSION-REFACTOR-PLAN.md) | 历史计划（0.162 时代），仅追溯；当前实现以 ALIGNMENT/README 为准 |
| [EXTENSION-PARITY.md](EXTENSION-PARITY.md) | 插件—桌面端功能差异、已修问题与暂缓项（最后核对 0.162.57） |
| [../desktop/docs/PLATFORMS.md](../desktop/docs/PLATFORMS.md) | AI / 检索 / ASR 平台目录 |

## 历史归档

只用于追溯，不代表当前实现：

- [archive/](archive/)：旧验收、UI 审计、功能矩阵、品牌迁移记录
- [../desktop/docs/archive/](../desktop/docs/archive/)：0.30.x 验收、PARITY、REBRAND

## 本地工作区（不进 Git）

仓库外层通常还有：

- `tools/`：CDP 验证脚本，见 `../tools/README.md`
- `artifacts/`：截图与审计 JSON，见 `../artifacts/README.md`

这些内容不要提交到仓库。可重新生成的产物由 `npm run clean` 统一清理：

```bash
cd repo/desktop
npm run clean
```

会清掉 `out/`、`release/`、`resources/extension/`、`resources/page-bridge.js`、`resources/tray.png`、`verify/build/` 和 `shizi-extension/_metadata/`。`node_modules/` 与 `resources/yt-dlp/` 保留；前者删了要 `npm ci`，后者删了下次构建会重新下载 23MB。

## 文档维护约定

1. 当前文档只写“现在怎么做”；过期内容移到 `docs/archive/` 或 `desktop/docs/archive/`。
2. 版本号、测试数、分组数必须和代码一致；改完至少更新 HANDOFF、QUALITY、README。
3. 不提交安装包、截图、探针、日志和真实用户数据。
4. 新增 Markdown 相对链接后，跑一次链接检查；不要留死链。

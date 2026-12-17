# 运行典籍 · 项目避错记录

本文件记录本项目开发与运行中独立发生的失败、原因、修复与验收证据。不得写入 API Key、登录凭据或不必要的私密信息。

## 2026-09-09 · UI 预览误用已有编译器端口

- Task: 为典境新版 UI 启动独立本地预览，保留现有服务。
- Stage: 启动运行典籍预览服务。
- Expected: 预览使用新界面构建。
- Observed failure and evidence: 4173 端口已有服务，启动返回 EADDRINUSE；旧服务仍可返回 HTTP 200，因此仅测 200 不能证明新版已加载。
- Root cause: 沿用了原项目默认端口，没有为此次预览隔离编译器端口。
- Attempts: 未停止已有 4173 服务。
- Solution: 预览编译器使用 4187，主站预览通过环境变量定向到该实例，并对入口资源哈希进行核对。
- Verification: 4187 独立服务已启动；8807 主站通过该实例返回新版运行典籍页面，页面引用的四个 JS/CSS 与 dist-ui-preview 的字节内容完全一致；存档 API 正常。
- Prevention rule: 多实例界面预览使用独立端口和独立构建目录，HTTP 状态须与实际资源引用共同验收。
- Status: resolved

## 2026-09-09 · 多入口构建调整了新旧样式的加载顺序

- Task: 统一运行典籍的界面样式。
- Stage: 检查预览构建的真实 HTML 引用。
- Expected: 原样式先加载，升级样式后加载。
- Observed failure and evidence: Vite 多入口构建把共享 edition.css 提前，旧 compiler CSS 位于其后，可覆盖新样式；构建本身未报错。
- Root cause: 三个 HTML 各自引入两份样式，构建拆分共享依赖后改变了预期层叠顺序。
- Attempts: 未把构建成功等同于新样式生效。
- Solution: 以 edition.css 为唯一入口，在文件顶部导入原样式，升级规则随后定义，统一成一份有确定顺序的 CSS。
- Verification: 三个构建入口各只有一份 CSS；原样式在前，edition 升级规则在后；通过 8807 代理读取的 CSS 与构建文件逐字节一致。
- Prevention rule: 涉及多入口共享样式时，验收构建产物的实际引用顺序，不只检查源 HTML 顺序。
- Status: resolved

# PARALLAX · 项目失败与解法日志

本日志只记录真实发生且影响产品、数据、运行或验收的独立失败。重复重跑归并到同一条；未经用户验收边界的证据，不标记为已解决。

## 2026-08-24 · 首轮 TypeScript 构建被 DOM 空值类型阻断

- Task: 构建 PARALLAX 交互前端。
- Stage: 首轮 `npm test` 类型检查。
- Expected: 数据门禁与 TypeScript 检查全部通过。
- Observed failure and evidence: 数据门禁通过，但 `src/main.ts` 的应用挂载节点与表单 `currentTarget` 分别触发 TS18047、TS2345，构建未继续。
- Root cause: 模块顶层的空值判断没有让 TypeScript 在后续闭包中永久保持节点非空；事件回调也未显式收窄表单目标类型。
- Attempts: 首轮直接运行 `npm install && npm test && npm run build`，未绕过错误。
- Solution: 将查询结果先收窄并固化为非空 `HTMLDivElement`，在提交回调内把 `currentTarget` 明确收窄为 `HTMLFormElement`。
- Verification: 2026-08-24 重新运行 `npm test && npm run build`；数据门禁、`tsc --noEmit`、`tsc` 与 Vite 生产构建全部通过，生成 `dist/`。
- Prevention rule: DOM 查询结果进入长期闭包前必须固化为非空引用；事件目标必须在回调内显式收窄。
- Status: resolved

## 2026-08-24 · 浏览器首屏请求缺少 favicon

- Task: 在真实浏览器验收生产构建。
- Stage: Playwright 首次打开桌面页面。
- Expected: 页面首屏无控制台错误和失败资源请求。
- Observed failure and evidence: 页面功能树完整，但浏览器控制台记录 `http://127.0.0.1:8798/favicon.ico` 返回 404。
- Root cause: `index.html` 没有声明站点图标，浏览器回退请求不存在的 `/favicon.ico`。
- Attempts: 首次生产预览与页面快照确认问题；未忽略控制台错误。
- Solution: 新增 `public/favicon.svg`，并在 `index.html` 显式声明 SVG favicon。
- Verification: 2026-08-24 重建生产包并重新加载页面；浏览器控制台错误数归零。
- Prevention rule: 生产浏览器验收必须同时检查控制台和网络失败，静态站也要显式提供 favicon。
- Status: resolved

## 2026-08-24 · 浏览器视口改变后旧元素引用失效

- Task: 检查证据抽屉的桌面视觉与交互。
- Stage: 浏览器自动化验收。
- Expected: 调整视口后继续点击既有快照中的来源卡片。
- Observed failure and evidence: 自动化工具报告旧元素引用不存在，证据抽屉没有打开。
- Root cause: 调整浏览器视口会使页面快照引用失效；继续复用旧引用违反了验收工具的引用生命周期。
- Attempts: 直接复用调整视口前的元素引用，点击失败一次。
- Solution: 重新获取页面快照，再使用新引用打开来源卡片。
- Verification: 证据抽屉成功打开，截图完成，浏览器控制台保持 0 错误。
- Prevention rule: 导航、刷新、视口变化或大范围重渲染后，必须先重新获取页面快照，不能复用旧引用。
- Status: resolved

## 2026-08-24 · 批量外链核验发现一条原刊页地址拼写错误

- Task: 验证来源抽屉中的全部外部证据链接。
- Stage: 证据完整性检查。
- Expected: 所有已登记原页或固定修订地址都能解析到有效页面。
- Observed failure and evidence: 《战后之妇人问题》的原刊页地址返回 404；连续请求维基文库固定修订时，后半批请求返回 429 限流。
- Root cause: 原刊页 URL 中“青年”的 UTF-8 百分号编码少了 `D`；一次性连续探测所有维基文库链接也过于密集。
- Attempts: 首轮逐条连续跟随重定向检查，定位到 1 条 404，同时触发远端限流。
- Solution: 修正“新青年”的 UTF-8 百分号编码；后续改用单链接、带标识且有间隔的复查方式，避免再次触发站点限流。
- Verification: 2026-08-24 单独复查修正后的原刊页返回 HTTP 200；随后数据门禁、TypeScript 检查和生产构建全部通过。
- Prevention rule: 外链入库前同时做语义核对与低速状态检查；批量验证同一站点时限速并优先复用站点 API。
- Status: resolved

## 2026-08-24 · 多文件补丁因段落边界格式错误被拒绝

- Task: 同时补充摘录标签样式、修订号门禁和一条缺失的证据引用。
- Stage: 本地文件编辑。
- Expected: 三个小改动一次安全落盘。
- Observed failure and evidence: 补丁工具报告 `invalid hunk`，没有文件被修改。
- Root cause: 多文件补丁中，上一文件的空上下文段没有正确闭合便开始了下一文件段。
- Attempts: 首次三文件合并补丁失败一次；工具保证原子拒绝，没有半落盘状态。
- Solution: 拆分并修正补丁段落，为三处修改分别提供完整可匹配的上下文。
- Verification: 三个目标文件全部成功更新；随后数据门禁、TypeScript 检查和生产构建联合通过。
- Prevention rule: 多文件补丁每个更新段必须提供完整且可匹配的上下文；复杂补丁拆成独立文件提交。
- Status: resolved

## 2026-08-24 · 过宽的日志更新上下文命中了错误条目

- Task: 把已修复的补丁失败标记为 resolved。
- Stage: 失败日志维护。
- Expected: 只更新“多文件补丁”条目的 Solution、Verification 与 Status。
- Observed failure and evidence: 通用的 `pending` / `unresolved` 上下文先命中了上一条“外链核验”记录，导致解决说明暂时写错位置。
- Root cause: 修改结构相同的 Markdown 条目时，没有把条目标题纳入足够具体的匹配上下文。
- Attempts: 一次过宽匹配造成错位；随后立即读取完整日志定位影响范围。
- Solution: 使用两个独立条目标题作为上下文，恢复外链条目的真实状态，并准确更新补丁条目。
- Verification: 重新读取日志，两个条目的解决说明和状态均与实际进度一致。
- Prevention rule: 修改重复字段结构的日志时，补丁上下文必须包含唯一条目标题，不使用裸 `pending` 作为定位依据。
- Status: resolved

## 2026-08-24 · 最终自动化验收找不到 Playwright 自带浏览器

- Task: 在全新浏览器会话中回归桌面、移动端、证据抽屉和资料包流程。
- Stage: 最终浏览器验收启动。
- Expected: Playwright 直接启动其默认 Chromium。
- Observed failure and evidence: 启动即报告 `Executable doesn't exist`，没有进入页面，也没有产生半完成的验收结果。
- Root cause: 工作区提供了 Playwright 库，但当前版本对应的 Chromium 运行文件未下载安装到默认缓存目录。
- Attempts: 使用默认 `chromium.launch({ headless: true })` 失败一次。
- Solution: 解析本机已安装的 Google Chrome 路径，并让 Playwright 显式使用该可执行文件完成无头验收。
- Verification: 桌面三视图、证据抽屉、遮罩焦点、资料包下载、三专题切换、未知查询、时间过滤、移动端无横向溢出与键盘页签导航全部通过；控制台错误数为 0。
- Prevention rule: 浏览器回归开始前先解析本机可用浏览器路径；如果库与浏览器缓存版本不一致，显式使用已安装的 Chrome。
- Status: resolved

## 2026-08-25 · 运行状态检查误用了 zsh 只读变量

- Task: 为甲方演示确认本地预览服务与自动检查状态。
- Stage: 运行前状态检查。
- Expected: 输出 8798 端口的 HTTP 状态、监听进程并运行测试。
- Observed failure and evidence: 本地端口当前无法连接，随后 shell 报告 `read-only variable: status`，后续进程检查与测试没有执行。
- Root cause: zsh 将 `status` 保留为只读的上一条命令退出码变量，脚本错误地把它用作普通变量名。
- Attempts: 第一次组合状态检查在变量赋值处停止；没有修改产品数据或运行服务。
- Solution: 把变量改为带任务前缀的 `task_http_code`，重新检查后确认端口未监听；运行生产预览命令恢复 8798 服务。
- Verification: 数据门禁与 TypeScript 检查通过；浏览器随后成功加载 `异闻 PARALLAX · 历史观点空间`，现场核心流程可用且控制台无错误。
- Prevention rule: zsh 脚本不得把 `status`、`pipestatus` 等特殊参数用作任务变量；状态变量使用带任务前缀的明确名称。
- Status: resolved

## 2026-08-25 · 已接管的断网页被浏览器 URL 策略阻止直接跳转

- Task: 在用户已经打开的应用内浏览器标签中恢复 PARALLAX 演示页。
- Stage: 浏览器现场演示。
- Expected: 预览服务启动后，让原先的“连接失败”标签重新进入 `http://127.0.0.1:8798/`。
- Observed failure and evidence: 标签被接管后实际地址已被浏览器转换为内置 `data:` 错误页；直接导航被 Browser Use URL policy 阻止。
- Root cause: 用户标签不是仍停留在 localhost 的普通页面，而是浏览器生成的网络错误文档；该受限来源不能直接由自动化跳转。
- Attempts: 接管原标签后尝试一次明确的 localhost 导航，策略在页面变化前拦截了操作。
- Solution: 保留现有浏览器连接，按恢复指南新建受控标签并从正常空白上下文导航到 localhost；最终交付时只保留新的有效演示标签。
- Verification: 新标签标题为 `异闻 PARALLAX · 历史观点空间`、URL 为 `http://127.0.0.1:8798/`；观点对照、原文证据、题名边界和资料包弹层均通过现场检查。
- Prevention rule: 本地服务曾断开时，不能只相信地址栏快照；接管后先核对标签真实 URL，若已变为内置错误文档则按浏览器恢复指南处理。
- Status: resolved

## 2026-08-25 · 应用内浏览器不支持 networkidle 等待状态

- Task: 在新标签中打开并检查 PARALLAX 演示页。
- Stage: 浏览器页面加载等待。
- Expected: 导航后等待页面达到 `networkidle`，再读取页面结构。
- Observed failure and evidence: 浏览器接口报告 `playwright_wait_for_load_state does not support networkidle`；新标签的导航动作已发出，但该次调用未完成页面检查。
- Root cause: 当前应用内浏览器只实现了部分页面等待状态，能力小于接口文档展示的联合类型。
- Attempts: 使用一次 `networkidle` 等待失败；没有重复重试同一不受支持的状态。
- Solution: 不再使用该不受支持的等待状态，改为直接读取标签标题、实际 URL 和页面 DOM 作为加载完成信号。
- Verification: 页面返回完整产品结构；进一步点击并排对照、两类证据抽屉和 SOURCE PACK 均成功，浏览器错误日志为空。
- Prevention rule: 应用内浏览器的加载验证优先使用 `domcontentloaded` 或直接读取标题、URL 与 DOM，不假设所有标准 Playwright 状态都受支持。
- Status: resolved

# 《与山巨源绝交书》皮影戏 · 项目避错记录

本项目按《皮影戏生成器-完整工作流.md》执行。

## 2026-08-27 · 用裸骨架冒充皮影成品

- Task: 生成一出有完整人物、动作和舞台的《与山巨源绝交书》皮影戏。
- Stage: 人物视觉资产与交付验收。
- Expected: AI 生成皮影皮料和舞台绘景，代码骨架驱动关节动作。
- Observed failure and evidence: 首版只有 CSS/SVG 几何骨架与色块；用户直接指出“我皮肤呢？”。
- Root cause: 为了追求 5 分钟速度，擅自把“皮影戏成品”缩成了“动作功能原型”。
- Attempts: 保留现有关节层级和九幕编排，不重做动作；改为并发生成人物皮料与舞台绘景。
- Solution: 以现有 220×400 骨架生成定位参考图，并发生成 7 套角色皮料，抠为透明 PNG，再通过 SVG `patternUnits="userSpaceOnUse"` 把同一张皮料按原骨架区域映射到头、躯干和四肢。
- Verification: `output/playwright/ai-stage.png` 实际浏览器截图显示嵇康和山涛的 AI 皮料已出现，四肢连续，原有关节动画脚本语法检查通过。
- Prevention rule: 可以用骨架做定位参考，但骨架不能以“皮影戏成品”名义交付。
- Status: resolved

## 2026-08-27 · 误把生图 API 测速当成最终任务

- Task: 用已跑通的反代图像 API 把现有戏变成 AI 资产驱动的皮影戏。
- Stage: 需求理解与交付边界。
- Expected: 生成图像并集成到皮影戏页面。
- Observed failure and evidence: 只交付了“清明上河图风格的兔子”测试图和两个模型的耗时；用户指出“搞错了”。
- Root cause: 把用户给的接口验证步骤误当成了最终产品结果，属于“局部成功冒充整体完成”。
- Attempts: 立即回到《与山巨源绝交书》项目，将接口定位为资产生产环节。
- Solution: 将本地反代定位为资产生产线，实际生成并集成 7 套人物皮料和 4 幅舞台绘景，保留九幕剧情和代码动作。
- Verification: 页面可在真实 Chromium 中加载图像资产并生成 `output/playwright/ai-stage.png`。
- Prevention rule: 模型可用、图片已生成、图片已集成、皮影戏可播放是四个独立验收层级，不得跨级宣布完成。
- Status: resolved

## 2026-08-27 · 背景批处理误用了不存在的 Python 命令

- Task: 并发生成四幅 AI 皮影舞台绘景。
- Stage: 本地反代 API 批处理启动。
- Expected: 调用已安装的图像批处理脚本。
- Observed failure and evidence: 命令立即返回 `python: command not found`；人物皮料并发请求不受影响。
- Root cause: 未在运行前确认该机器命令名，macOS 环境只提供 `python3`。
- Attempts: 保留已在运行的人物请求，只重启失败的背景批次。
- Solution: 改用 `python3`，并在后续工作流中先检测可用运行时。
- Verification: 改为直接调用已验证的本地图像 API，四幅 1536×1024 RGB PNG 全部生成并通过文件解码检查。
- Prevention rule: 调用工作区脚本前先用侜应器或 `command -v` 确认解释器，不假定 `python` 存在。
- Status: resolved

## 2026-08-27 · 系统 Python 缺少抠图组件

- Task: 将七张绿幕皮料批量转为透明 PNG。
- Stage: AI 资产本地后处理。
- Expected: 运行已有的色键移除工具。
- Observed failure and evidence: 七个任务均返回 `Pillow is required`，没有产生透明成品。
- Root cause: 直接使用系统 `python3`，未先加载工作区已配置的图像依赖运行时。
- Attempts: 保留七张已生成的 `*-key.png`，不再请求模型。
- Solution: 切换到工作区打包的 Python/Pillow 运行时执行同一抠图脚本。
- Verification: 七张 1024×1536 RGBA PNG 全部写入；工具报告每张约 97–108 万个透明像素，浏览器截图无绿幕残留。
- Prevention rule: 图片/PDF/文档处理优先加载工作区依赖，不默认系统 Python 包齐全。
- Status: resolved

## 2026-08-27 · 皮料集成补丁未匹配压缩 CSS

- Task: 将 AI 皮料和绘景嵌入现有皮影戏。
- Stage: 前端资产接入。
- Expected: 一次补丁完成脚本与样式替换。
- Observed failure and evidence: `apply_patch` 因压缩 CSS 上下文无法精确匹配而整体拒绝，源文件未改变。
- Root cause: 把长达数千字符的单行压缩样式当作普通多行文本做精确替换。
- Attempts: 放弃替换原规则，改为在文件末尾追加更高优先级的资产覆盖规则；脚本单独打补丁。
- Solution: 不再修改单行压缩样式，新增 `ai-assets.css` 并在 `index.html` 中后置引用，以小型覆盖规则接入四幅绘景。
- Verification: `ai-stage.png` 显示竹林 AI 绘景已覆盖旧纯 CSS 背景。
- Prevention rule: 对单行压缩文件优先追加小块覆盖，不做巨型精确上下文替换。
- Status: resolved

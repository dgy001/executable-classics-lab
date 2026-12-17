# Project Failures

## 2026-08-24 · 擅自改写《无限展馆》的产品定位

- Task: 从概念判断进入《无限展馆》比赛版制作。
- Stage: 产品定位与表达。
- Expected: 保留用户给出的名称、叙事、用途和冠军句，直接按原案实现。
- Observed failure and evidence: 在答复中主动增加“面向开放文化数据的、证据驱动的展览编译引擎”等定位与新文案；用户明确全部拒绝，要求“一个都不要，就按我来的”。
- Root cause: 把未经请求的产品顾问判断置于用户已经确定的创作表达之上，擅自改题。
- Attempts: 无；这是第一次纠正。
- Solution: 本项目只使用用户原案中的《无限展馆》名称、核心流程、用途和冠军句；不新增替代定位，不用新口号覆盖原文。
- Verification: 页面保留《无限展馆》名称、原案第一句、数据类型、生成流程和原冠军句；README与界面未采用被用户拒绝的替代定位或新口号。桌面与移动端截图已核验。
- Prevention rule: 用户已经给出完整产品表达时，未经明确要求不得改名、重写定位或另造口号；设计只能服务原文。
- Status: resolved

## 2026-08-24 · 首次构建未通过 TypeScript 严格检查

- Task: 构建《无限展馆》网页版原型。
- Stage: 首次数据校验与生产构建。
- Expected: `npm run check` 同时通过证据数据检查、TypeScript 与 Vite 构建。
- Observed failure and evidence: 数据检查通过 17 条记录，但 TypeScript 报告 `replaceAll` 不属于 ES2020，以及多个在闭包中使用的 DOM 查询结果仍可能为 `null`。
- Root cause: 代码目标设置为 ES2020 却使用 ES2021 字符串方法；集中空值判断不会让 TypeScript 对跨函数闭包中的元素常量保持窄化。
- Attempts: 首次失败后尚未重跑。
- Solution: 用 ES2020 兼容的正则替换；将必需 DOM 查询封装为返回非空元素的 `mustElement`。
- Verification: 重新执行 `npm run check`，17条证据记录校验、TypeScript 与 Vite 生产构建全部通过。
- Prevention rule: 前端代码必须在项目声明的 target/lib 下编译；必需 DOM 节点用单点断言函数获取，避免跨闭包空值漂移。
- Status: resolved

## 2026-08-24 · 移动端生成展览首屏发生内容重叠

- Task: 在 390×844 真实浏览器中验证非预设主题生成后的展览。
- Stage: 移动端视觉验收。
- Expected: 展览元信息、展区标题、叙述和主展品按纵向文档流清晰排列。
- Observed failure and evidence: `output/playwright/mobile-arbitrary-exhibition.png` 显示空间语法、主题统计、开场标题和叙述彼此重叠；主展品虽可见，但首屏不可读。
- Root cause: 移动端仍混用了桌面端绝对定位的展览元信息和带大上边距的展区舞台，屏幕切换时又没有复位页面滚动，导致两套定位在小视口下互相覆盖。
- Attempts: 首次移动端展览截图失败后尚未重跑。
- Solution: 移动端把元信息和展区舞台改成明确的纵向定位关系，给舞台使用固定顶部内边距而不是外边距叠加；每次切换首页、生成态和展览态都复位滚动位置。
- Verification: 在 390×844 视口重新生成“上海与电影”；`output/playwright/mobile-exhibition-fixed.png` 显示导航、空间语法、主题统计、开场标题、叙述和首件展品依次排列，无重叠。
- Prevention rule: 响应式验收必须覆盖“首页”和“生成后的产品态”；不能用一个页面的移动端通过替代整个流程通过。
- Status: resolved

## 2026-08-24 · 开场标题透明区域拦截展品来源按钮

- Task: 在真实浏览器验证“任意主题生成 → 点击展品 → 回到来源”的用户路径。
- Stage: 桌面浏览器交互验收。
- Expected: 点击主展品卡片中的“查看来源”立即打开来源抽屉。
- Observed failure and evidence: Playwright 点击 `shl-huangpu-theatre` 的来源按钮超时；日志明确显示开场区 `<h3>黄浦江如何改变城市生活</h3>` 截获了指针事件。
- Root cause: 开场大标题容器设置了较宽的绝对定位盒子和更高层级，透明区域延伸到右侧展品卡片上方。
- Attempts: 首次浏览器点击失败后尚未重跑。
- Solution: 开场说明区不包含交互，禁止其透明盒子接收指针事件；把展品区提升到更高层级。
- Verification: 修正后 Playwright 成功点击同一“查看来源”按钮；来源抽屉显示数据库、提供方、记录编号、取用方式、权利说明与原始记录链接，并保存 `output/playwright/source-drawer.png`。
- Prevention rule: 绝对定位的大字和装饰层必须显式管理 `pointer-events`；视觉无重叠不等于命中区域无重叠。
- Status: resolved

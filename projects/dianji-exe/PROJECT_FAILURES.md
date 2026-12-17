# Project Failures and Solutions

## 2026-08-24 · 把小学龄游戏化误做成成人向闯关展示

- Task: 将《典籍.exe》做成小学生也能主动玩的学习作品。
- Stage: 产品定义与首轮交互实现。
- Expected: 像学而思小学龄互动课那样，用故事任务、直接操作、可视化反馈完成知识练习。
- Observed failure and evidence: 用户明确反馈“我要求是学而思那样小学生也能玩的”；现版仍以成人向原文展板、单选题和技术指标为主。
- Root cause: 把“有连对、XP 和场景插画”误当成“小学生能玩”，未在小学龄用户的真实操作边界验收。
- Attempts: 先后做过多邻国式题卡和多纳式场景外观，但学习任务本质仍偏选择题。
- Solution: 已重构为“四年级·数学思维”的羊市救援任务：前三关改为可拿取、放入与撤回的数字筹码，后两关保留参数改题与价签复核；加入听题、能量、任务星、连胜、口语化提示和五星结算。
- Verification: 已在命名 Playwright 会话中从首页连续完成全部五站并到达“羊市开门啦”结算页；另验证两条错误反馈链和 390×844 手机视口，截图见 `output/playwright/primary-school-mission-*.png`。
- Prevention rule: 以“孩子具体要点、拖、放、数什么”定义每关；如果只是选择题换皮，不得称为小学龄游戏化体验。
- Status: resolved

## 2026-08-24 · Playwright `run-code` 端到端脚本语法失败

- Task: 在同一命名浏览器会话中连续走通五关。
- Stage: 执行单条 `run-code` 交互链。
- Expected: 从首页进入任务并连续达到通关页。
- Observed failure and evidence: CLI 返回 `SyntaxError: Unexpected identifier 'page'`，脚本未开始操作页面。
- Root cause: 多语句代码未按 `run-code` 要求包装为函数形式。
- Attempts: 直接传入多个以分号分隔的 `await page...` 语句。
- Solution: 查阅 CLI 帮助后，将复合脚本包装为 `async (page) => { ... }` 再执行。
- Verification: 同一脚本连续完成五站，成功等待并读取到“羊市开门啦！”标题。
- Prevention rule: 非示例范围的复合 CLI 命令，先查 `--help` 验证输入签名，再投入完整流程。
- Status: resolved

## 2026-08-24 · 移动端验收中 Playwright 会话意外关闭

- Task: 在 390×844 视口中从第二关错误反馈继续完成后续关卡。
- Stage: 点击“重新挑战”。
- Expected: 保留当前关卡状态并进入重试。
- Observed failure and evidence: Playwright CLI 返回 `The browser 'default' is not open`，上一步快照仍显示会话正常。
- Root cause: 默认临时会话未能在两次 CLI 调用之间稳定保留；未复现为页面自身崩溃。
- Attempts: 已完成手机截图与快照，下一步交互时会话不存在。
- Solution: 改用独立命名会话 `kidqa`，将视口验收和完整通关放在可持续复用的会话中执行。
- Verification: 命名会话连续走完五站并生成手机与通关截图，期间页面保持可交互。
- Prevention rule: 端到端验收必须在同一个连续会话中达到通关页；中断后必须从头重跑。
- Status: resolved

## 2026-08-24 · 进入下一站时继承上一站滚动位置

- Task: 在五个小学龄任务站之间连续闯关。
- Stage: 从第一关成功反馈进入第二关。
- Expected: 新任务从顶部完整显示进度、听题和标题。
- Observed failure and evidence: `output/playwright/primary-school-formula-bridge.png` 中顶部任务栏被视口裁切，页面保留了前一关的滚动偏移。
- Root cause: `continueLesson()` 替换 DOM 后没有重置页面滚动位置。
- Attempts: 用真实浏览器连续完成第一关并截取第二关首屏。
- Solution: 在成功进入下一站并重新渲染后调用 `window.scrollTo({ top: 0, behavior: 'smooth' })`。
- Verification: `output/playwright/primary-school-formula-bridge-fixed.png` 中第二关顶部任务栏、标题和听题按钮完整可见。
- Prevention rule: 任务/页面级状态切换必须明确定义滚动恢复策略，不依赖浏览器保留值。
- Status: resolved

## 2026-08-24 · Playwright 首次点击丢失元素引用

- Task: 在真实浏览器中验收小学龄任务关卡。
- Stage: 从首页进入第一关。
- Expected: 使用快照中的“进入羊市救援任务”按钮引用完成点击。
- Observed failure and evidence: Playwright CLI 报错 `Ref e23 not found in the current page snapshot`。
- Root cause: 页面初次加载和下一次 CLI 调用之间快照引用已失效；刷新后未再次出现。
- Attempts: 已打开页面并取得包含 `e23` 的快照，首次点击失败。
- Solution: 重新打开页面并获取新快照，后续在重大 DOM 更新后均重新定位元素，不复用旧引用。
- Verification: 新会话中入口按钮点击成功，并继续完成全部五站。
- Prevention rule: 每次重大 DOM 更新或 CLI 报引用失效后立即重新快照，不得继续复用旧引用。
- Status: resolved

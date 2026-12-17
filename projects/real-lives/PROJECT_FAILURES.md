# PROJECT_FAILURES

本文件记录「史实重开 REAL LIVES」开发中出现的独立失败、错误假设与验收偏差。只有经过真实数据和目标交互验证的问题才能标记为 resolved。

## 2026-08-25 · 临时文件清理阻断数据库结构检查

- Task: 解压并检查 CBDB 2026-08-22 SQLite 快照。
- Stage: 数据发现与磁盘空间管理。
- Expected: 删除已验证的临时压缩包后连续输出数据库表结构。
- Observed failure and evidence: 包含 `rm -f` 的组合操作被安全策略整体拒绝，后续只读结构查询也没有执行；已解压数据库仍在且此前 SHA-256 与官方 metadata 一致。
- Root cause: 把可选的破坏性清理动作与核心只读诊断耦合在同一个操作中。
- Attempts: 首次组合操作即被拒绝，没有重复执行。
- Solution: 临时压缩包暂留在明确的 `/tmp/real-lives-cbdb.*` 目录；后续结构检查与清理彻底拆分。
- Verification: 已独立读出 `BIOG_MAIN`、`POSTED_TO_OFFICE_DATA`、`POSTED_TO_ADDR_DATA`、`OFFICE_CODES`、`ENTRY_DATA` 等真实表结构；数据库查询正常。
- Prevention rule: 任何清理操作不得与数据验证、构建或测试串在同一命令中；先完成核心只读工作，再单独处理精确目标。
- Status: resolved

## 2026-08-25 · 错把入仕代码表当成含朝代字段

- Task: 查找清代进士、举人等入仕代码及其人数。
- Stage: CBDB 字段语义发现。
- Expected: 从代码表读出入仕类别、中文名与朝代。
- Observed failure and evidence: 查询 `ENTRY_CODES.c_dy` 报错 `no such column: c_dy`；实际 `ENTRY_CODES` 只有代码与中英文描述。
- Root cause: 没有严格按刚读出的 schema 组织查询，沿用了“代码表通常自带朝代”的错误假设。
- Attempts: 仅执行一次错误查询。
- Solution: 朝代筛选改用事实表 `ENTRY_DATA.c_entry_dy = 20`，再以 `c_entry_code` 连接 `ENTRY_CODES` 获取入仕描述。
- Verification: 已通过 `ENTRY_DATA.c_year BETWEEN 1644 AND 1911` 与 `ENTRY_CODES` 正确关联，得到清代进士 27,604 人、乡贡举人 4,519 人等真实分布；同时确认 `c_entry_dy` 在当前快照中全部为空，不能作为筛选字段。
- Prevention rule: 统计查询中每个筛选字段必须先在 `.schema` 中确认所属表；不根据字段命名习惯猜测。
- Status: resolved

## 2026-08-25 · Cohort 完整度查询超时且未保留等待句柄

- Task: 统计浙江、24±5 岁、进士 cohort 的任职年份、顺序、地点与坐标覆盖。
- Stage: 数据质量基线。
- Expected: 在一次查询中输出 cohort 完整度和三个真实人物履历样本。
- Observed failure and evidence: 首次 30 秒内未返回输出，工具转为后台会话；调用脚本没有输出 session ID，无法继续等待该会话结果。
- Root cause: 使用了对每个候选人物再次扫描任职表的相关子查询，复杂度不必要地放大；同时遗漏了后台会话句柄输出。
- Attempts: 没有盲目重跑同一查询。
- Solution: 先按人物一次性聚合清代任职数，再连接浙江进士 cohort；完整度统计与人物样本拆成两个查询，并确保长任务返回 session ID。
- Verification: 优化后 1.8 秒返回：104 人、907 条任职，870 条有序号、345 条有起始年、531 条有地点、394 条有坐标；后台遗留的旧查询进程已精确终止。
- Prevention rule: 先用 `EXPLAIN QUERY PLAN` 或聚合 CTE 消除事实表的逐行相关扫描；可能超过 10 秒的操作必须保留会话句柄。
- Status: resolved

## 2026-08-25 · 年龄 cohort 字段名混入任职完整度条件

- Task: 生成前端可读的 cohort 分层统计。
- Stage: 数据抽取后的语义审计。
- Expected: 分别表达浙江清代进士中的精确 24 岁人数、24±5 岁人数、至少 4 条任职人数和连续来源轨迹人数。
- Observed failure and evidence: 首版 JSON 的 `exactAgePeople=9`、`ageBandPeople=104` 实际已包含 `minimumQingPostings>=4` 条件；此前全体浙江进士查询得到精确 24 岁 15 人、24±5 岁 162 人。
- Root cause: 为减少查询次数，在候选入口查询中过早加入完整度门槛，却沿用未带条件的字段名。
- Attempts: 首次生成即通过手工对照旧 SQL 发现，没有进入界面。
- Solution: 增加不带任职门槛的年龄总体统计，并把 9/104 明确命名为 eligible；40 人保留为 single-source continuous cohort。
- Verification: 重新生成并核对为：浙江清代进士 2,897、精确 24 岁 15、24±5 岁 162、叠加至少 4 条任职后为 9 / 104、单一来源连续轨迹 40。
- Prevention rule: cohort 的每个数字必须在字段名或相邻说明中显式包含全部筛选条件；总量、eligible、continuous 不复用同一标签。
- Status: resolved

## 2026-08-25 · 首次 TypeScript 构建被三处类型配置阻断

- Task: 编译 REAL LIVES React 前端。
- Stage: 首次静态构建验证。
- Expected: `tsc -b && vite build` 生成生产构建。
- Observed failure and evidence: TypeScript 报三处错误：JSON 的 `ageBand` 推断为 `number[]` 而非 tuple；CSS side-effect import 缺少 Vite 声明；Node tsconfig 使用 `allowImportingTsExtensions` 但未设置 `noEmit`。
- Root cause: 手写最小 Vite 配置时漏掉 `vite/client` 环境声明与 Node 子项目的 emit 约束，同时对生成 JSON 使用了过窄的直接断言。
- Attempts: 首次构建即停止，没有绕过类型检查。
- Solution: 增加 `src/vite-env.d.ts`，Node tsconfig 设置 `noEmit: true`，JSON 通过 `unknown` 明确转换为已审计的 `CareerData`。
- Verification: 修正后 `npm run build` 完整通过；Vite 生成 319.18 kB JS（gzip 81.06 kB）与 22.91 kB CSS（gzip 5.61 kB）。
- Prevention rule: 新 Vite TypeScript 项目必须在第一次组件实现前固化官方最小 env 声明并先跑空壳构建；生成 JSON 的 tuple 需在解析边界显式校验或转换。
- Status: resolved

## 2026-08-25 · 浏览器验收端口 4177 已被占用

- Task: 启动本地开发服务器进行 Playwright 浏览器验收。
- Stage: 目标浏览器运行环境。
- Expected: 服务监听 `127.0.0.1:4177`。
- Observed failure and evidence: Vite 报告 `Port 4177 is in use, trying another one...`，随后成功监听 `127.0.0.1:4178`。
- Root cause: 当前机器已有其他进程占用指定端口；该进程不属于本项目且未获授权终止。
- Attempts: 没有重复抢占或终止未知进程。
- Solution: 接受 Vite 的安全自动回退，浏览器验收统一使用实际端口 4178。
- Verification: Vite 输出 `ready` 且提供 `http://127.0.0.1:4178/`。
- Prevention rule: 本地验收脚本必须读取实际启动 URL或先探测端口；不得假设固定端口可用，更不得为省事终止未知服务。
- Status: resolved

## 2026-08-25 · 首屏浏览器控制台出现 favicon 404

- Task: 在真实 Chromium 中验收入口页面。
- Stage: 浏览器资源加载与控制台基线。
- Expected: 页面视觉正常且控制台无应用错误或资源 404。
- Observed failure and evidence: Playwright 控制台记录 `Failed to load resource: 404`，目标为 `/favicon.ico`；其余仅有开发模式 React DevTools 提示。
- Root cause: `index.html` 未声明图标，浏览器自动请求默认 `/favicon.ico`，项目中不存在该文件。
- Attempts: 首次浏览器打开即发现；第一次同时修改 HTML 与新增 SVG 的补丁因文件操作边界格式错误被拒绝，现有文件未改变。
- Solution: 增加项目自有 SVG 印章图标并在 `index.html` 显式声明。
- Verification: 声明 SVG 图标后多次桌面与移动端刷新，控制台新增记录只有 React 开发提示，不再出现 favicon 或其他 404。
- Prevention rule: 浏览器验收把网络 4xx 与 console error 视为失败，即使不影响主交互；应用壳资源必须在首个浏览器检查前齐备。
- Status: resolved

## 2026-08-25 · “盐法道”被误归为“转入他途”

- Task: 完整走查州县—府州—省级仕途分支。
- Stage: 浏览器中的官职语义验收。
- Expected: 盐法道等清代道职归入“省级主政”门类。
- Observed failure and evidence: 第三次选择中，真实官职 `鹽法道` 的卡片显示为 `转入他途`；底层 person / posting / office / source 坐标存在且路径本身真实。
- Root cause: 官职家庭分类规则只枚举了道员、兵备道、粮道、督学道等常见词，没有覆盖盐法道与一般以“道”结尾的道职；同时需要避免把带“御史”的京官误归省级。
- Attempts: 浏览器首轮真实路径走查即发现，没有继续用错误数据截图冒充完成。
- Solution: 御史类优先归中央部院；随后把盐法道及一般道职纳入省级主政，重新生成前端数据。
- Verification: 重新生成后 JSON 中两条盐法道阶段均为 `provincial / 省级主政`；浏览器府州分支显示“省级主政 · 盐法道”，生产构建通过。
- Prevention rule: 派生官职门类必须用浏览器中的高频与边界样本回归；“other”门类中的真实高频官职必须逐项审计，不能只测主路径。
- Status: resolved

## 2026-08-25 · 同一条真实转任可被重复选择

- Task: 从州县连续走到府州、省司并完成六步路径。
- Stage: 动态路径状态机浏览器验收。
- Expected: 每次选择消费一条新的真实相邻转任；同一 evidence edge 不得被重复计入人生步数。
- Observed failure and evidence: 第四步选中梁国治 `按察使 → 布政使司布政使` 后，由于当前门类仍是省司，第五步 A 选项再次出现完全相同的代表边。
- Root cause: 动态选项只按当前官职门类聚合全局边，没有从候选集中排除本次人生已经采用的 person/from-sequence/to-sequence 组合。
- Attempts: 浏览器走到第 4 步即停止，没有点击同一边凑满六步。
- Solution: 为每条边构造稳定唯一键，选项生成时过滤已使用边；同一门类可以继续，但必须换成另一条真实相邻记录。
- Verification: 重新走完六步，省司连续选择依次采用不同的真实边；结算正常到达，未重复使用同一 person/from-sequence/to-sequence 组合。
- Prevention rule: 基于历史边的交互状态必须测试重复、循环和耗尽；步数不能仅由点击次数累加，必须对应未消费的唯一证据边。
- Status: resolved

## 2026-08-25 · 1200px 桌面结算页右侧被裁切

- Task: 完成六步并视觉验收结算页。
- Stage: 桌面响应式布局。
- Expected: 1200px 宽浏览器中路径、地图、原型栏与重新开始按钮全部可见，无横向裁切。
- Observed failure and evidence: 最终截图中右侧原型栏部分文字与顶部“重新入仕”被裁出视口；结算三列最小宽度合计为 1,270px，现有收缩断点只在 1,180px 以下触发。
- Root cause: 断点根据常见设备宽度设置，却没有用实际 Playwright 1200px 视口核验三列最小宽度总和。
- Attempts: 首次完整结算截图即发现。
- Solution: 在 1,320px 以下提前收紧结算页三列与内边距，使 1200px 视口仍完整容纳。
- Verification: 同一 1200px 视口重截后，路径、地图、三位原型、相似度、重新入仕按钮与许可文字均完整可见，无横向裁切。
- Prevention rule: 多列布局的断点必须由 `sum(min-width + gaps + borders)` 推导，并在临界宽度上下各验一次，不能凭设备名称设断点。
- Status: resolved

## 2026-08-25 · “乾隆以来”与全清 cohort 时间口径不一致

- Task: 移动端与桌面主流程最终文案审计。
- Stage: 用户可见统计口径。
- Expected: 决策标题准确描述当前 1644–1911 全清浙江进士样本。
- Observed failure and evidence: 第一站标题写“乾隆以来，他们的第一站去了哪里？”，但筛选没有限定乾隆朝，包含清初至清末人物。
- Root cause: 沿用了概念提案中的示例叙事，没有让标题从实际 cohort 参数生成。
- Attempts: 最终口径复核时发现，尚未对外宣称完成。
- Solution: 标题改为“清代浙江进士，第一站去了哪里？”，避免暗示乾隆朝子集。
- Verification: 独立命名浏览器会话在 `127.0.0.1:4178` 的桌面快照显示标题为“清代浙江进士，第一站去了哪里？”，与全清 cohort 一致。
- Prevention rule: 朝代、年号、地域和人数文案必须来自当前筛选参数；提案示例不得直接进入真实数据界面。
- Status: resolved

## 2026-08-25 · 首任记录被混称为同源相邻转任

- Task: 审计 ZERO FICTION 的第一步、地图线和结算步数。
- Stage: 数据语义与产品叙事边界。
- Expected: 区分“进士入仕 + 序号 1 首任记录”和“同一来源内两个任职序号相邻的转任”。
- Observed failure and evidence: WHY 抽屉对第一站也写“同一史料来源且任职序号相邻”；地图把籍贯到首任地点画成与后续转任相同的实线；结算写“6 次真实转任”。实际上第一步连接 ENTRY_DATA 与首任记录，入仕与任职来源未证明同源，籍贯也不等于出发地。
- Root cause: 为统一状态机，把 entry edge 与 posting-to-posting edge 共用同一统计标签和地图样式，跨越了数据语义层级。
- Attempts: 完整流程与移动端验证后进行来源层级复核时发现。
- Solution: 第一站单列为“同一人物的进士记录 + sequence 1 首任记录”；WHY 使用专用口径；籍贯—首任地使用虚线并声明只是地理跨度；结算改为“1 条首任 + N 次相邻转任”。
- Verification: 重新生成后，首任 WHY 显示“条首任记录”并明确两表来源分别保留；地图虚线标为“籍贯—首任地跨度（非行程证据）”；六步结算显示“1 条首任 + 5 次相邻转任”。桌面与移动端快照均通过。
- Prevention rule: UI 中发现、入仕、首任、转任、迁徙和人生重组必须使用不同语义标签；共享组件不得抹平证据层级。
- Status: resolved

## 2026-08-25 · 最终复核前 Playwright 浏览器会话已关闭

- Task: 刷新页面复核最后一轮语义修正。
- Stage: 浏览器自动化会话管理。
- Expected: 复用现有 `default` 浏览器会话执行 reload。
- Observed failure and evidence: CLI 返回 `The browser 'default' is not open, please run open first`；reload 未执行，开发服务器仍在。
- Root cause: 持久浏览器会话在上一轮操作后已结束，自动化脚本错误假设其仍存活。
- Attempts: 没有继续使用旧浏览器引用；重开后组合执行 resize/reload/snapshot 得到的首个按钮 ref 在下一命令中仍失效，点击未执行，因此改为单独获取当前快照再交互。
- Solution: 重新 open 实际 URL，获取新快照与元素引用后继续。
- Verification: 以 `real-lives` 命名会话重新打开实际地址并完成从首任到六步结算的全流程；最终页面、截图与控制台检查正常。
- Prevention rule: 跨较长构建或编辑阶段后，先用 tab/snapshot 检查浏览器存活；关闭的会话必须重新建立，不能复用旧 ref。
- Status: resolved

## 2026-08-25 · Playwright default 会话串到无关本地应用

- Task: 获取 REAL LIVES 当前移动端快照并点击开始。
- Stage: 浏览器自动化隔离与隐私边界。
- Expected: `default` 会话继续停留在 `127.0.0.1:4178`。
- Observed failure and evidence: 新 snapshot 的 URL 变成另一无关 localhost 端口与应用；没有对该页面执行点击、输入或修改。本日志不保存页面内容。
- Root cause: 使用共享的 Playwright `default` 会话，机器上另一个本地浏览器自动化任务发生会话名冲突或焦点切换。
- Attempts: 发现 URL 不匹配后立即停止，没有尝试在错误页面寻找本项目 ref。
- Solution: 后续所有 REAL LIVES 浏览器命令使用独立命名 session `real-lives`，每次交互前同时核对 URL 与新 snapshot。
- Verification: `real-lives` 命名会话在每次快照中均保持 `http://127.0.0.1:4178/`；完成六步、截图与 console error 检查，未再串到其他页面。
- Prevention rule: 含本地用户数据的共享环境中禁止使用 Playwright `default` 会话；项目自动化必须命名隔离，并在每次点击前校验 URL。
- Status: resolved

## 2026-08-25 · 最终审计命令使用了错误工作目录

- Task: 统计失败日志、检查未跟踪文件并复核数据库哈希。
- Stage: 最终交付审计。
- Expected: 从 `real-lives` 项目目录读取日志和原始数据库。
- Observed failure and evidence: 两次在上一级仓库目录执行了不带 `real-lives/` 前缀的项目相对路径，导致 `PROJECT_FAILURES.md` 和数据库报告不存在；没有修改任何文件。
- Root cause: 在项目目录与上级仓库目录之间切换后，命令中的相对路径没有跟随工作目录调整。
- Attempts: 第一次失败后只修正了部分命令，第二次仍复用了错误路径；随后停止复用并显式固定项目工作目录。
- Solution: 所有项目内审计统一以 `/Users/yourname/Documents/上图/real-lives` 为工作目录，Git 状态检查也改为该目录下的 `.`。
- Verification: 正确读出全部日志状态、项目文件清单，并复核数据库 SHA-256 为 `25861a3506ace7163348557f1ba0f59ef24cbe49f408f8cdde3041bd0083dffb`。
- Prevention rule: 最终审计前先固定并回显目标工作目录；一个检查批次内不混用仓库根路径与项目相对路径。
- Status: resolved

## 2026-08-25 · 首版视觉过度设计，缺少使用欲望

- Task: 把真实仕途数据做成普通人一眼能懂、愿意点击的人生模拟器。
- Stage: 产品视觉与交互呈现。
- Expected: 页面干净、主题单一，用户首先看懂身份、选择和进度，史料证据按需展开。
- Observed failure and evidence: 用户明确反馈“页面太丑了，毫无使用欲望”，并指出暗色档案馆风格装饰过多，不像简单的人生模拟器。
- Root cause: 首版优先追求竞赛展示的档案质感，使用了暗色底、纸张噪点、英文微标签、复杂网格与三列高密度布局，压过了核心选择动作。
- Attempts: 没有继续微调原主题；直接放弃暗色视觉语言并重构信息层级。
- Solution: 改为暖白底与青绿单强调色；所有主要区域使用统一白色圆角卡片；隐藏纸张噪点、地图网格和等高线；入口聚焦身份与“开始这段人生”，选择页以三张大选项为主，进度和地图退居右侧辅助区；英文装饰改为直白中文。
- Verification: Chromium 真实浏览器已完成 1200×900 桌面首屏、选择页、证据抽屉和六步结算截图，以及 390×844 手机首屏、选择页和结算页截图；主动作均在首屏可见，页面只使用暖白、白色与青绿一套视觉主题，console error 为 0。
- Prevention rule: 消费体验先验收“5 秒内是否看懂下一步”，再加入任何历史氛围；装饰不能与主动作争夺视觉优先级。
- Status: resolved

## 2026-08-25 · 视觉回归时旧开发服务已结束

- Task: 打开改版后的本地页面进行浏览器验收。
- Stage: 目标浏览器启动。
- Expected: 复用此前的 `127.0.0.1:4178` 开发地址。
- Observed failure and evidence: 新命名浏览器会话打开该地址时返回 `ERR_CONNECTION_REFUSED`，后续 resize、snapshot 和 screenshot 因串联保护未执行。
- Root cause: 上一轮开发服务已随旧执行会话结束，不能把临时本地端口当成长驻服务。
- Attempts: 没有重复请求失效地址。
- Solution: 在项目目录重新启动 Vite，并显式固定到空闲端口 4180；浏览器会话随即改用实际地址。
- Verification: `http://127.0.0.1:4180/` 成功完成桌面、移动端及六步结算检查，页面标题正确且控制台 0 错误。
- Prevention rule: 浏览器回归开始前先确认服务存活并读取实际 URL；跨回合不假设临时开发进程仍存在。
- Status: resolved

## 2026-08-25 · 视觉改版完成后缺少可恢复源码快照

- Task: 通过 27 条拒收关卡中的版本保存与恢复检查。
- Stage: 最终版本可恢复性。
- Expected: 当前轻量视觉版本有独立、带哈希的源码快照，可在不依赖工作区当前状态时还原。
- Observed failure and evidence: 首轮拒收检查到第 13 条时，项目虽然可构建，但整个目录尚未纳入 Git，也没有版本压缩包；截图不能替代源码恢复点。
- Root cause: UI 任务只关注浏览器结果与构建，没有把当前未跟踪项目的恢复性纳入完成条件。
- Attempts: 没有用截图或对话记录冒充备份；拒收关卡立即停止。
- Solution: 生成 `releases/real-lives-simple-ui-20260825.tar.gz`，包含源码、生成数据、构建配置、说明和审计文件；排除原始 SQLite、依赖、构建目录与截图，并把 SHA-256 保存在相邻校验文件中。
- Verification: `tar -tzf` 成功列出源码入口；最终压缩包已独立解压到 `/tmp/real-lives-restore-final.F8tq3R`，在该目录执行全新依赖安装与生产构建，成功生成 `index.html`、CSS、JS 与 favicon 共 4 个文件。
- Prevention rule: 未跟踪项目发生大规模视觉或结构改动时，最终拒收前必须创建并校验一个不含昂贵原始数据的可恢复源码快照。
- Status: resolved

## 2026-08-25 · 首次源码快照恢复验证仍在原项目执行

- Task: 独立解压源码快照并验证恢复后的构建。
- Stage: 版本恢复验收。
- Expected: 所有安装和构建操作都在新建的临时恢复目录中执行。
- Observed failure and evidence: 第一次命令虽然创建并解压了临时目录，但没有切换工作目录，`npm ci` 与构建仍在原项目执行；第二次尝试使用 `npm --prefix` 时，本机 npm 把临时目录名错误纳入包校验并拒绝安装，随后构建因无依赖失败。
- Root cause: 把动态临时路径保存在 shell 变量里，却没有让执行工具的固定 `workdir` 指向该路径；`--prefix` 也不是当前 npm 环境下等价的恢复验证方式。
- Attempts: 第一次结果没有冒充独立恢复成功；第二次替代方法失败后停止串联，读取临时目录的真实包文件确认压缩内容完整。
- Solution: 使用已经明确输出的绝对临时目录 `/tmp/real-lives-restore.bV0VHf` 作为下一次操作的固定工作目录，再执行 `npm ci --ignore-scripts && npm run build`。
- Verification: 临时目录独立安装 25 个包、0 漏洞；Vite 构建成功并在临时目录生成 `index.html`、CSS、JS 与 favicon 共 4 个文件。
- Prevention rule: 恢复测试必须由执行工具的 `workdir` 明确隔离；不能只在命令内部创建临时目录，也不把 `npm --prefix` 当作独立工作目录的替代。
- Status: resolved

## 2026-08-25 · 固定身份卡被伪装成范围选择器

- Task: 让用户选择自己的清代仕途起点。
- Stage: 首屏核心交互。
- Expected: 籍贯、年龄范围和入仕方式可以真实切换，并改变后续样本与路径。
- Observed failure and evidence: 用户明确反馈“我他妈都没有范围能选”；首屏虽然排了朝代、籍贯、年龄、入仕方式四格，但全部是固定文字，按钮只有“开始这段人生”。
- Root cause: 为了先做可验证的窄切片，把 cohort 参数直接写成展示卡，却仍使用“你的起点”等选择语义，形成假选择。
- Attempts: 没有只把静态卡改成下拉外观；直接扩展真实数据抽取范围。
- Solution: 生成浙江、江苏、安徽 × 19–29、30–39 岁 × 进士、举人共 12 个可玩 cohort；首屏增加真实可点击按钮，切换时替换完整人物与路径数据。朝代明确标为第一版锁定的清代，不冒充可选。
- Verification: 浏览器实际从默认“浙江/19–29/进士/40人”切到“江苏/30–39/举人/20人”；漏斗同步变为 642→108→38→20，进入后显示“举人入仕、清·江苏·30–39岁”，并完成六步结算。
- Prevention rule: UI 只有在用户操作会改变底层数据或行为时才能使用“选择”语义；锁定参数必须明确标记当前版本范围。
- Status: resolved

## 2026-08-25 · Cohort 矩阵首次生成被子进程异常中断

- Task: 一次生成 12 个可选 cohort。
- Stage: 批量数据抽取。
- Expected: 顺序完成所有组合并聚合前端 JSON 与矩阵审计。
- Observed failure and evidence: 首次运行到 `zhejiang-juren-30-39` 时，父脚本收到一次无输出的子进程退出码 1；此前组合已生成，聚合文件未写出。
- Root cause: 子进程异常信息被 `capture_output` 保留但父脚本没有转发，导致首次失败不透明；同一精确命令随后独立运行成功，未发现数据或逻辑错误。
- Attempts: 没有把已生成的局部组合冒充完整矩阵；先独立复现失败命令，再完整重跑矩阵。
- Solution: 验证该组合能稳定生成 16 人、93 阶段、57 条相邻转任后，从头执行全部 12 个组合。
- Verification: 第二次完整运行输出 12 个 cohort、336 个 cohort 内人物实例、1,111 条相邻转任；矩阵审计断言组合数等于三个维度的笛卡尔积且全部可玩。
- Prevention rule: 批量子进程失败必须回显 stderr 和组合键；聚合物只在全部组合成功后原子式进入完成状态。
- Status: resolved

## 2026-08-25 · 切换到举人后首任证据仍显示进士

- Task: 验证选择范围贯穿首任、证据和结算。
- Stage: 非默认 cohort 端到端回归。
- Expected: 选择举人后，人生进度、首任摘要、WHY 抽屉和结算全部显示举人。
- Observed failure and evidence: 江苏/30–39岁/举人进入第一站后，人生进度正确显示“举人入仕”，但右侧刚采用前例仍写“进士 → 縣知縣”；WHY 首任说明也有进士硬编码。
- Root cause: 首版只有进士 cohort，两个辅助组件用文字常量代替当前 `data.cohort.entry`。
- Attempts: 浏览器发现后停止继续六步，没有用正确的主标题掩盖局部错误。
- Solution: WHY 抽屉和当前前例组件都接收当前 cohort 数据，首任名称统一从 `data.cohort.entry` 生成；全局搜索清除剩余硬编码。
- Verification: 热更新后的同一浏览器状态显示“举人 → 縣知縣”；最终六步结算显示“举人、清·江苏·30–39岁”，相似真人来自该 20 人 cohort。
- Prevention rule: 任何 cohort 身份文字只能从当前数据对象派生；非默认组合必须纳入首任、WHY、过程和结算四层回归。
- Status: resolved

## 2026-08-25 · 最终汇总脚本误读矩阵审计层级

- Task: 汇总可选 cohort 矩阵的最终验收证据。
- Stage: 交付前只读审计。
- Expected: 从 `COHORT_MATRIX_AUDIT.json` 输出组合数、人物数、转任数和断言结果。
- Observed failure and evidence: 首次临时 Node 命令读取不存在的 `a.summary.cohortCount`，以 `TypeError` 退出；压缩包哈希和浏览器结果不受影响。
- Root cause: 沿用了终端构建日志的 `summary` 心智模型，没有先按文件的真实顶层键读取审计结构。
- Attempts: 没有把失败命令当作审计通过；立即读取 JSON 顶层键和实际字段。
- Solution: 改为从顶层 `cohortCount`、`cohorts` 与 `assertions` 汇总，并由 cohort 行计算人物实例和相邻转任总数。
- Verification: 修正后的只读汇总输出 12 个组合、336 个 cohort 内人物实例、1,111 条相邻转任，全部断言为真。
- Prevention rule: 临时审计命令先检查顶层键，再访问嵌套字段；构建日志的展示结构不能假定等同于落盘 JSON 结构。
- Status: resolved

## 2026-08-25 · 最终失败日志检查使用了未启用的正则能力

- Task: 确认失败日志不存在未解决状态。
- Stage: 交付前只读审计。
- Expected: 搜索所有不是 `resolved` 的状态行。
- Observed failure and evidence: 临时 `rg` 命令使用负向前瞻但没有启用 PCRE2，命令报告“不支持 look-around”；前面的矩阵汇总已经正常输出。
- Root cause: 把 PCRE2 语法直接交给默认 Rust 正则模式。
- Attempts: 没有把正则解析失败解释成“没有未解决项”。
- Solution: 改用普通状态行总数与 resolved 行总数相等的无扩展正则检查，并同时列出所有状态行的唯一值。
- Verification: 24 个失败条目对应 24 个 `Status: resolved`，状态唯一值只有 `resolved`。
- Prevention rule: 简单状态审计优先使用普通正则和计数，不为负向条件引入未显式启用的正则方言。
- Status: resolved

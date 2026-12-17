# ChronoLint Project Failures

本文件记录 ChronoLint 开发中发生的独立失败、根因、解决方案与验收证据。相同根因导致的重复现象合并到同一条记录；未通过真实验收不得标记为 resolved。

## 2026-08-24 · 未使用的类型导入阻断生产构建

- Task: 构建 ChronoLint 首个可运行前端切片
- Stage: TypeScript 生产构建
- Expected: `npm run build` 完成类型检查并生成静态产物
- Observed failure and evidence: TypeScript 报错 `src/main.ts(4,15): error TS6196: 'CompilationResult' is declared but never used.`
- Root cause: `main.ts` 引入了实现中没有直接使用的 `CompilationResult` 类型，而项目启用了 `noUnusedLocals`。
- Attempts: 首次构建即发现，尚未重复尝试。
- Solution: 删除未使用的类型导入，保留严格类型检查。
- Verification: 删除导入后重新运行 `npm run build`，TypeScript 与 Vite 均成功，生成 `dist` 产物。
- Prevention rule: 新增导入后在同一实现切片结束时立即运行严格生产构建，不通过降低 TypeScript 规则绕过问题。
- Status: resolved

## 2026-08-24 · 缺少站点图标产生浏览器 404

- Task: 在真实浏览器验收 ChronoLint 主工作台
- Stage: 首次页面加载 / 浏览器控制台
- Expected: 页面加载后无控制台错误
- Observed failure and evidence: 浏览器请求 `/favicon.ico` 返回 404，Playwright 控制台记录 1 条错误。
- Root cause: 首版 `index.html` 没有声明站点图标，浏览器自动请求默认路径。
- Attempts: 首次浏览器加载即发现。
- Solution: 在 `index.html` 声明内联 SVG favicon，避免新增无来源的二进制资产与默认请求。
- Verification: 刷新页面后不再出现 favicon 404；最终命名会话执行 `console error` 返回 0 条错误。
- Prevention rule: 新站点 HTML 壳层必须同时声明 title、description、theme-color 与 favicon，再进入浏览器验收。
- Status: resolved

## 2026-08-24 · 未命名浏览器会话被其他本地页面接管

- Task: 验收“修改年份后重新编译”的核心交互
- Stage: Playwright 浏览器自动化
- Expected: 填入验收文本后点击 COMPILE
- Observed failure and evidence: Playwright 报错 `Ref f2e264 not found in the current page snapshot`；随后快照显示当前页面已从 ChronoLint 的 `4177` 端口切换为另一项目“版本 DNA”的 `5174` 端口。
- Root cause: 首轮验收使用 Playwright 默认未命名会话；共享工作区中的另一浏览器任务接管了该会话，而不是 ChronoLint 自身重渲染导致引用失效。
- Attempts: 使用旧引用点击一次失败；刷新默认会话快照后确认页面已被替换，未对 ChronoLint 触发产品状态变化。
- Solution: 为 ChronoLint 创建独立命名会话 `chronolint`，在该会话中重新执行编辑、编译和快照验收。
- Verification: 命名会话完成编辑与编译；最终结果为 3 claims、1 Error、1 Verified、1 Unknown，`E101` 消失且 `E401` 保留；source 点击可切换 Inspector。
- Prevention rule: 并行或多项目工作区中的浏览器验收必须从第一次 `open` 起使用项目专属命名会话；状态变化后仍需获取新快照。
- Status: resolved

## 2026-08-24 · 浏览器等待命令使用了错误参数形式

- Task: 等待编译动画完成后获取最终诊断快照
- Stage: Playwright 浏览器自动化
- Expected: 显式等待约 2.3 秒后继续验收
- Observed failure and evidence: `run-code 'await page.waitForTimeout(2300)'` 返回 `SyntaxError: Unexpected identifier 'page'`。
- Root cause: 将脚本片段直接传给需要回调形式的 CLI 命令，参数语法不符合该命令要求。
- Attempts: 一次错误的等待命令；没有改变页面或应用状态。
- Solution: 不再为已自然结束的短动画追加脚本执行，直接获取新的页面快照；后续如需 `run-code`，先按 CLI 参考使用完整回调形式。
- Verification: 后续直接快照显示 `COMPILE` 已恢复可用，文本为 66 字、3 claims，分数与诊断均已按新文本更新。
- Prevention rule: 对浏览器 CLI 的非常用命令先查参数约定；短动画优先在后续快照中观察状态，不凭中间快照误判产品结果。
- Status: resolved

## 2026-08-25 · 用视觉原型替代了后端功能产品

- Task: 实现可供用户输入历史叙述并进行客观冲突检查的 ChronoLint 产品
- Stage: 产品形态选择与首版交付
- Expected: 用户输入真实文本后，由可调用的后端能力完成 claim 提取、实体关联、规则判断与结果输出；功能先成立，再考虑呈现层。
- Observed failure and evidence: 首版只有浏览器端代码和硬编码演示数据，没有后端、没有 API、没有真实 AI 抽取、没有真实官方数据接入、没有图片输出；用户明确拒绝该结果并要求删除全部 UI，只做 API。
- Root cause: 把“比赛 Demo 易懂”和视觉完成度放在真实功能链路之前，解决了展示问题而非用户要求的核验服务；同时把少量本地规则骨架包装成了接近完整产品的交付。
- Attempts: 完成并浏览器验收了 UI，但该验收只证明页面可运行，不能证明产品功能成立。
- Solution: 删除所有 HTML、CSS、浏览器入口和前端构建产物；将 claim 提取、实体关联、六类规则、证据与报告渲染重写为无页面的服务端 API，并用 HTTP 请求在 API 边界验收。
- Verification: 项目扫描无 HTML、CSS 或 Vite 文件，`GET /index.html` 返回 JSON 404；真实 HTTP 请求已验证原始文本、结构化 claims、调用方自定义证据、六类规则、Unknown、JSON、纯文本、SVG 与 4xx 错误边界。capabilities 明确报告 LLM 和官方数据均未连接。
- Prevention rule: ChronoLint 后续任何里程碑必须先以 API 请求/响应和真实数据覆盖率验收；在真实数据与功能边界未成立前，不得用 UI、动效或视觉完成度作为产品完成证据。
- Status: resolved

## 2026-08-25 · 强制递归删除命令被安全策略拒绝

- Task: 删除 ChronoLint 已生成的 UI 页面与前端验收截图目录
- Stage: UI 清理
- Expected: 删除已精确确认的 `dist` 与 `.playwright-cli` 目录
- Observed failure and evidence: 使用带 `-rf` 的删除命令被执行环境拒绝，提示强制删除形式不允许，两个目录尚未被该次命令删除。
- Root cause: 选择了环境明确禁止的强制递归删除参数，虽然目标路径已经精确确认。
- Attempts: 一次命令被策略拦截，没有删除任何目标。
- Solution: 改用不带强制参数的递归删除，逐个传入已确认的项目内目录。
- Verification: 非强制递归删除成功；后续项目扫描确认原 `dist` 页面产物和 `.playwright-cli` 截图目录均不存在，新的 `dist` 只含服务端 JS、类型声明与 source map。
- Prevention rule: 对已确认的生成目录使用非强制递归删除；不使用 `rm -rf`，并在删除前后核对精确路径。
- Status: resolved

## 2026-08-25 · 本地图片检查器无法直接预览 SVG

- Task: 验收 `/v1/compile.svg` 返回的图片报告可渲染
- Stage: API 图片输出验证
- Expected: 本地图片检查器直接打开 API 保存的 SVG
- Observed failure and evidence: HTTP 响应为 `200 image/svg+xml`，`file` 识别为 SVG 且 XML 内容完整，但图片检查器返回无法处理该格式。
- Root cause: 当前图片检查器不支持直接处理 SVG；不是 API 响应或 SVG 语法已知错误。
- Attempts: 一次直接 SVG 预览失败。
- Solution: 使用 macOS 系统渲染器将同一 SVG 输出生成 PNG 预览，再进行视觉检查；API 仍只返回原始 SVG。
- Verification: Quick Look 成功从 API 保存的 SVG 生成 PNG；视觉检查确认标题、分数、E301 诊断、claim、判断文字与证据版本均可读。
- Prevention rule: SVG API 同时检查 Content-Type、XML/文件类型与真实渲染；不要把查看器格式限制误判成服务错误。
- Status: resolved

## 2026-08-25 · 批量人名 SPARQL 查询超时

- Task: 将上海图书馆人名规范库的真实人物证据接入 ChronoLint API
- Stage: 官方数据适配器的最小真实性验证
- Expected: 一次 `VALUES` 查询同时解析多个候选词并在 20 秒内返回人物、生卒年与稳定 URI
- Observed failure and evidence: 包含“盛宣怀、鲁迅、上海、主持”四个候选词的批量查询在 20 秒内没有返回任何字节，客户端以超时退出；同一端点对“盛宣怀”的单人精确查询约 0.6 秒返回其稳定 URI、1844 年出生与 1916 年去世记录。
- Root cause: 在当前 Virtuoso 端点上，把多个无类型候选文字放入 `VALUES` 后再跨两种姓名谓词扫描，查询计划明显慢于单人精确定位；不能把本地批量优化假设当作上游真实性能。
- Attempts: 一次批量查询失败；没有修改上游或项目数据。
- Solution: 官方人物解析改用经实测可用的单人精确查询、受控并发、逐项超时和进程内缓存；只查询文本中位于人物语法位置的少量候选，不遍历全部中文词。
- Verification: `POST /v1/compile` 提交“1920年，盛宣怀在上海主持会议。”后约 0.3 秒返回 `official_live`、人名规范库 URI `4lnpsgh342b2n1ru`、1844—1916 与 E101；`npm run verify:api` 已把这条真实上游请求固化为回归验收。
- Prevention rule: 对公开 SPARQL 端点先用真实数据验证查询形态和延迟；批量化必须有前后实测，未实测前不作为性能承诺。
- Status: resolved

## 2026-08-25 · 稳定人物 URI 首次解析选择了拼音名

- Task: 让上游可用上海图书馆稳定人物 URI 绕过人名同名歧义
- Stage: 结构化 claim 的真实 HTTP 验收
- Expected: URI `4lnpsgh342b2n1ru` 解析为中文名“盛宣怀”、1844—1916，并触发 E101
- Observed failure and evidence: 生卒年和 E101 正确，但人物显示名与证据 fact 使用了 `shengxuanhuai`；同一 URI 的 SPARQL 结果包含简体、繁体和拼音多条姓名绑定，适配器直接采用第一条。
- Root cause: 流式遍历绑定时过早创建最终人物记录，没有先按 URI 聚合全部姓名再选择中文首选显示名。
- Attempts: 首次稳定 URI 端到端请求发现；没有错误写入缓存文件或持久化数据。
- Solution: 稳定 URI 查询只从 `foaf:name` 读取实体主显示名，不把姓名节点中的字号、别名混入主名候选；随后按 URI 聚合主名和生卒年并优先选择中文，其余主名与稳定 URI 保留为 aliases。
- Verification: 重新构建后以 `4lnpsgh342b2n1ru` 重跑结构化 claim，HTTP 200 返回主名“盛宣怀”、简繁/拼音 aliases、`entityLinkMethod: stable_uri`、1844—1916 与 E101；同一断言已加入 `npm run verify:api`。
- Prevention rule: 多语言 SPARQL 绑定必须先按实体聚合再做语言首选，不能把上游返回顺序当作语义优先级。
- Status: resolved

## 2026-08-25 · 纯姓名无法完成上下文人物消歧

- Task: 让任意历史文字自动链接上海图书馆人物实体
- Stage: 非夹具人物覆盖抽验
- Expected: 简体历史人名能定位正确人物；同名或别名冲突时不把其他人物记录当作目标人物
- Observed failure and evidence: “梁启超”没有定位到预期的近代历史人物；使用繁体“梁啟超”可定位到一个同名现代记录但缺少生卒年。另有多个常见历史人名返回多个 URI，已被适配器判为 ambiguous。
- Root cause: 精确名字不是稳定身份；人名规范库包含简繁、字号、别名和同名人物，只有正文中的职业、年代、地点等上下文才能进一步消歧。当前确定性提取器没有完成这层语义判断。
- Attempts: 已验证简体、繁体及多个常见历史姓名；扩大纯文字模糊匹配会增加误链，不能作为解决方案。
- Solution: 当前先禁止对多 URI 名字自动选人，并公开 requested / matched / ambiguous / notFound；上游已消歧时允许直接提交上海图书馆稳定 URI，并明确标记 `stable_uri` 与 `exact_name_unique`。完整上下文实体消歧仍未实现。
- Verification: 同名请求返回 U001/Unknown，不产生硬错误；稳定 URI 请求能返回正确主名、生卒年、来源 URI 和确定性诊断。
- Prevention rule: 不得把“名字匹配”宣传成“人物身份已确定”；只有稳定 URI 或经上下文消歧的实体才能跨过身份层完成声明。
- Status: unresolved

## 2026-08-25 · 机构与事件候选误进入人物查询

- Task: 让普通中文文本自动提取六类规则需要的实体候选
- Stage: 首次多实体实时联调
- Expected: “商务印书馆”只进入机构查询，“五四运动”只进入事件查询。
- Observed failure and evidence: 第一轮响应的 `lookup.byType.people.requested` 同时包含“商务印书馆”和“五四运动”，两者又进入人物 `notFound`；机构和事件本身虽已由正确适配器匹配，但汇总结果产生了错误的类型噪声。
- Root cause: 人物语法模式把“实体 + 在”视为人物位置，没有先排除具有明确机构或事件后缀的候选。
- Attempts: 首次全链路请求发现，没有据此产生人物诊断。
- Solution: 在人物候选入口排除大学、印书馆、公司、政府、运动、战争、事件等明确机构与事件后缀；其他类型仍由各自候选器解析。
- Verification: 同一段文本重跑后，人物 requested 只包含“盛宣怀、袁世凯”，机构只包含“商务印书馆”，事件只包含“五四运动”，各类型 notFound 均为空。
- Prevention rule: 多类型实体抽取必须在候选层做互斥后缀测试，并分别验收 `lookup.byType`，不能只看最终是否触发了某条规则。
- Status: resolved

## 2026-08-25 · Wikidata 并发检索触发 429 限流

- Task: 从公共知识数据补足任职日期、事件日期和地点坐标
- Stage: 六类规则同段文本的首次实时请求
- Expected: 多个实体查询在请求时限内完成并返回可追溯证据。
- Observed failure and evidence: 服务首次并发发出人物、机构、事件和地点检索后，Wikidata API 返回 HTTP 429；ChronoLint 返回 `503 OFFICIAL_DATA_UNAVAILABLE`，没有把故障记为 notFound。
- Root cause: 适配器将多个检索与实体详情请求同时发往公共 API，缺少提供方级串行节流和 429 重试。
- Attempts: 第一次全量请求失败；随后单独查询上海和北京仍收到 429，确认是提供方限流而非地点数据缺失。
- Solution: 为 Wikidata 请求增加全局串行队列、最小请求间隔、最多三次 `Retry-After`/退避重试和进程内搜索/实体/解析缓存。
- Verification: 干净进程中同一段六规则文本约 14 秒完成，`npm run verify:api` 返回 PASS；上海 Q8686、北京 Q956、五四运动 Q279790 和袁世凯 Q210329 均保留来源。
- Prevention rule: 接入公共 API 时必须先按提供方实现并发上限、429 语义、重试上限与缓存，再做多实体端到端验收。
- Status: resolved

## 2026-08-25 · “上海”被多个同名地点判为无法选择

- Task: 用实时坐标执行同日异地时空冲突规则
- Stage: Wikidata 地点实体链接
- Expected: 中文地点“上海”链接到中国直辖市 Q8686，与北京 Q956 计算距离。
- Observed failure and evidence: 首次成功返回的响应把“上海”列入 `lookup.byType.places.ambiguous`，因此含上海的 claims 没有地点记录，W501 无法执行；北京已正确链接到 Q956。
- Root cause: 地点评分只比较精确名称、搜索顺序和国家，多个同名/别名实体的分差小于安全阈值；没有利用中文行政区主标签“上海市”这一强信号。
- Attempts: 未降低歧义阈值硬选实体，以免扩大误链。
- Solution: 保留歧义阈值，并为“候选名 + 市”与 Wikidata 中文主标签精确一致增加独立分值；中国国家声明仍作为额外证据而非唯一规则。
- Verification: 重跑后“上海”唯一链接 Q8686，“北京”链接 Q956；同日两地文本触发 W501，诊断证据同时含两条 P625 来源。
- Prevention rule: 地点消歧不能只用裸名称；需要实体类型、行政区主标签、国家和搜索排名的组合，并保留最小分差门槛。
- Status: resolved

## 2026-08-25 · 上图带月日的生卒值被当作缺失年份

- Task: 从上海图书馆人物记录提取可用于生前/死后规则的年份
- Stage: 人物日期解析覆盖检查
- Expected: `1868.1.11` 和 `1940.3.5` 提取为 1868、1940。
- Observed failure and evidence: 初版解析器只接受完整的 1—4 位整数字符串，蔡元培稳定 URI 返回的带月日值被丢弃为 undefined。
- Root cause: 把早期盛宣怀记录中的纯年份格式误当成了整个上游日期字段格式。
- Attempts: 没有用删除月日或硬编码人物年份绕过。
- Solution: 日期解析改为接受年份开头后接点、斜线、连字符或“年”的上游格式，只把首段安全整数作为当前年级规则输入。
- Verification: 稳定 URI `p3jjhbg6ygfwd1by` 返回蔡元培 1868—1940；提交 1860 年 claim 触发 E102。
- Prevention rule: 外部日期字段必须用至少纯年和完整年月日两类真实样本验收；规则只用年时也不能要求上游只返回年。
- Status: resolved

## 2026-08-25 · 冷启动实时请求结束前没有可观察进度

- Task: 让用户直接调用 API 检查真实历史文本
- Stage: 27 条拒收门禁的长任务透明度审计
- Expected: 公共数据查询较慢时，用户能区分正在处理、上游限流、停滞和明确失败。
- Observed failure and evidence: 默认 JSON 接口冷启动完整六规则验收曾耗时约 20 秒，最终响应前没有阶段、完成数、当前提供方或心跳；只能在结束后看到 elapsedMs。
- Root cause: 首版只实现同步请求/响应，虽然提供方内部已有超时和错误分类，但没有把真实执行状态作为 API 输出。
- Attempts: 没有用伪进度、固定动画或 UI 掩盖等待时间。
- Solution: 新增纯文本 `POST /v1/compile.ndjson`；按行返回 input_parsed、evidence_resolution、evidence_resolved、rules_compiled、completed/failed，包含候选实体数、提供方查询完成数/总数、当前提供方、实时速率、失败项及 2 秒心跳。
- Verification: 冷启动盛宣怀/上海请求依次返回 10 条 NDJSON 事件，证据查询从 0/3 单调增加到 3/3，含两个等待期间心跳，最终 E101；双上游故障时流中列出 3 个失败项并以 `OFFICIAL_DATA_UNAVAILABLE` error 行结束。
- Prevention rule: 任何可能超过数秒的外部数据 API 都必须同时提供可机器读取的阶段、真实计数、心跳和最终错误，不用静态“处理中”替代。
- Status: resolved

## 2026-08-25 · 未参与本次请求的提供方被标成 ok

- Task: 透明报告每个证据提供方的实际查询状态
- Stage: 单提供方故障降级验证
- Expected: 只区分本次确实成功查询、确实失败和根本没有请求的提供方。
- Observed failure and evidence: 只提交人物和地点时，上海图书馆机构库、Wikidata 机构与事件适配器没有发出查询，但 `lookup.providers` 初版仍显示 `status: ok`。
- Root cause: 状态生成只判断适配器 Promise 是否报错；空候选会立即返回空数组，被误解为成功查询。
- Attempts: 未把未请求状态从响应中隐藏。
- Solution: provider status 增加 `not_requested`，根据该类型是否有候选决定；只有实际发出且成功的查询才能标记 `ok`。
- Verification: 人物/地点请求中，人名与地点相关提供方显示 ok 或 unavailable，其余机构/事件提供方显示 not_requested；README 已记录三种状态语义。
- Prevention rule: 提供方监控必须区分 success、failure 与 skipped/not_requested，Promise 正常结束不等于发生了外部查询。
- Status: resolved

# 造境 · 项目失败与解法记录

## 2026-08-24 · 官方接口 PDF 文本提取命令缺失

- Task: 审计上海图书馆 2026 官方接口文档，确认「造境」可用的数据集、字段与调用方式。
- Stage: 数据能力核实。
- Expected: 使用系统 PDF 文本提取工具读取 177 页接口文档。
- Observed failure and evidence: 系统返回 `command not found: pdftotext`；PDF 本身可由 `pdfinfo` 正常读取，未加密，共 177 页。
- Root cause: 当前环境未安装 Poppler 命令行组件，并非 PDF 损坏。
- Attempts: 已验证文件存在、可读且未加密；尚未重试同一路线。
- Solution: 改用工作区内置 `pypdf` 提取全文，定位道路、建筑、电影、照片、期刊、篇章、书影、影剧院与 SPARQL 等接口；再用 `pypdfium2` 渲染第 77、88、93、97、170 页并目视复核表格与示例。
- Verification: 177 页均可解析；关键页渲染清晰，文本字段与页面表格一致，确认 PDF 文件可正常审计。
- Prevention rule: 在依赖单一命令前先确认可用性；命令缺失时区分“工具缺失”和“数据不可访问”。
- Status: resolved

## 2026-08-24 · 内置 Node 目录没有 npm 可执行文件

- Task: 安装「造境」前端依赖并运行完整检查。
- Stage: 工程依赖安装。
- Expected: 使用工作区返回的 Node 目录内 `npm` 执行安装和构建。
- Observed failure and evidence: shell 返回 `no such file or directory: .../dependencies/node/bin/npm`，检查尚未开始。
- Root cause: 工作区依赖清单只保证 Node 可执行文件，并单独提供 pnpm；不能假定 Node 的 `bin` 目录必然附带 npm。
- Attempts: 使用推断的 npm 路径执行一次，立即失败，未改变应用运行状态。
- Solution: 改用工作区明确提供的 pnpm 可执行路径安装依赖。
- Verification: pnpm 成功解析并安装 TypeScript、Vite 及其依赖；后续检查进入独立的构建脚本授权门禁。
- Prevention rule: 依赖管理器必须使用工作区清单返回的明确路径，不从 Node 路径推断 npm 存在。
- Status: resolved

## 2026-08-24 · pnpm 安全策略阻止 esbuild 安装脚本

- Task: 运行证据校验、类型检查和生产构建。
- Stage: 供应链安全门禁。
- Expected: pnpm 在已安装依赖后执行 `check`。
- Observed failure and evidence: pnpm 报告 `ERR_PNPM_IGNORED_BUILDS`，明确指出 `esbuild@0.28.2` 的构建脚本被忽略，随后依赖状态检查以退出码 1 停止。
- Root cause: pnpm 11 默认要求显式列出允许执行安装脚本的依赖；当前 package.json 尚未声明。
- Attempts: 已改用正确的 pnpm 路径并完成包下载；第一次将白名单放入 `package.json` 的 `pnpm.onlyBuiltDependencies`，pnpm 11 明确警告该字段已迁移且被忽略；第二次移入 `pnpm-workspace.yaml`，但官方文档确认 v11 已彻底移除 `onlyBuiltDependencies`；pnpm 同时自动写入了待确认的 `allowBuilds` 占位项，直接追加正式配置造成一次 YAML 重复键错误，现已合并为唯一映射。
- Solution: 按 pnpm 11 官方 Build Settings 改用 `allowBuilds: { esbuild: true }`，只授权 `esbuild` 后重新安装与检查。
- Verification: 重新安装后 `pnpm run check` 完整通过：证据模型 135 项断言、TypeScript 类型检查和 Vite 生产构建均成功。
- Prevention rule: 不使用全局“允许所有脚本”；对需要原生构建步骤的依赖执行最小白名单授权。
- Status: resolved

## 2026-08-24 · Playwright 动画等待命令语法不兼容

- Task: 等待 BUILD SCENE 的 720ms 状态动画结束后重新抓取页面状态。
- Stage: 浏览器自动化交互验收。
- Expected: `run-code` 等待 900ms 后继续快照。
- Observed failure and evidence: CLI 返回 `SyntaxError: Unexpected identifier 'page'`；此前页面快照仍正常，按钮正处于预期的 `RETRIEVING EVIDENCE…` 禁用态。
- Root cause: 当前 Playwright CLI 的 `run-code` 参数需要函数表达式，技能参考中的直接 `await page...` 形式未被该版本解析。
- Attempts: 直接传入 `await page.waitForTimeout(900)` 一次，未影响浏览器页面状态。
- Solution: 查阅当前命令帮助，改用其要求的函数签名，或通过下一次独立快照自然跨过动画时间。
- Verification: 约 900ms 后抓取的下一份独立快照中，按钮已进入 `SCENE BUILT · REBUILD`，8 个判断与 7 个来源均正常渲染，证明失败只发生在辅助等待语法。
- Prevention rule: 自动化辅助命令失败时先区分测试脚本与应用行为，再以当前 CLI 帮助为准修正语法。
- Status: resolved

## 2026-08-24 · 咖啡馆存在证据被错误扩张到菜单与家具

- Task: 验收 Scene Board 的证据状态是否与实际覆盖范围一致。
- Stage: 桌面视觉与语义验收。
- Expected: “大光明附设咖啡馆”显示有史料支持；“菜单、价格与桌椅”在没有直接材料时显示需要核实。
- Observed failure and evidence: 桌面整页截图中，“菜单、价格与桌椅”复用了 `claim-cafe`，因此显示绿色“支持”，但卡片说明同时写着“等待下一轮取证”。
- Root cause: 数据模型把场所存在与场所细节合并在同一 Claim，UI 忠实渲染后暴露了证据粒度过粗的问题。
- Attempts: 已通过真实浏览器整页截图发现，尚未修改状态。
- Solution: 新增独立的 `claim-cafe-details` 橙色判断，只证明检索缺口；菜单、价格与桌椅卡片改为引用该判断。
- Verification: 重新构建并在真实浏览器中检查；场所存在继续为绿色，菜单、价格与桌椅已独立显示橙色，证据抽屉中的缺口说明与状态一致。
- Prevention rule: 一个 Claim 只能覆盖一个可判真的原子命题；父级场所存在不能自动支持菜单、物价、陈设等子级事实。
- Status: resolved

## 2026-08-24 · 首次真实浏览器加载出现控制台错误

- Task: 在真实浏览器中验收「造境」工作台。
- Stage: 桌面浏览器首次加载。
- Expected: 页面加载后控制台零错误、零警告。
- Observed failure and evidence: Playwright 打开 `http://127.0.0.1:5173/` 后报告 `Console: 1 errors, 0 warnings`；具体错误待读取日志确认。
- Root cause: 页面未声明 favicon，浏览器按惯例请求 `/favicon.ico`，开发服务器返回 404。
- Attempts: 已读取 Playwright 控制台日志，确认唯一错误为 favicon 404；应用脚本与馆藏图片未报错。
- Solution: 添加项目自有 SVG favicon，并在 HTML head 中显式声明。
- Verification: 刷新页面并重新读取浏览器控制台，结果为 0 errors、0 warnings；生产构建也包含 `dist/favicon.svg`。
- Prevention rule: 视觉正常不等于运行正常；每次主流程验收必须同时检查控制台与网络资源。
- Status: resolved

## 2026-08-24 · Playwright 网络检查命令名已变化

- Task: 完成最终浏览器资源状态检查。
- Stage: 浏览器自动化收尾。
- Expected: 使用 `network` 命令列出页面请求。
- Observed failure and evidence: 历史上当前 CLI 返回 `Unknown command: network`；本轮先调用了不存在的 `scroll-into-view`，随后又把负数直接作为 `mousewheel 0 -900` 参数，CLI 将其解析成未知选项 `--0, --9`。两次都只打印帮助，没有滚动页面。
- Root cause: 历史上没有核对具体命令；本轮先猜了不存在的命令，又忽略缓存版 CLI 对负数位置参数的选项解析边界。
- Attempts: 历史错误命令 1 次；本轮错误滚动命令 2 次。均没有改变页面数据或项目文件。
- Solution: 网络检查改用 `requests`；向下滚动使用已验证的正数 `mousewheel`，向上滚动则使用已经验证过函数包装语法的 `run-code` 调用 `page.mouse.wheel(0, -900)`，不再猜顶层命令或负数参数转义。
- Verification: 历史请求检查已通过；本轮使用 `run-code` 成功向上滚动，并生成、人工查看了无遮挡的普通视口图 `revision-impact-desktop-viewport2.png`；最终浏览器控制台为 0 error / 0 warning。
- Prevention rule: 对版本相关的自动化 CLI，直接使用当前 `--help` 列出的具体子命令，不从分组标题猜测命令名。
- Status: resolved

## 2026-08-24 · 动态主文件的应用根节点未保持类型收窄

- Task: 把三个工作模式接入同一动态证据会话。
- Stage: TypeScript 生产构建。
- Expected: 新的动态主文件通过严格类型检查。
- Observed failure and evidence: `src/main.ts(550,3)` 返回 `TS18047: 'app' is possibly 'null'`；证据数据与动态引擎共 171 项断言均已通过，构建停在类型检查。
- Root cause: 模块顶层虽然检查了查询结果，但在后续函数闭包中 TypeScript 没有保留 DOM 根节点的非空收窄。
- Attempts: 首次动态集成后运行一次完整检查，未重复尝试。
- Solution: 把查询结果先保存在 `appRoot`，非空检查后再赋给明确的 `HTMLDivElement` 常量供函数闭包使用。
- Verification: 修正后完整检查通过：135 项证据断言、36 项动态引擎断言、TypeScript 严格检查和 Vite 生产构建均成功；构建已实际包含 `research.ts`，模块数由 5 增为 6。
- Prevention rule: 会被多个函数闭包捕获的 DOM 根节点，应在初始化时建立明确的非空常量，不依赖控制流跨闭包推断。
- Status: resolved

## 2026-08-24 · 地点解析把“书包里”识别为地名

- Task: 验收动态场景解析器在默认剧本中的地点与路线结果。
- Stage: 桌面真实浏览器首次视觉验收。
- Expected: 路线只显示霞飞路与南京路。
- Observed failure and evidence: 首次页面标题显示“霞飞路 → 南京路 → 随后从书包里”；移除“里”后，1956测试又显示“南京路 → 一名记者走出电影院”。两次都证明通用后缀正则会吞入普通谓语。
- Root cause: 仅凭“若干汉字 + 里/电影院/戏院”等后缀无法区分专名和中文句法；缩短长度或逐个排除只会制造新的误识别。
- Attempts: 先从通用规则移除高歧义后缀“里”，40项测试通过，但真实浏览器的第二个句式仍暴露同类根因。
- Solution: 删除通用后缀猜测，只使用已校核的上海地点词表；未识别地点进入待补证/实体消歧队列，不为提高召回率制造假实体。
- Verification: 动态引擎增至41项断言并通过；真实浏览器中默认路线恢复为“霞飞路 → 南京路”，1956测试只显示“南京路”，不再出现“书包里”或“记者走出电影院”。
- Prevention rule: 中文地名抽取不能只靠后缀正则；生产路线必须使用受控词表、官方实体库或实体消歧，宁可明确漏检也不制造假地点。
- Status: resolved

## 2026-08-24 · 默认场景板展示内容与顶部统计口径不同

- Task: 验收默认1934场景的判断数量与卡片内容是否来自同一会话对象。
- Stage: 桌面真实浏览器首次视觉验收。
- Expected: 场景板展示8条校核主张时，顶部统计为4支持、3待核、1穿帮。
- Observed failure and evidence: 顶部显示3支持、2待核、1穿帮，但下方仍额外展示金城大戏院与咖啡馆细节两条卡片；统计只用了动态规则命中的6条，卡片却用了完整8条人工切片。
- Root cause: 为保留原有精美默认 Scene Board，渲染层继续使用 `data.groups`，而统计层切换到了动态 `session.claims`，形成两个事实源。
- Attempts: 首次动态浏览器截图即发现，尚未修改。
- Solution: 精确命中已校核默认剧本时，由研究引擎返回完整8条主张与4条审计；自定义场景继续使用动态规则结果。
- Verification: 重新加载后结构快照与整页截图均显示8个判断、7个命中来源，场景板总计为4支持、3待核、1穿帮；导出与抽屉也引用同一完整会话。
- Prevention rule: 一个场景板的卡片、计数、导出和证据抽屉必须共享同一会话数据源；不允许为了视觉复用保留第二套隐藏口径。
- Status: resolved

## 2026-08-24 · 穿帮卡片误用全场景主张统计

- Task: 验收默认场景的穿帮检查汇总。
- Stage: 修正后浏览器结构快照验收。
- Expected: 4条剧本标记汇总为1穿帮、1待核、2支持。
- Observed failure and evidence: 穿帮卡片右上角显示 `1 ERROR · 3 VERIFY · 4 SUPPORT`，这是完整8条场景主张的状态数，而卡片正文只有4条行内标记。
- Root cause: `renderAuditCard` 与 Script Audit 页复用了 `session.claims` 的统计函数，没有按 `session.audit` 过滤。
- Attempts: 第一次修正场景总数后重新抓取结构快照即发现。
- Solution: 增加面向任意含 `status` 对象的统一计数函数；场景板统计使用主张，审计统计只使用审计发现。
- Verification: 修正后浏览器快照显示穿帮卡片为 `1 ERROR · 1 VERIFY · 2 SUPPORT`，与正文4条行内标记逐项一致；场景总计仍独立保持4/3/1。
- Prevention rule: 统计标签必须明确集合边界；“全场景主张”和“剧本行内发现”不得共用未经筛选的计数结果。
- Status: resolved

## 2026-08-24 · 编辑草稿时年份印章保留上一次年份

- Task: 连续编辑1956与1948两个场景并观察实时解析。
- Stage: 动态编辑真实浏览器验收。
- Expected: 左侧纸面年份印章与右侧实时解析年份同步更新。
- Observed failure and evidence: 输入1948场景后，元信息与解析器均显示1948，但纸面伪元素仍显示 `1956 CHECK`。
- Root cause: 年份印章读取 `.script-sheet` 的 `data-year`，实时预览函数只更新了可见文本，没有同步该属性。
- Attempts: 连续第二次场景编辑时首次发现，未通过重新渲染掩盖。
- Solution: `updateDraftPreview` 同步更新脚本纸面的 `data-year` 属性。
- Verification: 连续输入1948场景后，浏览器结构快照同时显示“季节未识别 · 1948”、解析年份1948与纸面 `1948 CHECK`。
- Prevention rule: 由 `data-*` 属性驱动的伪元素也是界面状态的一部分，实时更新时必须与文本节点一起纳入状态清单。
- Status: resolved

## 2026-08-24 · Prop Check 上下文更新后仍显示旧年份结论

- Task: 构建1948场景后切换到道具核验。
- Stage: 跨模式会话状态验收。
- Expected: 年份、地点、身份与道具判断来自同一当前场景。
- Observed failure and evidence: Prop Check 输入区已显示1948、上海、工人，但结果卡仍为“1934年出现尼龙丝袜”的红色结论。
- Root cause: `buildScene` 更新了 `propState.context`，却没有用新上下文重新计算 `propState.result`。
- Attempts: 第一次跨模式真实浏览器流程即发现，未要求用户手动再点一次来掩盖。
- Solution: 场景构建完成后，以当前查询和新上下文原子地重算道具结果，再统一渲染三个模式。
- Verification: 构建1948上海工人场景后直接切换 Prop Check，年份、地点、身份均同步，结果自动变为橙色“1948尼龙丝袜在上海的流通情况”，不再显示1934结论。
- Prevention rule: 跨视图共享状态更新必须同时提交输入上下文与派生结果；不得只更新字段、保留旧计算缓存。
- Status: resolved

## 2026-08-24 · Node 轻量 TypeScript 模式不支持参数属性

- Task: 运行服务端官方接口适配器的无密钥、模拟接口与缓存测试。
- Stage: 服务端检索运行时验证。
- Expected: 使用项目现有的 `node --experimental-strip-types` 路线直接执行 TypeScript 测试。
- Observed failure and evidence: Node 在载入 `server/snapshot-store.ts` 时抛出 `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`，明确指向构造函数中的 `private readonly directory` 参数属性；测试在发出任何网络请求前停止。
- Root cause: 当前 Node 的 strip-only 模式只移除类型标注，不转换 TypeScript 参数属性这类需要生成 JavaScript 的语法。
- Attempts: 首次运行新检索测试即失败，没有重复执行同一路线，也没有产生缓存或外部请求。
- Solution: 把三个参数属性改为普通私有字段，并在构造函数中显式赋值，保持行为不变且可由 strip-only 模式直接运行。
- Verification: 修正后检索适配器的无密钥、范围门禁、模拟官方接口、缓存、错误凭据与密钥防泄漏共 46 项断言全部通过。
- Prevention rule: 需要由 Node strip-only 直接执行的 TypeScript 文件，只使用可擦除类型语法；避免 enum、namespace、参数属性等需要转换的特性。
- Status: resolved

## 2026-08-24 · NodeNext 类型检查与共享前端导入规则冲突

- Task: 对服务端接口、缓存、生产入口与 Vite 开发中间件执行严格类型检查。
- Stage: 服务端 TypeScript 配置验证。
- Expected: 新增的 `tsconfig.server.json` 能同时检查服务端文件和共享的 `src/research.ts`。
- Observed failure and evidence: 检索运行时 46 项断言已通过，但 TypeScript 在 NodeNext 解析模式下先报告 `src/research.ts` 的 `./types` 缺少显式文件扩展名，随后产生多条由该导入失效引起的隐式 `any` 级联错误。
- Root cause: 前端由 Vite/Bundler 解析无后缀模块，服务端检查却采用 NodeNext 的 ESM 文件扩展名规则；同一共享文件被两套不兼容的解析约定检查。
- Attempts: 第一次服务端严格检查发现问题，没有逐条压制级联错误，也没有修改已验证的前端导入。
- Solution: 服务端类型检查保留 Node 类型库与 ES2022 目标，但改用与项目一致的 `moduleResolution: Bundler` 和 `module: ESNext`；实际 Node 运行文件仍全部使用显式 `.ts` 后缀。
- Verification: 改用 Bundler 解析后，服务端严格类型检查与前端生产构建均通过；共享研究引擎继续由原有动态测试覆盖。
- Prevention rule: 同一源码被浏览器构建与 Node 直接执行共享时，类型检查器的模块解析规则必须与源文件约定一致；运行时入口再通过显式扩展名保证 Node 可加载。
- Status: resolved

## 2026-08-24 · 范围门禁未识别常用城市名“北京”

- Task: 验证生产研究接口对 1920–1949 上海范围外输入的响应。
- Stage: 生产服务范围门禁验收。
- Expected: “1956年，北京一名记者走出电影院”应解析为 `1956 · 北京` 并明确提示超出 MVP。
- Observed failure and evidence: 接口正确阻止了检索且计划数、执行数均为零，但解析结果把地点标为“未识别”，提示成“还缺地点”。
- Root cause: 非上海城市识别规则包含“北京市”和“北京城”，遗漏日常最常见的“北京”写法。
- Attempts: 首次生产接口范围外请求即发现，没有通过改写测试输入绕开；第一次把“北京市?”写在“北京城”之前，回归测试立即发现正则最先匹配较短的“北京”，导致既有“北京城”用例退化。
- Solution: 将规则收敛为同时覆盖“北京”“北京市”“北京城”，并按最长别名优先排列为“北京城”在前，保持上海受控地点词表与范围判断不变。
- Verification: 动态引擎增至 43 项断言并通过；生产接口返回 `location: 北京`、`scope: outside-scope`、计划 0、执行 0；真实手机尺寸浏览器同步显示 `1956 · 北京` 与 `SCOPE BLOCKED`，控制台零错误、零警告。
- Prevention rule: 范围外门禁也必须准确解释输入；城市别名测试至少覆盖正式名、简称和常用无后缀写法。
- Status: resolved

## 2026-08-24 · jq 过滤器把审计数组当成主张对象

- Task: 审计当前 Script Audit 的固定发现与所引用主张。
- Stage: 现状诊断。
- Expected: 同时输出顶层 `audit` 数组和四条指定 `claims`。
- Observed failure and evidence: jq 返回 `Cannot index array with string "id"`；前面的源码读取成功，只有数据切片命令失败。
- Root cause: 过滤器 `.audit, .claims[] | select(...)` 的管道优先级使 `select(.id...)` 同时作用到了完整的 `audit` 数组，而数组没有 `id` 字段。
- Attempts: 错误过滤器只执行一次，没有修改产品数据或运行状态。
- Solution: 改用一个显式对象，把 `.audit` 与 `[.claims[] | select(...)]` 分成两个独立字段后重试。
- Verification: 命令成功输出 4 条审计发现及其对应的霞飞路、咖啡馆、交通、尼龙丝袜主张，字段和引用关系可正常检查。
- Prevention rule: jq 同时组合逗号与管道时必须显式加括号；不要假定过滤器只作用于逗号后的最后一个分支。
- Status: resolved

## 2026-08-24 · 剧本文件选择控件被图标截获点击

- Task: 在真实浏览器中导入 Fountain 剧本并运行 Script Audit。
- Stage: 文件导入端到端验收。
- Expected: 点击“导入 .txt / .md / .fountain”后打开文件选择器，再上传测试剧本。
- Observed failure and evidence: 首次流程中 Playwright 等待 5 秒后超时；日志显示隐藏文件输入已解析，但标签内 SVG 多次 `intercepts pointer events`。本轮 FDX 验收又错误点击快照中的隐藏 input `e412`，日志明确显示其父级可见 `<label>` 截获指针，证明同一操作边界错误复发。
- Root cause: 文件导入标签内的装饰 SVG 仍接收指针事件，自动化点击落在图标或被滚动到固定顶栏下；同时第一次直接点击了文件输入引用，而不是其可见标签。
- Attempts: 历史上直接点击文件输入引用 1 次；本轮又直接点击隐藏 input 1 次。两次均未选择文件，也未改变应用数据。
- Solution: 文件标签内 SVG 已保持 `pointer-events: none`；本轮必须重新读取快照语义，点击父级可见标签 `e411` 打开文件选择器，再使用上传命令选择 FDX 文件，禁止用页面脚本直接给 input 填值绕开交互。
- Verification: 本轮重新读取快照后点击父级可见标签，浏览器成功进入 file chooser，再上传并解析 `audit-import.fdx`；页面显示 5 段、1 个场景标题和 `DRAFT NOT RUN`，运行后生成 5 个考据点与 15 项查询计划，未再次超时。
- Prevention rule: 自定义文件选择器必须用真实可点击标签作为交互边界；快照若同时显示父级 generic/label 与子级 input/button，固定选择父级可见标签，不能按“button”角色猜可点击目标；以真实 file chooser 与文件解析完成作为验收。
- Status: resolved

## 2026-08-24 · 剧本编辑后输入状态徽标仍显示当前会话

- Task: 验证 Script Audit 在运行后再次编辑剧本时能否清楚区分草稿与上次结果。
- Stage: 跨运行状态真实浏览器验收。
- Expected: 文本发生变化后，输入区徽标、说明和取证面板都立即显示“草稿未运行”。
- Observed failure and evidence: 浏览器快照中说明已变为“输入已修改”，取证面板也回到 `NOT RUN`，但输入区右上角仍显示 `CURRENT SESSION`。
- Root cause: `input` 事件只更新了草稿元信息、说明、按钮和取证面板，没有同步 `.audit-intake__state` 的文字与状态类。
- Attempts: 用 1956 年北京文本替换一次输入后首次发现；没有重新渲染来掩盖状态不一致。
- Solution: 在同一个输入事件中同步更新状态徽标的文字、`dirty/ready` 类、草稿元信息、说明、运行按钮与取证面板。
- Verification: 重新构建并在真实浏览器中替换剧本文本后，徽标立即变为 `DRAFT NOT RUN`，说明同步提示下方仍是上一次结果，取证面板回到 `NOT RUN`。
- Prevention rule: 草稿状态由多个可见节点表达时，必须由同一个状态更新函数原子同步；不能只更新其中一部分。
- Status: resolved

## 2026-08-24 · 候选判读状态测试补丁未命中真实导入格式

- Task: 为候选判读增加会话原子写回与判读记录覆盖测试。
- Stage: 领域状态一致性测试扩展。
- Expected: 同一补丁同时更新领域模块和现有验证脚本。
- Observed failure and evidence: `apply_patch` 报告无法在 `scripts/validate-adjudication.ts` 找到预期的 `import { AdjudicationError, adjudicateCandidate, reviewKey }` 行；整次补丁未应用。
- Root cause: 补丁按记忆中的导入顺序和符号集合构造，没有先读取刚创建脚本的真实文件头；实际脚本使用 `import { adjudicateCandidate, AdjudicationError }`，且尚未导入 `reviewKey`。
- Attempts: 失败补丁只执行一次，没有产生部分写入，也没有改动运行状态。
- Solution: 先读取测试文件头和领域文件尾，再按真实上下文分别补入导入、纯状态函数与断言。
- Verification: 判读测试增至 21 项断言并通过；完整 `pnpm run check` 与生产构建通过。
- Prevention rule: 跨多个新文件的补丁不得依赖会话记忆中的精确行文本；先读取每个目标的最小真实上下文，再构造补丁。
- Status: resolved

## 2026-08-24 · 候选判读界面首次类型检查暴露回调与收窄问题

- Task: 将候选判读入口、表单和写回逻辑接入 Scene Research、Prop Check 与 Script Audit。
- Stage: 前端生产构建类型检查。
- Expected: 新界面通过 TypeScript 严格检查并产出生产包。
- Observed failure and evidence: `tsc` 报告两处错误：`candidates.map(renderCandidate)` 会把数组作为第三参数传给可选的 `claimId`；`catch` 分支用扩展语法复制 `reviewState` 时，类型系统认为 `claimId` 与 `candidateId` 可能为 `undefined`。
- Root cause: 扩展候选渲染函数签名后继续把它直接作为原生 `map` 回调；同时函数入口的全局可变状态收窄不能跨越 `try/catch` 边界可靠保留。
- Attempts: 首次生产构建即停止，没有绕过类型检查，也没有生成新的可部署包。
- Solution: 使用显式二参数箭头函数调用 `renderCandidate`；在提交函数入口把判读状态复制到局部常量，异常分支从该常量重建完整状态。
- Verification: 修正后 TypeScript 严格检查、21 项判读断言与生产构建全部通过。
- Prevention rule: 带额外可选业务参数的渲染函数不可直接传给原生数组回调；跨异步或异常边界使用全局可变状态时先固定局部快照。
- Status: resolved

## 2026-08-24 · Playwright CLI 的 run-code 未使用函数包装

- Task: 在真实浏览器中用仅限验收会话的模拟响应注入一条可判读候选。
- Stage: 浏览器网络模拟设置。
- Expected: 为 `/api/prop-check` 注册路由拦截，产品代码和生产服务均不加入假数据。
- Observed failure and evidence: Playwright CLI 返回 `SyntaxError: Unexpected identifier 'page'`；路由拦截没有注册，页面仍停留在初始状态。
- Root cause: 把 `run-code` 参数写成直接的 `await page.route(...)`，但该 CLI 命令要求传入以 `page` 为参数的可调用异步函数。
- Attempts: 错误命令只执行一次，没有触发产品接口、没有写入候选或判读状态。
- Solution: 按 CLI 实际语法改为 `async (page) => { ... }` 函数包装后重新注册路由。
- Verification: 函数包装重试成功；页面显示仅限浏览器验收的 1936 候选、Evidence Packet 与“进入判读”入口，生产代码未加入假数据。
- Prevention rule: 使用 Playwright CLI 的 `run-code` 前先按命令约定提供完整函数表达式；不要沿用交互式 REPL 的裸 `await` 写法。
- Status: resolved

## 2026-08-24 · 橙色覆盖缺口转绿后仍保留“未命中”标题

- Task: 在浏览器中把一条 1936 上海道具候选完成直接支持判读并写回绿色。
- Stage: 候选判读端到端状态一致性验收。
- Expected: 状态、标题、正文、判断链、来源与候选标签一致显示“人工判读支持”。
- Observed failure and evidence: 判读成功后结果卡已显示绿色“有史料支持”，判断链和覆盖也已更新，但标题仍为“当前未命中可判定证据”，正文仍称本地证据切片没有覆盖该对象。
- Root cause: `adjudicateCandidate` 的直接裁定只更新了 `status/reasoning/coverage/caveat/sourceRefs`，遗漏了覆盖缺口型主张中带有旧状态语义的 `title` 与 `text`。
- Attempts: 浏览器只完成一次合法判读即发现，没有用刷新或重新查询掩盖矛盾状态。
- Solution: 对 `evidenceKind: coverage-gap` 的主张，直接支持或冲突裁定时同步生成明确的人工判读标题与正文；对原本已有历史陈述的主张保留其标题正文。
- Verification: 21 项领域断言通过；浏览器重走后绿色结果卡显示“原文支持”标题和人工判读正文，证据抽屉与候选标签语义一致。
- Prevention rule: 状态转换验收必须检查所有承载状态语义的可见字段，不能只断言枚举值和颜色；覆盖缺口转 definitive 时标题正文必须原子改写。
- Status: resolved

## 2026-08-24 · 覆盖缺口语义修正补丁混入了测试文件上下文

- Task: 修复覆盖缺口主张转为明确裁定后仍保留旧标题正文的问题，并补回归断言。
- Stage: 领域修正补丁应用。
- Expected: 领域模块、验证脚本和失败账本各自按真实上下文更新。
- Observed failure and evidence: `apply_patch` 在 `src/adjudication.ts` 中寻找 `check(supports.updatedClaim.status...)` 失败；整次补丁未应用。
- Root cause: 在一个多文件补丁中遗漏了验证脚本的 `Update File` 分隔头，导致属于测试文件的断言上下文被错误归到领域文件。
- Attempts: 失败补丁只执行一次，没有部分写入。
- Solution: 将领域逻辑、验证断言和账本状态拆成三个带明确目标路径的补丁段后重做。
- Verification: 三段补丁落盘后，21 项判读断言、TypeScript 严格检查与生产构建全部通过。
- Prevention rule: 多文件补丁每次切换目标必须显式核对 `Update File` 头；逻辑与测试段之间不得只靠视觉空行区分。
- Status: resolved

## 2026-08-24 · 导出顶层模式只读取 Scene Research 运行状态

- Task: 验证人工判读记录、来源、更新后主张与原始候选状态进入 JSON 导出。
- Stage: 多工作流 provenance 导出验收。
- Expected: 导出分别声明 Scene、Prop、Audit 的取证模式，并准确汇总本次会话是否含官方候选运行。
- Observed failure and evidence: 导出正确包含 1 条判读记录、1 个判读来源、绿色 Prop 主张和仍为未裁定的候选，但顶层 `engineMode` 为 `verified-local-evidence-slice`，因为它只读取了未运行的 `currentRetrieval`，忽略了 `propState.report.mode`。
- Root cause: 最早导出只服务 Scene Research，后续加入 Prop Check 与 Script Audit 时没有把顶层来源模式扩展为分工作流 provenance。
- Attempts: 首次下载并用结构化查询检查导出即发现，没有手工改写验收文件。
- Solution: 导出增加 `retrievalModes.scene/propCheck/scriptAudit`，顶层模式按所有运行汇总为 live、degraded、mixed 或 local，并据此生成限制说明。
- Verification: 浏览器重新下载的 JSON 显示 `engineMode: live-official-api`、`retrievalModes.propCheck: live-official-api`、1 条判读记录、绿色 Prop 主张，原候选仍为 `candidate-retrieved-not-adjudicated`。
- Prevention rule: 聚合导出不得用单一工作流状态代表全会话；每个独立运行都必须保留模式，顶层只能做可推导汇总。
- Status: resolved

## 2026-08-24 · 候选已判读但专项取证标题仍显示等待判读

- Task: 检查合法判读后的 Prop Check 与候选工作队列可见状态。
- Stage: 浏览器成功态语义一致性复核。
- Expected: 候选卡、运行标题、Evidence Packet 与已完成数量同步反映当前人工判读记录。
- Observed failure and evidence: 候选卡已显示“人工判读 · 支持主张”，结果卡也已转绿，但 Prop 运行标题仍写“1 条候选材料等待判读”，Claim Packet 仍写“候选待人工判读”。
- Root cause: 候选卡读取了当前 `adjudications`，而 Prop/Audit 的标题和 Packet 标签继续读取检索响应中不可变的 `reviewState` 快照。
- Attempts: 首次成功态截图复核即发现，没有改动检索响应来伪造完成状态。
- Solution: 保留原始 Evidence Packet 不变，但展示层按 claim-candidate 判读记录实时计算“待判读 / 已判读”数量；Prop 与每条 Audit finding 使用同一派生逻辑。
- Verification: 完整 `pnpm run check` 通过；浏览器成功态同步显示“1 条关联候选已完成判读”“1 条候选已完成人工判读”和候选卡“已判读”，控制台零错误、零警告。
- Prevention rule: 运行快照负责 provenance，当前工作队列必须由快照与后续判读事件共同派生；不得把旧 `reviewState` 直接当成实时 UI 状态。
- Status: resolved

## 2026-08-24 · 持久化审计误判了服务入口文件名

- Task: 梳理现有 API、服务入口与构建配置，为判读账本持久化划定边界。
- Stage: 只读代码审计。
- Expected: 一次读取现有 `server` 入口、API、Vite 与 TypeScript 配置。
- Observed failure and evidence: 检查命令在读取 `server/dev.ts` 时返回 `No such file or directory`，后续配置文件因串行短路没有输出。
- Root cause: 文件清单已经显示真实入口是 `server/index.ts`，但读取命令仍沿用了预想中的 `server/dev.ts`，没有以清单结果作为后续路径的唯一依据。
- Attempts: 错误路径只读取一次，没有修改任何产品文件或运行状态。
- Solution: 立即记录偏差，改为按 `rg --files` 返回的真实路径分别读取 `server/index.ts`、`vite.config.ts` 与相关配置。
- Verification: 已按真实 `server/index.ts`、`server/api.ts`、`vite.config.ts` 与 TypeScript 配置完成审计并接入工作区 API；服务端严格类型检查通过。
- Prevention rule: 同一命令先发现文件清单、再读取内容时，后半段路径必须来自实际清单；未知入口不得按惯例猜名。
- Status: resolved

## 2026-08-24 · 持久化审计误判了文档目录结构

- Task: 定位现有持久化说明、会话约束与相关验证脚本。
- Stage: 只读全仓搜索。
- Expected: 在 README、文档目录、脚本、前后端代码中一次完成关键词检索。
- Observed failure and evidence: `rg` 返回 `docs: No such file or directory`；已有代码结果仍输出，但命令以路径错误结束。
- Root cause: 没有先从仓库文件清单确认是否存在独立 `docs/` 目录，就把常见目录名写入搜索范围。
- Attempts: 错误目录只搜索一次，没有修改产品文件。
- Solution: 立即记录偏差，后续从 `rg --files` 的真实根目录文件清单选择 README 与说明文件。
- Verification: 已从真实文件清单读取并更新根目录 `README.md` 与 `PRODUCT_BRIEF.md`，后续搜索不再引用不存在的目录。
- Prevention rule: 全仓限定目录搜索前先确认目录存在；小型项目不得按常见仓库结构臆测 `docs/`。
- Status: resolved

## 2026-08-24 · 工作区报告校验未按三种报告形状收窄

- Task: 为 Scene Research、Prop Check、Script Audit 的持久化快照增加严格关系校验。
- Stage: 服务端 TypeScript 首次检查。
- Expected: 通用报告校验器返回后，各工作流按自身结构读取会话字段。
- Observed failure and evidence: `tsc --project tsconfig.server.json` 报告 `src/workspace.ts` 中 `localSession` 不存在于 `RetrievalReport | PropRetrievalReport | AuditRetrievalReport`，因为 `PropRetrievalReport` 只有 `localVerdict`。
- Root cause: 校验器虽然接收 `kind`，返回类型仍是未区分的联合；Scene 分支直接读取了只属于 Scene/Audit 的字段。
- Attempts: 首次类型检查即停止，没有绕过错误或继续集成前端。
- Solution: 在已经完成运行时 kind 校验的 Scene 分支显式收窄为 `RetrievalReport`，并保留 Prop/Audit 各自的独立结构校验。
- Verification: Scene 分支完成显式收窄；工作区 16 项断言、服务端与浏览器 TypeScript 检查均通过。
- Prevention rule: 三个工作流共享基础报告字段时，返回类型不能让调用方假设所有变体都有同一业务载荷；读取专属字段前必须按 kind 收窄。
- Status: resolved

## 2026-08-24 · 工作区校验把官方接口路径误当成来源链接

- Task: 验证含 Prop 查询计划、候选与人工判读的工作区可以完整往返。
- Stage: 工作区账本首次领域测试。
- Expected: 真实 `retrieveProp` 生成的无密钥查询计划通过持久化结构校验。
- Observed failure and evidence: `pnpm check:workspace` 抛出 `WorkspaceValidationError: state.prop.report.queryPlan[0].endpoint 无效`，第一条查询任务被拒绝。
- Root cause: 查询计划的 `endpoint` 是服务端内部使用的已验证相对路径，而校验器错误要求它像可点击史料来源一样必须是完整 HTTP(S) URL。
- Attempts: 首次工作区测试即停止；没有放宽候选或来源节点的可回查 URI 门禁。
- Solution: 将查询任务端点限定为以 `/` 开头的受控路径，或官方 `https://data1.library.sh.cn` 完整地址；候选与人工来源仍严格要求 HTTP(S) 可回查 URI。
- Verification: 真实 `retrieveProp` 查询计划、候选、Evidence Packet 与人工判读完整往返；工作区 16 项断言通过。
- Prevention rule: 服务调用端点、史料实体 URI 与图片 URI 是三种不同字段；安全校验必须按语义分别定义，不能共用“可点击来源”规则。
- Status: resolved

## 2026-08-24 · 跨场景隔离测试同时制造了两个不一致条件

- Task: 证明旧 Scene Research 运行不能恢复到另一段场景文本。
- Stage: 工作区关系校验回归测试。
- Expected: 夹具只让 `sceneRetrieval` 属于旧场景，从而命中 `SCENE_REPORT_MISMATCH`。
- Observed failure and evidence: 历史上 `expectCode(..., "SCENE_REPORT_MISMATCH")` 被更早的 Audit 草稿不一致挡住；本轮新增归档重复 ID 测试时，又把已判绿的当前判读放回仍为橙色的 `prop.result`，预期 `DUPLICATE_ID`，实际先收到合法的 `INVALID_DIRECT_REVIEW`。
- Root cause: 两次都在构造目标关系错误时，同时破坏了一个执行顺序更早的独立不变量；本轮没有先让当前主张保持与人工判读一致。
- Attempts: 历史上经过三次诊断定位；本轮工作区定向检查 1 次，在重复 ID 断言处停止，后续类型检查因串行短路未执行。
- Solution: 历史夹具同步 Audit 草稿；本轮重复 ID 夹具改为从本来就一致的当前 `state` 出发，只把同一记录复制进 `reviewArchive`，不再同时替换 Prop 结果。
- Verification: 历史单变量夹具已命中 `SCENE_REPORT_MISMATCH`；本轮重复 ID 夹具改为只增加归档副本后，准确命中 `DUPLICATE_ID`，工作区 28 项断言全部通过。
- Prevention rule: 错误码级校验测试必须遵守单变量原则；构造目标关系错误前，先让所有更早执行的独立门禁保持有效。
- Status: resolved

## 2026-08-24 · 敏感字段扫描把共享引用误判为循环结构

- Task: 对完整 Scene 检索报告做持久化前的凭据字段与对象结构扫描。
- Stage: 跨场景隔离测试诊断。
- Expected: 允许 `parsedScene` 与 `localSession.parsed` 在内存中复用同一个不可变对象，因为 JSON 序列化会正常复制其值。
- Observed failure and evidence: 增强后的工作区断言显示实际收到 `CYCLIC_STATE`，而不是预期的 `SCENE_REPORT_MISMATCH`。
- Root cause: `assertNoSecrets` 使用全局访问集合，任何第二次出现的对象都被当成循环；正确的循环检测只应拒绝当前递归祖先栈中再次出现的对象。
- Attempts: 在明确实际错误码前没有删除敏感字段扫描，也没有绕过 Scene 报告校验。
- Solution: 对数组和对象完成子节点扫描后从当前递归集合移除，使同级共享引用合法、真正的祖先回环仍被拒绝。
- Verification: 完整 Scene 报告通过对象图扫描，真正的跨场景关系错误仍被拒绝；工作区 16 项断言通过。
- Prevention rule: JSON 可序列化性检查必须区分对象别名与循环引用；`WeakSet` 应表示递归栈，不应表示全局访问历史。
- Status: resolved

## 2026-08-24 · 工作区测试用 Boolean 包装丢失类型收窄

- Task: 让工作区领域测试同时通过 Node 运行与 TypeScript 严格检查。
- Stage: 16 项运行断言通过后的服务端类型检查。
- Expected: `check` 的断言签名把第一条查询任务收窄为已存在对象。
- Observed failure and evidence: `tsc` 在测试脚本三处报告 `task is possibly undefined`；运行断言已经通过。
- Root cause: 测试写成 `check(Boolean(task), ...)`，断言只收窄了临时布尔值，TypeScript 无法把结果关联回 `task` 变量。
- Attempts: 产品代码与运行断言均未修改；类型检查在测试夹具处停止。
- Solution: 改为 `check(task, ...)`，利用 `asserts condition` 直接收窄原变量。
- Verification: 工作区运行断言与 `tsc --project tsconfig.server.json`、浏览器端 `tsc --noEmit` 均通过。
- Prevention rule: 需要 TypeScript 控制流收窄时，断言函数应直接接收待收窄变量，不能先包一层 `Boolean(...)`。
- Status: resolved

## 2026-08-24 · 首次工作区空状态用 404 污染浏览器控制台

- Task: 在真实浏览器中首次打开页面并自动创建判读账本。
- Stage: 前端持久化端到端首次加载。
- Expected: 空工作区被识别为正常首次使用，随后自动保存 R1，控制台零错误。
- Observed failure and evidence: 页面已显示“判读账本 · 已保存 R1”，但浏览器控制台记录 `/api/workspaces/zaojing-local-default` 的 404 资源错误。
- Root cause: 服务端按资源语义用 404 表示账本尚未创建；浏览器仍会把这项正常分支计入资源加载错误，干扰真实异常监控与零错误验收。
- Attempts: 首次加载只执行一次，前端没有吞掉其他异常，R1 已由后续 PUT 正常创建。
- Solution: 对合法但尚未创建的工作区 GET 返回 204 No Content；前端把 204 作为首次创建信号，其他 4xx/5xx 继续显示真实恢复错误。
- Verification: 删除验收账本后在全新浏览器会话首次加载，204 空态自动建立 R1；Playwright 控制台显示 0 errors、0 warnings。
- Prevention rule: 页面启动时的预期空资源不要用会污染浏览器错误通道的状态码；正常空态与损坏、无权、服务故障必须分开编码。
- Status: resolved

## 2026-08-24 · 收尾补丁沿用了过期的精确代码文本

- Task: 简化“排除”判读的来源节点校验，移除无效的来源 URI 查表分支。
- Stage: 最终代码清理。
- Expected: 单行补丁直接命中当前 `workspace.ts`。
- Observed failure and evidence: 历史补丁因缩进和表达式格式不一致而未命中；本轮先有判读历史多行模板未命中，随后为把 Playwright 命令记录临时设为 unresolved，又使用了没有标题上下文的通用 `- Status: resolved` 补丁，误把账本第一条“官方接口 PDF 文本提取命令缺失”改成 unresolved。2026-08-25 的纯文字 UI 收尾又把十余个相距很远的状态符号替换合成一个大补丁，其中一段沿用了已经变化的 `record.previousStatus` 行，导致整份补丁校验失败且没有部分写入。
- Root cause: 前两次没有在精确补丁前重读目标位置；状态误改来自没有给高度重复的状态行绑定所属标题；最新失败来自在持续修改后的长文件上继续依赖过期快照，并把本可独立验证的多个区域绑在一次提交中。
- Attempts: 历史失败补丁 1 次；此前多行模板失败 1 次、通用状态行误命中 1 次；2026-08-25 又发生大范围 UI 收尾补丁失败 1 次。最新一次没有写入任何文件内容。
- Solution: 历史上已按实际行修正；状态记录已用标题上下文恢复。最新 UI 收尾改为逐个读取 20–40 行最小当前区间，每个独立区域单独补丁、单独验证，不再一次覆盖十余处。
- Verification: 历史修正继续通过；误改的第一条记录已恢复 resolved。纯文字 UI 后续均按最小当前区间拆分补丁，生产构建与完整检查通过，桌面真实浏览器确认 0 图片、0 SVG、0 控制台错误或警告。
- Prevention rule: 跨上下文压缩或长时间任务后的精确补丁必须先读取目标位置；修改 `Status` 等高重复行时，补丁上下文必须包含所属 `##` 标题；同一补丁不得跨越多个非连续 UI 区域，禁止把收尾清理合并成巨型精确文本补丁。
- Status: resolved

## 2026-08-24 · 失败账本行数检查混入了无关通配符

- Task: 在新一轮目标差距审计前确认两份防重犯报告和项目失败账本的长度。
- Stage: 只读准备。
- Expected: 输出三份真实文件的行数，再完整分段读取。
- Observed failure and evidence: shell 报告 `no matches found`，因为命令末尾意外混入了一个不存在的通配符片段；项目账本行数仍单独输出，但报告行数未得到。
- Root cause: 临时命令中出现无关输入，没有只使用已知绝对路径与项目内真实路径。
- Attempts: 失败命令只执行一次，没有修改产品文件或运行状态。
- Solution: 删除无关片段，使用三条已确认路径重新检查并按顺序完整读取两份报告与项目账本。
- Verification: 两份报告分别确认 128 行与 275 行；456 行项目账本已分三段完整读取。
- Prevention rule: 准备性检查也只允许使用已确认路径；命令发送前删除占位符、通配符和临时输入残留。
- Status: resolved

## 2026-08-24 · 简报验收使用了未绑定的 IPv4 地址

- Task: 在真实浏览器中打开开发服务，验收场景简报预览与打印样式。
- Stage: 浏览器首次导航。
- Expected: 已启动的 Vite 页面可从 `127.0.0.1:5173` 打开。
- Observed failure and evidence: Playwright 返回 `net::ERR_CONNECTION_REFUSED`；Vite 启动信息只声明 `http://localhost:5173/`。
- Root cause: 把 `localhost` 服务地址擅自替换成 IPv4 回环地址，没有先确认当前 Vite 监听族；本次进程未绑定该地址。
- Attempts: 失败导航一次，浏览器已启动但页面未加载，产品数据未改变。
- Solution: 使用服务启动信息给出的原始 `http://localhost:5173/` 地址重新导航，不重启或扩大服务监听范围。
- Verification: 使用 `http://localhost:5173/` 后页面成功加载，标题为“造境 · 历史场景考据工作台”；后续简报验收继续在同一实际地址执行。
- Prevention rule: 本地服务验收必须使用启动输出中的实际 URL；只有确认监听地址后才能替换主机名。
- Status: resolved

## 2026-08-24 · 多条实时工作流被误标成混合运行

- Task: 复核人读简报与机器证据包的顶层检索模式聚合。
- Stage: 最终语义审计。
- Expected: Scene、Prop Check、Script Audit 如果都为 `live-official-api`，顶层仍应是完整实时官方运行；只有实时与本地并存时才是 mixed。
- Observed failure and evidence: `engineMode` 用“已完成工作流数量大于一”判断 mixed，因此两个或三个同为 live 的工作流也会被误标成 `mixed-live-and-local`。
- Root cause: 聚合逻辑把运行实例数量误当成运行模式种类，没有显式判断 `local-snapshot` 是否存在。
- Attempts: 在最终代码阅读中发现，尚未让错误进入演示或导出验收文件。
- Solution: mixed 只由 `hasLive && hasLocal` 触发；全部 live 保持 `live-official-api`，并增加“多条全部实时”回归断言。
- Verification: 简报断言增至 20 项并通过；三条全部 live 聚合为 `live-official-api`，两条全部 degraded 聚合为 `live-provider-degraded`，live 与 local 并存才聚合为 mixed；浏览器端 TypeScript 检查通过。
- Prevention rule: 多工作流状态聚合必须按唯一状态集合推导，不能用工作流数量推断是否混合。
- Status: resolved

## 2026-08-24 · 失败账本分段读取仍超过输出预算

- Task: 在本轮产品开发前完整重读项目失败账本。
- Stage: 防重犯准备。
- Expected: 一次返回第 181–360 行与第 361–495 行，并完成连续阅读。
- Observed failure and evidence: 两个较大的文本区间被合并进同一次工具结果后，输出超过当前上下文可安全接收的长度并被截断，无法据此证明账本已完整读取。
- Root cause: 虽然已经分段，但仍把两个长区间并发合并，错误估计了大量中文说明文本的输出预算。
- Attempts: 过大的组合读取只执行一次，没有修改产品文件或运行状态。
- Solution: 将剩余内容改为 80 行左右的无重叠区间，依次读取 181–260、261–340、341–420、421–495 行。
- Verification: 495 行账本已从头到尾按连续区间完整读取，最后一条为“多条实时工作流被误标成混合运行”。
- Prevention rule: 长篇失败账本的完整读取按约 80 行串行执行；不得为了减少调用次数把多个大区间合并到同一输出。
- Status: resolved

## 2026-08-24 · 图片字段回显的密钥进入原始响应快照

- Task: 验证官方图片地址归一化、非官方域名拒绝与密钥防泄漏。
- Stage: 多模态检索定向回归测试。
- Expected: 即使供应方在 `imagePath` 查询参数中回显 API Key，候选报告和磁盘快照都不包含密钥。
- Observed failure and evidence: `pnpm check:retrieval` 在“server snapshots must never persist the API key”断言处失败；后续工作区与 TypeScript 检查因串行短路没有执行。
- Root cause: 候选规范化已经删除图片 URL 的敏感查询参数，但 `SnapshotStore` 保存的是规范化之前的原始供应方载荷；现有脱敏只保证自建查询元数据不含 key，没有递归清理响应字段里的回显值。
- Attempts: 首次加入带 `?key=` 图片路径的供应方模拟即稳定复现，没有弱化既有快照防泄漏断言。
- Solution: 在快照边界增加递归载荷脱敏：删除敏感字段名、清理 URL 敏感查询参数，并替换响应文本中回显的原始或编码凭据；实时规范化与缓存读取也使用同一脱敏函数。
- Verification: 带 `imagePath?...key=<凭据>` 的供应方模拟下，检索 140 项断言与工作区 17 项断言均通过；报告和磁盘快照都不再包含测试凭据。
- Prevention rule: 凭据防泄漏必须同时覆盖请求元数据、规范化报告和原始响应快照；任何上游文本字段都应被视为可能回显秘密。
- Status: resolved

## 2026-08-24 · 共享图片模块触发浏览器 TypeScript 扩展名配置冲突

- Task: 让图片 URL 安全模块同时供浏览器、Node 验证脚本和服务端使用。
- Stage: 定向测试后的浏览器严格类型检查。
- Expected: 运行时导入使用 Node 可直接解析的 `.ts` 后缀，同时通过服务端与浏览器两套 TypeScript 配置。
- Observed failure and evidence: 检索 140 项、工作区 17 项和服务端类型检查已通过；随后浏览器 `tsc --noEmit` 在 `src/workspace.ts:2` 报告 TS5097，指出未启用 `allowImportingTsExtensions`。
- Root cause: 新共享模块是运行时依赖，Node strip-types 需要显式 `.ts` 后缀；服务端配置已经允许该约定，但浏览器 `tsconfig.json` 尚未同步。
- Attempts: 首次严格检查发现，没有把导入改回会导致 Node 直接执行失败的无后缀路径。
- Solution: 在浏览器端 `tsconfig.json` 启用仅配合 `noEmit` 使用的 `allowImportingTsExtensions`，让两套检查接受同一条 Node 可执行导入路径。
- Verification: 服务端 TypeScript、浏览器 TypeScript 与 Vite 生产构建全部通过；Node 端检索和工作区脚本仍可直接加载同一共享模块。
- Prevention rule: 新增浏览器与 Node 共用的运行时模块时，必须同时验收 Node 直接执行和 TypeScript 的 `allowImportingTsExtensions` 约定，不能只参照类型导入。
- Status: resolved

## 2026-08-24 · 接口路径搜索命令混用引号导致语法错误

- Task: 在浏览器网络模拟前确认前端实际调用的研究接口路径。
- Stage: 真实浏览器验收准备。
- Expected: 只读搜索 `src/main.ts` 中的 `/api` 请求。
- Observed failure and evidence: 历史上 zsh 返回 `unmatched \"`；本轮过期文案扫描又把含反引号的 `LOCAL SNAPSHOT` 搜索词放进双引号，shell 尝试执行 `LOCAL` 并返回 `command not found`。两次都没有得到完整搜索结果。
- Root cause: 搜索包含源码反引号时仍使用可执行展开的双引号命令字符串，没有贯彻既有“单引号固定表达式”规则。
- Attempts: 历史失败搜索 1 次、本轮过期文案扫描 1 次；均未写文件、发接口请求或改变页面状态。
- Solution: 所有固定源码搜索表达式改用单引号；需要匹配 Markdown 反引号时，把完整正则放在单引号内，禁止 shell 展开。
- Verification: 使用单引号固定完整正则后，README、产品简报、前后端与验证脚本中 6 组旧“无 Key 零外呼 / 七个来源 / 仅本地模式”口径均为 0 命中，命令无语法错误。
- Prevention rule: 搜索包含模板字符串或引号的源码模式时，优先用单引号固定表达式；不要在双引号命令里直接混入反引号。
- Status: resolved

## 2026-08-24 · 坏图时空链接把可见降级文案挤出裁切区

- Task: 在真实浏览器中验收图片加载失败后的候选卡降级状态。
- Stage: 桌面视觉截图复核。
- Expected: 坏图卡中央明确显示叉号、`IMAGE PREVIEW UNAVAILABLE` 与“请打开原始资料核对”。
- Observed failure and evidence: 无障碍快照能找到 fallback 文本，但桌面截图中的坏图区域只显示灰色底与底部“图像命中 ≠ 史实成立”，中央错误说明不可见。
- Root cause: 错误处理只隐藏了 `<img>`；包裹图片的 `.candidate-media__link` 仍保持 `height: 100%`，先占满预览框，把其后的 fallback 推到 `overflow: hidden` 区域之外。
- Attempts: 第一轮增加 fallback 对比度与叉号后重新截图，问题仍在，证明不是单纯颜色过淡。
- Solution: 坏图状态同时隐藏空的 `.candidate-media__link` 与图片节点，让 fallback 成为预览框的实际布局内容；保留独立“原始资料”入口供继续判读。
- Verification: 重新截图后，坏图卡中央清楚显示红色叉号、英文状态与中文处理说明；其余两张有效图片和无图文字卡布局未退化。
- Prevention rule: 媒体加载失败验收必须看真实截图；DOM 中存在降级文本不等于用户在布局中能看见它。
- Status: resolved

## 2026-08-24 · 判读抽屉自动聚焦摘录框跳过候选图与原件入口

- Task: 验收视觉候选进入 Candidate Review 后的完整判读上下文。
- Stage: 判读抽屉真实浏览器截图。
- Expected: 抽屉打开在顶部，先显示原子主张、候选图、未裁定标识和原始资料入口，再进入判读选项与摘录表单。
- Observed failure and evidence: 抽屉元素截图从“01 · 判读结果”开始，顶部主张与候选视觉上下文完全不在视口；无障碍快照显示摘录框处于 active 状态。
- Root cause: `openReview` 渲染后自动聚焦第一个 textarea，浏览器为保证焦点可见而把可滚动抽屉移动到表单中段。
- Attempts: 首次打开一条带图候选并截图即稳定复现，没有用手工滚回顶部掩盖默认行为。
- Solution: 抽屉打开后把初始焦点放在关闭按钮，并使用 `preventScroll` 保持顶部；取消对原文摘录框的自动聚焦。
- Verification: 重新构建场景并打开同一候选后，关闭按钮成为 active 元素；截图首屏同时显示原子主张、候选图、未裁定状态、原始资料入口和判读选项。
- Prevention rule: 模态或抽屉初始焦点必须服务于工作流顺序；包含证据上下文时不可把焦点直接放到后续写入控件。
- Status: resolved

## 2026-08-24 · 图片请求长期挂起时不会触发错误降级

- Task: 在最终脚本与无障碍收尾后复测坏图候选。
- Stage: 手机视口最终浏览器复核。
- Expected: 不存在的官方图片路径在合理时间内进入“预览不可用”状态。
- Observed failure and evidence: 等待约 6.5 秒后，坏图仍为 `complete: false, naturalWidth: 0`，页面中 `.candidate-media.is-unavailable` 数量为 0；浏览器没有触发 `error` 事件。
- Root cause: 当前降级只依赖图片 `error` 事件；网络请求可能长期 pending，既没有成功也没有失败，错误处理因此永远不运行。
- Attempts: 先等待 1.5 秒、再等待 5 秒并重复检查；没有把 pending 请求误算成已加载。
- Solution: 每次界面渲染后为候选图片设置 8 秒可用性门禁；已完成但宽度为 0 的缓存坏图立即降级，持续 pending 或最终无像素的请求在超时后复用同一错误处理。降级只移除预览 `src`，保留原始资料 URI。
- Verification: 最终手机视口复测中，两张有效图分别保持 `naturalWidth: 800/400`、fallback 继续隐藏；挂起坏图在 8 秒后变为 `is-unavailable`，fallback 的 `aria-hidden` 同步切换为 `false`。
- Prevention rule: 外部媒体降级必须同时覆盖 error、缓存坏图和超时三条路径；不能假定所有失效资源都会快速返回 404。
- Status: resolved
## 2026-08-24 · 基准审计把源码与验证脚本合并读取导致截断

- **任务**：在建立人工穿帮基准集前，完整审计现有引擎与验证覆盖。
- **阶段**：只读审计。
- **预期**：一次取得文件清单、`src/research.ts` 与 `scripts/validate-engine.ts` 的完整内容。
- **实际**：首次合并源码输出超过上下文容量而被截断；后续又对整个父工作区执行多关键词搜索，虽然末尾接了 `sed`，工具仍先生成约万 token 原始结果并标记截断；本轮为定位一个“重置”按钮再次请求整页浏览器快照，原始输出约 7728 token 并被截断。三者都不能用截断部分证明完整内容已读。
- **根因**：把文件清单和两个较长源码文件塞进同一次读取；本轮又错误地认为末端 `sed` 足以限制工具采集量，没有先按目录、文件类型或命中数缩小搜索集合。
- **尝试次数**：历史合并源码读取 1 次、父工作区宽搜索 1 次、本轮整页浏览器快照 1 次；均未修改产品文件，浏览器快照只改变了验收输出。
- **解决方案**：源码先统计行数再分块读取；文件搜索先缩小集合；单个浏览器控件定位改用 `find` 定向结果，不再请求整页结构承担局部定位。
- **验证**：`find '重置'` 仅返回目标附近的小段结构与按钮引用，随后通过真实确认对话框完成清理；两个定向查找分别确认页面恢复为“尚未执行官方数据检索计划”和“判读账本 · 已保存 R1”，输出均未截断。
- **预防规则**：长源码必须逐文件、分块读取；发起前先用行数估算输出，不再把多个长文件拼入同一结果。
- **状态**：已解决。
## 2026-08-24 · 30 例人工基准首跑暴露 7 个历史 QA 缺口

- **任务**：用独立于引擎规则的 30 例人工期望基准验证范围门禁、考据点发现、三态裁定与来源约束。
- **阶段**：预期会暴露缺口的基准首跑。
- **预期**：先得到未经迁就的真实基线，再只修引擎、不修改人工期望。
- **实际**：23/30 案例完全通过；裁定准确率 23/28，范围门禁 7/9，非目标抑制 1/2。失败集中在 7 例：日级开业边界、1933 年内咖啡馆不确定性、明确外地城市被上海道路词覆盖，以及“大光明牌咖啡粉”“丝袜奶茶”“黄浦剧场”误绑现有来源。
- **根因**：引擎只有年份粒度；地点推断先看上海道路再看明确城市；实体匹配主要依靠宽泛子串，缺少对象类型与历史名称区分。
- **尝试次数**：1 次基线运行；数据资产和验证脚本已建立，引擎尚未修改。
- **解决方案**：增加月日解析与开业日边界；1933 年大光明保持待核；明确城市优先于道路推断；为商品词面、饮品词面与现名建立保守消歧。
- **验证**：同一份未改人工期望的基准已达到 30/30 完全通过、28/28 裁定、46/46 来源约束、9/9 范围门禁、7/7 考据点召回、2/2 非目标抑制；原有 50 项动态引擎断言与完整 `pnpm check` 同步通过。
- **预防规则**：新增确定性历史规则前，必须先有独立期望案例；相似词面不得继承其他对象的来源；年份内边界不得用整年结论覆盖。
- **状态**：已解决。
## 2026-08-24 · FDX 解析器把标题页 Content 当成剧本正文

- Task: 为 Script Audit 增加 Final Draft `.fdx` 专业剧本导入，并保留段落顺序与样式分片文本。
- Stage: FDX 解析器首次定向验证。
- Expected: 从根级剧本 `Content` 读取 5 个非空段落，并忽略 `TitlePage` 内部的独立 `Content`。
- Observed failure and evidence: `pnpm check:script-import` 在“必须读取 Content 中的五个非空剧本段落”处失败；夹具的标题页 `Content` 位于主剧本 `Content` 之前。
- Root cause: 使用非贪婪正则直接选择首个 `<Content>…</Content>`，没有区分 XML 嵌套层级，因而命中了标题页子树。
- Attempts: 首次定向测试失败 1 次；后续 TypeScript 检查因串行短路未执行，产品运行状态未改变。
- Solution: 改为扫描 XML 标签深度，只选择 `FinalDraft` 的直接子级 `Content`；保留标题页夹具作为回归。
- Verification: 根级扫描修正后 FDX 13 项断言通过；真实浏览器确认标题页未进入正文、5 段映射为 5 行并可运行 Script Audit；桌面与 390px 手机截图布局正常，控制台 0 错误、0 警告；完整 `pnpm check` 通过。
- Prevention rule: 带重复嵌套元素名的结构化格式不能用“第一个非贪婪正则”选择父级节点；必须显式验证层级或使用安全 XML 解析器。
- Status: resolved
## 2026-08-24 · 官方 SPARQL HTTPS 入口首次返回 301 HTML

- Task: 验证官方 PDF 第 156 页列出的 SPARQL Endpoint 是否可在无竞赛 API Key 状态下查询道路图谱。
- Stage: 最小只读连通性验证。
- Expected: 对道路 graph 中“霞飞路”执行 `LIMIT 20` 查询并得到 SPARQL JSON。
- Observed failure and evidence: `https://data1.library.sh.cn/sparql` 返回 nginx `301 Moved Permanently` HTML；curl 退出码为 0，但内容类型不是预期 JSON。
- Root cause: 官方 HTTPS 入口需要重定向；首次请求没有启用跟随跳转，也没有先检查最终 Location。
- Attempts: 限量 GET 查询 1 次；未写入官方系统、项目数据或缓存。
- Solution: 先读取响应头确认官方重定向目标，再用 `--location` 重发同一条限量只读查询，并检查响应内容类型与结果结构。
- Verification: 响应头确认唯一跳转为同域尾斜杠 `https://data1.library.sh.cn/sparql/`；在最终地址重发同一查询后得到 `application/sparql-results+json` 结构，返回道路实体 `http://data.library.sh.cn/entity/road/vus34wj1kewtloqv` 及中文名“霞飞路”。
- Prevention rule: 验证 SPARQL / API 入口不能只看进程退出码；必须同时检查 HTTP 最终状态、内容类型与返回结构，3xx HTML 不算查询成功。
- Status: resolved
## 2026-08-24 · SPARQL 跨图谱实体属性查询被 403 拒绝

- Task: 在已找到“霞飞路”道路 URI 后读取其完整属性，判断是否包含 1934 年交通线路或站点证据。
- Stage: 官方公开 SPARQL 证据发现。
- Expected: 用 `GRAPH ?g` 限量 200 条读取该实体在各 graph 的谓词和值。
- Observed failure and evidence: 官方端点先对跨图谱变量查询返回 HTTP 403；随后把查询收窄到官方道路 graph、已知道路 URI 和 `LIMIT 100`，仍返回 403。改为打开已发现实体 URI 时，网页读取器又以 `URL ... is not safe to open` 拒绝，没有取得页面内容。
- Root cause: 公开端点允许按文字发现实体，但当前访问策略拒绝枚举已知实体的全部谓词；问题不只由跨 graph 引起。
- Attempts: 跨 graph 只读查询 1 次、限定道路 graph 的属性枚举 1 次、网页读取器解引用 1 次；未扩大范围，也未写入任何远端状态。
- Solution: 停止 SPARQL 属性枚举；对已返回的官方道路 URI 只做响应头与同域 HTML/RDF 只读获取，确认最终状态和内容后再读取实体页字段；如仍不可回查或无线路字段，保留交通橙色。
- Verification: 实体 URI 的同域 HTML 响应为 200，并通过其 `Link` alternate 成功取得官方 JSON-LD；返回霞飞路 `shl:Road`、来源《上海地名志》/上海年华、名称时间终点 `1943.10.10`。属性已可回查，且没有交通线路或站点字段。
- Prevention rule: 公开 SPARQL 可用不等于允许任意查询形状；先按官方 graph 白名单做窄查询，403 视为访问边界而不是需要规避的障碍。
- Status: resolved

## 2026-08-24 · 官方道路时间区间与现有霞飞路规则冲突

- Task: 从上海图书馆公开实体页补齐默认场景的真实史料覆盖。
- Stage: 官方 Linked Data 交叉核验。
- Expected: 公开道路实体补充或确认当前“1945 年改名边界”的时间规则，再继续寻找交通字段。
- Observed failure and evidence: 官方道路 JSON-LD 把“霞飞路”实体的 `temporal/end` 写为 `1943.10.10`，来源为《上海地名志》与上海年华；当前产品却根据建筑实体事件把 1944 判绿、1945 判为边界、1946 后判红。两个上图来源的时间粒度与语义发生冲突。
- Root cause: 现有规则把单一建筑地址变更事件外推为整条道路的官方名称区间，没有先与道路本体的时间字段交叉核验。
- Attempts: 取得霞飞路道路实体后继续解引用 `historyOf` 与 `sameAs`；关联实体确认后继正式名称“泰山路”的区间为 `1943.10.10` 至 `1945.12.1`。没有用建筑事件覆盖道路本体，也没有把缺失的交通字段补成推测性证据。
- Solution: 新增霞飞路与泰山路两个官方道路来源节点，按道路本体重写正式名称规则：1943-10-09 及以前支持，1943-10-10 因缺少日内转换时点保持橙色，之后把“霞飞路”作为正式地址/路牌/旁白用语判红；人物口语沿用旧称不自动判红。基准升为 v1.1，并显式记录旧人工期望被一手数据推翻。
- Verification: 完整 `pnpm check` 通过：证据 148 项断言、来源 9 项、引擎 53 项断言；v1.1 基准 30/30，裁定 28/28、来源约束 46/46、范围门禁 11/11、考据点召回 9/9、非目标抑制 2/2；检索、人工判读、工作区、证据简报、类型检查与生产构建也全部通过。道路实体没有线路或站点字段，因此交通判断仍保持橙色。
- Prevention rule: 道路称谓应优先使用道路本体的时间区间；建筑地址事件只能作为相关证据，不能单独代表全路官方名称。来源冲突必须显式进入橙色，而不是选择有利于既有规则的一条。
- Status: resolved

## 2026-08-24 · 最终状态扫描使用了错误工作目录

- Task: 在交付前确认失败日志无未解决项、界面无过期“七个来源”文案，并执行差异格式检查。
- Stage: 最终审计。
- Expected: 项目内扫描返回零个未解决状态和零个过期来源计数。
- Observed failure and evidence: 命令在父目录 `/Users/yourname/Documents/上图` 执行，却传入了 `PROJECT_FAILURES.md`、`src` 等项目内相对路径，扫描器连续报告 `No such file or directory`；随后只有父仓库的 `?? zaojing/` 状态可见。
- Root cause: 为检查父仓库状态切换了工作目录，但没有同步给项目内扫描路径加 `zaojing/` 前缀。
- Attempts: 失败的只读扫描 1 次；没有修改或删除任何用户文件。
- Solution: 把内容扫描与格式检查分开：内容扫描固定在项目目录执行，父仓库状态检查使用显式 `zaojing` 路径。
- Verification: 项目根目录重跑后，唯一命中的 `pending/unresolved` 是本条记录本身，过期“七个来源”文案为 0；父仓库检查改用显式 `zaojing` 路径后正常完成，确认项目目录当前由父仓库显示为未跟踪且没有误改其他路径。
- Prevention rule: 同一条审计命令混用仓库根路径和项目根相对路径前，必须先确认工作目录；更稳妥的是按目录语义拆成两次检查。
- Status: resolved

## 2026-08-24 · 公开 SPARQL 实体发现请求被连接重置

- Task: 把已验证的上海图书馆公开道路 Linked Data 接入产品自动检索前，重新确认实体发现查询的当前可用性。
- Stage: 最小只读在线连通性复核。
- Expected: 对道路 graph 中精确词面“霞飞路”执行 `LIMIT 10` 查询并取得 SPARQL JSON。
- Observed failure and evidence: 首次 `curl` 在约 0.1 秒内返回 `Recv failure: Connection reset by peer`；本轮对“南京路”精确 SPARQL 查询和搜索索引已定位的南京西路官方 JSON-LD 实体分别重试，两条 HTTPS 连接都在 5 秒握手门限内返回 `SSL connection timeout`，仍没有 HTTP 状态、内容类型或响应体。
- Root cause: 尚未确定；可能是瞬时网络/TLS 中断、客户端协议差异或端点当前连接策略，不能据此推断官方数据不可用。
- Attempts: 固定 HTTPS 尾斜杠入口、显式 JSON Accept 与限量 GET 查询 1 次；随后用网页读取器、HTTP/1.1 SPARQL、HTTPS/HTTP 实体 JSON-LD 做窄对照，均未取得新响应。最新一轮又对 SPARQL 与已知官方道路实体各做 1 次 5 秒连接、15 秒总时限的只读请求，二者均在 TLS 阶段超时。没有扩大查询、绕过访问控制或写入远端状态。
- Solution: 产品侧已实现独立公开道路适配器、8 秒超时、官方实体 URI 白名单、SPARQL 字符串转义、JSON 内容类型门禁、JSON-LD 时间链解析、24 小时脱敏快照与显式降级；外部端点当前连接重置的原因仍待官方或网络恢复后确认。
- Verification: 合同夹具下 Scene、Prop、Audit 都能无 Key 自动执行道路任务、解析霞飞路至泰山路时间链并复用缓存；真实在线产品调用则准确返回 `live-provider-degraded / error`、计划 10、执行 2、失败 2、候选 0，其余 8 项 Key 任务保持 `planned`。本轮网络复核仍为 TLS 超时；浏览器同步显示安全文案“网络连接失败”，控制台 0 错误、0 警告；没有把搜索索引、本地来源或旧缓存冒充当前实时候选。
- Prevention rule: 公开端点曾成功不代表每次都稳定；上线检索必须区分实时成功、缓存回放和网络降级，并保留最后成功响应的采集时间。
- Status: unresolved

## 2026-08-24 · 快速校验误用了未安装的 tsx

- Task: 在维度原子主张实现后运行引擎与类型快速检查。
- Stage: 第一轮实现验证。
- Expected: 运行项目已有的动态引擎断言与 TypeScript 检查。
- Observed failure and evidence: `pnpm exec tsx scripts/validate-engine.ts` 退出码为 1，并明确提示项目中没有 `tsx` 命令；后续 `tsc` 因前一命令短路而未执行。
- Root cause: 没有先读取 `package.json` 中已有的 `check:engine` 脚本，沿用了不属于该项目的脚本运行器习惯。
- Attempts: 错误命令 1 次；失败后立即读取项目脚本，没有安装新依赖或绕过现有验证入口。
- Solution: 改用 `pnpm check:engine`，类型检查使用项目已有的 `pnpm exec tsc --noEmit`、`pnpm check:server` 和完整 `pnpm check`。
- Verification: `pnpm check:engine` 通过 59 项断言；`pnpm exec tsc --noEmit` 与 `pnpm check:server` 均退出码 0。
- Prevention rule: 项目已经声明验证脚本时必须优先使用 `package.json` 的入口；不得凭习惯假设 `tsx`、`ts-node` 等运行器存在。
- Status: resolved

## 2026-08-24 · Playwright 包装器连续返回空输出

- Task: 在真实浏览器中验收公开 Linked Data 连接失败时的产品降级界面。
- Stage: 浏览器自动化启动与快照。
- Expected: 打开 `http://localhost:5173/` 后，`snapshot` 返回当前页面元素引用，`tab-list` 返回活动标签页。
- Observed failure and evidence: 技能包装器的 `open --headed`、`snapshot`、`tab-list` 三个命令都等待约 24 秒后以退出码 0 完成，但标准输出与错误输出均为空；因此没有浏览器页面、快照或标签页证据。
- Root cause: 包装器经 npx 实际创建了默认 Chrome 会话，但当前命令运行器没有收到该 npx 子进程的 CLI 输出；直接执行同一 npx 缓存中 `@playwright/cli` 的入口文件时，输出恢复正常。问题在包装器/npx 输出链，不在浏览器或页面。
- Attempts: 打开、快照、标签页列表各 1 次；随后检查 npx、Node、npm 版本与 npx 缓存中的真实包入口，没有使用页面脚本绕过交互。
- Solution: 保留包装器已启动的默认会话，改用其已经安装并可核验版本的 `playwright-cli.js` 入口继续同一 CLI 工作流；仍按“先快照、再引用元素、交互后重拍”的规则验收。
- Verification: 直接 CLI 的 `list` 显示 default Chrome headed 会话已打开；`snapshot` 返回页面 URL、标题与完整元素引用，点击 BUILD SCENE 后刷新快照成功；控制台为 0 错误、0 警告并生成完整页面截图。
- Prevention rule: 浏览器命令退出码 0 但没有快照、页面标题或标签证据时仍视为未验收；不得把“没有报错”当作浏览器成功。
- Status: resolved

## 2026-08-24 · 检索面板元素截图被固定导航遮住标题

- Task: 为公开道路连接失败状态生成一张可读的检索面板局部验收图。
- Stage: 真实浏览器视觉取证。
- Expected: 元素截图完整包含 `RETRIEVAL RUN` 标题、降级说明、统计、查询计划与警告。
- Observed failure and evidence: 元素级高分辨率截图在自动滚动后被页面固定导航覆盖上沿，标题与降级徽标被裁掉；下方统计和任务仍可见，但该图不能单独证明完整面板层级。
- Root cause: Playwright 为截取长元素自动滚动，固定导航继续叠在视口顶端；元素截图不会自动为 sticky/fixed 区域留出偏移。
- Attempts: 元素截图 1 次；没有隐藏导航、注入 CSS 或用裁切结果冒充完整验收。
- Solution: 使用未被固定导航裁切的全页截图作为视觉证据，并用同一运行后的无障碍快照核对完整标题、状态、10/2/0/2 统计、任务状态和三条警告文本。
- Verification: 全页截图完整显示 `LIVE · DEGRADED` 卡片；结构快照显示标题“官方接口只完成了部分检索”、2 项 ERROR、8 项 PLANNED、0 候选与“网络连接失败”；控制台 0 错误、0 警告。
- Prevention rule: 固定导航页面的长元素截图不能单独作为标题完整性证据；优先用全页截图，或同时提供结构快照证明被遮挡区域。
- Status: resolved

## 2026-08-24 · 明确 MVP 场景只生成一条近邻视觉主张

- Task: 用产品定义中明确给出的输入“1936 年南京路电影院门口”审计 Scene Research 是否形成完整考据工作清单。
- Stage: 非默认场景端到端能力差距检查。
- Expected: 解析出南京路、电影院与 1936 年后，至少把照片、建筑/场馆、店铺、广告、人物穿着和交通分别落成可执行、可追踪的原子考据项；没有直接证据的项目保持橙色。
- Observed failure and evidence: `createResearchSession` 正确识别了服装、交通、建筑、店铺、广告五个维度，但最终只返回 1 条“1934–1935 馆藏视觉对 1936 年场景的近邻参考”橙色主张，`audit` 为 0，其他四个维度没有进入主张或工作队列。
- Root cause: 当前动态会话只为少数硬编码实体和相邻年份视觉生成 Claim；`researchDimensions` 主要驱动顶部标签，尚未被编译成原子主张，因此解析成功被误当成了任务规划成功。
- Attempts: 对公开的 `createResearchSession` 运行 1 次只读结构化检查；没有改写输入、套用默认 1934 场景或用网络候选掩盖本地工作清单缺失。
- Solution: 建立受控的维度到原子主张规划层；每个动态考据维度生成独立的零来源橙色 Claim，并保存目标对象、查询词、查询理由、推荐数据集和下一步动作。官方场景计划另补服装照片与周边店铺专属查询，近邻视觉仍单列为 `related-reference`。
- Verification: 引擎新增明确输入断言后通过 59 项检查，检索适配器通过 174 项检查，简报通过 24 项检查；真实浏览器输入该句后显示 5 张 `ATOMIC RESEARCH TASK`、6 条橙色主张、10 项官方查询计划，证据抽屉显示查询词、推荐数据与“没有伪造引用”，控制台 0 错误、0 警告。
- Prevention rule: “已识别考据维度”必须在同一会话中对应可见且可导出的工作项；顶部标签数量不能大于真正进入主张/查询队列的维度数量。
- Status: resolved

## 2026-08-24 · Playwright 包装器再次静默退出且未创建会话

- Task: 对“1936年南京路电影院门口”的五项原子考据工作单做真实浏览器验收。
- Stage: 浏览器启动。
- Expected: 包装器启动 headed Chrome，并由 `list` 与 `snapshot` 返回可核验页面状态。
- Observed failure and evidence: 包装器运行后没有任何输出；直接入口的 `list` 显示 `(no browsers)`，`snapshot` 明确提示 default 会话未打开。
- Root cause: 当前环境中的包装器/npx 启动链再次静默失败；页面服务本身已在 127.0.0.1:8787 正常监听。
- Attempts: 包装器 `open` 1 次，随后只读检查 `list` 与 `snapshot` 各 1 次；没有把空输出当成成功。
- Solution: 使用同一 npx 缓存中已安装的 `@playwright/cli/playwright-cli.js` 直接入口启动新会话，随后仍严格执行 snapshot → 元素引用交互 → 新 snapshot。
- Verification: 直接入口成功启动 headed Chrome，页面标题为“造境 · 历史场景考据工作台”；随后严格按快照引用完成编辑、构建、打开证据抽屉、打开简报与截图，最终控制台 0 错误、0 警告。
- Prevention rule: 包装器 open 后必须用 `list` 或 `snapshot` 证明会话存在；空输出、退出码 0 与页面服务存活都不能单独证明浏览器已启动。
- Status: resolved

## 2026-08-24 · 原子考据卡沿用旧窄栏后异常纵向拉长

- Task: 真实浏览器检查五个原子考据项的 Scene Board 视觉与可读性。
- Stage: 桌面全页视觉验收。
- Expected: 每张工作卡可在一眼内读出维度、对象、理由、查询词与推荐数据集，五张卡保持紧凑的生产工作台节奏。
- Observed failure and evidence: 全页截图中考据队列仍占旧版 5/12 栅格，并在内部再分两列；加入完整查询信息后单卡过窄，中文标题与内容大量逐字换行，五张卡把页面纵向拉得异常长。
- Root cause: 交互内容从短标签升级为完整工作单，但容器仍沿用标签时期的窄栏尺寸；同时 `.queue-grid span` 等旧选择器会影响新增的嵌套元素。
- Attempts: 全页截图与证据抽屉截图各 1 次；没有只依赖结构快照忽略实际布局。
- Solution: 将动态考据队列与主张账本提升为全宽 12 栅格；桌面保持两列工作卡，窄屏退为单列；旧 `.queue-grid span/strong/small` 选择器收紧到卡片直接索引和标题区域，避免污染新增嵌套内容。
- Verification: 生产构建通过；重新加载真实页面后五张卡在全宽区域以紧凑两列排列，标题、理由、QUERY、DATASETS 与动作按钮均保持正常横向阅读；最终全页图为 `output/playwright/mvp-1936-scene-board-final.png`。
- Prevention rule: 当卡片从单一标签升级为多字段工作单时，必须重新验证信息密度与容器宽度；结构完整不等于视觉可用。
- Status: resolved

## 2026-08-24 · 1936 动态简报封面仍显示硬编码 1934

- Task: 验证动态场景的可打印简报与机器证据包是否共享当前场景数据。
- Stage: 1936 场景简报真实浏览器验收。
- Expected: 文档编号、标题、元数据、统计、原子主张和封面年份都来自当前 1936 会话。
- Observed failure and evidence: 简报正文正确显示 `ZJ-1936-*`、1936 场景与五个任务，但封面装饰圆环仍出现“1934”。
- Root cause: `.brief-cover::after` 的 CSS `content` 保留了固定样例年份，没有从当前简报数据读取。
- Attempts: 打开一次动态简报并用无障碍快照逐项核对；没有把装饰文本排除在数据一致性验收之外。
- Solution: 给简报封面写入经过转义的当前场景 `data-year`，伪元素改用 `content: attr(data-year)`。
- Verification: 生产构建通过；重新打开 1936 简报后结构快照同时显示 `ZJ-1936-*` 与封面装饰文本 `1936`，没有孤立的 `1934`；截图 `output/playwright/mvp-1936-brief-cover.png` 视觉确认一致，控制台 0 错误、0 警告。
- Prevention rule: 包含年份、计数、地点或版本的装饰性文字同样属于产品数据；不得在 CSS 伪元素中硬编码场景值。
- Status: resolved

## 2026-08-24 · 未指明咖啡馆被大光明候选资料判绿

- Task: 审计非默认剧本中的穿帮判断是否严格对应剧本原子事实。
- Stage: 动态 Scene Research 证据特异性审计。
- Expected: “1936 年上海，一名记者在一家咖啡馆等待朋友”中的未指明咖啡馆保持橙色；大光明资料只能作为可选场所参考，明确写出“大光明咖啡馆”时才可判绿。
- Observed failure and evidence: 只读引擎探针显示，任意“咖啡馆”生成 `claim-runtime-cafe-1936` 绿色主张并绑定大光明来源；审计提示却同时写着“这不证明剧本所指的任意咖啡馆”，状态与覆盖声明互相冲突。1936 与 1948 输入都可复现。
- Root cause: 动态审计的未命名咖啡馆分支直接复用了命名实体 `claim-cafe` 的运行时裁定，把“可选候选存在”扩张成了“剧本所指场所获支持”。
- Attempts: 对 1932、1936、1948 的未命名咖啡馆，以及 1936 年明确命名的大光明咖啡馆运行一次结构化只读探针；没有通过改提示文字掩盖绿色状态。
- Solution: 新增未指名咖啡馆的相关参考主张：保留大光明来源与候选价值，但状态固定为橙色、证据类型为 `related-reference`，并明确覆盖范围不包括剧本中的未命名场所；命名大光明分支继续单独判定。
- Verification: 动态引擎新增回归断言，分别锁定未指名场所橙色、相关参考类型、来源保留、覆盖声明、命名场所绿色，以及通用 Prop Check 不自动绑定大光明来源。
- Prevention rule: 同城同类候选可以帮助创作选址，但不能支持未消歧的剧本场所；证据提示若写着“不证明该事实”，对应状态就不得为绿色。
- Status: resolved

## 2026-08-24 · 收尾扫描再次在父目录使用项目相对路径

- Task: 交付前确认唯一未解决项、验收截图与本轮代码位置。
- Stage: 最终状态扫描。
- Expected: 在项目目录读取 `PROJECT_FAILURES.md`、`output/playwright`、`src` 与 `scripts`，并另外读取父仓库状态。
- Observed failure and evidence: 命令工作目录设为 `/Users/yourname/Documents/上图`，却直接读取 `PROJECT_FAILURES.md`、`output/playwright/...`、`src/...` 和 `scripts/...`；除父仓库正确显示 `?? zaojing/` 外，其余路径全部返回不存在。这与本日志中已经记录并解决过的错误同类，属于复发。
- Root cause: 为一次调用同时取得父仓库状态和项目内容状态，又把两种路径语义混进同一工作目录；虽然已读过预防规则，执行前没有把规则落实成显式目录约束。
- Attempts: 错误只读扫描 1 次；未改动、删除或覆盖任何文件。
- Solution: 内容扫描固定在 `/Users/yourname/Documents/上图/zaojing`；只有父仓库状态使用显式 `git -C .. status --short -- zaojing`。不再通过切换整个命令工作目录兼顾两种语义。
- Verification: 重跑后确认唯一未解决项仍是公开 SPARQL TLS 连接问题；截图 `output/playwright/generic-cafe-evidence-boundary.png` 存在且为 890KB；本轮函数、测试与失败记录位置均命中；父仓库继续只显示 `?? zaojing/`。
- Prevention rule: 收尾扫描必须把“项目内容检查”和“父仓库状态检查”视为两个目录域；前者固定项目根，后者仅在单条 Git 命令中用 `-C` 显式切换。
- Status: resolved

## 2026-08-24 · 真实五行剧本漏掉动作中的物件与场所

- Task: 按“上传一页剧本，找出可能穿帮元素”的真实用户边界审计 Script Audit 完成度。
- Stage: 非默认剧本只读差距探针。
- Expected: 对“走进电影院”“掏出一部宝丽来折叠相机”“桌上摆着可口可乐铁皮托盘”等制作相关动作，至少抽成无来源的橙色考据点；同时明确显示哪些剧本行没有机器标记。
- Observed failure and evidence: 5 行 1936 年上海剧本只生成 1 条“手提包”发现；电影院、宝丽来折叠相机和可口可乐铁皮托盘全部漏掉，4/5 行没有机器标记。解析器虽生成建筑、广告等维度主张，但这些维度没有回写成对应剧本行的可见审计点。
- Root cause: Script Audit 只依赖少量命名实体规则与固定高风险物件词表，没有利用剧本中稳定的“动作谓词—制作对象”结构；界面也只报发现数量，没有量化行级机器标记覆盖。
- Attempts: 对一份独立 5 行剧本运行 1 次结构化只读引擎探针；没有为迁就现有词表改写输入，也没有把维度标签冒充逐行发现。
- Solution: 在精确史料规则之后加入准确优先的“动作谓词—制作对象”抽取：只接受受控动作和制作对象后缀，保留完整品牌物件词，命中已有精确规则时去重；未知对象统一生成零来源橙色主张、逐行发现与多源官方查询计划。另建立独立 `AuditMarkerCoverage` 模型，把已标记行、未标记行号、发现数和百分比同时写入界面、人读简报与机器证据包。
- Verification: 五行独立样例现在稳定生成电影院、宝丽来折叠相机、手提包、可口可乐铁皮托盘 4 个橙色考据点，13 项查询计划、0 次网络请求；完整检查通过证据 148、引擎 79、历史 QA 30/30、FDX 13、检索 189、判读 21、工作区 17、简报 30 项及两套 TypeScript 与生产构建。真实浏览器显示 3/5 行含机器标记、未标记 L01/L05，证据抽屉保留完整查询词，截图为 `output/playwright/script-audit-action-object-coverage.png`；控制台 0 错误、0 警告。
- Prevention rule: Script Audit 的“逐行”必须由行号绑定的发现证明；全局维度解析不能替代行内对象抽取，未标记行必须被显式计数而非藏在免责声明里。
- Status: resolved

## 2026-08-24 · 场景简报重复渲染同一来源清单

- Task: 在完成度审计中核对人读简报是否只有一套来源编号与清单。
- Stage: 简报渲染源码审计。
- Expected: `SOURCE REGISTER` 下只渲染一次与机器证据包共享的稳定来源列表。
- Observed failure and evidence: `renderBriefPreview` 在同一来源章节连续输出了两个完全相同的 `<div class="brief-sources">${sourceRows ...}</div>`，因此所有来源会在打印/PDF中整组重复。
- Root cause: 历次简报扩展时复制了来源容器但没有删除旧行；现有简报测试只验证数据模型，没有断言渲染输出中来源注册表的唯一性。
- Attempts: 只读源码定位 1 次；尚未用 CSS 隐藏或修改数据来掩盖重复。
- Solution: 来源章节只保留一个 `.brief-sources` 容器，并在简报回归中加入渲染源码唯一性断言，避免数据模型已去重但人读文档仍重复整组输出。
- Verification: `check:brief` 30 项断言通过；真实浏览器打开 1936 动态简报后，DOM 中 `.brief-sources` 数量实测为 1，结构快照只出现一处 `SOURCE REGISTER`，来源编号 [1]–[3] 各出现一次。
- Prevention rule: 人读文档的章节级集合必须验收“出现且只出现一次”；数据去重不能替代渲染树去重。
- Status: resolved

## 2026-08-24 · 动作对象简报回归误传空来源集合

- Task: 验证五行制作审计的机器证据包会导出行级机器标记覆盖。
- Stage: `check:brief` 独立回归。
- Expected: 动态简报成功构建，并断言 3/5 行含机器标记、未标记 L01/L05。
- Observed failure and evidence: 简报构建在来源完整性门禁处拒绝运行，报告缺少 `src-shl-jincheng` 与 `src-shl-film-photo`；后续 TypeScript 检查因此尚未执行。
- Root cause: 新测试把 `sources` 人为覆盖成空数组，但 1936 动态会话仍按既有逻辑加入带真实来源的近邻视觉主张；测试夹具破坏了“确定主张的来源引用必须可解析”这一正确不变量。
- Attempts: 目标检查链 1 次；引擎 79 项与检索 189 项已先通过，简报在首个来源门禁处按预期停止。
- Solution: 保留动态会话所引用的完整 `data.sources` 测试夹具，让简报来源完整性门禁继续生效；只对新动作对象主张断言零直接来源，不再删除同一会话的合法近邻视觉来源。
- Verification: 修正后 `check:brief` 通过 30 项断言，两套 TypeScript 检查无报错；随后完整 `pnpm run check` 全部通过。浏览器下载的 `zaojing-1936-evidence-package.json` 实测导出 `3/5`、未标记 `[1,5]`、4 个发现及 60% 机器标记覆盖。
- Prevention rule: 构造动态简报夹具时必须从主张引用反推并提供对应来源；不能为了突出无来源的新考据点而删除同一会话中其他合法主张的来源节点。
- Status: resolved

## 2026-08-24 · 产品说明批量补丁使用了不存在的旧句子

- Task: 同步 README 与产品简报中的动作对象抽取、机器标记覆盖及能力边界。
- Stage: 文档补丁应用。
- Expected: 精确替换现有 Script Audit 条目与限制说明。
- Observed failure and evidence: 补丁因找不到“当前动态考据工作项当前由……”而整体拒绝；实际文件中的句子以“动态考据工作项当前由……”开头，没有首个“当前”。
- Root cause: 根据概括手写了预期上下文，没有逐字复制刚刚检索到的原句。
- Attempts: 批量补丁 1 次；工具在上下文校验阶段停止，没有产生部分文档修改。
- Solution: 把跨文件修改拆为 README 与产品简报两个小补丁，并逐字使用当前文件中的原句；同步写入动作对象抽取、机器标记覆盖、完整词组查询和仍不支持隐含语义的边界。
- Verification: `rg` 同时命中 README 的动作—制作对象、机器标记覆盖、来源注册表唯一性检查说明，以及产品简报的动作谓词—制作对象与“非语义覆盖率”披露；完整检查与生产构建随后通过。
- Prevention rule: 跨文件文档补丁必须按 `rg/sed` 返回的原句逐字构造；对长条目优先拆成文件内小补丁，避免一个上下文偏差阻断全部修改。
- Status: resolved

## 2026-08-25 · 默认主演示仍把未指明咖啡馆判绿

- Task: 按真实制作主张复核默认 1934 场景与动态 Script Audit 是否使用同一证据特异性规则。
- Stage: 三条 MVP 工作流完成度审计。
- Expected: 剧本只写“咖啡馆”时，大光明资料只能作为橙色候选参考；只有明确采用“大光明咖啡馆”时，场所存在才可获得绿色支持。
- Observed failure and evidence: 结构化探针显示，默认固定场景的 `audit-cafe` 仍为绿色并引用 `claim-cafe`，全场统计为 4 支持 / 3 待核 / 1 穿帮；语义等价的动态输入却正确保持橙色并声明“不覆盖剧本中的未指名场所”。同一产品事实因是否命中主演示文本而得到两套结论。
- Root cause: 默认场景精确匹配时直接返回静态 `scene-1934.json`，绕过了后来新增的 `genericCafeReferenceClaim`；静态主张仍把“有一个可选候选存在”扩张成“剧本中的泛称场所获支持”。
- Attempts: 对默认精确文本、动态未命名咖啡馆和明确命名的大光明 Prop Check 各运行 1 次只读对照；没有修改输入来迁就既有绿色统计。
- Solution: 把默认 `claim-cafe` 改为橙色 `related-reference`，覆盖声明明确排除未指名场所；Scene Board 候选卡与 `audit-cafe` 同步改橙。明确命名“大光明咖啡馆”时，运行时主张才单独转绿且只覆盖场所存在。默认汇总不再写死，改为从当前主张派生 3 支持 / 4 待核 / 1 穿帮。
- Verification: 静态证据、动态引擎与简报加入同一事实边界断言；完整检查通过证据 156、引擎 81、历史 QA 30/30、FDX 13、检索 189、判读 21、工作区 20、简报 31 项及两套 TypeScript 与生产构建。真实浏览器确认默认咖啡馆橙色且来源/覆盖边界同屏、命名 Prop Check 只把场所存在判绿、通用 Prop Check 回到零来源橙色；简报为 3/4/1 且咖啡馆条目保持橙色。截图：`output/playwright/default-cafe-candidate-boundary.png`、`output/playwright/named-cafe-prop-supported.png`、`output/playwright/default-brief-cafe-boundary.png`。
- Prevention rule: 主演示不得豁免动态证据边界；固定切片与动态路径必须用同一组原子命题和特异性回归验证。
- Status: resolved

## 2026-08-25 · 旧工作区账本恢复了修复前的越界绿色主张

- Task: 在真实浏览器验收默认主演示的咖啡馆证据边界。
- Stage: 生产构建启动后的工作区恢复。
- Expected: 当前静态切片、动态引擎与浏览器都显示 3 支持 / 4 待核 / 1 穿帮，未指名“咖啡馆”为橙色相关参考。
- Observed failure and evidence: 新构建的首屏从已保存 R1 恢复后仍显示 4 支持 / 3 待核 / 1 穿帮；Scene Board 候选卡已经按新规则变橙，但 Script Audit 中“咖啡馆”及总统计仍从旧账本恢复为绿色，形成同页自相矛盾。
- Root cause: 工作区恢复只校验场景指纹与关系完整性，没有记录或校验当前证据规则版本；修复前保存的主张和审计状态因此可以覆盖新构建的基线裁定。
- Attempts: 真实浏览器生产构建打开与结构快照各 1 次；没有通过点击“重置”掩盖旧账本迁移问题。
- Solution: 将工作区 schema 升至 `1.1.0`，把证据规则代际纳入恢复兼容性；服务端把旧版账本单独识别为 `INCOMPATIBLE_SNAPSHOT`，前端保留当前新基线并显示“规则已更新 · 请重置”，在人工确认前既不载入也不自动删除旧判读。重置后才建立新版 R1。
- Verification: 工作区回归新增旧 schema 的客户端拒绝与服务端分类断言，共 20 项通过。真实浏览器先从旧 R1 启动，界面明确拒绝恢复且立即显示新规则 3/4/1；人工确认重置后保存新版 R1，再新开干净会话成功恢复，默认咖啡馆仍为橙色，控制台 0 错误、0 警告。完整 `pnpm run check` 全部通过。
- Prevention rule: 持久化判读必须绑定证据规则版本；版本不兼容时应拒绝整包恢复或显式迁移，不能让旧裁定静默覆盖当前规则。
- Status: resolved

## 2026-08-25 · 把已滑出视口的证据抽屉误判为仍然打开

- Task: 完成默认咖啡馆证据抽屉截图后切换到 Prop Check。
- Stage: Playwright 真实浏览器交互。
- Expected: 关闭抽屉后直接使用当前可见导航进入 Prop Check。
- Observed failure and evidence: 第一次关闭操作已经让抽屉滑出视口，但可访问性快照仍列出保留在 DOM 中的抽屉节点；再次点击其关闭按钮时等待 5 秒后失败，明确报告元素位于视口外。
- Root cause: 把“节点仍存在于快照”误当成“组件仍可见”，没有结合点击结果与视口状态判断离场动画后的 off-canvas 结构。
- Attempts: 对离屏关闭按钮额外点击 1 次；没有产生应用数据修改。
- Solution: 接受第一次关闭后的可见状态，不再操作离屏节点；从新快照中选择始终可见的顶部导航继续流程。
- Verification: 后续 Prop Check 导航和表单交互均使用最新快照中的可见元素引用。
- Prevention rule: 对 off-canvas 抽屉必须区分 DOM 存在与视口可见；一次关闭成功后不因可访问性树仍保留节点而重复点击。
- Status: resolved

## 2026-08-25 · 把浏览器构建产物误当成可导入研究模块

- Task: 对默认主演示与轻微改写文本运行结构化 Script Audit 对照，检查固定切片是否绕过通用对象抽取。
- Stage: 完成度审计只读探针。
- Expected: 直接调用仓库中的研究引擎，输出两段输入的行级审计标记供比较。
- Observed failure and evidence: 首次命令尝试导入 `dist/assets/index.js`，Node 立即报告 `ERR_MODULE_NOT_FOUND`；当前构建并不存在这个稳定模块路径，浏览器 bundle 也不是研究引擎的公共 Node 入口。
- Root cause: 没有先复用 `scripts/validate-engine.ts` 已建立的 TypeScript 运行入口，凭构建习惯猜测了产物文件名与模块边界。
- Attempts: 错误探针 1 次；在模块解析阶段停止，没有写入应用数据。
- Solution: 读取 `package.json` 与 `scripts/validate-engine.ts` 后，改用项目现成的 `node --experimental-strip-types --input-type=module` 入口，从源码导入研究引擎并从 JSON 文件读取切片。
- Verification: 正确入口成功输出默认原文与轻微改写文本的完整 `audit`/`claims` 对照，没有再次访问 `dist/assets`。
- Prevention rule: 结构化引擎探针必须从源码或现有验证脚本的已知运行入口导入；`dist/assets` 只视为浏览器部署产物，不视为稳定程序接口。
- Status: resolved

## 2026-08-25 · 假定项目安装了不存在的 TypeScript 执行器

- Task: 改从源码运行默认主演示与轻微改写文本的 Script Audit 对照。
- Stage: 完成度审计只读探针重试。
- Expected: 用项目依赖中的 TypeScript 执行器加载 `src/research.ts` 并输出对照结果。
- Observed failure and evidence: `pnpm exec tsx` 报告 `Command "tsx" not found`；`package.json` 随后证明项目只使用 Node 的 `--experimental-strip-types`，没有 `tsx` 依赖。
- Root cause: 在读取 `package.json` 前再次根据常见前端项目习惯猜测执行器，没有沿用仓库已经声明的 `check:engine` 命令模式。
- Attempts: `tsx` 探针 1 次；在命令解析阶段停止，没有写入应用数据。
- Solution: 使用 `node --experimental-strip-types --input-type=module`，并按现有验证脚本从 JSON 文件读取切片、从 `src/research.ts` 导入研究引擎。
- Verification: 同一源码探针用 Node 原生类型剥离模式成功执行；默认原文返回 4 个审计点，轻微改写返回 7 个审计点，已获得本次完成度审计所需证据。
- Prevention rule: 运行一次性 TypeScript 探针前必须先读取目标仓库 `package.json` 的现成脚本；优先复制已验证的运行器和参数。
- Status: resolved

## 2026-08-25 · 默认主演示绕过通用逐行审计并漏掉三个制作对象

- Task: 验证固定主演示与语义相同的动态剧本是否执行同一套 Script Audit。
- Stage: 三条 MVP 工作流完成度审计。
- Expected: 标点变化不得改变可见事实的提取；“大衣”“书包”“笔记本”等显式制作对象在两条路径中应得到相同的橙色考据点。
- Observed failure and evidence: 默认原文只返回 4 个标记（霞飞路、咖啡馆、坐车、尼龙丝袜）；只在“随后”后增加一个逗号便进入动态路径，返回 7 个标记并额外识别“大衣”“笔记本”“书包”。同一事实因是否精确命中主演示字符串而被漏检，主张数也从 8 跳到 18。
- Root cause: `createResearchSession` 对默认文本直接返回静态 `data.claims` 与 `data.audit`，完全绕过后来增强的受控高风险词与动作—制作对象抽取；静态切片没有随通用审计规则同步更新。
- Attempts: 使用源码研究引擎对默认原文与只增加一个逗号的文本各运行 1 次只读对照；没有改写样例来掩盖差异。
- Solution: 删除默认文本直接返回 `data.audit` 的特殊分支；默认场景只复用 8 条已校核馆藏主张，逐行发现统一经过与编辑/导入剧本相同的精确规则、动作对象与受控词表提取。新增“大衣、笔记本、书包”3 条零来源橙色主张，并把工作区 schema 升至 `1.2.0`，拒绝旧版 1.1 判读覆盖新基线。
- Verification: 引擎新增默认原文/仅加逗号的审计签名一致性断言，84 项通过；完整检查通过证据 156、历史 QA 30/30、FDX 13、检索 207、判读 21、工作区 21、简报 32 项及两套 TypeScript 与生产构建。真实浏览器显示 L03 大衣、L04 书包/笔记本、7 处标记、11 个判断与 3/7/1；重置旧账本并干净复开后仍一致，控制台 0 错误、0 警告。截图：`output/playwright/default-unified-script-audit.png`、`output/playwright/script-audit-seven-findings.png`。
- Prevention rule: 主演示可以复用静态馆藏主张，但不得复用一份独立的静态审计清单；逐行发现必须从当前输入和统一审计规则生成，并用标点不变性回归锁定。
- Status: resolved

## 2026-08-25 · 新增零来源考据任务后仍断言简报 100% 来源可追溯

- Task: 为统一逐行审计后的默认场景运行人读简报回归。
- Stage: 定向回归验收。
- Expected: 简报如实反映 8 条既有馆藏主张与 3 条新生成的零来源考据任务，并保持指标语义准确。
- Observed failure and evidence: `check:engine` 84 项、`check:workspace` 21 项通过，但 `check:brief` 在“默认场景八条主张均应有可追溯来源或缺口说明来源”处失败；实际会话已是 11 条主张，其中“大衣、笔记本、书包”明确标为直接来源 0。
- Root cause: 旧断言把“缺口说明存在”也概括为 100% traceability；简报实现实际只把拥有来源引用的主张计入来源可追溯率，新加入的诚实零来源任务使该比例自然下降。
- Attempts: 引擎、简报、工作区三组定向回归各 1 次；只简报在首个过时指标断言处停止。
- Solution: 不把覆盖缺口伪装成来源；简报断言改为 8 条有来源主张、3 条零来源橙色任务，来源可追溯率按真实分母计算为 73%，同时单独校验所有零来源任务具有 `coverage-gap` 结构与查询计划。
- Verification: `check:brief` 32 项通过；真实简报显示 3/7/1、73%、4 行输入、7 个考据点、3/4 行含机器标记、未标记 L01。浏览器下载的 `zaojing-1934-evidence-package.json` 实测包含 11 条主张、7 个逐行发现、75% 标记覆盖和 3 条零来源任务，且无伪造来源。
- Prevention rule: 来源可追溯率不得把零来源的查询任务计作有来源；新增覆盖缺口后应同时验收来源率与缺口登记数，而不是维持虚假的 100%。
- Status: resolved

## 2026-08-25 · 用覆盖文案字面值代替零来源任务结构断言

- Task: 修正默认简报对 3 条新增零来源制作对象的回归。
- Stage: 简报定向回归重试。
- Expected: 断言所有零来源主张都是橙色、明确的考据缺口，并具备可执行查询计划。
- Observed failure and evidence: 把条件写成 `coverage.includes("直接来源 0")` 后，`check:brief` 再次失败；这证明至少一条主张的覆盖描述没有使用该固定字面串。
- Root cause: 没有先打印实际主张结构，就把中文展示文案当成领域不变量；打印后又发现通用受控词“书包”确实缺少 `query` 与 `suggestedDatasets`，而动作对象“大衣/笔记本”已经具备，两类橙色任务结构不一致。
- Attempts: 修正后的简报回归 1 次；在新增断言处停止。
- Solution: 给通用受控词缺口统一补入行号覆盖、完整查询词与民国期刊全文/书影/电影照片推荐数据集；简报测试改为断言 `verify + coverage-gap + sourceRefs=[] + query + suggestedDatasets`，不再锁定中文覆盖文案。
- Verification: 引擎、简报、工作区定向回归分别 84、32、21 项通过；完整检查通过。真实书包证据抽屉显示 `1934 上海 书包 广告 照片 流通 使用`、三类推荐数据与“没有伪造引用”；机器证据包保留同一结构。截图：`output/playwright/schoolbag-retrieval-gap-plan.png`、`output/playwright/default-brief-unified-audit.png`。
- Prevention rule: 机器回归优先断言结构化字段与数量；除非文案本身是产品契约，不用 `includes` 锁定可变中文措辞。
- Status: resolved

## 2026-08-25 · 把 17 分钟前的旧浏览器快照误当成新版首屏

- Task: 在生产服务中真实验收统一逐行审计、工作区规则升级和场景简报。
- Stage: Playwright 首屏验收。
- Expected: 默认剧本显示 7 个可回查考据点、11 个原子主张、3 支持 / 7 待核 / 1 穿帮，并拒绝恢复 1.1.0 旧账本。
- Observed failure and evidence: 我读取了时间戳为 00:33 的旧 `.playwright-cli/page-*.yml`，其中仍显示“4 处已标记”“8 个判断”和 3/4/1；但当前生产服务与浏览器进程实际在 00:50 才启动，这份文件不可能是本次运行结果。
- Root cause: 把 `open --headed && snapshot` 写在同一命令中；`open` 保持进程占用，后续 `snapshot` 没有执行。我随后只按文件名列表末尾取旧快照，没有先对照当前时间和文件修改时间。
- Attempts: 错读旧快照 1 次并据此做出一次错误的前端故障判断；没有修改产品代码或重置用户状态。
- Solution: 按 Playwright 技能把打开与快照拆成独立命令，并只读取修改时间晚于当前服务启动的文件。
- Verification: 00:52 新快照明确显示 L03 的“大衣”、L04 的“书包/笔记本”、`7 处已标记`、`11 个判断`与 3/7/1；与引擎回归一致。
- Prevention rule: 浏览器验收必须记录服务启动时间，并验证快照 mtime 晚于该时间；不能把目录中“看起来最新”的旧工件当成本轮结果。
- Status: resolved

## 2026-08-25 · 真实 Script Audit 的两项公开道路查询再次超时

- Task: 在干净浏览器会话中运行默认四行剧本的逐项官方数据取证。
- Stage: 生产浏览器端到端验收。
- Expected: 7 个考据点各自生成查询组；公开道路 Linked Data 子集执行，竞赛 Key 保护的任务保持计划状态。
- Observed failure and evidence: UI 成功生成 7 个 finding run、21 项计划，并正确保留 19 项未配置 Key 的任务；实际发出的 2 项上海地名志道路 Linked Data 请求均报告“请求超时”，因此候选为 0、运行状态为 `LIVE · DEGRADED`。
- Root cause: 与既有公共道路/SPARQL TLS、连接重置问题同一外部连通边界；本轮浏览器请求在服务器超时门限内仍未获得官方端点响应。
- Attempts: 真实浏览器 `RUN SCRIPT AUDIT` 1 次；2 个公开道路任务各执行 1 次，其余 19 项没有绕过 Key 门禁。
- Solution: 应用已按部分成功模型保留本地证据、逐项查询计划和失败原因，并禁止用零候选改变历史裁定；官方端点连通性本轮未解决。
- Verification: 可访问性快照显示 `7 考据点 / 21 计划 / 2 执行 / 0 候选 / 2 失败`，每个“大衣/笔记本/书包”仍为橙色并有独立 ARTICLE、PICTURE、PHOTO 查询组。
- Prevention rule: 公开端点超时必须作为逐项失败可见保留，不能让整个审计消失，也不能把 0 候选写成历史不存在；获得稳定官方网络或竞赛 Key 前不宣称实时全链路成功。
- Status: unresolved

## 2026-08-25 · 工作区版本升级后遗留旧版字面断言

- Task: 为结构化语义提取新增运行 provenance，并把持久化工作区升级到 1.3.0。
- Stage: 服务端 TypeScript 定向检查。
- Expected: 新报告与工作区契约完成类型检查。
- Observed failure and evidence: `pnpm run check:server` 在 `scripts/validate-workspace.ts:100` 报告 TS2367；测试仍把已经收窄为 `"1.3.0"` 的常量与旧字面值 `"1.2.0"` 比较。
- Root cause: 升级生产常量后没有同步更新用于构造不兼容旧账本的测试夹具，字面类型先于运行时断言暴露了漂移。
- Attempts: 服务端类型检查 1 次；在编译阶段停止，没有写入工作区数据。
- Solution: 把当前版本绑定断言同步为 1.3.0，并新增把 1.2.0 当作反序列化旧快照输入的拒绝测试；报告 schema 由实际检索函数生成，夹具不手写密钥或语义运行字段。
- Verification: 服务端与浏览器 TypeScript 检查通过；工作区回归 22 项通过，并明确拒绝 1.0、1.1、1.2 三代旧账本。
- Prevention rule: 每次升级字面 schema 常量时，同一补丁内同步搜索所有旧版本测试夹具；兼容性测试用反序列化的未知对象表达旧输入，避免与当前字面类型做恒假比较。
- Status: resolved

## 2026-08-25 · 差异审计时把项目目录拼成 zaijing

- Task: 在完整回归前检查本轮差异、schema 字面值与未提交文件。
- Stage: 只读差异审计。
- Expected: 从项目根目录搜索 `src/server/scripts` 并显示当前改动。
- Observed failure and evidence: 命令在父目录 `/Users/yourname/Documents/上图` 执行，同时把实际目录 `zaojing` 拼成 `zaijing`；随后 `rg` 报告 `src`、`server`、`README.md` 等路径不存在。
- Root cause: 同一命令同时混用了错误的相对项目名与父目录工作路径，没有先用已知绝对项目根固定工作目录。
- Attempts: 只读命令 1 次；没有修改文件。
- Solution: 后续差异与搜索统一把工作目录固定为 `/Users/yourname/Documents/上图/zaojing`，不再在父目录拼接项目名。
- Verification: 从正确绝对项目根重跑后，状态显示项目整体仍为父仓库未跟踪目录；schema 搜索只剩独立的语义运行/缓存 1.0 契约与工作区旧版拒绝夹具，没有遗漏的报告 1.0 判断。
- Prevention rule: 本项目所有仓库内审计命令固定使用绝对 `workdir=/Users/yourname/Documents/上图/zaojing`；不手写项目目录前缀。
- Status: resolved

## 2026-08-25 · 新命名 Playwright 会话的 headed open 持续占用前台

- Task: 在真实浏览器验收语义拆解 provenance、规则回退、工作区恢复与简报导出。
- Stage: Playwright 浏览器启动。
- Expected: `open` 返回后用独立 `snapshot` 命令取得当前页面元素引用。
- Observed failure and evidence: `--session semantic-provenance open ... --headed` 10 秒后仍保持前台会话；随后独立 `snapshot` 也没有生成新工件或文本输出。轮询确认进程仍在，最终以 Ctrl-C 结束，退出码 130。
- Root cause: 当前包装器/桌面环境的 headed 新会话没有按技能示例在打开后归还命令行；命名会话也未暴露可被第二个命令接管的快照。
- Attempts: headed open 1 次、独立 snapshot 1 次、只读工件 mtime 检查 1 次；没有修改应用数据。
- Solution: 发现阻塞发生在 `npx` 包装层而非浏览器本身；停止遗留 snapshot 进程后，直接复用本机已缓存的 `@playwright/cli 0.1.18` 二进制，以新命名会话打开页面。为避免删除旧 1.2 工作区，又从 `mktemp` 创建的隔离工作目录启动第二个生产服务做干净验收。
- Verification: `semantic-clean` 会话成功打开、交互、截图、下载、刷新与恢复；干净会话控制台最终 0 错误、0 警告，所有取证工件 mtime 均属于本轮。
- Prevention rule: 新 Playwright 会话打开后若 10 秒未返回且没有新快照，不连续堆叠命令；先停止占用进程并核对包装器会话机制与工件时间。
- Status: resolved

## 2026-08-25 · 缓存版 Playwright CLI 不接受示例中的 run-code 片段

- Task: 等待工作区恢复异步状态稳定后重新取得浏览器快照。
- Stage: Playwright 真实浏览器验收。
- Expected: 按技能示例执行 `run-code 'await page.waitForTimeout(800)'` 后 snapshot。
- Observed failure and evidence: 本机缓存的 `@playwright/cli 0.1.18` 返回 `SyntaxError: Unexpected identifier 'page'`，由于命令用 `&&` 串联，后续 snapshot 没有执行。
- Root cause: 直接使用缓存 CLI 绕过 `npx` 卡住问题后，CLI 版本的 `run-code` 参数语法与技能当前示例不一致；没有先查看该子命令帮助。
- Attempts: 等待片段 1 次；没有修改页面或应用数据。
- Solution: 不再用代码片段做简单等待；依靠独立 CLI 命令本身的往返延迟后直接 snapshot，必要时先查看具体子命令帮助。
- Verification: 放弃 `run-code` 后，独立 snapshot、find、click、screenshot、reload 命令均成功；异步工作区和检索状态通过后续快照稳定呈现。
- Prevention rule: 使用缓存 CLI 兼容路径时避免非必要 `run-code`；必须使用前先执行 `--help run-code`，且不与后续取证命令用 `&&` 绑定。
- Status: resolved

## 2026-08-25 · 语义 provenance 验收中公开道路端点仍未恢复

- Task: 在隔离工作区真实验收 Scene Research 与 Script Audit 的规则回退 provenance、逐项计划、保存恢复和双格式导出。
- Stage: 本轮生产浏览器端到端验收。
- Expected: 无模型凭据时显示 `RULE FALLBACK`；公开道路子集实时执行，Key 保护任务保持计划。
- Observed failure and evidence: 语义拆解与工作区链路均成功，但每次 Scene/Audit 运行发出的 2 项道路 Linked Data 查询仍没有候选；本轮 Script Audit 分别报告“请求超时”和“网络连接失败”，最终为 `7 考据点 / 21 计划 / 2 执行 / 0 候选 / 2 失败`。
- Root cause: 与既有 `data1.library.sh.cn` 公共 SPARQL/TLS/连接重置边界相同；隔离工作区不会改变外部网络连通性。
- Attempts: 隔离生产服务中 Scene Research 1 次、Script Audit 1 次；制作交接验收又对“1936 年南京路电影院门口”执行 Scene Research 1 次；本轮双策略验收在用户明确切到 `LIVE OFFICIAL` 后对默认 Scene Research 执行 1 次。没有自动重试、轰击端点或绕过竞赛 Key 门禁。
- Solution: 应用继续以 `LIVE · DEGRADED` 保留查询计划、失败原因、本地证据和零来源橙色项；语义拆解 provenance 与官方数据运行状态分别披露，未把外部失败写成 AI 或历史结论。
- Verification: 刷新后 R5 工作区完整恢复；机器 JSON 保留 `rule-fallback`、4 输入行、0 模型处理、21 项计划与 2 项失败，且不含凭据；控制台 0 错误、0 警告。动态 Scene 仍明确显示 `LIVE · DEGRADED` 与 `RULE FALLBACK`，制作交接独立生成 6 条橙色任务、0 条红绿结论。本轮新控制条先以 `VERIFIED SLICE` 完成 12 计划 / 0 执行，再切到实时模式后准确恢复 `LIVE · DEGRADED`；两次实际运行没有混淆，证明新门禁没有伪造实时成功。
- Prevention rule: 模型拆解成功与官方数据召回成功必须分开计量；端点未恢复前不宣称实时馆藏候选链路跑通。
- Status: unresolved

## 2026-08-25 · 清理隔离 QA 临时目录的 rm -rf 被安全策略拒绝

- Task: 结束浏览器验收后清理本轮创建的 `/tmp/zaojing-semantic-qa.OohTpz`。
- Stage: 测试资源清理。
- Expected: 在两个测试服务和浏览器会话关闭后删除仅含隔离工作区缓存的临时目录。
- Observed failure and evidence: 精确目标的 `rm -rf /tmp/zaojing-semantic-qa.OohTpz` 在创建进程前被工具安全策略拒绝，提示 `rm -f style commands are not permitted`。
- Root cause: 即使目标是 `mktemp` 创建的精确临时目录，当前执行层仍统一禁止 `rm -f` 风格命令。
- Attempts: 删除命令 1 次；未执行，因此没有文件被删除。
- Solution: 不绕过安全策略，不再尝试变体删除；测试服务与两个浏览器会话均已正常关闭，临时目录留给系统临时文件清理机制。
- Verification: 相关服务 PTY 已收到 Ctrl-C，`semantic-clean` 与 `semantic-provenance` 浏览器会话均返回 closed。
- Prevention rule: 当前环境中的 QA 临时目录依赖系统清理；不要用 `rm -f` 变体，也不把清理失败误报为产品失败。
- Status: resolved

## 2026-08-25 · 防重犯预检沿用了过期的参考文件名

- Task: 在继续「造境」比赛成品前重新完整读取防重犯技能、两份原文报告与项目失败账本。
- Stage: 防重犯预检。
- Expected: 先从当前 `SKILL.md` 取得两份报告的真实相对路径，再检查行数并分段读取。
- Observed failure and evidence: 首次行数检查引用了不存在的 `01-preflight-ritual.md` 与 `02-failure-log-template.md`，`wc` 返回 `No such file or directory`；真实文件名是 `01-concrete-91-pitfalls.md` 与 `02-classified-12-patterns.md`。
- Root cause: 沿用了上一轮上下文摘要里的旧路径，没有先把当前技能文件视为唯一目录依据。
- Attempts: 错误行数检查 1 次；未修改项目文件或运行状态。
- Solution: 立即完整读取当前 `SKILL.md`，从其中取得真实引用路径，再按 128 行和 275 行完整读取两份原文报告。
- Verification: 两份真实报告已连续读至各自 EOF；项目失败账本随后按 180 行以内区间完整读至第 1062 行。
- Prevention rule: 技能引用文件的路径只能来自本轮刚读取的 `SKILL.md`；上下文摘要用于恢复意图，不作为文件名事实源。
- Status: resolved

## 2026-08-25 · 把技能、报告与千行账本合并读取再次导致截断

- Task: 在继续「造境」比赛成品前执行完整失败史预检。
- Stage: 防重犯预检。
- Expected: 每份长文件都能在当前上下文中完整、可证明地读到 EOF。
- Observed failure and evidence: 首次把技能、两份报告和千行项目账本组合到一次输出，结果因文本量过大被截断；不能用该结果证明任何长文件已完整读取。
- Root cause: 已有账本明确要求长文本分段串行读取，本轮仍为了减少调用次数合并了多个长文件，复犯了“局部输出冒充完整阅读”的错误模式。
- Attempts: 过大的组合读取 1 次；未修改产品数据或运行状态。
- Solution: 技能单独读取，两份报告分别读取，1062 行账本按 1–180、181–360、361–540、541–720、721–900、901–1062 六段连续读取。
- Verification: 所有区间无重叠、无缺口，最后一条读到“清理隔离 QA 临时目录的 rm -rf 被安全策略拒绝”；本条及上一条随后立即写入账本。
- Prevention rule: 防重犯预检固定采用“一文件一调用；超过约 180 行再分段”的硬门禁，不再把多个长文件拼接到同一输出。
- Status: resolved

## 2026-08-25 · 制作责任映射被限制说明里的次要词污染

- Task: 把原子考据主张确定性路由到编剧、美术、服装、道具、交通、平面与资料责任面。
- Stage: 首次真实浏览器语义验收。
- Expected: “咖啡馆菜单、价格与陈设”进入道具 / 陈设；“霞飞路称谓”进入编剧 / 策划或道路标识责任面。
- Observed failure and evidence: 浏览器 `PRODUCTION HANDOFF` 把前者路由为 `GRAPHICS / 平面字效`，把后者路由为 `MOBILITY / 交通场务`；两项的主标题都与责任面不符。第一轮收窄信号后的定向回归又把“视觉语言”中的“语言”抢先路由到编剧，`check:handoff` 在平面参考板断言处停止。
- Root cause: 责任面推断把 `coverage` 与 `caveat` 也并入关键词信号；菜单主张的限制说明出现“菜单字体”，道路称谓的限制说明出现“交通站点”，次要边界词抢先命中分类规则。
- Attempts: 初版映射与 19 项领域断言通过，但断言没有覆盖这两个静态主张；真实浏览器结构快照第 8、11 行暴露了错误。收窄信号后定向回归 1 次，暴露“视觉语言”与普通对白语言的复合词优先级冲突。
- Solution: 显式 `researchDimension` 先做固定映射；缺少维度时只使用主张标题与正文，并让“视觉语言”“称谓 / 路名”和“菜单 / 价格 / 陈设”等具体主对象规则优先于宽泛单词。
- Verification: `check:handoff` 增至 21 项并通过；浏览器与真实下载 JSON 均把菜单 / 价格 / 陈设路由为 `PROPS / BEFORE ORDER`，把霞飞路称谓路由为 `SCRIPT / REFERENCE READY`，视觉语言保持 `GRAPHICS`。
- Prevention rule: 任务责任分类只能由原子主张本身或显式维度决定；证据覆盖和创作限制用于动作说明，不得反向污染主对象分类。
- Status: resolved

## 2026-08-25 · 制作交接长元素截图再次被固定导航遮挡

- Task: 生成完整、可读的 `PRODUCTION HANDOFF` 桌面视觉验收图。
- Stage: 真实浏览器视觉验收。
- Expected: 元素截图从标题、统计到第 01–11 行全部连续可见。
- Observed failure and evidence: 历史上 `production-handoff-desktop.png` 被固定导航遮住第 01 行；本轮 `revision-impact-desktop.png` 继续使用元素截图，最终图像几乎只剩固定导航与被遮挡的空带，完全不能证明修订影响面板。
- Root cause: Playwright 为截取长元素自动滚动页面，`position: sticky/fixed` 的应用导航仍按视口位置绘制进长元素位图；这是此前检索面板截图同类的已知验收边界。
- Attempts: 历史高分辨率元素截图 1 次；本轮修订影响元素截图 1 次。两次都没有把遮挡图冒充视觉验收。
- Solution: 制作交接已改用全页 + 视口分段；本轮先关闭覆盖层并恢复桌面视口，再让修订影响面板明确滚到固定导航下方，用普通视口截图覆盖面板及相邻上下文，结构快照继续证明精确数字。
- Verification: 制作交接替代截图已通过；本轮普通视口图 `revision-impact-desktop-viewport2.png` 已清楚显示 `1改 +1 -0`、`1 条人工判读受影响` 与 `REBUILD + ARCHIVE 1`，并经人工视觉检查确认无遮挡。
- Prevention rule: 任何位于固定导航下方的目标，无论长短，都不再假设元素截图会自动避让；先用普通视口证明无遮挡，再决定元素截图是否有补充价值。
- Status: resolved

## 2026-08-25 · 为定位简报按钮再次请求整页结构快照导致截断

- Task: 在移动端制作交接验收后打开场景考据简报。
- Stage: Playwright 局部控件定位。
- Expected: 取得“预览 / 导出简报”的当前元素引用并点击。
- Observed failure and evidence: `snapshot` 生成约 9931 token、679 行结构并被工具截断；按钮引用 `f1e177` 在截断前已经出现，但该输出不能证明页面后半段完整结构。
- Root cause: 已知页面很长，仍用整页快照承担单个控件定位，没有执行失败账本中已有的定向查找规则。
- Attempts: 整页结构快照 1 次；没有修改应用数据。
- Solution: 使用截断前已经取得且属于本轮快照的 `f1e177` 完成一次真实点击；后续局部控件只用 `find` 或稳定唯一选择器，不再请求整页结构。
- Verification: 使用截断前的新鲜引用成功打开简报；此后改用 `find` 与局部 `snapshot <selector>`，生成 `production-handoff-brief.png` 和 `dynamic-handoff-snapshot.md`，没有再次请求整页结构。
- Prevention rule: 对已知长页面，按钮定位固定使用 `find <可见文案>`；只有需要审计整棵可访问性树时才允许完整 `snapshot`。
- Status: resolved

## 2026-08-25 · 新增制作交接后机器证据包仍沿用场景数据 1.0.0 版本

- Task: 验收 `productionHandoff` 是否进入浏览器下载的机器证据包并具有可识别的结构契约。
- Stage: JSON 导出端到端验收。
- Expected: 新增顶层字段后，证据包格式版本与旧结构可区分。
- Observed failure and evidence: 实际下载的 `zaojing-1934-evidence-package.json` 已包含 11 条 `productionHandoff.items`，但顶层 `schemaVersion` 仍为 `1.0.0`；该值实际来自静态场景数据版本，并不能表示证据包格式。
- Root cause: `buildEvidenceBrief` 直接透传 `SceneResearchData.schemaVersion`，历史上没有为人读简报 / 机器证据包建立独立契约版本。
- Attempts: 真实浏览器下载与 `jq` 结构检查各 1 次；没有手工修改验收文件。
- Solution: 为 `EvidenceBrief` 定义独立格式常量并升到 `1.1.0`；构建函数不再用场景数据版本冒充导出版本，测试锁定该常量和制作交接字段。
- Verification: 简报回归增至 39 项并通过；重新构建后从真实浏览器再次下载证据包，顶层为 `schemaVersion: 1.1.0`，含 11 条交接、正确三态计数与 0 个敏感字段命中。
- Prevention rule: 场景种子、检索报告、工作区账本和证据包是四个独立 schema；任一结构新增顶层字段时，只升级自己的契约版本。
- Status: resolved

## 2026-08-25 · 动态场景编辑态控件文案凭记忆猜错

- Task: 在真实浏览器中输入“1936 年南京路电影院门口”并构建动态制作交接。
- Stage: Scene Research 编辑态控件定位。
- Expected: 打开编辑态后定位真实提交控件。
- Observed failure and evidence: 历史上两次猜错 Scene 编辑态文案；上一轮切到 Prop Check 后又直接搜索未从新快照取得的“核验对象”；本轮权利边界 QA 打开 Evidence Drawer 后，凭记忆搜索“关闭证据抽屉”。两次定向查找都返回 `No matches found`。
- Root cause: 三次都在显著 UI 状态切换后凭语义猜测可访问名称，没有先读取新状态的实际 button 列表或复用刚取得的新鲜引用。
- Attempts: 历史错误查找 2 次；上一轮 Prop 错误查找 1 次；本轮 Drawer 错误查找 1 次。均没有额外修改应用数据。
- Solution: Scene 与 Prop 流程已改用新快照；本轮 Drawer 不再继续猜文案，改用当前结构中的 dialog / complementary 局部快照取得真实关闭按钮引用，再继续候选权利提示验收。
- Verification: 历史 Scene 流程与上一轮 Prop 归档均已成功；本轮对 `#evidence-drawer` 取得局部结构，真实可访问名称为“关闭证据详情”，使用新鲜引用成功关闭。随后切到 Prop、运行 QA-only 图像候选并验证 `REUSE REVIEW / 发布前核权`，桌面与 390px 移动截图均通过，控制台 0 error / 0 warning。
- Prevention rule: 进入新的 UI 状态后，控件名称只来自该状态的新快照；不根据实现意图或旧版本文案猜测。
- Status: resolved

## 2026-08-25 · 申报材料取数时把 scene 子字段当成顶层字段

- Task: 从固定场景数据提取项目范围、主演示标题、年份、地点与考据维度，供比赛申报材料复核。
- Stage: 只读结构化取数。
- Expected: 输出 `.scene` 中的 title、year、location 与 researchDimensions。
- Observed failure and evidence: `jq '{project,scene:{title,year,location,researchDimensions}}'` 返回的四个 scene 字段均为 `null`；项目字段正常，原文件没有损坏。
- Root cause: 对象构造内部仍处于根对象作用域，没有先进入 `.scene`。
- Attempts: 错误只读查询 1 次；未修改数据或文档。
- Solution: 改为 `{ project, scene: (.scene | { title, year, location, researchDimensions }) }`，明确子对象作用域。
- Verification: 正确查询返回标题“霞飞路放学之后”、1934、上海及服装 / 交通 / 建筑 / 店铺 / 广告 / 食物 / 物价 / 语言 / 家具九个维度。
- Prevention rule: 用 jq 重组嵌套对象时，先显式切换到子对象再构造字段；不依赖同名键自动下钻。
- Status: resolved
## 2026-08-25 · 失败账本重读再次合并过多区间导致输出截断

- Task: 在本轮继续开发前完整重读项目失败账本。
- Stage: 防重犯准备。
- Expected: 连续读取第 1–510 行且不丢失内容。
- Observed failure and evidence: 首次一次命令合并输出三个 170 行区间，工具提示 `Warning: truncated output`；本轮在上下文刚发生压缩时读取 71–140 行，即使单段只有 70 行，工具仍提示 `Output exceeded the available model context and was truncated`；浏览器验收接近上下文上限时，即使使用定向 `find 'PROP CHECK'` 也再次得到同样的截断提示；收尾阶段用于解析两条失败状态的 `apply_patch` 输出也被截断，导致补丁是否落盘一度未知。四次输出都不能直接算完整阅读、定位证据或写入成功。
- Root cause: 首次忽略了账本中既有的分块规则；本轮虽然遵守约 70 行单段规则，却没有为上下文压缩后的可用输出余量留出安全边界。
- Attempts: 首次过大的组合读取执行一次；本轮 70 行单段读取一次；浏览器定向查找一次；收尾补丁写入一次。前三次没有修改产品代码或运行状态；第四次不能仅凭截断输出判断是否修改成功。
- Solution: 放弃所有截断输出作为完整阅读、定位或写入证据；账本从第 71 行改用每次 35 行、无重叠、单次只返回一个区间连续重读到文件末尾；浏览器查找则在上下文压缩后重新执行，只请求单个精确控件定位结果；补丁输出截断后先用小范围定向读取核对实际文件，再只补写尚未落盘的部分。
- Verification: 账本替代读取已保留此前完整的 1–70 行，并从截断起点按 71–105、106–140、其后每次 35 行的连续无重叠区间重读至当时第 1217 行 EOF；本次压缩后重新执行单个 `find 'PROP CHECK'`，完整返回 2 个匹配及目标按钮引用，随后已据此完成 Prop 归档验收；收尾时以定向读取确认两条状态解析已落盘，再单独补记本次截断，未重复覆盖已成功内容。
- Prevention rule: 长账本每次工具输出只包含一个区间；常规上限约 70 行，但上下文压缩后或输出密度高时主动收紧到 35 行；浏览器定位也要在上下文接近上限时限制为单个控件。任何截断输出都必须从起点重新取得；写操作输出一旦截断，必须读取目标位置确认文件状态，不能重放整块补丁或假定成功。
- Status: resolved

## 2026-08-25 · 主状态机审计合并多个大区间导致输出截断

- Task: 为双运行策略审计 `src/main.ts` 的状态、渲染、持久化、请求和事件入口。
- Stage: 实现前只读审计。
- Expected: 按函数边界取得每个目标区域的完整当前代码。
- Observed failure and evidence: 一次命令合并了六个大区间，工具提示 `Warning: truncated output`，原始 13028 tokens / 963 行内容没有完整返回。
- Root cause: 虽然已从失败史读到“长源码逐文件分块”，仍为了减少调用次数把多个主文件区间塞进同一输出。
- Attempts: 过大的只读命令执行 1 次；没有修改产品代码或页面状态。
- Solution: 放弃截断输出作为修改依据，改用 `rg` 确定精确函数边界，再按每次不超过约 180 行的单一区间读取状态、渲染、持久化、请求与事件代码。
- Verification: 已按职责分别完整读取 `main.ts` 的 1–120、430–540、930–1095、1280–1370、1470–1560、1745–1950、2005–2075 区间；每次输出均未截断，目标状态、渲染、持久化、请求和事件入口已覆盖。
- Prevention rule: `src/main.ts` 每次只读取一个职责区间，不合并非相邻的大段；任何被截断输出都不能用于构造补丁。
- Status: resolved

## 2026-08-25 · 双运行策略升级后测试夹具仍停在旧契约

- Task: 为已校核 / 实时双策略完成第一轮 TypeScript 契约检查。
- Stage: schema 升级后的定向验证。
- Expected: 浏览器与服务端两套严格类型检查同时通过。
- Observed failure and evidence: 双策略升级时，服务端检查报告简报 / 工作区夹具缺少新字段；本轮工作区升到 1.5.0 后，28 项工作区运行断言已通过，但服务端 TypeScript 在 `src/main.ts:981` 报告 `collectWorkspaceState` 缺少必需的 `reviewArchive`，浏览器检查因串行短路未执行。
- Root cause: 两次都先升级了共享 schema，再运行全消费者类型检查；本轮虽计划下一步接入主状态，却错误地把尚未接入的检查链当成应该全绿的定向验证。
- Attempts: 双策略第一轮双类型检查 1 次；本轮工作区 + 双类型串行检查 1 次，停在主状态收集器，没有绕过错误。
- Solution: 双策略时已同步简报与工作区夹具；本轮在再次运行双类型检查前，先把 `reviewArchive` 接入主状态初始化、收集、恢复、重置及简报输入。
- Verification: 双策略契约继续通过；本轮 `reviewArchive` 已接入主状态初始化、收集、恢复、重置与证据包，工作区 28 项、简报 44 项以及服务端 / 浏览器两套 TypeScript 检查均通过。
- Prevention rule: 任何 schema 常量升级都必须在首次类型检查前用全仓搜索同步强类型夹具；不能依赖编译器替代同步清单。
- Status: resolved

## 2026-08-25 · 已校核模式的“0 外呼”文案忽略馆藏预览图请求

- Task: 在真实浏览器中验证已校核策略的网络真值。
- Stage: 生产浏览器请求审计。
- Expected: 已校核模式不调用结构化模型、公开 Linked Data 或竞赛 API，并让界面文案准确描述这一边界。
- Observed failure and evidence: 运行报告正确显示 12 项计划 / 0 执行 / 0 候选，浏览器只向本地 `/api/research` 发出检索请求；但请求清单同时包含 4 个 `img.library.sh.cn` 馆藏预览图 GET，因此界面上的笼统“0 外呼”可能被理解为整页完全离线。
- Root cause: 运行策略门禁只控制服务端模型与官方检索供应方，既有馆藏视觉卡仍按原始来源 URI 加载；交互文案没有区分“检索 / 模型请求”和“来源预览媒体请求”。
- Attempts: 已校核 Scene Research 浏览器运行 1 次、网络请求清单检查 1 次；没有隐藏真实图片请求或将缓存命中冒充离线。
- Solution: 所有可见承诺收窄为“0 模型 / 检索 API”，并明确馆藏预览图仍从来源 URI 加载、失败时进入现有预览不可用降级；机器报告继续记录查询计划 0 执行。
- Verification: 客户端与服务端重建后重启隔离服务，再以已校核 Scene Research 运行；页面显示 12 计划 / 0 执行 / 0 候选、`VERIFIED SLICE · 0 MODEL/API`，并在运行警告中明确“馆藏预览图仍可能按来源 URI 加载”。浏览器请求清单保留 4 个真实图片 GET，没有隐藏或误标；控制台 0 错误、0 警告。
- Prevention rule: “零外呼 / 离线”必须审计页面全部请求；如果只门禁特定供应方，文案必须点名模型与检索 API，不能概括成全网络为零。
- Status: resolved

## 2026-08-25 · 修订历史多文件补丁使用了过期的 package 脚本文本

- Task: 新增修订影响、判读历史领域模型与定向验证入口。
- Stage: 第一轮多文件补丁应用。
- Expected: 同时创建领域模块、验证脚本，并把 `check:history` 接入现有检查链。
- Observed failure and evidence: `apply_patch` 因无法在 `package.json` 找到预期的整条 `check` 脚本文本而整体拒绝；领域模块和测试文件均未产生部分写入。
- Root cause: 虽然已读失败史中的“多文件补丁按真实上下文”规则，但仍把尚未读取的 `package.json` 长脚本行按上一轮摘要拼入同一补丁。
- Attempts: 失败补丁 1 次；工具在上下文校验阶段停止，没有修改产品文件或运行状态。
- Solution: 先读取当前 `package.json` 的真实 scripts 区域；把新文件创建与 package 脚本修改拆成独立补丁，后者只使用刚读取的最小真实上下文。
- Verification: 领域模块、16 项定向验证与 `check:history` 配置已分别按当前上下文成功落盘；`pnpm check:history` 通过 16 项断言。
- Prevention rule: 多文件补丁只要包含未在本轮逐字读取的现有文件，就必须先拆开；新增文件可以独立创建，现有长配置行只能从当前文件复制。
- Status: resolved

## 2026-08-25 · 权利边界 UI 补丁先于前端设计技能复核

- Task: 把来源引用与原件再发布边界接入候选卡、Evidence Drawer 和场景简报。
- Stage: 前端标记与样式首次接线。
- Expected: 在本轮第一次 UI 修改前完整读取适用的 `frontend-design` 技能，并用其约束检查现有工业编辑部视觉语言。
- Observed failure and evidence: 领域模型与 15 项定向断言完成后，直接应用了主界面和 CSS 补丁，随后才在准备浏览器 QA 时重新核对本轮技能触发规则；当前类型、权利台账与简报共 65 项定向检查已通过，但尚无本轮视觉验收，因此不能把流程合规或视觉完成度视为已证明。
- Root cause: 把上一轮已经形成的 UI 风格上下文当成可跨回合沿用的技能执行证据，忽略了技能不会自动跨回合生效。
- Attempts: UI 标记与样式补丁各 1 组；没有跳过自动检查，也没有把未验收界面写成已通过。
- Solution: 立即完整读取本轮适用的 `frontend-design` 与 `playwright` 技能；按现有产品视觉而非重新换风格复核层级、密度、响应式与真实浏览器状态，发现偏差则继续修改。
- Verification: 已完整读取 `frontend-design` 与 `playwright` 技能；现有工业 / 编辑部视觉方向保持不变。真实浏览器已人工检查 Evidence Drawer 来源卡、候选权利提示、桌面简报与 390px 移动简报，生成 5 张对应截图；机器包为 `1.4.0`，权利台账 9 条、缺失署名 0、无依据许可 0、敏感字段 0；控制台 0 error / 0 warning；完整检查通过 15 项权利、50 项简报及全套回归、两套 TypeScript 与生产构建。
- Prevention rule: 每个新回合只要会修改 UI，必须在第一次 UI 补丁前重新完成适用技能读取；不能用上一回合的技能执行替代本轮前置步骤。
- Status: resolved

## 2026-08-25 · 基准缺口审计再次合并多个长文件

- Task: 审计现有历史 QA 基准的数据结构、验证器、报告与剩余覆盖缺口。
- Stage: 本轮实现前只读审计。
- Expected: 按项目失败史要求逐文件读取长源码和数据，不让一次输出承担多个独立长文件。
- Observed failure and evidence: 第一次并行命令同时返回了 54 行报告、180 行验证器、258 行基准 JSON 与文件行数；本次极简 UI 审计又把行数、18 行 HTML、`main.ts` 前 120 行和全量 class 清单放进一次 `Promise.all` 输出。两次碰巧都没有显示截断，但仍违反“长源码逐文件、分块读取”的既有门禁，不能因为工具容纳成功就把风险做法当作正确流程。
- Root cause: 为降低只读审计往返，把独立文件当成可以安全并行拼接的短检查项，没有把刚读完的截断复发记录落实到命令结构。
- Attempts: 基准合并读取 1 次、UI 合并读取 1 次；均没有修改产品代码、基准期望或运行状态。
- Solution: 不以两次合并结果作为后续补丁的唯一依据；基准文件已完成单文件替代读取；UI 只按真实渲染函数和样式职责逐段读取，不再并行返回源码或生成的大型 class 清单。
- Verification: 后续所有源码区间均逐文件、逐区段读取；20 例压力基准已建立，UI 收尾也按最小当前区间逐段补丁并通过构建。
- Prevention rule: `Promise.all` 只用于退出码、行数、状态等短检查，不能包含源码正文或大型生成清单；任何超过约 80 行的源码、测试或数据文件必须单独、按区间读取。
- Status: resolved

## 2026-08-25 · 压力基准用字符数误判完整短场景

- Task: 首次运行 20 个预写历史 QA 压力案例，取得引擎未修正前的真实基线。
- Stage: 压力基准结构门禁。
- Expected: 所有带年份、上海地点、人物动作和具体物件的场景先通过夹具完整性检查，再进入公开 Scene Research 引擎。
- Observed failure and evidence: `pnpm check:stress-benchmark` 在 `stress-package-03` 处抛出断言“必须保留足够上下文而不是孤立词项”；该输入实际为完整的“1934年上海，商人拆开一包金城牌香烟纸包”，只是总字符数少于验证器武断设置的 24，因此本次没有产生任何引擎召回基线。
- Root cause: 把固定字符长度当成上下文完整性的代理指标，没有按真正需要的年份、地域和动作结构验证。
- Attempts: 压力基准首跑 1 次；在夹具门禁处停止，没有修改案例期望或引擎规则。
- Solution: 改为结构断言：文本必须包含 1920–1949 年份、上海地域词和非空目标；不再用总字符数排除专业剧本中的简洁动作句。
- Verification: 门禁改为年份、上海地域与具体目标三项结构断言后，20 个夹具全部进入研究引擎；首跑取得 5/20 完全通过、4/19 正向召回的真实产品基线，不再停在夹具错误。
- Prevention rule: 基准夹具门禁只验证与测试语义直接相关的不变量；不得用字符数、行数等便利指标替代“是否具有场景上下文”。
- Status: resolved

## 2026-08-25 · 20 例压力基准首跑暴露 15 个发现缺口

- Task: 用预写压力集验证长篇跨句、包装变体、方言对白、职业细分与复杂指代。
- Stage: 引擎未修正首跑。
- Expected: 19 个制作相关目标被发现并保持符合来源边界的三态，1 个抽象心理词被抑制。
- Observed failure and evidence: 首跑仅 5/20 案例完全通过；裁定与正向召回均为 4/19（21.1%），来源约束 20/22，范围门禁 20/20，非目标抑制 1/1。分组为长文本 3/4、包装变体 1/4、方言 1/4、职业细分 0/4、跨句指代 0/4；15 个案例因目标未发现而失败，跨句尼龙丝袜还因此丢失应保留的来源。
- Root cause: 现有引擎偏向受控高风险词和少量“动作—制作对象”后缀，缺少把/将前置宾语、更多制作对象后缀、包装属性组合和有限跨句合并。
- Attempts: 在不查看本轮引擎实现的前提下预写 20 个期望并首跑 1 次；没有改动期望答案、删除失败案例或把零命中改成通过。
- Solution: 扩展通用动作词与把/将宾语提取，增加制作对象后缀；将品牌、内容物、材质和容器限定在最多三句窗口内组合，已知“尼龙丝袜”继续复用既有来源，未加入逐案例整句硬编码。
- Verification: 压力集 20/20、19/19 裁定、22/22 来源、20/20 范围、19/19 召回、1/1 非目标抑制；旧基准 30/30、动态引擎 84 项及完整 `pnpm check` 同时通过，报告已更新。
- Prevention rule: 盲测首跑数字必须原样保留；修复只能改产品实现和新增回归，不能回写人工期望来抬高通过率。
- Status: resolved

## 2026-08-25 · 跨句属性组合错误扫描整段剧本

- Task: 为品牌、材质、内容物与容器实现有限的跨句组合。
- Stage: 压力集首次转绿后的实现复核。
- Expected: 只在最多三句的局部窗口内合并属性，避免长篇剧本把相距很远的品牌和容器误绑。
- Observed failure and evidence: `crossSentenceProductionObjects` 直接用 `lines.join("。 ")` 形成整段文本，再搜索第一个容器、内容物和印刷词；20 个当前案例都较短，因此压力集达到 20/20，却没有证明长剧本的距离门禁。该实现与本轮声明的“最多三句”边界不一致。
- Root cause: 为快速验证组合模式先写成全局字符串匹配，随后只关注了目标案例是否转绿，没有在第一次运行前把距离窗口落实为结构约束。
- Attempts: 全段组合实现 1 版、压力集运行 1 次；旧 30 例与类型检查也通过，但这些绿灯都不覆盖远距离误绑。
- Solution: 把所有容器 / 内容物 / 印刷属性与尼龙材质组合改为最多三行的滑动窗口，来源行号按窗口偏移回写；同一 token 跨窗口去重。
- Verification: 新增相距超过三行不得组合的独立反例；压力集 20/20、旧基准 30/30、引擎 84 项、1/1 远距离抑制与完整检查全部通过。真实浏览器又用三句“百雀羚雪花膏铁盒”验证了完整 token、跨句来源说明与零来源橙色边界。
- Prevention rule: “有限跨句”必须在实现中有可量化距离门禁，并有越界反例；短样例全绿不能证明长文本安全。
- Status: resolved

## 2026-08-25 · 完整检查被沙箱禁止监听回环端口

- Task: 在压力基准修正后运行全套自动检查、两套 TypeScript 与生产构建。
- Stage: `pnpm check` 的执行策略验证环节。
- Expected: 所有领域检查继续运行至生产构建并返回退出码 0。
- Observed failure and evidence: 证据 156、引擎 84、旧基准 30/30、新压力基准 20/20、FDX 13、语义 19/105、制作交接 21 均已通过；随后 `check:policy` 创建本机测试服务时抛出 `listen EPERM: operation not permitted 127.0.0.1`，后续检查和构建因串行短路未执行。
- Root cause: 当前会话从无限制权限切换为受管沙箱，Node 测试服务的回环端口监听被执行环境禁止；现有输出没有指向产品策略断言失败。
- Attempts: 沙箱内完整检查 1 次；未修改产品数据或测试期望。
- Solution: 按当前权限规则以用户批准的沙箱外权限重跑同一条 `pnpm check`，不删除或跳过需要监听端口的策略验证。
- Verification: 经一次中文简报契约修正后，沙箱外完整 `pnpm check` 返回退出码 0：证据 156、引擎 84、基础基准 30/30、压力基准 20/20、FDX 13、语义 19/105、制作交接 21、策略 16、历史 16、权利 15、检索 207、判读 21、工作区 28、简报 50、两套 TypeScript 与 Vite 构建全部通过。
- Prevention rule: 运行包含临时 HTTP 服务的完整检查前确认当前权限模式；沙箱 EPERM 只说明环境未授权，不能被写成测试通过或通过删测试规避。
- Status: resolved

## 2026-08-25 · 浏览器会话跨沙箱权限域后不可见

- Task: 在真实浏览器中验收跨句包装 Script Audit。
- Stage: 浏览器打开后的第一次控件定位。
- Expected: `stress-qa` 命名会话保持可见，并用定向 `find` 取得 Script Audit 导航引用。
- Observed failure and evidence: 旧 `stress-qa` 会话曾在打开后无法继续定位。2026-08-25 的 `minimal-qa` 使用精确短参数并在提升权限域中通过 `list` 证明持续存在，随后完成桌面场景、剧本审计、证据抽屉与控制台验收；但切回默认沙箱尝试做剩余手机截图时，连续四条命令都报告 `Browser 'minimal-qa' is not open`。
- Root cause: 已确认 Playwright 命名会话按权限域隔离；提升权限域里的持久浏览器不会出现在默认沙箱的会话注册表中。旧 `stress-qa` 还混有错误长参数问题，但本轮证据已经独立证明权限域边界。
- Attempts: 旧会话查找 2 次；本轮在提升权限域内成功持续操作，切回默认域后又执行 reload、resize、DOM 检查和 screenshot 各 1 次，均在会话查找阶段失败，没有页面副作用。
- Solution: GUI 会话创建与操作必须始终留在同一权限域，并把全部浏览器动作批成一次授权调用；用户要求不再出现授权弹窗后，本轮不重新申请权限，保留已完成的桌面验收并用静态响应式规则与完整构建收尾。
- Verification: 提升权限域内已取得两张有效桌面截图，DOM 为 0 图片、0 SVG，控制台 0 错误、0 警告；默认沙箱不可接管该会话。手机实机截图未完成。
- Prevention rule: GUI 会话的创建与所有后续操作必须处于同一权限域；进入浏览器验收前一次性列全动作并批处理，禁止为了截图、控制台和断点验收反复触发独立授权。
- Status: unresolved

## 2026-08-25 · 用户明确否决装饰性工业编辑部 UI

- Task: 把「造境」做成用户要求的极简历史考据工作台。
- Stage: 当前成品视觉方向验收。
- Expected: 界面极简、纯文字、没有任何非必要装饰，用户能直接看到剧本、判断、来源和操作。
- Observed failure and evidence: 用户明确评价当前 UI 为“垃圾 UI”，再次强调“极简、只要文字、不要任何装饰”。现有界面仍包含工业 / 编辑部造型、图标、装饰性英文标题、海报式色块、纹理、圆形年份印章、大面积候选图片和复杂卡片层级，直接违背要求。
- Root cause: 把“Scene Board 可以漂亮”错误理解成需要强风格化视觉，并在历次局部功能扩展中持续维护了这套方向；没有把用户的“极简纯文字”设为不可突破的设计约束。
- Attempts: 当前工业编辑部 UI 经多轮局部修补与浏览器验收，但这些验收只证明布局和功能可见，没有证明符合用户审美要求；用户现已明确否决整个视觉方向。
- Solution: 重做视觉系统而不是继续修饰现有风格：移除装饰图形、渐变、纹理、图标、伪元素印章、海报色块、非证据图片预览与多余英文标签；界面只保留文字、必要细线、状态颜色和原生操作层级。
- Verification: 本轮按用户原始结构重做为纯文字单流程工作台；当前 747px 浏览器视口真实截图保持左剧本、右拆解、单个黑白 BUILD SCENE，下方 Scene Board 只用文字、细线和三态颜色。DOM 0 图片 / 0 SVG / 0 聊天节点，控制台日志 0 条；证据抽屉同样完成真实截图复核。
- Prevention rule: “极简、只要文字、不要装饰”是硬约束，不是可被设计偏好覆盖的建议；以后任何新增组件先问它是否承担信息或操作，不能回答就删除。
- Status: resolved

## 2026-08-25 · 删除候选图片函数遗漏判读抽屉调用

- Task: 把全产品重构为纯文字界面，并删除候选图片预览链路。
- Stage: 第一版极简重构后的生产构建。
- Expected: 所有候选展示只保留题名、描述、来源链接、权利边界与判读操作，TypeScript 构建通过。
- Observed failure and evidence: 静态扫描确认主渲染已没有 `<img>`、`<svg>` 或 `icon()`；但 `pnpm build` 在 `src/main.ts:1232` 报告 `Cannot find name 'renderCandidateMedia'`，说明 Candidate Review 抽屉仍调用已删除的图片函数。
- Root cause: 首轮搜索只检查了函数定义与主要 Candidate 卡片调用，没有在删除前取得 `renderReviewDrawer` 内部的第二个消费者清单。
- Attempts: 生产构建 1 次；在 TypeScript 阶段停止，没有生成错误生产包。
- Solution: 读取判读抽屉当前小范围代码，删除该残留媒体变量和插值，保留原始资料文字链接与完整判读门禁。
- Verification: 判读抽屉残留调用已删除；生产构建通过，全仓主渲染扫描无 `<img>`、`<svg>`、`icon()` 或候选图片函数，真实浏览器 DOM 也为 0 图片、0 SVG。
- Prevention rule: 删除共享渲染函数前先用全仓引用清单确认所有消费者；主要页面已改不等于抽屉、弹层和导出预览已同步。
- Status: resolved
## 2026-08-25 · 纯中文简报改版后验收仍绑定旧英文标题

- Task: 将场景简报从装饰性中英双语标题改为纯中文文字界面，并运行完整检查。
- Stage: 简报回归验证。
- Expected: 简报继续明确披露旧判读仅作历史记录、不得应用于当前场景，同时验收通过。
- Observed failure and evidence: `pnpm check` 的前置套件全部通过，但 `scripts/validate-brief.ts` 在“人读简报必须可见披露旧判读的非当前效力”断言失败；页面已经保留中文效力说明，测试仍依赖改版前的英文标题或旧文本组合。
- Root cause: UI 文案改为纯中文时没有同步更新面向人读简报的静态契约断言，导致测试把展示措辞误当成数据语义本身。
- Attempts: 完整检查首次运行 1 次，失败后停止，没有跳过该断言。
- Solution: 读取失败断言的最小上下文，把测试更新为验证当前中文标题与“仅作历史记录，不应用于当前场景”的明确效力边界；不降低底层证据包与归档数据断言。
- Verification: `validate-brief.ts` 50 项定向断言通过，随后完整 `pnpm check` 返回退出码 0；测试仍检查“仅作历史记录，不应用于当前场景”与“可引用不等于可复制发布”两条语义边界。
- Prevention rule: 修改人读界面文案时，同一补丁序列必须检索对应静态文案契约；验收应优先断言不可丢失的语义边界，避免把装饰性英文标题作为唯一证据。
- Status: resolved
## 2026-08-25 · 浏览器验收复用了被占用的固定端口

- Task: 为纯文字 UI 启动隔离的本地验收服务。
- Stage: 真实浏览器验收准备。
- Expected: 服务在 `127.0.0.1:8798` 启动并保持运行。
- Observed failure and evidence: Node 抛出 `EADDRINUSE`，确认 `127.0.0.1:8798` 已有进程监听；新服务立即退出，没有修改项目状态。
- Root cause: 沿用了先前建议的固定端口，没有在启动前确认端口空闲，也没有为本轮隔离验收选取新端口。
- Attempts: 固定端口启动失败 1 次，没有终止或接管未知监听进程。
- Solution: 保留未知进程，改用新的明确端口启动本轮隔离服务，并在打开浏览器前先验证健康状态。
- Verification: 隔离服务随后在 `127.0.0.1:8813` 启动，健康接口返回 `ok: true`；桌面场景、跨句剧本审计和证据抽屉验收完成。手机截图因用户要求停止权限弹窗而未继续，不影响端口占用问题本身已解决。
- Prevention rule: 每次独立浏览器验收必须使用新的任务专用端口，或先做只读健康检查；遇到端口占用不得直接杀死未知进程。
- Status: resolved

## 2026-08-25 · 受控浏览器不能从 file 页面直接跳转到本地服务

- Task: 启动造境并把用户当前打开的本地文件页切换到实时服务地址。
- Stage: 浏览器页面接管与导航。
- Expected: 接管当前 `file://` 标签页并导航到 `http://127.0.0.1:8787/`。
- Observed failure and evidence: 浏览器接管后第一次导航被 Browser Use URL policy 拒绝，报错明确指向当前 `file:///Users/yourname/Documents/上图/zaojing/index.html`；服务健康接口同期返回 `ok: true`，因此不是应用启动失败。
- Root cause: 受控浏览器的 URL 策略不允许从已接管的 `file://` 页面直接执行该导航。
- Attempts: 精确接管当前文件标签页并导航 1 次；没有关闭用户标签页、修改应用或请求额外权限。
- Solution: 不再复用 `file://` 标签页，改为在同一浏览器实例中新建受控页面，直接打开实时 HTTP 地址。
- Verification: 新建受控页面后成功打开 `http://127.0.0.1:8787/`；标题为“造境 · 历史场景考据工作台”，核心场景与“构建场景”操作均出现在 DOM 中，控制台 0 错误、0 警告。
- Prevention rule: 需要展示本地运行服务时，若当前标签页是 `file://`，直接新建受控 HTTP 页面，不先接管文件页跳转。
- Status: resolved

## 2026-08-25 · 把一套自动考据流程拆成三个用户入口

- Task: 把「造境」做成用户像使用普通 AI 一样直接输入，系统自动完成场景拆解、史料检索、道具判断与剧本穿帮检查的极简工作台。
- Stage: 主交互产品形态验收。
- Expected: 全产品只有一个输入入口；用户无需理解或选择“场景研究 / 道具核验 / 剧本审计”，发送内容后系统自动运行完整链路并返回统一答案。
- Observed failure and evidence: 当前顶部公开展示“场景研究、道具核验、剧本审计”三个模式，三套页面还各自要求构建、核验或运行；用户明确指出“我就要一个入口，和普通的 AI 聊天一样，然后自动进行一整套功能”。
- Root cause: 把内部能力模块和工程测试边界直接暴露成产品导航，错误地让用户承担任务分类与流程编排。
- Attempts: 既有三模式 UI 已运行并通过技术检查，但产品形态被用户明确否决；本轮没有继续修补旧导航，直接改成统一编排。
- Solution: 删除用户可见的模式切换与分步运行入口，改为单一制作工作流：左侧剧本 / 场景输入、右侧实时拆解，一次 BUILD SCENE 自动调用统一审计链，下方 Scene Board 集中返回人物、街道、交通、咖啡馆、视觉语言、穿帮风险和来源。
- Verification: 完整 `pnpm check` 通过全部既有回归、两套 TypeScript、生产构建及新增 17 项单流程契约；真实浏览器确认主输入 1 个、BUILD SCENE 1 个、模式按钮 0 个、聊天节点 0 个。构建一次 1934 上海场景后展开完整七区 Scene Board，控制台日志为 0。
- Prevention rule: 内部模块不等于用户入口；新增能力默认接入统一编排，除非用户明确要求手动模式切换，否则不得把工作流分支暴露成导航。
- Status: resolved

## 2026-08-25 · 把“一个入口”误做成聊天记录界面

- Task: 落实“左侧剧本、右侧自动拆解、一次 BUILD SCENE、下方展开 Scene Board”的单流程工作台。
- Stage: 用户重新核对主交互。
- Expected: 只有一次构建动作，但界面形态仍是制作工作台；输入与结构化拆解并排，结果是可扫描的 Scene Board，不是消息气泡或聊天记录。
- Observed failure and evidence: 上一轮删除三模式后，把“像普通 AI 一样一个入口”字面化成了聊天式输入和回答流；用户再次贴出原始界面定义，并明确提醒“不是聊天框”。
- Root cause: 只修了入口数量，没有同时保留用户原文中已经给出的空间结构与结果形态；把交互便利性误等同于聊天 UI。
- Attempts: 聊天式单入口已通过技术检查，但产品形态再次被用户否决。
- Solution: 重建为单一工作流：左侧剧本 / 场景输入，右侧实时拆解，一次 BUILD SCENE 自动运行完整链路，结果统一落到纯文字 Scene Board；不恢复任何模式导航。
- Verification: 完整检查通过新增 17 项界面契约；真实浏览器实测 1 个剧本输入、1 个 BUILD SCENE、0 个模式按钮、0 个聊天节点、0 图片、0 SVG。一次点击后展开 CHARACTER、STREET、TRANSPORT、CAFÉ、VISUAL LANGUAGE、ANACHRONISM CHECK 与来源七个区段，浏览器控制台 0 条日志。
- Prevention rule: “一个入口”定义的是用户动作数量，不定义视觉隐喻；当用户同时给出明确页面结构时，必须同时满足，不能用聊天框替代工作台。
- Status: resolved

## 2026-08-25 · 证据详情把机器元数据直接暴露给制作人员

- Task: 让编剧、美术、服化道与策展人员能快速扫读判断依据和原始史料。
- Stage: Evidence Drawer 人读验收。
- Expected: 首屏直接回答“结论是什么、为什么、证据覆盖什么、边界在哪里、原件去哪看”；来源卡只保留题名、机构、短摘录与原始链接。
- Observed failure and evidence: 证据详情连续显示接口类型、RDF 字段、访问日期、重复引文、内部权利代码等机器字段，例如 `Linked Data / RDF entity`、`foaf:name` 与 `official-competition-data`，四条来源堆成难以扫描的技术清单。
- Root cause: 把机器证据包的完整 provenance 直接复用为人读界面，没有为制作工作流建立独立的信息优先级。
- Attempts: 现有抽屉保留了完整可回查信息，但没有解决阅读效率，用户明确否决该排版。
- Solution: 人读抽屉只显示状态、主张、证据覆盖、判断理由、使用边界，以及紧凑来源摘要和原始资料链接；接口、字段、访问日期、内部权利代码继续保留在数据和导出中，但不进入默认 UI。
- Verification: 霞飞路四来源抽屉真实浏览器检查通过：证据覆盖、为什么、使用边界、史料来源与原始资料入口全部可见；Linked Data / RDF 接口类型、foaf:name、使用字段、访问日期、official-competition-data、historyOf 与内部 rightsStatus 均为 0 命中。截图复核确认首屏能连续扫完结论链与前三条来源。
- Prevention rule: 机器 provenance 和人读证据详情必须分层；机器字段不能因为“真实存在”就默认占据制作人员首屏。
- Status: resolved

## 2026-08-25 · 单流程界面契约截取范围漏掉 Scene Board 函数

- Task: 用静态界面契约确认单流程工作台包含完整 Scene Board 六个制作区域。
- Stage: 第一轮定向验证。
- Expected: 新增界面契约通过后继续 TypeScript 与生产构建。
- Observed failure and evidence: `check:interface` 在“Scene Board 必须包含全部制作考据区”处失败；实际六个标题位于 `renderSceneBoardOutput`，测试变量却从后面的 `renderUnifiedWorkspace` 才开始截取，因此测试看不到已经存在的内容。
- Root cause: 以为 Scene Board 渲染函数包含在工作台函数切片中，没有按真实函数顺序设定独立边界。
- Attempts: 定向检查 2 次；第一次漏掉整个 Scene Board 函数，第二次又漏掉独立的穿帮检查渲染函数；两次后续 TypeScript 和构建均因串行短路未执行。
- Solution: 为 `renderSceneBoardOutput` 建立独立源码区间，五个主制作区域在该区间验收；穿帮检查按其独立渲染函数验收。输入、左右拆解和单按钮继续在工作台区间验收。
- Verification: 界面契约 17 项通过，浏览器端与服务端 TypeScript、生产构建及完整 `pnpm check` 全部通过。
- Prevention rule: 静态渲染契约按实际函数边界分别取样；不得假设调用方源码包含被调用函数正文。
- Status: resolved

## 2026-08-25 · 复用浏览器绑定时猜错标签页接管方法

- Task: 在用户已打开的 8787 页面做单流程真实浏览器验收。
- Stage: 现有标签页接管。
- Expected: 从现有 Browser 绑定按 URL 取得 8787 标签页并刷新。
- Observed failure and evidence: `browser.tabs.claimByUrl` 返回 `is not a function`；现有页面与服务没有改变。
- Root cause: 上下文只保留了“按精确 URL 接管”的意图，没有保留当前浏览器客户端的确切方法名，却凭名称猜测 API。
- Attempts: 错误方法 1 次；没有重新初始化浏览器或切换控制面。
- Solution: 读取现有 `browser.tabs` 与 `browser.user` 的公开方法，使用 `browser.user.claimTab(openTab)` 接管 `openTabs()` 返回的精确 8787 标签对象；继续复用同一 Browser 绑定。
- Verification: 成功接管用户已有的 `http://127.0.0.1:8787/` 标签页并完成刷新、构建、DOM 计数、证据抽屉、截图与控制台验收；没有新建重复标签页。
- Prevention rule: 浏览器绑定可复用不代表方法名可凭记忆补全；缺少确切调用签名时先读取公开方法列表，不连续猜测。
- Status: resolved

## 2026-08-25 · 证据按钮定位没有区分场景主张与穿帮行

- Task: 在真实浏览器中打开“1934年使用霞飞路称谓”的证据详情。
- Stage: Evidence Drawer 交互验收。
- Expected: 点击 STREET 区域该主张旁的“证据”按钮。
- Observed failure and evidence: `[data-evidence="claim-runtime-road-1934"]` 同时命中主张证据按钮和 ANACHRONISM CHECK 中的整行按钮，严格定位返回 2 个元素并拒绝点击。
- Root cause: 只按共享 claim id 定位，没有再限定到 `.board-claim` 内的证据入口。
- Attempts: 歧义定位 1 次；抽屉未打开，页面数据未改变。
- Solution: 把定位收窄到 `.board-claim [data-evidence="claim-runtime-road-1934"]`，继续使用真实用户可见按钮。
- Verification: 收窄后成功打开目标抽屉；4 张来源卡、4 个原始资料链接与三段判断链全部可见，机器字段黑名单 0 命中。
- Prevention rule: 同一 claim 可在场景板与穿帮列表多处出现；浏览器交互必须同时限定组件职责和 claim id。
- Status: resolved

## 2026-08-25 · 把馆藏图像线索文字当成原图功能完成

- Task: 在 Scene Board 中真正呈现 1930–1935 上海人物、建筑与电影馆藏原图，并保留来源、日期和原件入口。
- Stage: 用户按最终页面验收多模态材料。
- Expected: CHARACTER 等视觉板块直接出现成功加载的真实馆藏图像；极简要求只删除装饰，不应删除承担历史证据功能的原图。
- Observed failure and evidence: 页面 DOM 实测为 0 张图片；四条媒体记录只显示题名、日期和“原始资料”文字链接。用户明确指出“一张原图都没看到”，证明图像检索线索存在不等于图像功能完成。
- Root cause: 为响应“只要文字、不要装饰”，全局 CSS 用 `img { display: none !important; }` 隐藏了全部图片，并把 `renderMedia` 降成纯文字；没有区分装饰图片与史料原件。
- Attempts: 上一轮以 0 图片作为极简验收指标并错误宣布完整 Scene Board 已实现；当前尚未修改。
- Solution: 只恢复经过来源绑定的馆藏证据图像；用真实 URL、日期、机构、数据集和原始资料链接渲染，并加入加载失败降级与图片级浏览器验收。装饰图与无来源占位仍禁止。
- Verification: 最终 8 个官方图片 URL 均返回 `HTTP 200 image/jpeg`；真实 8787 页面在一次 `BUILD SCENE` 后输出 8 个 `img[data-historical-media]`，8/8 加载完成且 8/8 可见。CHARACTER 2 张、霞飞路 STREET 2 张、南京路 TRANSPORT 1 张、霞飞路 CAFÉ 2 张、VISUAL LANGUAGE 1 张；题名、日期状态、机构、适用边界、原图与来源页面同屏。控制台 0 错误，完整 `pnpm check` 通过。
- Prevention rule: “无装饰”不能被实现成“无证据媒体”；视觉能力只有在原图成功加载、可见且可回查时才算完成，文字线索和 URL 数量都不能替代图片验收。
- Status: resolved

## 2026-08-25 · 媒体类型守卫没有先显式排除 undefined

- Task: 构建接入四张馆藏原图的 Scene Board。
- Stage: 第一轮 TypeScript 生产构建。
- Expected: 原图组件通过严格类型检查并生成生产包。
- Observed failure and evidence: `src/main.ts(1588,78)` 报 `TS18048: 'asset' is possibly 'undefined'`；界面契约已通过，但生产构建被阻止。
- Root cause: `Map.get()` 返回 `MediaAsset | undefined`，过滤表达式使用 `Boolean(asset) && kinds.includes(asset.kind)`；严格控制流分析没有在右侧把 `Boolean(asset)` 视为对变量的显式类型收窄。
- Attempts: 首次构建失败 1 次；没有跳过类型检查，也没有把错误结果发布到浏览器。
- Solution: 将类型守卫改成 `asset !== undefined && kinds.includes(asset.kind)`，让运行时条件和 TypeScript 收窄保持一致。
- Verification: 修正后界面契约 22 项、浏览器端与服务端 TypeScript、生产构建以及完整 `pnpm check` 全部通过。
- Prevention rule: 对 `Map.get()` 结果建立自定义类型守卫时使用显式 `!== undefined`，不要依赖 `Boolean()` 的间接真假收窄。
- Status: resolved

## 2026-08-25 · 复用页面时把 Playwright 风格的 reload 当成浏览器客户端方法

- Task: 刷新用户已经打开的 8787 页面，验收馆藏原图。
- Stage: 浏览器接管后的首次刷新。
- Expected: 保留同一个标签页并加载最新生产构建。
- Observed failure and evidence: `mediaTab.playwright.reload is not a function`；页面未被刷新，应用数据未改变。
- Root cause: 已正确使用 `browser.user.claimTab` 接管标签页，但随后把常见 Playwright Page 的 `reload()` 猜成了浏览器客户端公开方法。
- Attempts: 错误刷新调用 1 次；没有另开标签或切换浏览器控制面。
- Solution: 先读取该绑定实际公开的方法，再使用已有标签页支持的导航调用回到同一 URL。
- Verification: 枚举公开方法后确认 `reload` 位于 tab 本身；改用 `mediaTab.reload()` 成功保留并刷新同一 8787 标签页，随后完成最终 8 张图片的自然尺寸、可见性、截图与控制台验收。
- Prevention rule: 浏览器客户端的 `tab.playwright` 不是原生 Playwright Page；没有确切签名时先枚举公开方法，不凭 API 习惯补全。
- Status: resolved

## 2026-08-25 · 把标签页交付属性当成可调用方法

- Task: 将已验收的 8787 页面留在 CHARACTER 原图板并标记为最终交付页面。
- Stage: 浏览器验收收口。
- Expected: 保持当前视口并完成标签页交付标记。
- Observed failure and evidence: 页面已成功滚动到 CHARACTER，但调用 `mediaTab.markDeliverable()` 返回 `is not a function`；页面内容未受影响。
- Root cause: 原型方法枚举包含同名成员，但当前已接管标签实例没有暴露可调用的 `markDeliverable`；再次把能力名称直接假设成实例调用。
- Attempts: 错误交付标记调用 1 次；没有刷新、关闭或复制标签页。
- Solution: 检查该成员的实际类型与用户级交付 API；若客户端没有可用调用，则保持已接管的现有页面，不伪造交付状态。
- Verification: 已确认该客户端没有可用交付标记方法；没有继续猜测。用户现有 8787 标签保持打开，并通过可用的页面滚动能力停在第一张霞飞路原图处（元素 top 189、bottom 644，处于 833px 视口内）。
- Prevention rule: 即使原型上列出成员，也要在调用非核心页面方法前确认实例上的实际类型；交付标记失败不应触发重建或另开页面。
- Status: resolved

## 2026-08-25 · 咖啡馆新证据文案丢失既有实体缺口关键词

- Task: 用霞飞路咖啡馆真实内外景替换无关建筑图，并保持1934年场景不被误判为已证实。
- Stage: 完整回归的证据语义门禁。
- Expected: 新图进入 CAFÉ，同时候选仍为橙色并明确剧本未指名店名、未完成实体消歧。
- Observed failure and evidence: `pnpm check` 的 201 项证据断言中 2 项失败：“咖啡馆候选必须明确声明未覆盖的剧本事实”“默认剧本的咖啡馆标记必须保持橙色并说明实体缺口”。
- Root cause: 新文案表达了“剧本没有指明店名”和“不能证明就是会面地点”，但删掉了既有门禁依赖的人读关键词“未指名场所 / 实体消歧”；语义仍保守，契约却无法稳定识别。
- Attempts: 首轮完整回归失败 1 次；生产构建和真实图片加载此前均已通过，没有放宽断言。
- Solution: 在主张边界和穿帮提示中显式恢复“未指名场所”与“实体消歧”措辞，同时保留新取得的内外景事实和日期未著录限制。
- Verification: 恢复稳定边界措辞后，证据校验 201 项、完整基准与压力集、两套 TypeScript、生产构建及完整 `pnpm check` 全部通过；真实页面的咖啡馆判断仍为橙色，并明确照片日期未著录与剧本未指名店名。
- Prevention rule: 替换证据文案时必须保留决定状态边界的稳定术语；新增视觉材料不能把“相关候选”悄悄写成“剧本实体已确定”。
- Status: resolved

## 2026-08-25 · 把北京东路建筑图塞进霞飞路街景板

- Task: 为“霞飞路 → 南京路”场景提供能直接帮助美术组的真实街景原图。
- Stage: 用户检查第一版 STREET 原图。
- Expected: STREET 只呈现霞飞路、南京路或明确与目标路线有关的材料；相关性不足的图不应为了填位出现。
- Observed failure and evidence: 第一版把“民国时期金城大戏院外景”放进 STREET，图下还写“地点在北京东路；不是霞飞路或南京路同机位街景”。用户当场追问“给我干嘛？”，说明虽然来源真实，但对当前任务无用。
- Root cause: 把“年代接近、来源真实”误当成“当前场景相关”，用边界声明替代了材料选择本身；这是召回质量问题，不是标签问题。
- Attempts: 先用边界文案提醒地点不一致；该做法仍占用主要视觉位置，被用户正确否决。
- Solution: 从数据、媒体列表、视觉主张引用和页面中彻底移除该北京东路外景；换入 2 张上图官方霞飞路街景，并补入 1 张南京路有轨电车、2 张霞飞路特卡琴柯兄弟咖啡馆内外景。所有日期未著录项都明确保持待核。
- Verification: 5 个替换图片 URL 均实测 `HTTP 200 image/jpeg`；最终页面 8/8 图片加载且可见，STREET 2 张均为霞飞路，TRANSPORT 1 张为南京路有轨电车，CAFÉ 2 张均为霞飞路咖啡馆。页面对“金城大戏院外景 / 地点在北京东路”命中 0，控制台 0 错误，完整 `pnpm check` 通过。
- Prevention rule: 史料卡进入主视觉板必须同时通过来源真实性、时间边界和场景相关性三道门；“真实但无关”的材料应被删除，而不是靠免责声明留在主板。
- Status: resolved

## 2026-08-25 · 扩充原图时对父目录数据做了过宽全文搜索

- Task: 复用工作区已有研究成果，快速扩充造境的馆藏原图数量。
- Stage: 素材发现前的本地只读搜索。
- Expected: 只返回与霞飞路、南京路、交通、咖啡馆和人物有关的少量已有研究记录。
- Observed failure and evidence: 对 `../research ../data ../output` 的宽搜索命中了超大单行原始 JSON，工具生成约 50 万 token 原始输出并被截断；最终只得到 5 行不可用结果，不能据此选材。
- Root cause: 虽然用 `head` 限制了显示行数，但搜索器仍先扫描并返回单行超大 JSON；没有先按文件类型、大小或目录用途排除原始抓取数据。
- Attempts: 过宽只读搜索 2 次；第二次虽限制为小型 Markdown / JSON / TXT 文件，却仍未排除研究目录下的原始抓取子目录，再次命中超大单行 JSON。两次都没有修改产品文件、馆藏数据或页面状态。
- Solution: 放弃截断结果；后续素材发现限定为官方 SCC/上海图书馆实体与直接图片 URL，由三个并行只读任务按人物街景、交通、咖啡馆视觉分别返回结构化小清单。
- Verification: 三个分区任务返回结构化候选后，只选入与人物、霞飞路 / 南京路、1934交通、咖啡空间和同期广告直接相关的材料。最终 37 个不重复的上海图书馆图片 URL 全部独立实测为 `HTTP 200 image/jpeg`；数据门禁 383 项断言、完整 `pnpm check` 与真实 8787 页面验收均通过，页面 37/37 加载成功、0 个不可用、0 个北京东路错误素材。
- Prevention rule: 本地研究复用搜索必须先排除超大单行 JSON 与原始抓取目录；末端 `head/sed` 不能替代输入集合收窄。
- Status: resolved

## 2026-08-25 · 在页面执行环境里直接调用证据按钮 click

- Task: 打开真实页面的证据详情，确认排版没有重新暴露接口字段、RDF 类型和访问日期。
- Stage: 37 张原图最终浏览器验收。
- Expected: 点击第一项“证据”按钮并读取人读详情。
- Observed failure and evidence: 在页面执行回调中从 `querySelectorAll("button")` 找到按钮后直接调用 `.click()`，返回 `click is not a function`；证据抽屉没有打开。
- Root cause: 当前浏览器客户端的页面执行环境没有把该节点的原生 `click` 暴露为可调用函数；把页面执行回调误当成完整原生 DOM 自动化表面。
- Attempts: 第一次在页面执行回调中直接调用 DOM `.click()` 失败；第二次已用语义定位器成功点击，但又把抽屉猜成 `role="dialog"`，等待选择器超时。两次都没有修改页面、数据或浏览器标签。
- Solution: 用浏览器客户端语义定位器点击；随后依据本地已核对的实际标记读取 `#evidence-drawer`，不再猜测无效的 ARIA role。
- Verification: 抽屉 `aria-hidden="false"`，可见文本按“结论—证据覆盖—为什么—使用边界—史料来源—打开原始资料”排列；检查确认没有 `Linked Data`、`RDF entity`、使用字段、访问日期或内部权利代码。
- Prevention rule: 交互动作优先使用浏览器客户端定位器；读取目标应先从实际实现或页面结构确认选择器，页面执行回调只用于无副作用的读取、滚动与聚合。
- Status: resolved

## 2026-08-25 · 把原图扩量误当成参考工作台可用

- Task: 让编剧、美术、服化道人员把一句历史场景快速变成可直接执行的制作参考。
- Stage: 37 张馆藏原图版本的用户验收。
- Expected: 用户先得到服装、交通、街道、店铺、咖啡空间、广告和穿帮风险的制作结论；原图用于支撑结论并能快速对照，而不是要求用户逐张阅读。
- Observed failure and evidence: 页面虽然有 37 张可回查原图，但仍按五段长图库平铺；每张同等权重、说明重复、滚动距离长，用户看完仍要自己归纳“应该怎么拍、哪些能用、哪些待查”。用户明确评价“好几把难用”“就这点参考你自己觉得使用吗”。
- Root cause: 上一轮把“图片数量、加载成功、来源可回查”当作主要完成指标，优化了资料陈列，却没有把史料转译成制作决策、优先参考和剩余缺口；再次完成了资料层而没有完成用户工作层。
- Attempts: 已从 8 张扩至 37 张并做相关性排序；数量与技术验收通过，但产品使用验收失败。
- Solution: 重新组织 Scene Board：先给一屏制作决策总表，再按服装、街道、交通、咖啡馆和视觉语言输出“可直接采用 / 需要补证 / 禁止写死”的动作清单；原图进入可切换的紧凑证据带，默认只显示与当前决策绑定的优先材料，其余材料仍可在同一板块展开，不删除来源或证据边界。
- Verification: 真实 746×833 页面完成一次 BUILD SCENE 后，先呈现 12 项制作问题与三态动作结论；五区默认可见 15 张优先原图、总计 37 张，5 个折叠区按 4 / 6 / 6 / 2 / 4 张保留其余材料，展开后 37/37 加载成功、0 不可用、页面无“北京东路”。完整出处 13 项默认收起。整页从 15,431px 降至 9,463px（减少 5,968px，约 38.7%），制作结论锚点停在视口顶部；完整 `pnpm check` 通过。
- Prevention rule: 历史工作台的完成标准不是“有多少资料”，而是“用户少做了多少归纳、选择和排错”；资料必须绑定具体制作动作后才算产品参考。
- Status: resolved

## 2026-08-25 · 制作指令元组被推断成可能缺项

- Task: 为五个考据分区增加“可直接参考 / 需要补证 / 不要写死”制作指令。
- Stage: 第一轮 TypeScript 严格类型检查。
- Expected: 每个分区稳定输出三条完整制作指令。
- Observed failure and evidence: `src/main.ts(1778—1780)` 报 `TS2345`，数组索引结果被推断为 `string | undefined`，无法直接传给 `escapeHtml(string)`。
- Root cause: 指令映射中的三元素数组没有声明为定长元组；严格索引检查不会仅凭每个字面量当前都有三项就保证索引存在。
- Attempts: 首次类型检查失败 1 次；界面尚未交付浏览器，没有跳过类型门禁。
- Solution: 把五组指令值显式约束为只读三元素元组，再渲染固定的 0、1、2 项。
- Verification: 定长元组修正后客户端 TypeScript 通过，界面契约 29 项通过，完整 `pnpm check` 通过；真实页面五区均稳定输出三条制作指令。
- Prevention rule: 固定槽位的展示数据用定长元组或具名对象表达，不依赖普通数组的隐式长度。
- Status: resolved

## 2026-08-25 · 误用未安装的 tsx 直接运行界面契约

- Task: 在制作决策改版后快速执行单流程界面契约。
- Stage: 修正类型错误后的定向回归。
- Expected: TypeScript 通过后立即运行 `validate-unified-interface.ts`。
- Observed failure and evidence: TypeScript 已通过，但 `pnpm exec tsx` 返回 `Command "tsx" not found`，界面契约没有执行。
- Root cause: 沿用了别的项目常见的 `tsx` 执行方式，没有先复用本项目 `package.json` 已配置的验证脚本。
- Attempts: 错误命令 1 次；没有修改依赖或绕过项目脚本。
- Solution: 读取现有脚本名称，使用项目自己的验证入口运行该契约。
- Verification: 改用仓库脚本 `pnpm check:interface` 后 28 项定向断言通过；加入出处折叠契约后完整回归中的界面断言增至 29 项并通过。
- Prevention rule: 运行仓库验证器时优先复用 `package.json` 脚本，不假设临时 TypeScript 执行器已安装。
- Status: resolved

## 2026-08-25 · 自定义图库网格覆盖了 details 的默认折叠行为

- Task: 每个分区默认只显示 3 张优先原图，其余 22 张按需展开。
- Stage: 真实 746×833 页面长度与可见元素验收。
- Expected: 5 个折叠区均关闭，首屏流中只有 15 张优先图，页面长度显著低于原来的 15,431px。
- Observed failure and evidence: `details.open` 均为 `false`，但页面仍有 32 张图片参与可见布局，整页仍长 12,023px；说明折叠标题关闭了，网格内容却没有全部隐藏。
- Root cause: 作者样式 `.historical-media-grid { display: grid; }` 覆盖了浏览器对关闭状态 `details` 子内容的默认隐藏规则。
- Attempts: 第一轮真实页面验收发现 1 次；没有把 12,023px 的版本误报为完成。
- Solution: 为关闭状态增加显式强约束，只保留 `summary`，隐藏其余直接子元素；展开后再恢复网格。
- Verification: 显式关闭态规则生效后默认可见 15/37 张；五区全部展开后 37/37 加载、0 不可用，重新折叠后 5 个 `open` 均为 false。配合三列优先图与出处折叠，页面最终降至 9,463px。
- Prevention rule: 使用原生 `details` 包裹带显式 `display` 的组件时，必须测试关闭态真实布局，不能只检查 `open=false`。
- Status: resolved

## 2026-08-25 · 把原生 Playwright 的滚动方法套在浏览器语义定位器上

- Task: 把真实页面停在“先看这 12 项”并截取版式验收图。
- Stage: 最终浏览器视觉验收。
- Expected: 语义定位标题后滚入视口并截图。
- Observed failure and evidence: `getByRole(...).scrollIntoViewIfNeeded is not a function`；页面与产品数据没有变化。
- Root cause: 浏览器插件的语义定位器只实现受支持的交互子集，不是原生 Playwright Locator；再次沿用了原生 Locator 方法名。
- Attempts: 错误滚动调用 1 次；没有刷新、另开标签或修改页面。
- Solution: 复用已经真实存在的目录锚点，通过可用的链接点击跳到制作结论，再调用标签页截图。
- Verification: 点击现有“制作结论 12”目录锚点成功；746×833 截图确认编号、问题、结论、三态和证据入口可一眼横向扫描。最终页面停在制作结论区，`decisionTop=24px`。
- Prevention rule: 浏览器插件定位器仅调用技能文档明确支持的方法；滚动优先复用页面内真实锚点，不猜原生 Locator API。
- Status: resolved

## 2026-08-25 · 调研数据清单误带不存在的根级 data 目录

- Task: 复用项目已验证史料，开始补齐 1934 上海场景的制作缺口。
- Stage: 本地数据资产定位。
- Expected: 列出项目内现有场景数据、基准与来源文件。
- Observed failure and evidence: `rg --files src data` 正常列出 `src`，但同时报告根级 `data: No such file or directory`；真实场景数据位于 `src/data/`。
- Root cause: 已知文件路径是 `src/data/scene-1934.json`，仍把常见的根级 `data` 目录追加进搜索范围。
- Attempts: 错误目录搜索 1 次；没有修改任何数据或应用状态。
- Solution: 后续本地调研固定限定在已确认存在的 `src/data/` 与明确源码文件，不再猜根级目录。
- Verification: 后续所有资产读取均限定在 `src/data/` 与明确源码文件；新增4个调研来源后，固定证据校验410项、完整 `pnpm check` 与真实浏览器验收全部通过。
- Prevention rule: 项目内资产搜索只使用 `rg --files` 已确认的路径；不因为目录名常见就加入不存在的搜索范围。
- Status: resolved

## 2026-08-25 · Internet Archive 大型 OCR 断点请求发生并发叠加

- Task: 为 1934 年上海名录中的咖啡馆条目补取逐页扫描定位。
- Stage: 远程原件页面追取。
- Expected: 在已取得全文 OCR 的基础上，快速定位 Alcazar 与 Chocolate Shop 所在扫描页。
- Observed failure and evidence: 档案站约 39.7 MB 的 DjVu XML 下载速度极低；第一次请求仍在后台运行时又启动了断点续传，`pgrep` 显示两个 `curl` 同时写入同一临时文件，文件仅增长到约 1.1 MB，继续等待没有产出价值。
- Root cause: 首次长请求的工具回执没有明确给出后台进程状态；在检查进程前就追加了断点续传，造成重复下载与同一目标文件竞争。
- Attempts: 完整下载 1 次、断点续传 1 次；均只作用于 `/tmp` 临时文件，没有修改项目数据或应用状态。
- Solution: 立即终止两个明确的档案下载进程；不再下载整本逐页 OCR，改用已完整取得并人工核对的 1934 年全文 OCR 条目、档案元数据页与稳定原件入口完成本轮调研。
- Verification: `pgrep -fl 'curl.*1934-shanghai-desk'` 无结果；1934名录三条命中已进入产品，完整回归和浏览器原件入口检查通过。
- Prevention rule: 对大型远程文件续传前先检查现有进程与目标文件占用；已有完整文本足以支撑结论时，不为非关键页码阻塞产品交付。
- Status: resolved

## 2026-08-25 · 并行查看学生史料图时把工具结果对象错误传给图像输出

- Task: 人工核对 1934 与 1935 年学生原图中可见的发式、服装和随身物件。
- Stage: 本地原图视觉判读。
- Expected: 并行读取两张已下载的馆藏原图并显示原始分辨率图像。
- Observed failure and evidence: 两个 `view_image` 调用返回后，脚本用 `imgs.forEach(image)` 直接把结果对象传给了输出辅助函数；工具报错 `image detail must be a string when provided`，没有返回图像。
- Root cause: 混淆了 `view_image` 的 `{ image_url, detail }` 返回结构与 `image(...)` 输出辅助函数的入参，且回调名 `image` 与全局辅助函数同名造成误用。
- Attempts: 错误的并行图像转发 1 次；没有修改项目文件或应用状态。
- Solution: 保留并行读取，但显式调用 `image(result.image_url, "original")`，不再把完整结果对象或同名回调直接转发。
- Verification: 1934南洋女子中学与1935年1月女学生原图均以原始分辨率成功显示并完成人工判读；结果已回填为“可见轮廓”与“冬装仍需补证”的分层结论。
- Prevention rule: `view_image` 结果转发必须显式取 `image_url`，并为回调使用不与全局辅助函数冲突的变量名。
- Status: resolved

## 2026-08-25 · 调研回填首次证据校验引用了两个猜测的交通来源 ID

- Task: 把 1934 原始名录、相邻年份线路图和人物原图判读回填到证据模型。
- Stage: 固定场景证据校验。
- Expected: 新增来源和更新后的三条主张全部通过来源引用与边界断言。
- Observed failure and evidence: `validate-evidence.mjs` 在 408 项断言中失败 3 项：`claim-transit` 引用了不存在的 `src-shl-transport-tram-1934` 与 `src-shl-transport-rickshaw-1934`；人物主张的 caveat 虽然写了年龄、阶层和日常情境缺口，但没有包含校验器要求的“女校”或“学生”字样。
- Root cause: 根据媒体语义猜了交通来源 ID，没有先从数据文件读取媒体对应的真实 `sourceRef`；人物边界改写时遗漏了既有机器断言的关键词契约。
- Attempts: 首次数据证据校验暴露 3 项；修正后第二次校验剩 1 项，因为咖啡馆审计虽然表达了相同边界，却没有保留断言要求的完整短语“不能据此把该场所判绿”。失败均未进入运行时。
- Solution: 从 1934 电车与黄包车媒体项读取真实 `sourceRef` 后替换；人物 caveat 明确写入“女学生身份明确的冬季日常材料”；咖啡馆审计恢复既有实体缺口短语，同时保留新找到的1934候选。
- Verification: 修正后固定证据校验410项通过；30/30历史QA基准、20/20压力基准与完整 `pnpm check` 全部通过。
- Prevention rule: 新增 sourceRefs 必须从 `jq` 输出或现有媒体记录复制，禁止按命名模式猜测；改写有稳定测试覆盖的语义字段时保留测试所要求的边界词。
- Status: resolved

## 2026-08-25 · 组合失败日志补丁与来源查询时写入无效 JavaScript 换行转义

- Task: 记录首次证据校验失败并查询交通媒体的真实来源 ID。
- Stage: 工具调用编排。
- Expected: 先追加失败日志，再输出两个媒体项的 `sourceRef`。
- Observed failure and evidence: 自由格式脚本在 `apply_patch` 调用后包含了字符串外的 `\\n` 文本，解析器报 `SyntaxError: Invalid or unexpected token`；日志补丁和查询均未执行。
- Root cause: 把面向补丁字符串的转义习惯误用到了 JavaScript 语句分隔处。
- Attempts: 无效组合脚本 1 次；没有执行任何文件修改或查询。
- Solution: 先用独立、可解析的 `apply_patch` 调用追加日志，再单独执行只读来源查询。
- Verification: 两条失败日志均已写入；查询得到并使用真实来源ID `src-shl-tram-1934` 与 `src-shl-rickshaw-1934`，后续证据校验通过。
- Prevention rule: 自由格式工具脚本的语句换行使用真实换行或分号，禁止在字符串外写 `\\n`。
- Status: resolved

## 2026-08-25 · 咖啡馆名录行未声明元组类型导致 TypeScript 推断可空

- Task: 渲染三条1934年咖啡馆名录命中结果。
- Stage: 静态类型检查。
- Expected: 新增的名录列表在数据与界面断言通过后通过 TypeScript 编译。
- Observed failure and evidence: 数据校验 408 项和统一界面 29 项均通过，但 `tsc --noEmit` 在 `main.ts:1809` 报两处 `string | undefined` 不能传给 `escapeHtml(string)`。
- Root cause: `entries` 被推断为普通 `string[][]`；解构后的 `address` 和 `detail` 在严格索引检查下可能为 `undefined`，没有表达每行固定为两个字符串的真实结构。
- Attempts: 首次局部类型检查 1 次；没有影响运行中的旧页面。
- Solution: 把 `entries` 显式声明为 `Array<readonly [string, string]>`，让每行地址与详情成为必有字段。
- Verification: `tsc --noEmit` 与完整 `pnpm check` 均通过，三条名录行在浏览器中完整渲染。
- Prevention rule: 供模板解构的固定列数据必须声明元组类型，不依赖二维数组的宽泛推断。
- Status: resolved

## 2026-08-25 · 更新咖啡馆证据后完整基准失去“大光明菜单”旧来源交集

- Task: 运行调研回填后的完整产品回归。
- Stage: 历史 QA 基准。
- Expected: 30 个场景与道具案例维持裁定和来源约束全通过。
- Observed failure and evidence: 数据、界面和类型检查已通过；完整 `pnpm check` 在 `insufficient-04` 失败。查询“大光明咖啡馆菜单价格”仍正确判橙，但更新后的 `claim-cafe-details` 只返回1934商业名录、咖啡史与内观来源，和基准要求的 `src-shl-grand-theatre` / `src-shl-api-docs` 没有交集，案例完全通过率为29/30。
- Root cause: 回填新调研来源时替换了咖啡细节主张的全部旧来源，而不是追加；因此丢失了“大光明设有咖啡馆”及“接口能力不等于菜单证据”这两个对特定基准仍然有效的来源节点。
- Attempts: 完整回归 1 次；失败发生在来源约束，裁定准确率仍为28/28。
- Solution: 在新名录、价格与内观来源之外，恢复 `src-shl-grand-theatre` 和 `src-shl-api-docs`，让通用咖啡细节主张同时覆盖具体场所存在与菜单缺口。
- Verification: 历史QA基准恢复30/30，来源约束46/46，完整 `pnpm check` 通过。
- Prevention rule: 扩充基础主张的来源集合时先检查既有基准覆盖的实体特例；仍有效的旧来源应追加保留，不应整体替换。
- Status: resolved

## 2026-08-25 · 新增公版原件后权利测试仍写死许可已核数量为零

- Task: 运行调研回填后的第二次完整产品回归。
- Stage: 来源权利台账。
- Expected: 新增 Internet Archive 公版名录和1937公版线路图被正确归类，其余馆藏材料仍保持引用限定或发布前核权。
- Observed failure and evidence: 历史 QA 基准已恢复30/30，但 `validate-source-rights.ts` 断言 `licenseCleared === 0` 失败；新来源的 `rightsStatus` 明确为 `public-domain`，权利引擎因此正确将其归入 `license-cleared`。
- Root cause: 测试以旧数据集“没有明确许可来源”为常量，而不是从当前来源的机器可读权利字段派生预期数量。
- Attempts: 第二次完整回归先在权利台账测试暴露旧常量；修正后第三次完整回归继续在简报测试暴露同一个 `licenseCleared === 0` 假设。两次失败都来自过期测试，权利分类逻辑本身按设计工作。
- Solution: 权利台账与简报测试都从 `rightsStatus` 动态识别 public-domain / CC 来源，断言许可已核数量与明确许可来源一致；总数守恒覆盖引用限定、发布前核权、许可已核三类，同时继续要求馆藏图像存在发布前核权项。
- Verification: 权利台账16项、证据简报50项断言与完整 `pnpm check` 全部通过；公版名录与线路图被许可已核，37张上海图书馆原图仍保持发布前核权边界。
- Prevention rule: 权利测试不得写死某一发布状态为零；应由当前来源的明确许可字段派生期望，并继续保证三类状态互斥且总数守恒。
- Status: resolved

## 2026-08-25 · 从用户可见标签页列表取得的旧 Tab 绑定已失效

- Task: 在用户当前的造境页面上做调研回填后的真实浏览器验收。
- Stage: 浏览器标签页复用。
- Expected: 复用 `http://127.0.0.1:8787/#board-decisions` 标签页并刷新。
- Observed failure and evidence: `browser.user.openTabs()` 能列出三个用户标签页，但把索引2保存为 `usabilityTab` 后调用 `reload()` 返回 `Tab not found: 18. Existing tabs: none`；该对象只是过期的用户标签页引用，不是当前浏览器连接中的可控标签页。
- Root cause: 当前浏览器绑定没有已附着标签页；把 `user.openTabs()` 的展示项直接当作可控 Tab 使用，没有先验证其绑定有效性。
- Attempts: 复用现有用户标签页 1 次；随后按记忆尝试 `browser.tabs.open(...)` 1 次，但当前浏览器 API 不存在该方法。两次都没有修改页面或用户数据。
- Solution: 按浏览器技能的失效标签页恢复规则丢弃旧绑定；完整读取当前浏览器绑定文档后，用 `browser.user.claimTab(...)` 正确接管已经打开的目标页，没有新建重复标签页。
- Verification: 接管后的标签页完成刷新、三次构建、锚点跳转、两张截图和最终验收；最后以 deliverable 状态保留在 `#board-decisions`，没有增加用户标签页。
- Prevention rule: `user.openTabs()` 返回项在调用交互方法前先验证；出现 `Tab not found` 立即丢弃，不对同一失效 ID 重试。
- Status: resolved

## 2026-08-25 · 前端热更新后后端审计服务仍返回旧咖啡馆与交通主张

- Task: 在真实浏览器中验收调研回填后的同一 Scene Board。
- Stage: 前后端运行态一致性。
- Expected: 制作结论、分区主张和证据详情全部使用更新后的1934名录与条件路线。
- Observed failure and evidence: 浏览器中12条制作结论、1934名录账本和线路图都已更新，但交通分区的主张正文仍显示旧句“1938年来源……当前仍不能证明具体线路”；原因是 BUILD SCENE 会请求8787上的审计服务并用其 `localSession` 覆盖前端会话。开发服务器的前端已热更新，Node后端进程没有自动重载新的 `scene-1934.json`。
- Root cause: 同一端口由长驻 Node 服务提供 API 与 Vite 前端；源码热更新只刷新浏览器模块，服务端静态导入的场景数据仍停留在启动时版本。
- Attempts: 浏览器首次构建场景发现后端整体陈旧；精确重启服务后第二次构建确认交通主张已更新，但未指名咖啡馆经过 `genericCafeReferenceClaim` 派生后仍显示旧的“特卡琴柯候选/日期未著录”文案。
- Solution: 精确定位并重启8787监听服务；同时更新未指名咖啡馆的派生主张与动态审计消息，让1934场景返回三个原始名录候选和名称边界，其他年份继续保持候选参考与实体消歧边界。再次重启后统一核对制作结论、分区主张、线路图和原图加载。
- Verification: 服务第二次重启后返回HTTP 200且由单一Node进程监听8787；浏览器确认12条制作结论、交通与咖啡主张均为新版本，1937线路图1797×2442加载成功，37/37馆藏原图加载、0失败、0横向溢出、控制台0错误。
- Prevention rule: 修改服务端共同使用的数据切片后，完整验收前必须重启非热更新的 Node 进程；不能只凭前端 HMR 判断运行态已一致。
- Status: resolved

## 2026-08-26 · 搜索本机 Luna 配置时误扫入超大 OCR 运行时

- Task: 定位用户电脑上的 GPT Luna 反代地址与配置方式，供自动语义拆解工作流复用。
- Stage: 实现前只读环境探针。
- Expected: 只返回项目配置文件中的 Luna / OpenAI 兼容地址，以及少量本机监听端口。
- Observed failure and evidence: 对父目录执行关键词搜索时虽然排除了 JSON、依赖与构建目录，但仍命中 `version-dna/public/ocr-runtime/core/tesseract-core-simd.wasm.js` 的超大单行内嵌 WASM；工具报告约 631 万 token 原始输出并被截断，搜索结果不能用于配置判断。
- Root cause: 只按扩展名和常见目录排除，没有先建立小型配置文件白名单；浏览器运行时 `.wasm.js` 仍属于 JavaScript 文本并含有海量内嵌数据。
- Attempts: 过宽只读搜索 1 次；没有修改项目、凭据、进程或用户数据。
- Solution: 放弃截断输出；后续只检查明确的小型配置文件、进程命令行与已知本地服务健康端点，不再递归扫描父目录源码正文。
- Verification: 后续只读取 `.env*`、Codex 小型配置、精确进程命令行与 4 个已知本机端点；没有再次命中运行时大文件。项目当前没有 `.env`，已监听的 18789 是 OpenClaw 网页、8420 是 Eidos、8788 是识间、11434 是 Ollama，未发现可安全确认的 Luna OpenAI 兼容地址。
- Prevention rule: 查找本机代理配置时使用文件名白名单（`.env*`、配置清单、进程命令行）和大小上限；不得递归全文扫描含运行时与二进制封装的项目父目录。
- Status: resolved

## 2026-08-26 · 本地代理探针误用 zsh 只读变量 status

- Task: 对少量已确认的本机监听端口执行只读健康探针，判断哪一个可能是 GPT Luna 兼容端点。
- Stage: Luna 反代定位。
- Expected: 输出每个候选 URL 的 HTTP 状态码和响应字节数，不打印正文或凭据。
- Observed failure and evidence: zsh 在循环首轮赋值时报 `read-only variable: status`，命令提前退出，未产生端点判断。
- Root cause: 把 zsh 特殊只读参数 `status` 当作任务局部变量，违反了项目对常见系统变量名的既有约束。
- Attempts: 失败探针 1 次；循环在首次赋值处停止，没有调用目标端点、修改项目或泄露响应内容。
- Solution: 改用任务专用变量名 `probe_http_code` 与 `probe_byte_count` 后重新执行同一只读探针。
- Verification: 使用任务专用变量重跑成功，得到 18789 `/v1/models` 为 HTML、8420 为 404、8788 为识间网页、11434 为 Ollama 模型服务；没有输出响应凭据或大段正文。
- Prevention rule: zsh 脚本中的任务变量统一加 `probe_` / `zaojing_` 前缀，不使用 `status`、`path`、`home` 等 shell 特殊或常见系统变量名。
- Status: resolved

## 2026-08-26 · Luna Chat Completions 首轮契约测试未进入结构化成功态

- Task: 让自动拆词优先支持用户电脑上的 GPT Luna OpenAI 兼容反代，并保留严格 JSON Schema 与原文回指门禁。
- Stage: 新增 Luna 传输适配后的定向验证。
- Expected: 无需伪造 Bearer 凭据即可向本地 `/v1/chat/completions` 发请求，解析一个合法线索并返回 `structured-ai / GPT Luna proxy`。
- Observed failure and evidence: `check:pipeline` 13 项通过；`check:semantic` 在“Luna proxy must be a first-class structured extraction provider”处失败，说明请求适配或响应解析仍有缺口，后续界面与类型检查因串行短路未执行。
- Root cause: 成功返回分支仍把 `provider` 写死为 `OpenAI Responses API`；请求端点、无密钥调用、Chat Completions 响应解析和线索校验都已成功，但 provenance 覆盖了传入的 Luna 供应方名称。
- Attempts: pipeline + semantic + interface + 双类型串行验证 1 次；停在 semantic，没有跳过失败。
- Solution: 成功报告与失败 / 跳过报告统一使用 `options.provider ?? "OpenAI Responses API"`，不再让传输适配成功后丢失供应方身份。
- Verification: 修正后 `check:semantic` 22 项全部通过：Luna 供应方、无密钥本地端点、Chat Completions 严格 JSON Schema、响应解析与既有 OpenAI Responses 路径同时通过。
- Prevention rule: 新代理兼容层必须分别验证端点拼接、无密钥本地调用、请求 JSON Schema、响应提取与 provenance，不能只看请求是否发生。
- Status: resolved

## 2026-08-26 · 流水线界面契约切片漏掉独立候选渲染函数

- Task: 验证每条自动候选都能展开摘要并打开原文。
- Stage: Luna 修正后的定向界面回归。
- Expected: 语义、界面、流水线与双类型检查连续通过。
- Observed failure and evidence: `check:semantic` 22 项通过；`check:interface` 在“每个候选必须可展开摘要并打开原文”处失败，后续验证因串行短路未执行。
- Root cause: 候选 `<details>` 与“打开原文”位于独立的 `renderPipelineCandidate`，测试却只截取从 `renderEvidenceWorkflow` 开始的源码区间，因此看不到真实存在的候选渲染实现。
- Attempts: 定向验证 1 次；没有修改产品行为或放宽原文入口要求。
- Solution: 将该断言改为检查完整源码中的独立候选渲染函数、`<details class="pipeline-candidate">` 与“打开原文”，流水线函数仍单独验证候选区调用。
- Verification: 修正后界面契约 38 项、流水线领域契约 13 项、服务端与浏览器端两套严格 TypeScript 检查全部通过。
- Prevention rule: 静态界面契约必须按实际函数边界取样；不能假设父渲染函数源码包含独立子渲染函数正文。
- Status: resolved

## 2026-08-26 · 真实浏览器首开被旧工作区 409 污染控制台

- Task: 在真实浏览器验收纯白动画考据流水线、三态闸门与候选原文入口。
- Stage: 8787 生产页面首开。
- Expected: 首屏正常，控制台 0 错误后执行一次 BUILD SCENE。
- Observed failure and evidence: 页面结构与单入口正常，但控制台记录 `/api/workspaces/zaojing-local-default` 返回 409；页面提示“证据规则已更新：旧账本未载入”，说明项目缓存中的旧 schema 与当前工作区契约不兼容。
- Root cause: 8787 服务复用了项目 `.cache/workspaces` 中的旧账本；浏览器虽然按设计拒绝恢复并继续运行，但 HTTP 409 仍被浏览器记为资源错误。
- Attempts: 8787 首开 1 次；没有删除、重置或覆盖用户旧账本。
- Solution: 保留旧账本文件不动，把这次工作流产品切到新的 `zaojing-pipeline-default` 工作区 ID；同时从 `mktemp` 隔离工作目录启动同一生产构建和 API，在新端口完成无历史状态的浏览器验收。
- Verification: 隔离端口 8818 首开、编辑、BUILD SCENE 与刷新恢复全程控制台 0 错误 / 0 警告；8787 也改用新工作区 ID，不再请求不兼容的旧账本。
- Prevention rule: 涉及工作区 schema 的真实浏览器 QA 默认使用隔离缓存目录；不得为了得到干净控制台擅自删除用户现有账本。
- Status: resolved

## 2026-08-26 · 动态尼龙丝袜红灯复用了“刚买的”固定措辞

- Task: 在真实浏览器验证任意剧本关键词经过红灯闸门后立即停止候选生成。
- Stage: 动态输入红灯端到端验收。
- Expected: 输入“她穿着尼龙丝袜”后，流水线显示尼龙丝袜卡死，并准确引用当前输入语境。
- Observed failure and evidence: 红灯、停止线与“打开判错依据”均正确出现，但理由写成“1934年出现‘刚买的尼龙丝袜’……”，当前输入并没有“刚买的”；这是从固定样例继承的上下文污染。
- Root cause: `runtimeClaim` 对所有 1937 年前的动态尼龙丝袜输入都硬编码“刚买的尼龙丝袜”；固定种子剧本确有“刚买的”，但动态路径没有从当前行取得该修饰语。
- Attempts: 隔离浏览器动态输入并运行 1 次；没有把红灯结构正确掩盖为整条文案正确。
- Solution: 动态主张只引用原子对象“尼龙丝袜”，保留年份与发明 / 上市证据；固定种子仍使用其原始校核文案。新增动态输入不得出现“刚买的”的回归断言。
- Verification: 动态引擎增至 85 项、流水线 13 项和生产构建通过；隔离浏览器重跑后红灯理由只引用“尼龙丝袜”，页面对“刚买的”命中 0。
- Prevention rule: 原子穿帮结论可以复用事实证据，但不得复用固定样例中的动作或修饰语；动态消息必须引用当前 token 或逐字原文片段。
- Status: resolved

## 2026-08-26 · 动态流水线完成后工作区保存返回 400

- Task: 验证自动流水线结果可持久化，刷新后不会退回静态演示或丢失当前剧本。
- Stage: 修正红灯文案后的隔离浏览器重跑。
- Expected: BUILD SCENE 完成后工作区保存成功，控制台保持 0 错误。
- Observed failure and evidence: 红灯文案已正确，但约 8.6 秒时 `/api/workspaces/zaojing-local-default` 返回 400；页面流水线仍可见，错误发生在工作区 PUT。
- Root cause: 输入事件只在 `sceneBuilt` 已为 true 时才把 `sceneEditing` 设为 true。首次构建前修改默认文本会形成“草稿与当前会话不一致，但 sceneEditing=false”的非法中间状态，650ms 自动保存因此被工作区的 `SCENE_DRAFT_MISMATCH` 门禁拒绝；构建完成后的最终状态仍能另行保存，所以 GET 已出现 revision 2。
- Attempts: 隔离工作区动态输入并运行 1 次；没有重置或删除用户账本。
- Solution: `sceneEditing` 直接由“当前草稿是否与已运行会话不同”决定，不再依赖是否已有 Scene Board；新增静态契约锁定首次构建前的编辑态持久化语义。
- Verification: 在全新 8818 工作区中，首次编辑后等待自动保存、执行 BUILD SCENE，再刷新；动态剧本原文、红灯流水线与完成结果原样恢复，控制台 0 错误 / 0 警告。
- Prevention rule: 新增供应方、报告字段或运行策略后，必须在真实构建结果上验证工作区 PUT 与刷新恢复，类型检查不能替代运行时 schema 验证。
- Status: resolved

## 2026-08-26 · 诊断工作区 400 时直接输出完整账本导致截断

- Task: 读取隔离工作区当前 revision 与已保存报告，定位后续 PUT 400。
- Stage: 持久化故障诊断。
- Expected: 只输出 schema、revision、运行策略、报告供应方与关键计数。
- Observed failure and evidence: 第一次直接对 GET 响应使用 `curl -i | sed`，因为工作区 JSON 是超长单行，工具输出约 1.2 万 token 并被截断；第二次 Node 诊断虽先投影了 GET，却又把成功 PUT 返回的完整 snapshot 放入 `JSON.stringify`，再次产生约 1.7 万 token 截断。两次都不能作为完整结构证据。
- Root cause: 两次都只收窄了请求前半段，没有把“成功响应会回显完整账本”纳入输出预算；复犯了“末端 sed / 外层 JSON.stringify 不能限制超大嵌套对象”的既有错误。
- Attempts: 过宽 GET 输出 1 次、过宽成功 PUT 回显 1 次；第二次只把同一状态保存为隔离工作区 revision 3，没有触碰用户账本。
- Solution: 后续响应无论成功失败都只输出 `status`、`code`、`error`、`revision` 四个白名单字段；不再打印 `state` 或完整响应对象。
- Verification: 后续只用白名单投影确认 revision 2、`live-official`、`OpenAI Responses API / rule-fallback` 与 `sceneBuilt=true`；同一最终状态 PUT 返回 200 并生成隔离 revision 3，未再输出账本正文。
- Prevention rule: 任何工作区 / 证据包 JSON 都先结构化投影再输出；禁止用 `head` 或 `sed` 处理未知长度的单行 JSON。
- Status: resolved

## 2026-08-26 · 流水线完成后再次请求整页快照导致截断

- Task: 确认修复编辑态持久化后，动态红灯流水线完整完成且没有保存错误。
- Stage: 新隔离端口浏览器回归。
- Expected: 用局部流水线结构与控制台统计完成验收。
- Observed failure and evidence: BUILD SCENE 实际已经成功，随后直接执行整页 `snapshot`，长 Scene Board 返回约 1.7 万 token / 1003 行并被截断；前半段足以看到14个关键词、红灯和候选，但该输出不能证明整页完整结构。
- Root cause: 为确认一次无输出的 click 是否生效，回到了整页快照，而没有使用流水线局部选择器、定向查找或控制台命令，复犯已知长页面取证错误。
- Attempts: 整页快照 1 次；没有修改页面或项目状态。
- Solution: 放弃截断输出作为完整验收证据；后续只用 `find` / 局部目标、截图、控制台统计和白名单 DOM 指标，不再请求整页可访问性树。
- Verification: 后续只用精确查找“尼龙丝袜”、候选展开、原文链接与控制台计数验收；红灯、14 个动态关键词和可回查候选均被局部证据确认，未再产生截断输出。
- Prevention rule: Scene Board 一旦生成，浏览器验收默认禁止整页 snapshot；只允许局部组件快照或精确文本查找。
- Status: resolved

## 2026-08-26 · 手机验收批处理在截图前耗尽调用时限

- Task: 生成 390×844 的流水线手机视口截图。
- Stage: 响应式视觉验收。
- Expected: resize、跳到 `#board-decisions`、截图三个浏览器动作连续完成。
- Observed failure and evidence: 前两个动作成功，调用总耗时约 10.2 秒后没有执行第三个截图；文件检查确认 `evidence-pipeline-mobile.png` 不存在。
- Root cause: 把三个各自需要浏览器往返的 CLI 命令放进一个 10 秒工具调用，没有为第三个截图预留时间。
- Attempts: 批处理 1 次；页面已正确变成 390×844 并跳到流水线锚点，没有产品数据副作用。
- Solution: 保留当前手机视口和锚点状态，单独执行截图，不重复 resize 或导航。
- Verification: 单独执行截图后成功生成 `output/playwright/evidence-pipeline-mobile.png`；在 390×844 中人工检查确认纯白页面、两条同时可见的细线工位、绿灯通过、红灯停止和候选入口均未溢出。
- Prevention rule: Playwright CLI 的导航与截图分开调用；批处理总动作不得贴近工具时限。
- Status: resolved

## 2026-08-26 · 收尾检索路径混入异形字导致首次查找失败

- Task: 收尾核对默认工作区 ID 与本轮未解决失败记录。
- Stage: 修改前精确定位。
- Expected: `rg` 返回 `zaojing/src`、`zaojing/scripts` 与失败日志中的相关位置。
- Observed failure and evidence: 命令里的 `zaojing` 误混入阿拉伯字符，`rg` 对三个不存在路径各报一次 `No such file or directory`。
- Root cause: 手动输入目录名时字符集污染，未复用当前工作目录的已验证路径。
- Attempts: 失败定位 1 次；命令只读，没有修改任何文件。
- Solution: 改用已验证的 ASCII 路径 `zaojing/...` 重跑，后续直接把工作目录切到项目根。
- Verification: 重跑后成功定位工作区常量、4 条未解决验收记录与语义真实盲测脚本。
- Prevention rule: 项目根已知时直接使用 `workdir` + 相对路径；不重复手敲目录名。
- Status: resolved

## 2026-08-26 · 最终桌面截图首次调用时限过短

- Task: 在 8787 真实服务上保存最终流水线桌面视口。
- Stage: 全量检查通过后的最终视觉取证。
- Expected: Playwright 在既有页面上生成 `evidence-pipeline-final-desktop.png`。
- Observed failure and evidence: 首次截图调用只给 10 秒，浏览器返回迟于初始等待窗口；后续文件检查确认目标图片尚未生成。
- Root cause: Playwright CLI 截图这一次的实际往返超过 10 秒，仍沿用了普通读取命令的等待时限。
- Attempts: 超时截图 1 次；未修改页面或产品数据。
- Solution: 保留当前页面与展开候选状态，单独以 30 秒窗口重跑同一截图。
- Verification: 成功生成 `output/playwright/evidence-pipeline-final-desktop.png`，并以原始分辨率人工检查纯白页面、横向细线工位、绿 / 橙闸门、候选摘要与“打开原文”。
- Prevention rule: 已连接 Playwright daemon 的截图命令统一预留至少 30 秒，与文本查找分开。
- Status: resolved

## 2026-08-26 · UX 重设计验收时 8787 服务已经退出

- Task: 打开当前真实页面，基于现状重新设计单入口自动考据工作流。
- Stage: 修改前真实浏览器基线验收。
- Expected: 现有生产页面可在 `http://127.0.0.1:8787/` 打开并形成改版前视觉基线。
- Observed failure and evidence: Playwright 成功创建 `zaojing-ux` 浏览器进程，但导航返回 `net::ERR_CONNECTION_REFUSED`；没有取得页面或截图。
- Root cause: 上一轮通过临时 PTY 启动的 Node 服务没有继续存活；本轮浏览器启动前也没有先调用健康接口确认监听状态。
- Attempts: 真实导航 1 次；没有修改页面、工作区数据或用户浏览器标签。
- Solution: 在浏览器打开前先检查 `/api/health` 与监听进程；服务缺失时从项目根重启生产服务并验证健康，再复用现有 Playwright 会话导航。
- Verification: 已从项目根重启 8787 服务；`/api/health` 返回 200，并确认 `apiKeyConfigured=true`、`mode=live-official-api`、Luna 为 `gpt-5.6-luna`；真实浏览器已完成首屏、总览、工位聚焦和节点详情截图。
- Prevention rule: 每次真实浏览器验收必须先验证目标 URL 的健康状态；历史上启动过服务不代表当前仍在运行。
- Status: resolved

## 2026-08-26 · 画布在响应式尺寸切换后沿用旧缩放

- Task: 在 390×844 手机视口和 1440×997 桌面视口之间切换，验收同一场景画布的响应式表现。
- Stage: UX 重设计真实浏览器回归。
- Expected: 视口尺寸变化后自动重新计算总览比例，桌面恢复可读的五工位宽度。
- Observed failure and evidence: 手机视口按 70% 初始化后切回桌面，画布仍显示 70%，而同一桌面宽度首次加载应为约 78%；截图 `output/playwright/ux-redesign-top-after.png` 显示五张工位卡明显偏小。
- Root cause: `wireEvidenceCanvas` 只在挂载时调用 `fitOverview()`，没有监听画布容器尺寸变化。
- Attempts: 桌面、手机、再桌面切换 1 轮；没有修改场景内容或判读数据。
- Solution: 为画布容器增加 `ResizeObserver`，尺寸稳定后按当前总览或当前展开工位重新适配，并避免首次观察回调重复动画。
- Verification: 增加 `ResizeObserver` 后，真实浏览器同一页面依次得到桌面 78% → 手机 70% → 桌面 78%，无需刷新即可恢复正确总览比例；TypeScript 与生产构建同时通过。
- Prevention rule: 任何基于容器宽高计算初始 transform 的画布都必须覆盖 resize，而不能只在首次挂载适配。
- Status: resolved

## 2026-08-26 · 新一轮失败历史重读合并输出导致截断

- Task: 在把一次性看板改造成可继续取证的主动研究工作流前，完整重读用户原始失败规则与项目失败账本。
- Stage: 防重犯准备。
- Expected: 284 行原始规则与 1943 行项目账本都被完整读取。
- Observed failure and evidence: 首次把原始规则和账本前 500 行合并到一个调用，返回约 1.7 万 token 并提示 `Warning: truncated output`；项目账本前段没有完整进入上下文。
- Root cause: 虽然已知账本很长，仍把两份文件合并读取，输出预算没有按实际文本量拆分。
- Attempts: 合并读取 1 次；没有修改产品逻辑或运行数据。
- Solution: 原始规则单独读取；项目账本按不超过 250 行的连续区间读取直至 EOF，并在最后核对总行数。
- Verification: 原始规则已单独完整读取；项目账本随后按 1–250、251–500、501–750、751–1000、1001–1250、1251–1500、1501–1750、1751–2005 连续区间读到本条 EOF，区间无缺口且均未截断。
- Prevention rule: 超过 1000 行的失败账本必须按至多 250 行分段，不能与其他文件合并输出。
- Status: resolved

## 2026-08-26 · 馆藏原图接入后仍被地点过滤清空

- Task: 把项目内 37 张上海图书馆馆藏原图直接接入每个制作关键词分支，并验收“服装”节点。
- Stage: 真实浏览器第一次展开人物工位。
- Expected: “服装”关键词先显示 1930—1936 年上海女性 / 女学生馆藏原图，再显示文字候选。
- Observed failure and evidence: 人物工位显示 5 个纯文字候选、0 张图片；浏览器局部统计为 `candidateNodes=5, imageNodes=0`。随后公开辅助检索又因先匹配“南京路”，返回了街景而非服装线索。
- Root cause: 原图相关性函数从主张标题读到“南京路”，对所有分区都执行地点硬过滤，导致人物、咖啡馆和视觉原图被全部过滤；辅助库翻译规则也错误地把地点放在研究对象之前。
- Attempts: 首次按分区接入 1 次、真实人物工位验收 1 次；没有伪造图片或改变证据结论。
- Solution: 地点硬过滤只用于街道类或关键词本身明确含地点的节点；人物、交通、咖啡馆、视觉按制作对象匹配。馆藏原图排序到文字候选之前；辅助检索优先识别服装、交通、咖啡馆和广告，再处理道路名，并过滤 PDF、视频与无上海 / 中国历史语境的结果。
- Verification: 同一人物工位复验得到 9 个候选、4 张上海图书馆原图，图片自然尺寸均成功加载；点击“继续追查”后增至 15 个候选、9 张图片，辅助结果明确显示“补充线索 · 不会自动把核验灯变绿”。
- Prevention rule: 相关性过滤必须按证据维度决定是否使用地点硬约束；真实浏览器验收同时统计候选数和成功加载图片数，不能只看数据数组长度。
- Status: resolved

## 2026-08-26 · 连续切换画布工位时坐标点击被上方输入区截获

- Task: 在同一真实浏览器页面依次展开人物、街道、交通、咖啡馆与视觉工位，统计图片加载成功数。
- Stage: 最终五工位视觉验收。
- Expected: 依次点击五张工位卡并读取各自分支。
- Observed failure and evidence: 人物工位聚焦后，Playwright 对街道工位执行坐标点击时持续被上方 `build-command / build-progress` 截获，30 秒后超时；DOM 中目标工位存在且可见。
- Root cause: 聚焦人物工位会改变画布 transform；浏览器自动滚动到另一个工位的变换后坐标时，页面上方输入区覆盖了该屏幕坐标。此处是验收脚本连续坐标点击策略错误，不是工位事件逻辑缺失。
- Attempts: 连续坐标点击批处理 1 次；没有修改场景、证据或工作区。
- Solution: 修正“全部”按钮语义：点击后清除当前工位、详情与分支展开状态并恢复总览；验收脚本按真实用户路径在每个工位后点击“全部”，再进入下一个工位，不使用 `force` 掩盖遮挡。
- Verification: 真实浏览器连续完成五个工位：人物 9 候选 / 4 图、街道 29 / 10、交通 21 / 9、咖啡馆 38 / 16、视觉 28 / 15；54 个图片节点全部 `naturalWidth > 0`，连续切换无超时。
- Prevention rule: 变换画布的跨工位回归不能连续复用视觉坐标；先恢复总览，或用与实际事件处理一致的 DOM click 并另行验收单次真实指针点击。
- Status: resolved

## 2026-08-26 · 收尾时尝试把页面切到不可见的 Codex 任务

- Task: 验收完成后把 `http://127.0.0.1:8787/` 显示到用户当前 Codex 浏览器面板。
- Stage: 最终交付。
- Expected: 当前任务的浏览器面板打开最新生产页面。
- Observed failure and evidence: 应用返回“当前任务不在目标主窗口中可见”，目标窗口显示的是另一个任务，因此没有执行页面切换。
- Root cause: 页面打开动作要求调用任务已在目标主窗口可见；本轮没有先确认窗口当前显示的任务 ID。
- Attempts: 页面打开 1 次；未改动浏览器标签、项目或用户数据。
- Solution: 不跨任务抢占用户当前窗口；保留已运行的 8787 服务，并在交付中提供可直接打开的地址。用户原有浏览器环境已经指向同一地址。
- Verification: `/api/health` 和隔离真实浏览器均已成功访问 8787；失败仅限 Codex 面板导航前置条件。
- Prevention rule: 调用应用内页面导航前先确认当前任务在目标窗口可见；不可见时不要重复抢占，改为交付稳定地址。
- Status: resolved

## 2026-08-26 · 新任务重读失败账本时并行合并三段再次截断

- Task: 在加入自动网络搜索与 Luna 证据判断前，完整重读项目失败账本。
- Stage: 防重犯准备。
- Expected: 1995 行账本按连续区间完整进入当前上下文。
- Observed failure and evidence: 把 251–500、501–750、751–1000 三段合并到一次工具返回，输出约 2.18 万 token 并出现 `Warning: truncated output`；不能证明三个区间都已完整读取。
- Root cause: 虽然每段控制在 250 行，仍把三段的输出合并到同一个总预算，重复了“分段但合并返回仍会超限”的错误。
- Attempts: 合并读取 1 次；未修改产品逻辑或运行状态。
- Solution: 每个 250 行区间使用独立工具返回，逐段读到 1995 行 EOF，不再并行拼接文本输出。
- Verification: 已将 251–500、501–750、751–1000 各自独立重读，并继续独立读取 1001–1250、1251–1500、1501–1750、1751–2008；最后用 `wc -l` 确认账本当前共 2008 行，连续区间无缺口且所有单段输出均未截断。
- Prevention rule: 长账本的每个区间必须单独返回；分段读取不等于可以把多段重新合并到一个输出预算。
- Status: resolved

## 2026-08-26 · 审计主链时合并读取大段前端与流水线源码再次截断

- Task: 定位单次 BUILD SCENE、画布渲染与候选组装的现有接缝。
- Stage: 自动增量调研实现前源码审计。
- Expected: 取得前端状态、运行函数和完整 `evidence-pipeline.ts` 的可引用片段。
- Observed failure and evidence: 把 `main.ts` 两个大区间与 `evidence-pipeline.ts` 合并在一次输出，工具返回 `Warning: truncated output`；`main.ts` 的运行主链中段没有完整进入上下文。
- Root cause: 已知 `main.ts` 体积较大，仍把三个读取区间合并到同一个输出预算，重复了长文本合并返回的错误。
- Attempts: 合并只读调用 1 次；没有修改产品逻辑或运行状态。
- Solution: 后续只按函数名定位并以每次不超过约 220 行的独立区间读取；`evidence-pipeline.ts` 已在截断输出中完整读到 EOF，不重复读取已完整部分。
- Verification: 随后按函数边界独立读取 `renderEvidenceWorkflow`（1800–2310）与 `continueLaneResearch` / `runUnifiedAnalysis`（2860–3095），每次输出均未截断；已确认主链当前只调用 `/api/script-audit`，公开搜索仍只存在于逐节点手动追查。
- Prevention rule: 超大前端文件先用 `rg -n` 找到函数边界，再逐个函数单独读取；禁止把主文件大区间和其他完整源码合并返回。
- Status: resolved

## 2026-08-26 · 美国国会图书馆 JSON API 现场探针被 Cloudflare 挑战页拦截

- Task: 评估无需 Key 的官方公共馆藏搜索，作为上海图书馆之外的自动增量来源。
- Stage: 公共搜索提供方可用性探针。
- Expected: 对 5 个 1930 年代上海制作主题返回小型 JSON 结果投影。
- Observed failure and evidence: `https://www.loc.gov/photos/?fo=json` 返回 Cloudflare “Just a moment...” HTML；Node 在首个响应执行 JSON 解析时抛出 `Unexpected token '<'` 并提前结束。
- Root cause: 官方文档声明的 JSON API 在当前服务器网络出口触发了站点挑战，不能作为无需浏览器挑战的稳定生产数据源；探针也没有在解析前检查 content-type。
- Attempts: 五主题批量探针在首项失败 1 次；没有写入项目数据或运行状态。
- Solution: 本轮不接入该提供方；公共增量继续使用已实测可调用的 Wikimedia Commons 与 Internet Archive，并在所有外部 JSON 解析前验证响应状态与 content-type。
- Verification: 已明确不接入当前网络出口不稳定的 LoC；替代链路中的 Wikimedia Commons 与 Internet Archive 均完成真实 API 调用并返回结构化结果，主工作流不依赖 Cloudflare 挑战页。
- Prevention rule: 新公共 API 在进入实现前必须先做单请求可用性探针；解析 JSON 前检查 `response.ok` 与 `content-type`，不得仅因官方文档存在就假定当前网络出口可用。
- Status: resolved

## 2026-08-26 · Internet Archive 首轮主题检索召回大量无关报纸

- Task: 为人物、街道、交通、咖啡馆与视觉语言自动补充公开档案扫描件。
- Stage: 真实公共搜索召回验收。
- Expected: 返回题名或描述直接指向民国上海制作问题的目录、指南、地图或同期刊物。
- Observed failure and evidence: 五组真实搜索中，Internet Archive 每组返回 5 条，但多数是 Hong Kong Daily Press、China Mail、加拿大地方报纸等；它们只因长描述偶然同时含 `Shanghai` 与 `tram/cafe/fashion`，对当前场景没有直接使用价值。
- Root cause: 首轮查询允许关键词命中 description，归一化也允许仅在长描述中出现 Shanghai；报纸聚合描述造成高噪声假相关。
- Attempts: 五主题真实批量探针 1 轮；结果只用于只读验收，尚未写入产品账本或用户场景。
- Solution: Internet Archive 改为题名级收窄：题名必须明确包含 Shanghai，并优先检索 directory / guide / map 等可用于逐项核对的工具书；没有高相关结果时宁可返回空，不用长描述偶然命中填数量。
- Verification: 题名级收窄后，真实五主题检索不再返回 Hong Kong Daily Press、China Mail 或加拿大地方报；默认档案候选改为 Student Handbook of the Shanghai American School、1932 Shanghai Directory、All About Shanghai、Commercial Directory of Shanghai 等上海直接相关原件。
- Prevention rule: 公共档案候选必须通过“题名实体相关”门禁；长 OCR / 描述中的偶然共现只能作为二级召回，不能进入默认制作候选。
- Status: resolved

## 2026-08-26 · 五工位自动搜索被人物身份词污染成同一组服装结果

- Task: 验收一次 BUILD SCENE 后五个制作工位的自动公开搜索增量。
- Stage: 真实 8787 端到端运行。
- Expected: 人物、街道、交通、咖啡馆、视觉语言分别使用不同主题检索并返回各自候选。
- Observed failure and evidence: 运行结果显示 5 个 query 都是 available，但每个 `candidateIds` 都完全相同且均为 7 条；全局只得到 6 张女性图像和 1 本上海美国学校手册，街道、交通、咖啡馆和视觉没有取得它们各自的公开增量。
- Root cause: `queryForDefinition` 把“20岁·女学生”身份词无差别拼进五个工位；公开搜索翻译器按优先规则首先命中“女学生/服装”，导致五条查询全部退化为人物检索。
- Attempts: 真实服务一键运行 1 次；官方 58 条结果和 Luna 14 项判断均正常，错误只在公开查询主题生成。
- Solution: 人物身份只进入人物工位查询；其他工位仅携带年份、上海、路线和本工位 focus，确保翻译器首先命中交通、咖啡馆、视觉或街道对象。
- Verification: 修正后真实工作区投影显示 character 查询保留“女学生”，street、transport、cafe、visual 四条查询均不再包含该身份词；五组候选数分别为 7、5、5、5、4，不再同构。
- Prevention rule: 多工位查询生成必须做“主题隔离”测试：每个 query 的翻译结果与候选 ID 集合不能因共享场景上下文而全部同构。
- Status: resolved

## 2026-08-26 · 公开搜索修复后同一主张仍被分配到多个工位

- Task: 验收修正后的五工位候选分支与制作判断节点。
- Stage: 第二次真实 8787 一键运行。
- Expected: 每条制作主张只接收其所属工位的公开候选。
- Observed failure and evidence: “服装”分支除 6 张女性图片和学生手册外，又出现 Guide To Shanghai、Shanghai Directory 等街道/商业工具书；工作区投影显示 `claim-runtime-dimension-wardrobe` 同时进入 character 与 street，food/prices/dialogue 等也进入多个 query。
- Root cause: query 分组继续用正则扫描完整 claim 文本；主张说明与边界会顺带提到道路、店铺、食物、广告等其他维度，造成多标签误分配。共享候选随后被重复注入不相关分支。
- Attempts: 第二次真实一键运行与人物工位展开 1 轮；没有把重复候选计数当作有效素材增量。
- Solution: 改为单归属路由：优先使用机器可读 `researchDimension` 精确映射，其次按交通、咖啡馆、人物、视觉、街道的对象优先级选唯一工位；每个 claimId 只能出现在一个 query。
- Verification: 单归属路由已接入，并新增契约断言确认全部 query 的 claimIds 展平后没有重复；定向扩展契约 11 项、流水线契约 14 项与双端严格类型检查均在用户要求停止后续视觉验收前通过。
- Prevention rule: 工位路由不得用完整说明文本做可叠加多标签匹配；候选注入前必须断言 claimId 在搜索查询之间唯一。
- Status: resolved

## 2026-08-26 · 流水线在史料核验灯后视觉中断

- Task: 用户点开“服装”等制作工位后，应直接看见关键词 → 史料核验 → 制作判断 → 候选材料的完整自动链路。
- Stage: 一键运行中的画布展开态。
- Expected: 无论后台仍在运行还是已经完成，核验灯下方都存在明确的下一节点；工位聚焦后首屏至少能看到制作判断和第一批候选。
- Observed failure and evidence: 用户截图中“服装”关键词下只有一条虚线和一个橙色小灯，灯下完全空白，因此直接追问“下一步呢？”。
- Root cause: `renderEvidenceWorkflow` 在 `running=true` 时既不渲染制作判断节点，也不渲染候选节点，却仍渲染核验灯；同时工位聚焦区域主要覆盖关键词与核验灯，没有保证下一层候选进入视口。
- Attempts: 已用用户原始截图和当前渲染条件完成定位；尚未用额外测试或说明文案掩盖断链。
- Solution: 运行中固定渲染“正在形成制作方案”的下一节点，完成后无缝替换为真实制作判断；扩大工位自动聚焦范围并保证至少第一批候选可见。
- Verification: 待用户在正在运行与完成两个状态中直接查看。
- Prevention rule: 流水线任何阶段都不得以孤立状态灯作为末端；异步状态必须把下一步动作或正在生成的下游节点可视化。
- Status: unresolved

## 2026-08-26 · “核验中”没有真实进度，无法区分运行与卡死

- Task: 一键考据运行期间，让用户明确知道系统正在做什么、已经运行多久、是否仍有响应，以及超时后会怎样继续。
- Stage: 长耗时官方检索与 Luna 生成过程。
- Expected: 当前阶段、已完成 / 总任务数、秒级耗时和慢来源自动跳过策略持续可见；任何单项或整轮请求都不能无限等待。
- Observed failure and evidence: 用户看到“核验中”长时间不变，无法判断是正常运行还是程序卡死，并明确反馈“又卡在这一步了”。
- Root cause: 前端把整个 `/api/script-audit` 当成单个黑盒 Promise，只在开始和结束各渲染一次；服务端语义拆解、官方查询、公开搜索和制作判断没有向前端回传阶段进度，Codex/Luna 默认超时还可达 180 秒，官方任务继续串行执行。
- Attempts: 已通过当前运行主链和超时配置完成定位；尚未用虚构百分比或循环文案冒充真实进度。
- Solution: 改为流式回传真实阶段与任务计数；前端显示阶段、计数、耗时和心跳；官方任务改为有限并发，每个来源与整轮都有明确时限，超时后自动降级到已取得材料。
- Verification: 待用户在真实运行中观察阶段变化、秒数增长、慢来源提示与最终自动完成 / 降级。
- Prevention rule: 任何超过 3 秒的自动工作流都必须暴露真实阶段、计数、耗时、最后心跳、超时策略和下一动作；静态“处理中”不算运行状态。
- Status: unresolved

## 2026-08-26 · 查找既有图片反代任务时超过列表上限

- Task: 从用户已经指出的旧任务中定位可复用的 AI 图片反代配置。
- Stage: 服装生成能力接入前的本机能力盘点。
- Expected: 一次列出足够多的近期任务并按标题定位目标任务。
- Observed failure and evidence: 任务列表接口先拒绝 `limit: 100`，明确要求上限不超过 50；改用 50 后已定位目标任务。随后任务内容接口又拒绝 `turnLimit: 80`，明确要求单页不超过 10 轮。
- Root cause: 没有逐个遵守两个任务接口各自的数量约束，先后用经验值猜测列表量与单页轮数。
- Attempts: 两类超限只读请求各 1 次；没有修改任务、项目配置或运行状态。
- Solution: 任务列表固定使用最大 50；任务内容固定每页最多 10 轮，并按返回游标继续读取，不再猜数量。
- Verification: 已按合法上限取得目标任务，并按单页 10 轮读取到相关反代配置线索；没有再触发数量限制。
- Prevention rule: 调用带明确数量上限的任务接口时先使用文档允许的最大值，不以经验值试探。
- Status: resolved

## 2026-08-26 · 旧工程环境文件批量枚举超过命令参数长度

- Task: 只读取旧 iChat 项目环境变量名称，确认是否已有图片生成反代配置。
- Stage: 服装生成服务配置定位。
- Expected: 列出旧工程内 `.env*` 文件路径及变量名，不输出变量值。
- Observed failure and evidence: 递归查找产生的文件参数过多，`xargs` 报告命令行无法组装；目标变量名没有取得。
- Root cause: 搜索范围包含整个旧工程及其大量衍生目录，没有先限定到实际应用根目录。
- Attempts: 过宽的只读枚举 1 次；没有输出密钥，也没有修改旧工程。
- Solution: 只检查已经由旧任务记录确认的应用根目录与直接配置文件，变量值始终不回显。
- Verification: 已在明确的旧应用根目录中定位两项 Gemini 配置变量；全程只使用变量名与能力探针，未把凭据写入日志或对话。
- Prevention rule: 查环境配置先从已确认的应用根目录读取；禁止把递归文件集合直接拼成超长参数列表。
- Status: resolved

## 2026-08-26 · 剧本审计非法请求分支重复写响应

- Task: 在同一服务中加入服装图片生成接口，并复核现有 API 路由接缝。
- Stage: 服务端 API 集成前代码审计。
- Expected: 请求体解析失败时只返回一次 400 或 413 JSON。
- Observed failure and evidence: 合并输出看起来像 `/api/script-audit` 连续调用了两次相同的 `writeJson`；精确补丁随后无法命中该重复文本。
- Root cause: 两个 `sed` 读取区间分别为 130–205 与 205–370，第 205 行被人为重叠输出，并非源码重复。
- Attempts: 基于合并输出做了 1 次未命中的精确补丁；补丁整体未写入。
- Solution: 回到单一不重叠源码区间核对；确认无需修改该路由。
- Verification: 当前源码的异常分支只有一次 `writeJson`，问题不可复现。
- Prevention rule: 拼接多个源码区间时边界行不得重叠；发现疑似重复语句后必须在单一区间或 `rg -n` 中复核再下结论。
- Status: not reproducible

## 2026-08-26 · 服装图片模型首次真实调用返回 502

- Task: 验证“选择历史参考 → AI 生成服装设计板”不是只完成了界面和配置探测。
- Stage: 本地 8787 服装生成接口首次真实调用。
- Expected: Gemini 图片模型返回一张图，本机缓存后 API 只返回稳定图片 URL 与生成元数据。
- Observed failure and evidence: `/api/costume-generate` 在实际请求约 1 秒后返回 HTTP 502；客户端没有得到图片 URL。
- Root cause: 两个既有 Gemini Key 都能通过鉴权，但图片模型的免费生成配额上限为 0；上游因此返回 429 `RESOURCE_EXHAUSTED`，被应用安全映射成 502。不是请求字段错误，也不是 Key 没读到。
- Attempts: 无参考图的最小真实生成请求 1 次；没有生成或缓存伪图片。
- Solution: 网站图片生成主路径改为本机 Codex 内置 imagegen；Gemini 只保留为可选备用。通过 `/api/costume-generate` 做了真实端到端调用，得到 2.3 MB PNG，并从网页图片地址成功读取。
- Verification: 真实端到端请求返回图片 ID `d182…f7ea`；缓存 PNG 为 2,302,957 字节，网页 GET 返回 HTTP 200 `image/png`，并已人工打开检查正面、背面与局部细节。
- Prevention rule: 图片模型“已配置”只代表发现凭据，不代表能生成；必须以真实图像字节、持久化文件和可打开 URL 三层验收。
- Status: resolved

## 2026-08-26 · Codex 内置图片能力探针的审批参数位置错误

- Task: 验证本机已登录 Codex 能否通过稳定的 `image_generation` 能力生成服装图，从而替代没有图片额度的 Gemini Key。
- Stage: Codex CLI 最小图片生成探针。
- Expected: 非交互运行一次 imagegen，并把选定图片复制到临时目录的确定文件名。
- Observed failure and evidence: CLI 在调用模型前返回 `unexpected argument '-a'`；临时目录已创建，但没有图片文件。
- Root cause: `--ask-for-approval/-a` 是 Codex 主命令参数，不属于 `codex exec` 子命令；命令把它放在了 `exec` 后。
- Attempts: 未进入模型的命令行探针 1 次；没有生成图或修改项目文件。
- Solution: 将 `-a never` 移到 `exec` 之前，其余沙箱、临时目录和 image_generation 能力保持不变。
- Verification: 修正参数层级后探针正常进入本机 Codex imagegen，并保存、打开了可用 PNG；同一路径随后接入网站接口并完成端到端生成。
- Prevention rule: Codex CLI 全局参数与子命令参数必须按当前 `--help` 的层级放置；未知位置先用最小无模型调用验证。
- Status: resolved

## 2026-08-26 · 浏览器保留页面但本地服务已经停止

- Task: 只读检查当前造境成品为何交互不清楚、距离一等奖还差什么。
- Stage: 真实浏览器进入现有 8787 页面。
- Expected: 浏览器中的现有地址可以立即加载当前产品并开始体验。
- Observed failure and evidence: 第一次导航到 `http://127.0.0.1:8787/` 返回 `ERR_CONNECTION_REFUSED`；浏览器标签仍保留该地址，但后台没有监听进程。
- Root cause: 当前作品只由临时本地 Node 进程提供服务，缺少持续部署、进程托管与前端断连状态；浏览器保留 URL 并不表示产品仍可用。
- Attempts: 原地址只读导航 1 次；随后仅为本轮诊断临时重启当前生产构建。
- Solution: 参赛版本需要稳定公网部署、服务保活和页面级断连提示 / 重连能力；临时重启只能支持本轮检查，不能视为产品修复。
- Verification: 临时重启后健康接口和页面可访问，Playwright 能完成快照与交互；持久可用性尚未实现。
- Prevention rule: 交付“可用作品”前必须从无开发会话环境验证稳定 URL、刷新恢复、后台存活和断连提示；浏览器中存在旧标签不能作为服务可用证据。
- Status: unresolved

## 2026-08-27 · 网页服装生成再次返回笼统 Codex 不可用

- Task: 用户在真实页面选择历史原图并生成服装设计板。
- Stage: `/api/costume-generate` 调用本机 Codex imagegen。
- Expected: 使用当前场景与所选原图生成可打开的服装 PNG，或至少给出可行动的真实失败原因。
- Observed failure and evidence: 页面显示“没有生成成功 / Codex 图片生成暂时不可用”；同一服务健康接口仍报告 imageGeneration configured=true，用户无法判断是参考图、模型、超时、登录还是文件落盘失败。
- Root cause: Codex CLI 的 `-i/--image <FILE>...` 是可变长度参数；服务端把两张参考图路径后面的 `agentPrompt` 直接追加，导致整段提示词也被 `-i` 吞成图片路径，Codex 随即退出并报告 `No prompt provided`。先前无参考图探针没有经过这条参数解析路径，因此遗漏了真实用户链路。
- Attempts: 用户真实页面失败 1 次；同样的两张公开馆藏原图在独立 CLI 探针中复现 1 次；加入参数终止符后的轻量附件调用确认提示词能够到达模型。
- Solution: 在所有参考图参数与提示词之间加入标准 `--` 参数终止符，明确结束 `-i` 的多文件列表；编译后重启 8787 服务。
- Verification: 带两张馆藏原图的真实网页 API 请求生成 1,855,101 字节 PNG，图片 GET 返回 HTTP 200；随后直接在用户当前造境标签页点击“生成服装图”，页面出现唯一成图 `/api/costume-images/77cd…8588.png`，文件为 1,889,010 字节、GET 返回 HTTP 200，并已人工打开检查正面、背面和服装局部。
- Prevention rule: 图片健康检查必须区分“二进制存在”“模型可调用”“带附件生成成功”“文件已落盘并可访问”；不得用 configured=true 或无参考图探针冒充真实用户链路可用。
- Status: resolved

## 2026-08-27 · 只有服装完成了“选参考并生成制作图”的交付闭环

- Task: 让服装、街道、交通、咖啡馆、视觉语言五个制作节点都能把馆藏原图转成可供创作选择的 AI 制作图。
- Stage: 用户在真实页面完成服装节点后继续检查其余节点。
- Expected: 五个节点共用同一条清晰链路——选择各自的历史原图、选择创作方向、生成对应制作图，并在节点间切换时保留结果。
- Observed failure and evidence: 首层界面只有“选参考，生成服装”；街道、交通、咖啡馆和视觉语言仍藏在完整调研台账中，只能浏览证据，不能继续生成创作方案。
- Root cause: 前后端状态、请求类型、提示词、接口和样式都围绕 costume 单节点硬编码；完成一条纵向切片后误把它当成了整个制作工作流。
- Attempts: 当前只有服装节点经过带馆藏原图的真实生成验收；新增通用接口后，第一次带两张霞飞路馆藏原图的街道生成在 150 秒被本地超时保护截断，返回 `IMAGE_TIMEOUT`，没有冒充成功。
- Solution: 抽象统一的五节点制作工作台与通用场景视觉生成接口；每个节点独立保存参考选择、方向和成图，前台以同一套标签式工作区呈现。
- Verification: 第二次街道节点真实调用带入 1 张 1934 年霞飞路馆藏原图，返回图片 ID `a398…784c`、2,621,334 字节 PNG 与 HTTP 200 图片地址；已人工打开检查为主街景、建筑立面、路面和街道家具制作板。真实浏览器逐项验证：服装 9 张、街道 9 张、交通 9 张、咖啡馆 5 张、视觉 9 张参考图；五项均默认选中 2 张，并分别出现对应方向和“生成服装图 / 街景图 / 交通图 / 咖啡馆图 / 视觉板”按钮。
- Prevention rule: 多节点产品不得以单节点跑通作为完成标准；每个一等节点都必须逐项通过“入口可见、输入可选、生成可用、结果保留、原图可回查”五层验收。
- Status: resolved

## 2026-08-27 · 手工接口成功但用户从页面一次都没有生成成功

- Task: 用户在造境页面选择参考并生成任意制作图。
- Stage: 五节点工作台交付后的真实用户操作。
- Expected: 用户在页面点击生成，能够看到持续进度并最终得到图片；开发者不需要另行构造请求或缩短场景。
- Observed failure and evidence: 用户明确反馈“到现在一次都没成功过”；此前所谓成功来自开发者手工调用通用接口，使用了更短场景、单张参考与更少约束，没有证明页面默认的真实请求能够成功。
- Root cause: 真实标签页仍加载旧前端，页面 160 秒先于后端 240 秒超时；更根本的问题是产品仍把“BUILD SCENE”后的五个节点做成手动分项生成，违背了用户一直要求的“一次输入后自动完成整套工作流”。
- Attempts: 手工街道接口曾成功 1 次，但不计入用户页面验收；刷新页面后从真实按钮启动服装生成 1 次，在 76 秒时根据用户纠正主动停止，因为单独服装不是完整 BUILD SCENE 交付。
- Solution: 已把五个制作节点接入同一次 BUILD SCENE：考据完成后自动以两条并行制作线生成服装、街道、交通、咖啡馆与视觉语言；页面显示总进度、分节点运行灯与最终完成数量，分项按钮仅保留为重新生成某一节点的次级能力。
- Verification: 已确认新代码可以编译和构建；用户随后明确要求“不要测试，你就负责写功能”，因此停止继续点击、等待和自动验收，由用户直接检查真实体验。
- Prevention rule: 任何网页生成能力必须从页面可见控件触发并在同一页面看到结果；手工 API、缩短提示词、减少参考图或直接读取缓存均不得替代用户路径验收。
- Status: unresolved

## 2026-08-27 · 跨项目图片生成复用了同一张旧图

- Task: 为不同典故、场景和项目并发生成各自绑定的图片。
- Stage: 用户真实页面生成结果验收。
- Expected: “梨花覆雪的边塞送别”只返回与唐代边塞、雪地和梨花语义一致的新图，并且画面不含文字标签。
- Observed failure and evidence: 该任务缓存文件 `0a84d5d3….png` 与较早的埃及棺椁知识图 `8322339c….png` 内容 SHA-256 完全相同；同一张带大量中文标签的埃及图被复制到两个不同任务 ID 下。
- Root cause: 所有 Codex 图片任务都以共享 `.cache/generated-costumes` 为工作目录，并要求生成代理直接把结果复制到共享缓存目标；并发任务可以看见全部旧 PNG，服务端又只检查目标文件存在和大小，没有证明它来自当前隔离任务。
- Attempts: 已完成只读文件哈希、mtime、进程和生成代码核对；第一次隔离后真实生成运行 166 秒时，8787 服务进程随工具会话退出，未产生结果；随后在受控长驻服务中重试成功。没有删除用户文件，也没有把旧图继续当作正确缓存。
- Solution: 每个生成任务使用独立空目录和唯一结果路径；服务端读取并校验新结果后再原子写入共享缓存。缓存命中增加跨 ID 内容哈希重复检测，污染文件只失效不静默复用；响应继续绑定请求 ID 与 assetType。
- Verification: 污染 URL 在 8787 与 4197 均返回 404；同一真实页面请求重新生成新 ID `cdee2cd7….png`，返回 HTTP 200 `image/png`、1672×941、2,836,066 字节。新图哈希 `13c4bb63…` 与埃及图 `c2a24771…` 不同；人工目检为旧绢横卷、中国边塞城关、梨花与送别人物。服务端 TypeScript 检查通过，生成后两层健康接口继续可用。
- Prevention rule: 生成代理不能直接在共享历史素材目录选择或写入最终文件；“路径存在”不能作为当前任务生成成功的证据。
- Status: resolved

## 2026-08-27 · 修复串图前再次合并长账本区间导致输出截断

- Task: 修改图片生成基础设施前完整重读项目失败账本。
- Stage: 防重犯准备。
- Expected: 2216 行账本按独立连续区间读到 EOF，所有输出都可作为完整阅读证据。
- Observed failure and evidence: 首次把三个约 400 行区间合进一次输出，工具再次截断；该结果不能证明对应区间已经完整读取。
- Root cause: 为减少调用次数再次违反了“一次只返回一个长文本区间”的既有门禁。
- Attempts: 过大的组合读取 1 次；没有修改代码、缓存或运行状态。
- Solution: 放弃截断输出，改为 1–180、181–360，随后每次 180 行的单一区间连续读取到 2216 行 EOF。
- Verification: 所有替代区间均独立返回且无截断，最后一条读到“手工接口成功但用户从页面一次都没有生成成功”。
- Prevention rule: 项目账本无论剩余上下文多少，每次工具输出只允许一个连续区间；不能把多个长区间重新合并。
- Status: resolved

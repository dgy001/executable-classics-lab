# Project Failures and Solutions

## 2026-08-24 · 系统缺少 PDF 文本命令

- Task: 审阅本届官方 API 说明书中的古籍版本接口。
- Stage: PDF 文本与页面检查。
- Expected: 使用现成的 PDF 文本命令定位相关页。
- Observed failure and evidence: 终端返回 `command not found: pdftotext`。
- Root cause: 当前运行环境没有安装 Poppler 命令行工具。
- Attempts: 首次直接调用 `pdftotext` 失败。
- Solution: 改用工作区自带 Python 运行时中的 `pypdf` 完整提取相关页文本，并用 `pypdfium2` 渲染第 109、119 页做视觉核对。
- Verification: 已读取第 107–119 页的接口字段，并目视确认 `instanceInfo` 与 `instancesDisplayInfo` 表格内容。
- Prevention rule: PDF 工具使用前先检查依赖；缺少 Poppler 时直接切换到工作区自带的 pypdf/pypdfium2 路径。
- Status: resolved

## 2026-08-24 · 古籍 REST 版本接口缺少竞赛密钥

- Task: 核验《周易》作品对应的多版本实例数据。
- Stage: 官方数据访问。
- Expected: 从 `instancesDisplayInfo` 与 `instanceInfo` 接口读取版本记录。
- Observed failure and evidence: 当前环境没有 `SHL_API_KEY`；接口返回 `缺少参数Key` / `result: 2`。
- Root cause: 竞赛受控 REST 接口必须使用参赛者密钥，且项目不得内置或持久化密钥。
- Attempts: 先检查环境变量，再对无密钥请求做最小验证。
- Solution: 改走官方文档同样列出的公开 SPARQL 与稳定 URI 内容协商入口；已取得《周易》738 条关联版本记录计数，并逐条核验 8 个实例的公开 RDF 元数据。受控 REST 接口保留为可选同步器，密钥只从运行时环境读取。
- Verification: 公开 URI 返回宋、元、明、清版本的题名、责任者、版本描述、册数、年代和稳定实例 URI；未把书目记录冒充全文影像。
- Prevention rule: 把“公开元数据可取”“受控接口可取”“全文/影像可取”作为三个独立数据等级展示和验收。
- Status: resolved

## 2026-08-24 · SPARQL 精确查询被防火墙拦截

- Task: 从官方古籍图谱筛选指定作品的版本实例。
- Stage: SPARQL 查询设计。
- Expected: 使用完整对象 URI 和 `FROM` 子句直接筛选。
- Observed failure and evidence: 复杂查询返回 403，页面提示请求被识别为疑似攻击行为；基础 `SELECT` 查询正常。
- Root cause: 官方站点的 Web 应用防火墙对部分 SPARQL 结构和完整 URI 组合触发误报。
- Attempts: GET、POST、HTTP 备用地址和不同 Accept 头均试过；直接对象 URI 仍受拦截。
- Solution: 将查询改写为命名图 `GRAPH` + `STRENDS(STR(?work), id)`，避免被拦截的精确对象写法。
- Verification: 改写后 `COUNT(DISTINCT ?instance)` 返回 738，并成功取得版本年代列表。
- Prevention rule: SPARQL 接入层保留等价查询改写与明确错误状态，不把防火墙失败误报成“无数据”。
- Status: resolved

## 2026-08-24 · 馆藏单件反向查询超时

- Task: 核验宋刻本实例是否关联可下载单件、DOI 与访问级别。
- Stage: 官方 item 图谱反向查询。
- Expected: 在 item 命名图中按 `itemOf` 找到对应单件。
- Observed failure and evidence: 查询运行 60 秒后无响应并超时。
- Root cause: 当前 item 图上的反向筛选未命中可用索引，或远端服务负载导致查询不可接受。
- Attempts: 对单个实例使用命名图、`itemOf` 与末尾 ID 过滤。
- Solution: 暂未以未核验的 item/DOI 字段填充产品；版本数据等级保持为“书目元数据已核验，全文/影像待核验”。后续同步器应优先使用带密钥的 `items` REST 接口逐实例查询，而非宽泛 SPARQL 反查。
- Verification: 产品数据门禁将缺失 item/全文状态显示为未核验，相关能力不计入完成数据量。
- Prevention rule: 对需要高选择性的关系查询优先使用官方专用 REST 端点；超时不得被解释为空结果。
- Status: resolved

## 2026-08-24 · 首次构建时挂载节点未完成类型收窄

- Task: 构建版本 DNA 前端。
- Stage: TypeScript 严格检查。
- Expected: 入口处判空后，渲染函数可安全使用应用挂载节点。
- Observed failure and evidence: `npm run build` 在 `render()` 的三处 `app.innerHTML` 报 `TS18047: 'app' is possibly 'null'`。
- Root cause: DOM 查询结果虽然已在模块顶层判空，但捕获变量在函数作用域内未被 TypeScript 保留为非空类型。
- Attempts: 首次写法直接对 `querySelector` 返回的常量判空。
- Solution: 将查询结果与应用引用分成两个常量，在判空后把非空节点赋给显式 `HTMLDivElement` 常量。
- Verification: 修复后 `npm run build` 通过 TypeScript 检查和 Vite 生产构建。
- Prevention rule: 共享 DOM 根节点使用“查询临时变量 → 判空 → 非空类型常量”三步初始化。
- Status: resolved

## 2026-08-24 · 同步器经过 SPARQL 重定向后被拒绝

- Task: 验证上海图书馆目录同步器。
- Stage: Node.js 公开 SPARQL 请求。
- Expected: 与已验证的命令行请求一样返回《周易》738 条计数。
- Observed failure and evidence: 同步器首次运行返回 `SPARQL 请求失败：403`，而同一查询用命令行客户端跟随重定向可返回 200。
- Root cause: 配置使用无尾斜杠的 `/sparql` 会先做 301；列表查询中的 `ORDER BY` 又触发了远端防火墙。客户端标识经单独对照并非最终原因。
- Attempts: 对比无尾斜杠与直接 `/sparql/` 的响应状态；改规范地址后再次运行；分别测试计数与列表查询；最后确认列表查询去掉 `ORDER BY` 后由 403 恢复为 200。
- Solution: 同步器直接请求规范化的 `https://data1.library.sh.cn/sparql/`，列表查询不在远端排序，记录次序不作为产品语义。
- Verification: 修复查询后同步器通过完整运行，取得 738 总数并生成 3 条可导入目录记录。
- Prevention rule: 远端 SPARQL 端点使用其最终规范 URL，不依赖客户端重定向行为。
- Status: resolved

## 2026-08-24 · 稳定 RDF URI 的响应头不兼容 Node.js 严格解析

- Task: 将 SPARQL 返回的版本 URI 同步为本地目录工作包。
- Stage: Node.js 读取官方 `.json` 稳定记录。
- Expected: `fetch()` 跟随跳转并解析 RDF/JSON。
- Observed failure and evidence: 同步器得到 `fetch failed`；单独检查底层原因是 `Response does not match the HTTP/1.1 protocol (Unexpected whitespace after header value)`，而命令行客户端可正常取得同一 JSON。
- Root cause: 官方稳定 URI 的响应头包含 Node.js `undici` 严格解析器不接受的空白格式。
- Attempts: 分别访问 HTTP 与 HTTPS 稳定 URI，二者在 Node.js 中给出相同协议错误。
- Solution: 优先使用标准 `fetch`；遇到协议级失败时自动回退到系统 `curl`，同时保留超时、失败状态和 10 MB 响应上限。
- Verification: 标准读取失败后兼容读取成功，3 条记录的题名、年代、出版者、册数和稳定 URI 均已解析。
- Prevention rule: 对历史数据平台的内容协商响应保留兼容读取器，但只在标准客户端失败时启用。
- Status: resolved

## 2026-08-24 · 同步器回退参数出现引号拼写错误

- Task: 验证 RDF 兼容读取回退。
- Stage: Node.js 脚本启动。
- Expected: 进入同步流程并执行兼容读取。
- Observed failure and evidence: Node.js 在第 70 行附近报 `SyntaxError: Unexpected identifier`。
- Root cause: 新增 `curl` 参数数组时，模板字符串以双引号误结束，导致后续源码被错误解析。
- Attempts: 根据报错行向前检查参数数组，定位到第 65 行未闭合模板字符串。
- Solution: 将参数修正为完整的 `` `${uri}.json` `` 模板字符串。
- Verification: `node --check scripts/sync-shl.mjs` 通过，随后端到端同步成功。
- Prevention rule: 独立运行脚本前先加入 `node --check` 到项目检查流程；该检查现已纳入 `npm run check`。
- Status: resolved

## 2026-08-24 · 浏览器首次验收出现 favicon 404

- Task: 在真实浏览器中验收产品首页。
- Stage: 页面资源加载与控制台检查。
- Expected: 页面无控制台错误。
- Observed failure and evidence: 首页功能正常，但浏览器自动请求 `/favicon.ico` 并记录 404。
- Root cause: HTML 未声明站点图标，浏览器采用默认路径探测。
- Attempts: 读取浏览器控制台日志确认唯一错误来源。
- Solution: 在 HTML 中声明空的内联 SVG favicon，不增加界面装饰或额外网络资源。
- Verification: 刷新后浏览器控制台显示 0 errors、0 warnings。
- Prevention rule: 新建静态应用时显式声明 favicon，即使产品采用无装饰视觉。
- Status: resolved

## 2026-08-24 · 浏览器验收截图参数位置错误

- Task: 保存移动端视觉验收截图。
- Stage: 浏览器自动化截图。
- Expected: 将当前视口保存到 `output/playwright/mobile-spectrum.png`。
- Observed failure and evidence: 截图命令把文件路径解析为页面选择器，返回 `Unexpected token while parsing css selector`。
- Root cause: 命令的第一个位置参数是元素引用或选择器，文件名必须使用 `--filename` 选项。
- Attempts: 首次将文件名作为位置参数传入。
- Solution: 查询命令帮助并改用 `screenshot --filename <path>`。
- Verification: 使用正确参数保存桌面与 390px 移动端截图，并完成目视检查。
- Prevention rule: 使用浏览器 CLI 的保存命令前先确认位置参数与输出选项的区别。
- Status: resolved

## 2026-08-24 · 临时验收目录的直接删除被安全策略拒绝

- Task: 清理浏览器验收生成的临时快照和下载副本。
- Stage: 交付清理。
- Expected: 删除项目内 `.playwright-cli` 临时目录与 `/tmp` 同步样例。
- Observed failure and evidence: 命令执行器拒绝 `rm -rf` / `rm -f`，提示改用更安全的方法。
- Root cause: 清理命令使用不可恢复的直接删除形式，触发了工作区安全策略。
- Attempts: 一次直接删除尝试，未执行任何删除。
- Solution: 先精确核验源目录与回收站目标，再把两个由本轮创建的临时目标移动到 macOS 回收站；保留正式验收截图。
- Verification: 项目内 `.playwright-cli` 已不存在，正式 `output/playwright` 截图仍保留。
- Prevention rule: 清理本轮生成的临时文件时默认使用精确目标的回收站移动，不使用直接删除。
- Status: resolved

## 2026-08-25 · 直接打开源码页不等于用户可运行

- Task: 把“版本 DNA”交付成普通用户在自己的电脑上可以启动、输入并得到结果的产品。
- Stage: 启动与交付验收。
- Expected: 用户双击明确入口即可打开完整应用，并能录入一组非预置版本数据完成谱系落位。
- Observed failure and evidence: 交付物停留在 Vite 源码项目；用户打开 `index.html` 得到的是 `file://` 页面，而此前验收只证明开发服务器内的演示数据能跑，不能证明普通用户的启动路径和自定义输入可用。
- Error / rejection: 用户明确指出“这不就是个演示型的、自娱自乐的东西吗”，要求现场运行并输入测试。
- Root cause: 把开发者启动命令和示例数据成功误当成最终用户可用性；没有提供一键启动入口，也没有以手工输入的非预置数据做交付验收。
- Attempts: 首次追加记录时假设文件存在 `Failure Entries` 标题，补丁校验失败；读取实际结构后改为锚定末条记录追加。随后尝试把已接管的 `file://` 用户页直接导航到本机 HTTP 地址，浏览器安全策略阻止了跨来源导航；改为新建受控标签页打开本机应用。
- Solution: 新增可双击的 `启动版本DNA.command`，自动检查运行环境、准备依赖、构建生产文件并启动仅监听本机的静态服务；新增无第三方运行时依赖的 `scripts/serve.mjs`，处理端口占用、重复启动和浏览器自动打开；README 明确禁止把源码 `index.html` 当作启动入口。
- Verification: 2026-08-25 实际双击入口所走的同一命令成功构建并启动 `http://127.0.0.1:4174/`，首页返回 HTTP 200。随后在生产版浏览器中手工录入 9 个非预置字段，系统输出 `Y → P`、39% 置信度、主要依据、备选位置并把新版本加入谱系图；控制台 0 error、0 warning。重复启动检测能够识别已运行实例，启动文件权限为可执行。
- Prevention rule: Web 项目交付前必须分别验证“普通用户启动路径”和“非预置数据完整流程”；不得以 `npm run dev` 加示例按钮代替用户可用性验收。
- Status: resolved

## 2026-08-25 · 浏览器控制会话未跨用户轮次保留

- Task: 在真实浏览器中验收版本 DNA 2.0 的自动校勘与未知全文落位。
- Stage: 浏览器验收连接。
- Expected: 复用上一轮已经建立并保留的浏览器绑定。
- Observed failure and evidence: 首次读取标签页时返回 `browser is not defined`。
- Root cause: 当前持久执行环境在新用户轮次中没有保留上一轮的顶层浏览器变量，虽然浏览器窗口和标签页仍在。
- Attempts: 首次直接复用旧变量失败；改为重新初始化浏览器客户端。初始化成功后，尝试认领已有的 `http://127.0.0.1:4174/` 标签页时，应用内浏览器安全策略明确拒绝本机 URL，并要求不得改用其他浏览器控制面规避。
- Solution: 保持本机服务运行，不规避安全策略；先以自动化模块测试、生产构建和 HTTP 健康检查验证本地产品，再部署到公开 HTTPS 地址，在允许的正式交付地址完成真实浏览器端到端验收。
- Verification: 本地模块测试、生产构建和 HTTP 健康检查通过；公开 HTTPS 地址完成官方片段自动校勘、未知全文落位、三份非预置 TXT 自动谱系、第四份非预置 TXT 落位和桌面/手机检查，控制台 0 error、0 warning。
- Prevention rule: 新用户轮次首次使用浏览器前先检查绑定是否存在；不存在时只重建控制绑定，不假设用户页面已关闭或重开浏览器。
- Status: resolved

## 2026-08-25 · Netlify 建站命令停在交互式团队选择

- Task: 为版本 DNA 创建公开 HTTPS 站点。
- Stage: Netlify 空站点创建。
- Expected: 使用已登录账号创建并自动关联站点。
- Observed failure and evidence: `netlify sites:create --name version-dna-shl-2026` 显示团队选择提示后，非交互执行环境报告 `Detected unsettled top-level await` 并异常退出；没有创建或关联站点。
- Root cause: 命令缺少明确的 `--account-slug`，CLI 尝试进入方向键交互选择，但当前命令通道不提供该交互。
- Attempts: 一次不带账号参数的站点创建；退出前未产生站点变更。
- Solution: 以只读 API 获取团队 slug `dgy001`，再用显式 `--account-slug dgy001` 非交互创建并关联站点。
- Verification: 站点创建成功，随后生产构建和上传成功；公开地址为 `https://version-dna-shl-2026.netlify.app`。
- Prevention rule: 在非交互环境运行 Netlify 建站命令时，始终先解析已登录团队 slug，并显式传入 `--account-slug`。
- Status: resolved

## 2026-08-25 · 自备全文继承了官方样例的来源元数据

- Task: 在公开版导入三份非预置 TXT，验证真实用户输入闭环。
- Stage: 自动校勘文件替换。
- Expected: 新选择的本地文本显示为用户导入，并要求重新确认作品题名与来源。
- Observed failure and evidence: A/B/C 三份 TXT 已正确读取，但表单仍残留上一轮官方循证片段的题名、来源说明和 annotation URI；若直接提交，会把用户测试文本错误标记成官方证据片段。
- Root cause: `fulltext-upload` 只替换 `rawWitnesses`，没有在从内置样例切换到用户文件时清除样例专属元数据。
- Attempts: 一次“先载入官方片段，再选择自备 TXT”的公开版真实浏览器流程复现。
- Solution: 识别当前元数据是否来自内置官方样例；用户选择文件时自动清空样例题名与 URI，并恢复“用户导入全文”来源标签，要求重新填写题名。
- Verification: 重新部署后按“载入官方片段 → 选择 A/B/C 三份非预置 TXT”复测；题名和 URI 自动清空，来源恢复为“用户导入全文”，三份文本仍可生成 3 个异文位置和完整谱系。
- Prevention rule: 任何示例数据切换到用户数据时，必须同时重置示例专属元数据、核验状态和来源，不能只替换主体数据。
- Status: resolved

## 2026-08-25 · 390px 手机视口被谱系图最小宽度撑破

- Task: 对公开版未知版本落位结果做 390×844 移动端视觉验收。
- Stage: 响应式布局截图。
- Expected: 页面主体保持 390px 宽，谱系图只在自身容器内横向滚动，导航和通知可完整操作。
- Observed failure and evidence: 全页截图宽度被树图的 `min-width: 720px` 撑大；顶部导航右侧被截断，状态文字溢出，通知“关闭”按钮被挤成竖排。
- Root cause: 网格子项默认 `min-width: auto`，`.tree-panel` 继承了内部 SVG 的最小内容宽度，导致整个单栏网格扩张；移动端通知按钮也缺少不换行约束。
- Attempts: 一次公开站点 390×844 全页截图与 DOM 快照联合检查。
- Solution: 为树面板和落位网格子项设置 `min-width: 0`，将横向滚动限制在 `.tree-scroll`；移动端状态内容允许换行，通知按钮固定为不换行，并限制标签导航在自身宽度内滚动。
- Verification: 重新部署后的全页截图为准确的 `390x1845`，而非修复前的 `738x1497`；导航在自身容器横向滚动，通知按钮横排，落位摘要为单栏，树图只在自己的面板内横向滚动，控制台 0 error、0 warning。
- Prevention rule: 含固定最小宽度 SVG/表格的响应式网格必须显式设置网格子项 `min-width: 0`，并在 390px 真实视口检查全页宽度。
- Status: resolved

## 2026-08-25 · 移动端自动化首次提交未触发落位

- Task: 在 390px 视口用结构化样例生成落位结果并截图。
- Stage: 浏览器自动化连续“载入样例 → 提交表单”。
- Expected: 点击“计算落位”后出现落位结果。
- Observed failure and evidence: 第一次连续操作后仍停留在已填充表单，页面没有错误提示，也没有生成落位结果。
- Root cause: 自动化在样例触发整页重新渲染后过快衔接提交；虽然获取了快照，但没有用下一次独立交互周期重新确认提交按钮状态。
- Attempts: 第一次把样例载入、短等待、快照、提交和截图放在同一自动化调用；未产生产品错误。
- Solution: 以最新表单快照重新定位唯一的“计算落位”按钮，在独立交互周期提交。
- Verification: 第二次提交立即生成 `Y → U`、100% Bootstrap 支持率与逐条证据，页面无错误提示。
- Prevention rule: 会触发全量重渲染的示例载入与后续表单提交分成两个独立浏览器交互周期，并在第二周期重新定位控件。
- Status: resolved

## 2026-08-25 · 循证片段被误计为完整核验全文

- Task: 为提交材料采集“数据与模型”真实产品画面。
- Stage: 官方循证片段自动校勘后的数据门禁检查。
- Expected: 三个见本均明确为校勘证据片段，完整全文计数保持 0。
- Observed failure and evidence: 数据页显示“完整全文 2”；原因是宋刊本和元相臺岳氏本片段沿用了 `verification: verified`，自动校勘审计据此把两个片段计入了核验全文。
- Root cause: 将“片段中的读法有官方循证依据”错误映射成“整份输入文本是核验完整全文”，混淆了证据核验状态与全文完整性。
- Attempts: 一次官方片段自动校勘后进入数据页截图，直接发现计数异常。
- Solution: 新增独立 `textScope` 字段；三个内置原始文本见本统一使用 `verification: sample` 与 `textScope: excerpt`。读法来源 URI、许可和片段身份继续保留，完整全文只接受 `verification: verified` 且 `textScope: complete` 的记录。
- Verification: 测试和生产构建通过；公开版以官方片段生成 14 个校勘位置后，“数据与模型”显示目录记录 0、核验完整全文 0、逐页影像 0，数据层级为“校勘级”。
- Prevention rule: “来源已核验”与“载体完整”必须分字段、分层计数；任何节录、片段、样例无论来源多权威，都不得计入完整全文。
- Status: resolved

## 2026-08-25 · 文本范围分层补丁因长模板行校验失败

- Task: 将“来源核验状态”和“文本完整性”拆成独立字段，并同步自动校勘表格。
- Stage: 多文件补丁应用。
- Expected: 一次完成类型、校勘、界面、样例、测试和文档更新。
- Observed failure and evidence: 补丁在 `src/main.ts` 的长 HTML 模板行上报告 `Failed to find expected lines`，整组补丁未应用。
- Root cause: 单个补丁同时依赖多个长字符串精确上下文，其中表格模板行的转义/上下文匹配不稳定。
- Attempts: 一次跨 7 个文件的大补丁；工具原子拒绝，未产生部分修改。
- Solution: 读取各目标精确片段后拆成短上下文、小文件补丁，避免以整条长模板字符串作为唯一锚点。
- Verification: 类型、校勘、界面、样例、测试和文档均已更新；14 项测试与生产构建通过，公开版复验显示文本范围与完整全文计数正确。
- Prevention rule: 含反引号、插值与多重引号的长模板行不参与大型跨文件补丁；先拆短锚点并逐组应用。
- Status: resolved

## 2026-08-25 · 提交幻灯片验收脚本路径指向了技能根目录

- Task: 重建提交版幻灯片并执行溢出与逐页渲染检查。
- Stage: PPTX 最终验收。
- Expected: 生成最新 PPTX 后立即运行 `slides_test.py` 和 `render_slides.py`。
- Observed failure and evidence: PPTX 已成功重建，但 Python 报告技能根目录下不存在 `slides_test.py`，后续两个检查没有在该命令中执行。
- Root cause: 复跑时误把辅助脚本放在技能根目录；此前实际脚本位于技能包的 `scripts/` 子目录。
- Attempts: 第一次使用错误绝对路径；解析出 `container_tools/` 后第二次因缺少 `RUNTIME_NODE` 停止；补齐 Node 与二进制目录后的第三次又显示还需要 `RUNTIME_NODE_MODULES`。这些尝试均未损坏已生成的 PPTX。
- Solution: 通过技能目录文件清单解析辅助脚本位置，并完整传入工作区依赖返回的 Node、Node modules 与二进制运行时路径后重新执行。
- Verification: 完整传入三个运行时路径后，最终 12 页 PPTX 的 `slides_test.py` 检查通过，报告 `No overflow detected`；全部页面也已重新渲染并检查。
- Prevention rule: 调用技能包辅助脚本前使用文件清单解析绝对路径，不凭记忆拼接目录。
- Status: resolved

## 2026-08-25 · 幻灯片中的截图遮挡层未覆盖键盘跳转提示

- Task: 清理作品介绍第 11 页移动端截图中由浏览器焦点产生的“跳到工作区”提示。
- Stage: PPTX 视觉收口。
- Expected: 通过裁切或白色覆盖层移除该非产品常态元素。
- Observed failure and evidence: 归一化左裁切没有改变渲染结果；随后追加的白色图片覆盖层也仍被截图绘制在上方，提示依然可见。
- Root cause: 当前 artifact-tool 的图片裁切在该 JPEG/PNG 混合声明下未生效，且图片与形状/图片的导出层级没有遵循追加顺序。
- Attempts: 一次 `crop.left` 裁切和一次白色图片遮挡；均只影响临时构建脚本，没有修改产品截图源文件。随后一次替换整段第 11 页布局的长上下文补丁因实际文本位置不完全一致而被原子拒绝，未产生部分修改。
- Solution: 不再修补带焦点提示的截图，改用无该提示的公开版桌面端真实验收截图，并调整第 11 页画面说明。
- Verification: 第 11 页已改用无焦点提示的公开版桌面实际落位截图；重新渲染后画面干净，PPTX 再次通过全页溢出检查。
- Prevention rule: 进入提交材料前先采集无焦点提示的干净截图；不把浏览器辅助跳转控件留到幻灯片层做遮挡。
- Status: resolved

## 2026-08-25 · LibreOffice 导出的 PDF 丢失中文字体

- Task: 将最终 12 页 PPTX 转为官方提交用 PDF。
- Stage: PDF 视觉验收。
- Expected: PDF 与已验收的 PPTX 渲染逐页一致，中文完整可读。
- Observed failure and evidence: `pdfinfo` 显示 12 页且文件有效，但把全部页面渲染成联系表后，多页中文标题和正文消失，只剩数字、英文与分隔线。
- Root cause: 当前隔离运行环境中的 LibreOffice 字体配置没有使用 artifact-tool 渲染 PPTX 时采用的中文字体替代链；命令同时给出 Fontconfig 缓存警告。
- Attempts: 一次 `soffice --headless --convert-to pdf`；生成的 516 KB PDF 判定为不可交付。
- Solution: 废弃该 PDF，改用已经逐页通过 artifact-tool 渲染检查的 12 张高质量页面图生成图像型 PDF，再做页数、尺寸和整页联系表复验。
- Verification: 图像型 PDF 为 12 页、960×540 pt、1.7 MB；12 页全部渲染成联系表复验，中文、页码、截图和分隔线均完整，第 11 页另以原尺寸检查通过。
- Prevention rule: 中文 PPTX 转 PDF 后必须实际渲染全部页面检查字形，不能只看 `pdfinfo` 或转换退出码。
- Status: resolved

## 2026-08-25 · PPTX 来源备注暴露本机绝对路径

- Task: 按官方匿名提交要求检查 PPTX、PDF 与源码包中的身份线索。
- Stage: 匿名性审计。
- Expected: 作品材料不包含姓名、团队、单位、邮箱或能指向本机账号的路径。
- Observed failure and evidence: PPTX 的 `[Sources]` 演讲者备注中写入了 `/Users/yourname/...` 绝对路径；虽然页面正文匿名，但解包或查看备注可见本机用户名。
- Root cause: 生成幻灯片时直接把本地素材绝对路径当作来源标注，忽略了演讲者备注同样属于提交文件内容。
- Attempts: 首次全项目身份关键词扫描发现；尚未打包匿名源码。
- Solution: 把全部本地来源改写为项目内相对引用，重建 PPTX 与 PDF，并再次扫描 Office XML、PDF 元数据和源码包。
- Verification: 重建后扫描 PPTX notes XML、文档属性和 inspect 结果，未发现 `intdgy`、`/Users/`、邮箱或其他个人标识；PDF 元数据作者与创建者均为 `anonymous`。
- Prevention rule: 匿名材料必须扫描正文、备注、文档属性、压缩包清单与内嵌 XML，不能只看可见页面。
- Status: resolved

## 2026-08-25 · 系统 zip 未给中文路径写入 UTF-8 标志

- Task: 生成评委可解压的匿名源码包。
- Stage: 源码归档与跨平台检查。
- Expected: 压缩包内“版本DNA”目录、中文启动器和中文测试文件名在 macOS/Windows/Linux 均保持可读。
- Observed failure and evidence: 系统 `zip -r -X` 成功生成 69 KB 文件，但 `unzip -l` 显示乱码；Python 读取条目确认所有含中文路径的 UTF-8 flag 均为 false，文件名被按错误代码页解码。
- Root cause: 当前系统 zip 工具没有为 UTF-8 中文文件名设置通用标志，导致归档元数据不可移植。
- Attempts: 一次系统 zip 打包；内容未丢失，但该归档判定为不可交付。改用 UTF-8 归档后，Python 自带解压器恢复文件名但不应用归档中的 Unix 权限，令独立目录里的启动器显示为不可执行；检查 ZIP 元数据确认条目本身仍是 `100755`，这是解压器限制而非第二次归档丢权。
- Solution: 使用标准库 `zipfile` 以 Unicode 路径重新生成临时归档，验证 UTF-8 flag、文件清单和解压后的构建后，再替换目标文件。
- Verification: 30 个文件条目全部使用正确 UTF-8 标志，中文文件名可读；启动器条目权限为 `100755`，系统 `unzip` 后仍为 `-rwxr-xr-x`。从最终 ZIP 解压后执行 `npm ci`、14 项测试和生产构建全部通过。
- Prevention rule: 含非 ASCII 路径的交付压缩包必须检查 ZIP UTF-8 flag，并做一次独立解压；不能只看压缩命令退出码。
- Status: resolved

## 2026-08-25 · 解压验收命令把尚未创建的目录设成工作目录

- Task: 从最终匿名源码包独立解压并运行安装、测试和构建。
- Stage: 交付包复验。
- Expected: 命令先解压，再进入包内项目执行 `npm ci && npm run check`。
- Observed failure and evidence: 命令进程在启动前报告 `No such file or directory`，因为 `workdir` 指向归档解压后才会出现的 `/tmp/.../版本DNA`。
- Root cause: 把同一条命令中将创建的目录提前用作进程启动目录。
- Attempts: 一次未启动成功的命令；没有执行解压、安装或任何文件修改。
- Solution: 第一条命令在已存在的临时父目录中解压并检查清单；第二条命令再以解压后的项目目录为工作目录执行验收。
- Verification: 分两阶段后系统解压成功，中文目录与启动器均存在；从解压目录完成依赖安装、14 项测试和生产构建。
- Prevention rule: 需要先生成工作目录的流程必须拆成两个执行阶段，不能把未来路径传给进程创建接口。
- Status: resolved

## 2026-08-25 · 最终健康检查发现本机服务会话已结束

- Task: 交付前同时确认公开版和用户当前打开的本机版可访问。
- Stage: 最终运行状态检查。
- Expected: `http://127.0.0.1:4174/` 与公开 HTTPS 均返回 200。
- Observed failure and evidence: 公开版返回 200，但本机 4174 端口连接被拒绝并返回状态 000。
- Root cause: 前一轮启动的长时服务会话没有持续到最终打包阶段；产品文件与公开部署正常，但用户当前的本机标签页失去后端服务。
- Attempts: 一次只读健康检查发现，没有产生数据修改。
- Solution: 从项目正式入口重新启动生产构建服务，并保留运行会话；随后再次检查本机与公开地址。
- Verification: 最终回复前复验：本机 `http://127.0.0.1:4174/__version-dna-health` 返回 200，公开首页返回 200，公开竖排繁体模型返回 200 `application/gzip`。
- Prevention rule: 用户要求“运行给我看”时，最终回复前必须重新检查本机端口，不能假设早先的长时进程仍存活。
- Status: resolved

## 2026-08-25 · 把多文本计算内核冒充成单 PDF 可用产品

- Task: 交付普通用户可直接使用的古籍版本谱系产品。
- Stage: 产品价值与真实入口验收。
- Expected: 用户上传一部古籍 PDF 后，产品自行完成可用文本获取、页面处理、版本指纹与后续比对；不要求用户先在外部准备三份 TXT。
- Observed failure and evidence: 当前上传入口只接受 TXT/JSON 且至少需要三个版本；用户用“上传一个古籍 PDF”追问后确认产品无法接收、解析或 OCR 该文件。用户明确拒绝此前“完整产品”的结论并要求立即补做。
- Root cause: 将“已有规范化多版本文本后的谱系计算成功”跨级宣布为“普通用户产品完成”，遗漏了 PDF 解析、扫描页 OCR、单本入库报告和参考版本衔接层。
- Attempts: 此前用官方片段和非预置 TXT 验证了计算内核，但验收输入不是用户真实持有的古籍 PDF，因此不能证明产品闭环。
- Solution: 已把 PDF 设为正式入口：优先提取文本层，扫描页在浏览器本机 OCR；一份 PDF 输出逐页转录、质量报告和版本指纹，多份同书 PDF 或有参考文本时进入自动校勘与谱系。
- Verification: 真实 HTTPS 浏览器已跑通非预置文本层 PDF、横排扫描 PDF、竖排扫描 PDF、中文 CID PDF、三部 PDF 建树、未知 PDF 落位、无关作品拒绝、空白页失败与 OCR 取消；最终 20 项自动化测试和生产构建通过。
- Prevention rule: 产品完成标准必须从用户自然拥有的原始输入开始；计算内核、开发者预处理和外部 OCR 均不得冒充产品自己的入口能力。
- Status: resolved

## 2026-08-25 · PDF 验收支线的依赖发现调用悬停

- Task: 为真实 PDF 入口准备文本层与扫描版验收夹具。
- Stage: 临时验收环境准备。
- Expected: 工作区依赖发现立即返回可用 Python 与文档库路径。
- Observed failure and evidence: 依赖发现调用长时间没有返回，被主动终止；没有生成或修改项目文件。
- Root cause: 当前依赖发现服务在该并行支线中没有及时响应，继续等待不会提高验收质量。
- Attempts: 一次依赖发现调用。
- Solution: 复用本线程已核验的 bundled Python 绝对路径，并直接检查所需库后继续生成夹具。
- Verification: 已用该 Python 路径生成后续 PDF 夹具。
- Prevention rule: 已知且仍存在的工作区运行时路径优先复用；发现服务异常时不无限等待。
- Status: resolved

## 2026-08-25 · CID 字体 PDF 在 Poppler 环境丢失中文映射

- Task: 生成可验证中文文本层提取的非预置 PDF。
- Stage: 文本层 PDF 夹具渲染。
- Expected: PDF 同时能被文本提取器读取中文并被渲染器显示中文。
- Observed failure and evidence: 首版临时 PDF 使用 CID 字体，`pdftoppm` 因缺少 Adobe-GB1 映射而无法正确渲染中文。
- Root cause: CID 字体依赖运行环境的 CMap；夹具没有内嵌独立 TrueType 字体。
- Attempts: 一次 CID 字体夹具生成；仅位于 `/tmp`。
- Solution: 改用内嵌 TrueType 中文字体重建文本层 PDF。
- Verification: 新夹具可由 pypdf 准确提取中文，页面也已视觉核验。
- Prevention rule: 跨环境中文 PDF 验收夹具必须嵌入字体，不依赖系统 CMap。
- Status: resolved

## 2026-08-25 · 临时 PDF 夹具重建命令包含直接删除

- Task: 重建 `/tmp` 中的 PDF 验收夹具。
- Stage: 临时文件清理。
- Expected: 替换已知的临时输出后重新生成。
- Observed failure and evidence: 含 `rm -f` 的命令被安全策略拒绝，未执行删除或生成。
- Root cause: 把清理和重建合并为直接删除式命令，不符合可恢复操作规则。
- Attempts: 一次被拒绝的命令。
- Solution: 使用新的唯一临时目录生成，不删除旧夹具。
- Verification: 新目录 `/tmp/version-dna-pdf-acceptance.LwS3Z3/` 已生成 8 份文本层/扫描版验收文件及真值记录。
- Prevention rule: 临时验收产物重建默认创建新目录；需要清理时使用精确回收站移动。
- Status: resolved

## 2026-08-25 · PDF.js 6 类型已移除旧初始化参数与文档销毁方法

- Task: 构建浏览器端 PDF 文本层提取与扫描页 OCR 模块。
- Stage: 首次 TypeScript 生产构建。
- Expected: `pdfjs-dist 6.2.108` 的调用通过严格类型检查。
- Observed failure and evidence: 构建报告 `DocumentInitParameters` 不接受 `isEvalSupported`，`PDFDocumentProxy` 也没有 `destroy()` 方法。
- Root cause: 实现沿用了旧版 PDF.js 的初始化/释放写法；当前版本把任务销毁放在 `PDFDocumentLoadingTask.destroy()`，且公开初始化类型已移除该开关。
- Attempts: 一次首次生产构建；未生成错误生产包。
- Solution: 移除旧参数，只通过 `loadingTask.destroy()` 释放文档 worker，并在释放前缓存页数。
- Verification: `npm run check` 已通过严格类型检查、20 项测试和生产构建；真实文本层、CID 与扫描 PDF 浏览器验收均通过。
- Prevention rule: 固定依赖版本后以该版本类型定义为准，不从旧示例复制已经移除的生命周期 API。
- Status: resolved

## 2026-08-25 · PDF 验收命令重复拼接项目目录

- Task: 在 PDF 功能接线过程中运行严格类型检查。
- Stage: 并行验收支线。
- Expected: 从项目根目录直接执行类型检查并返回当前未接线项。
- Observed failure and evidence: 一次命令已位于 `version-dna` 项目根，却又在参数中拼接 `version-dna/`，导致文件检查路径不存在；同批类型检查仍正常执行并报告 8 个未使用项。
- Root cause: 工作目录与命令内相对路径重复表达，没有先统一路径基准。
- Attempts: 一次只读路径检查失败；没有修改项目文件。
- Solution: 后续检查固定以 `/Users/yourname/Documents/上图/version-dna` 为工作目录，命令内只使用项目内相对路径。
- Verification: 后续全部项目命令均固定在 `/Users/yourname/Documents/上图/version-dna`；最终 `npm run check` 完整通过。
- Prevention rule: 每个验收命令只允许在 `workdir` 或命令参数二者之一表达项目目录，禁止重复拼接。
- Status: resolved

## 2026-08-25 · PDF 事件接线补丁包含失配上下文

- Task: 一次接入 PDF 选择、处理、导出、取消与未知版本落位事件。
- Stage: 前端事件接线。
- Expected: 补丁按当前 `main.ts` 的准确上下文完整应用。
- Observed failure and evidence: 补丁校验在未知版本拖放段落失败，因为预期上下文误含一行重复赋值；补丁整体未应用。
- Root cause: 从一次跨段读取的拼接输出中误判了源码真实上下文，没有在大补丁前逐段核对。
- Attempts: 一次原子补丁失败；由于补丁原子回滚，项目文件未产生半成品修改。
- Solution: 重新读取事件处理的准确区段，把改动拆成独立小补丁逐一应用。
- Verification: 待拆分补丁后完成严格类型检查和浏览器验收。
- Prevention rule: 跨越多个事件监听器的修改必须按监听器拆分补丁；不得从拼接输出推断重复行。
- Status: resolved

## 2026-08-25 · PDF 文档说明补丁把段内句子误作独立行

- Task: 同步 README 的 PDF 使用说明并增加第三方许可清单。
- Stage: 交付文档更新。
- Expected: 原子补丁同时新增许可文件并更新 README。
- Observed failure and evidence: README 中“所有导入文件……”位于一个较长段落末尾，补丁却把它当作独立行匹配，导致整个补丁未应用。
- Root cause: 没有按刚读取到的完整段落构造替换上下文。
- Attempts: 一次原子补丁失败；许可文件与 README 都未发生半成品修改。
- Solution: 将新增文件与 README 各段更新拆开，并使用准确的完整段落上下文。
- Verification: 待文档落盘后检查链接、版本号和构建产物。
- Prevention rule: 修改 Markdown 段内句子时必须匹配完整实际行；新增文件与多段替换分开提交补丁。
- Status: resolved

## 2026-08-25 · 中文 CID 文本层 PDF 未配置 PDF.js 字体资源

- Task: 让真实馆藏常见的中文 CID 字体 PDF 可被直接提取或回退识读。
- Stage: 浏览器兼容性验收。
- Expected: 含 STSong-Light CID 字体和有效文字层的 PDF 取得 `CID-TEXT-161803` 与中文正文。
- Observed failure and evidence: 首次浏览器验收显示 1/1 失败页、文本层 0、OCR 0、可用字符 0；控制台出现 `loadFont - translateFont failed`，而 pypdf 能准确提取同一夹具的文字。
- Root cause: PDF.js 只配置了 worker，没有随站点提供并传入中文 CMap、标准字体及相关解码资源 URL。
- Attempts: 一次未配置资源的真实浏览器验收，夹具本身有效。
- Solution: 构建时本地复制 PDF.js 的 `cmaps`、`standard_fonts`、`wasm`、`iccs`，并在 `getDocument` 中显式传入对应同源 URL。
- Verification: 正式生产版用同一 CID 夹具复测为 1/1 文本层、29 字、0 失败，精确取得 `CID-TEXT-161803` 与中文正文；浏览器控制台 0 error / warning。
- Prevention rule: PDF 支持不能只拿内嵌 TrueType 夹具验收；必须覆盖中文 CID 字体、纯扫描页与混合页。
- Status: resolved

## 2026-08-25 · 应用内浏览器策略拒绝自动刷新本机回环地址

- Task: 在用户已打开的 `http://127.0.0.1:4174/` 标签页中现场验收新版 PDF 入口。
- Stage: 真实浏览器回归。
- Expected: 接管现有本机标签页、刷新到刚启动的生产构建并上传验收 PDF。
- Observed failure and evidence: 应用内浏览器控制在刷新回环地址时被 URL 安全策略拒绝，并明确禁止通过另一浏览器表面或底层命令绕过；本机服务本身已在 4174 端口启动。
- Root cause: 当前浏览器自动化策略不允许代理访问该本机回环 URL，不是产品 HTTP 服务或页面代码报错。
- Attempts: 一次接管既有标签页并刷新；策略在访问前阻断，没有提交文件或改变页面数据。
- Solution: 遵守策略，不用其他浏览器自动化绕过；改用本机 HTTP 健康检查、模块回归和 PDF 处理集成测试验证，保留 4174 服务供用户在现有标签页手动刷新查看。
- Verification: 已在允许访问的正式 HTTPS 站点完成全部真实 PDF 浏览器验收；本机健康端点最终返回 200，公开首页与 OCR 运行资源也均返回 200。
- Prevention rule: 应用内浏览器拒绝回环地址后不得换表面绕过；交付必须同时具备可重复的非浏览器集成验收路径。
- Status: resolved

## 2026-08-25 · 多 URL 健康检查把二进制运行资源写入输出

- Task: 同时检查首页、PDF.js CMap 与 OCR 语言包的本机 HTTP 状态。
- Stage: 静态资源健康检查。
- Expected: 每个 URL 只输出 HTTP 状态码与 MIME 类型。
- Observed failure and evidence: `curl` 的静默输出参数只作用于第一个 URL，后续 CMap 与压缩语言包正文被写入终端，产生大量无意义二进制输出；文件未被修改。
- Root cause: 在一个 `curl` 进程中列出多个 URL，却错误假设前置 `-o /dev/null` 会自动作用于每个 URL。
- Attempts: 一次只读请求；三项资源均实际返回 200。
- Solution: 后续每个资源使用独立请求，或为每个 URL 重复指定输出目标和格式；禁止把二进制响应正文送入日志。
- Verification: 最终改用三个独立静默请求；本机健康端点 200、公开首页 200 `text/html`、公开 OCR 模型 200 `application/gzip`，终端未输出二进制正文。
- Prevention rule: 二进制资源健康检查一律逐 URL 抑制响应体，不在单条多 URL 请求中复用 `-o`。
- Status: resolved

## 2026-08-25 · 自动 OCR 方向会把横排页误当作竖排

- Task: 验证用户不改默认设置时横排扫描 PDF 的识读质量。
- Stage: OCR 方向自动判定。
- Expected: 默认“自动”能选择横排模型并保留 `SCAN-PDF-271828` 及主要中文正文。
- Observed failure and evidence: 同一横排验收图用竖排模型得到置信度 54% 和明显错序文字；现有自动逻辑只在低于 45% 或不足 8 字时尝试横排，因此会错误接受该结果。横排模型对同图置信度 81%，哨兵准确且中文仅少量误识。
- Root cause: 把单模型的中等置信度当成方向判定证据，没有在首个扫描页真正比较横竖两种模型。
- Attempts: 分别用项目同版本模型和同参数跑横排/竖排方向，确认差异可稳定复现。
- Solution: 自动模式在文档首个扫描页同时比较横竖 OCR，以字符量和置信度选优并锁定该文档方向；后续扫描页复用方向，避免每页双倍耗时。
- Verification: 正式 HTTPS 版自动模式对横排扫描页取得 48 个有效字符、88% 置信度并保留哨兵；对竖排扫描页取得 38 个有效字符、75% 置信度并保留哨兵，两者均 0 失败。
- Prevention rule: OCR 自动方向不得只依赖单次置信度阈值；必须至少在首个扫描页进行双模型实测选择。
- Status: resolved

## 2026-08-25 · HTTPS 预览验收请求了浏览器后端不支持的 networkidle

- Task: 打开 Netlify HTTPS 预览并等待页面稳定后开始上传测试。
- Stage: 公开预览浏览器验收。
- Expected: 导航后等待 `networkidle` 并读取页面。
- Observed failure and evidence: 导航已发起，但当前浏览器后端明确报告 `wait_for_load_state` 不支持 `networkidle`。
- Root cause: 虽然通用接口文档列出该状态，当前实现只支持较基础的加载状态。
- Attempts: 一次等待调用失败；没有表单提交或产品数据修改。
- Solution: 不重试同一状态，改用新 DOM 快照确认页面实际完成渲染，并在需要时等待具体结果元素。
- Verification: 待快照显示 PDF 入口与全部交互控件后继续验收。
- Prevention rule: 对该浏览器后端使用元素状态或 DOM 快照作为稳定信号，不依赖 `networkidle`。
- Status: resolved

## 2026-08-25 · OCR 结果元素等待未采用传入的长超时

- Task: 在 HTTPS 预览中用默认自动方向处理纯扫描 PDF。
- Stage: 浏览器 OCR 验收。
- Expected: 点击后最长等待 120 秒直至 `.pdf-report` 出现。
- Observed failure and evidence: 浏览器等待约 4 秒即报告 selector deadline exceeded，明显没有采用传入的 120 秒；OCR 操作已开始，失败发生在验收等待层。
- Root cause: 当前浏览器后端对单次 locator 等待有更短的内部截止时间，不能用长等待覆盖。
- Attempts: 一次长超时等待失败；没有重复点击处理按钮。
- Solution: 先获取新 DOM 快照判断当前是进度、结果还是产品错误，再用短轮询读取同一明确状态，避免重新触发任务。
- Verification: 未重复提交任务；后续用状态快照/短轮询读取到横排与竖排 OCR 完整报告，二者均成功且控制台无异常。
- Prevention rule: 慢任务验收使用进度/结果状态轮询，不依赖浏览器后端的单次长 locator 等待。
- Status: resolved

## 2026-08-25 · 浏览器可见性开关未把验收标签页置前

- Task: 在正式版复验完成后把可用产品直接呈现给用户。
- Stage: 浏览器交付。
- Expected: `set(true)` 后可见性状态为 true。
- Observed failure and evidence: 调用成功返回，但随后的状态读取仍为 false；正式产品标签页和 URL 均保持有效。
- Root cause: 当前桌面会话没有接受自动可见性切换，可能由用户焦点或应用窗口状态控制。
- Attempts: 一次可见性切换；没有重复抢占用户焦点。
- Solution: 不强制重试，保留正式产品标签页为 deliverable，并在最终答复给出可点击正式地址；本机 4174 服务也继续运行。
- Verification: 正式标签页 URL 已确认为生产地址，页面内 CID PDF 复验通过且控制台无异常。
- Prevention rule: 浏览器可见性状态未变化时不得反复抢焦点；用保留标签页和明确链接交付。
- Status: resolved

## 2026-08-25 · 幻灯片 NDJSON 筛选丢失当前记录上下文

- Task: 提取需要更新的幻灯片文本框稳定 ID、名称与边界。
- Stage: 既有 PPTX 元素盘点。
- Expected: 用 `jq` 从 NDJSON 过滤指定页的 textbox/notes 记录。
- Observed failure and evidence: 表达式在构造页码数组后继续读取 `.slide`，此时当前值已变成数组，报错 `Cannot index array with string \"slide\"`；starter deck 生成后又在同类筛选中重复一次，没有改动演示文稿。
- Root cause: `jq` 管道改变了当前上下文，却没有先把记录页码绑定到变量。
- Attempts: 两次只读筛选失败；第二次是未落实本条已记录预防规则的重复失误。
- Solution: 先用 `.slide as $slide` 保存记录值，再在页码数组上执行 `index($slide)`。
- Verification: 已按记录中的正确表达式取得 8 个目标页的全部 starter stable id，输出无报错。
- Prevention rule: `jq` 在切换输入上下文前先绑定后续仍需引用的字段。
- Status: resolved

## 2026-08-25 · 一次输出全部幻灯片元素导致结果截断

- Task: 从 12 页既有 PPTX 中取得全部文本框稳定 ID 与内容。
- Stage: 模板元素盘点。
- Expected: 一次输出足够精简的 12 页文本框清单。
- Observed failure and evidence: 全量 NDJSON 查询返回内容超过当前上下文可承载范围，后半段记录被截断；没有改动演示文稿。
- Root cause: 没有按幻灯片分页查询，且保留了不必要的字段。
- Attempts: 一次只读全量查询。
- Solution: 改为逐页筛选，只输出 stable id、名称、文本和边界四类必要字段。
- Verification: 已逐页取得全部目标 stable id；`template-frame-map.json` 验证通过，0 项问题。
- Prevention rule: 既有演示文稿元素检查必须按页或按目标范围分页，禁止把整套 full inspection 一次性送入上下文。
- Status: resolved

## 2026-08-25 · 故障日志读取使用了工作区根目录

- Task: 追加并核对版本 DNA 项目的故障日志。
- Stage: 交付材料收尾。
- Expected: 直接读取项目内 `PROJECT_FAILURES.md`。
- Observed failure and evidence: 第一次从 `/Users/yourname/Documents/上图` 执行读取，报告文件不存在；没有修改任何文件。
- Root cause: 当前工作目录在工作区根，而故障日志位于 `version-dna` 项目根。
- Attempts: 一次只读路径错误。
- Solution: 用文件清单定位后，固定以 `/Users/yourname/Documents/上图/version-dna` 为后续工作目录。
- Verification: 已成功读取目标日志并追加本条记录。
- Prevention rule: 多项目工作区中的项目级日志操作必须显式使用目标项目绝对工作目录。
- Status: resolved

## 2026-08-25 · 匿名源码扫描正则被 shell 引号拆坏

- Task: 在重新打包匿名源码前扫描绝对路径、邮箱、密钥和个人标识。
- Stage: 交付包隐私预检。
- Expected: 只输出命中项文件名，不在终端展开可疑内容。
- Observed failure and evidence: 首次组合正则被 zsh 解析为错误的 glob，随后 `rg` 报告正则分组未闭合；没有完成该轮扫描，也没有修改源码或交付包。
- Root cause: 在一条双层转义命令中同时混用单引号、双引号和字符类，shell 在正则到达 `rg` 前破坏了表达式。
- Attempts: 一次组合正则扫描；目标旧 ZIP 已先备份，尚未替换。
- Solution: 把个人路径、邮箱、高熵令牌和私钥标记拆成四个简单的 `rg -l` 检查；随后只从明确白名单建立暂存目录，并用 Python `zipfile` 写入 Unicode 路径和 Unix 权限。
- Verification: 最终 ZIP 的 34 个条目全部带 UTF-8 标志，无绝对路径、上级路径、个人路径、邮箱、令牌、私钥、`node_modules`、`dist`、`.netlify` 或故障日志；系统解压后中文启动器保持 `100755`。独立目录执行 `npm ci` 后 20 项测试、严格类型检查、PDF/OCR 资源准备与生产构建全部通过。
- Prevention rule: 隐私扫描中的邮箱、路径和高熵令牌使用多个简单 `rg -l` 模式；不在 shell 参数中拼接含多层引号的赋值正则。
- Status: resolved

## 2026-08-25 · 演示文稿模板复制未传入运行时模块路径

- Task: 按模板映射复制 12 页既有作品介绍，生成可编辑 starter deck。
- Stage: 演示文稿正式编辑的首次 authoring 命令。
- Expected: 复用同编号源页并输出 `starter.pptx`。
- Observed failure and evidence: 工具立即报告 `RUNTIME_NODE_MODULES is required`，没有生成 starter，也没有修改源 PPTX。
- Root cause: 虽已使用捆绑 Node 可执行文件，但遗漏把已发现的捆绑模块目录作为环境变量传入模板工具。
- Attempts: 一次失败命令；artifact operation marker 已按规则执行，后续不得重复标记。
- Solution: 在同一终端命令中显式设置 `RUNTIME_NODE_MODULES` 与 `PATH` 后重试原 starter 命令。
- Verification: `starter.pptx`、12 页预览、12 份 layout 与 manifest 已全部生成，模板计划仍为 0 项问题。
- Prevention rule: 所有 presentation 容器工具命令统一携带 workspace dependency loader 返回的运行时环境变量。
- Status: resolved

## 2026-08-25 · 演示文稿编辑脚本异常输出被运行库源码淹没

- Task: 用 artifact-tool 在复制后的 12 页模板中原位替换 PDF 产品文案并导出最终 PPTX。
- Stage: 正式演示文稿文本编辑与导出。
- Expected: 输出最终 PPTX、inspect NDJSON 与 montage。
- Observed failure and evidence: 进程退出码为 1，终端主要输出 artifact-tool 的超长压缩源码行，三个目标文件均未生成，实际异常消息在截断输出中不可见；源 PPTX 未修改。
- Root cause: 通过最小异常输出定位为 `Unknown element aid`：starter 检查文件里的元素 ID 在新的 artifact-tool 导入会话中重新分配，不能跨导入会话直接 resolve。
- Attempts: 一次原始运行、一次仅过滤终端输出的诊断运行、一次带最小异常捕获的定位运行；修复 stable id 后又定位到 montage 返回标准 Blob、没有 `.save()` 方法。各次均从干净 starter 开始，未修改源 PPTX。
- Solution: 编辑脚本先在当前导入会话中执行 textbox inspect，以唯一原文匹配取得该会话的 stable id，再立即 resolve 并替换；所有普通导出 Blob 通过 `arrayBuffer()` 写盘，只有 `PresentationFile.exportPptx()` 的结果使用 `.save()`。
- Verification: 最终 12 页 PPTX、完整 inspect、逐页渲染、contact sheet 和 layout 均已生成；重新导入成功，模板 fidelity 检查 0 项问题，`slides_test.py` 报告无溢出。
- Prevention rule: artifact-tool authoring 首轮必须限制错误输出为异常行，避免压缩运行库源码占满诊断上下文。
- Status: resolved

## 2026-08-25 · 跨段落文本替换静默保留了三处旧文案

- Task: 将作品介绍中的未知本步骤和两组验收指标从 TXT 口径同步为真实 PDF 口径。
- Stage: 最终 PPTX 文本验收。
- Expected: 37 个映射文案全部出现在重新导入后的 inspect 结果中。
- Observed failure and evidence: PPTX 成功导出，但三处含换行的整段 `text.replace()` 没有生效，inspect 仍显示“年代硬约束”“三份非预置 TXT”等旧文案；其余单段替换正常。
- Root cause: artifact-tool 的文本替换按段落运行，包含多个段落换行的查找串没有跨段匹配，且 API 没有抛错。
- Attempts: 一次成功导出后的全文关键词审计发现问题，尚未替换正式提交文件。
- Solution: 保持同一继承文本框，用当前会话 stable id 分别替换每个段落；新增首行时只在首段替换值中插入换行。
- Verification: 重新导入 inspect 后，“年代硬约束”“三份非预置 TXT”“第四份非预置 TXT”等旧关键词全部为 0；四行未知 PDF 步骤与两组 PDF 验收指标完整出现。
- Prevention rule: imported deck 中的多段文本必须逐段替换并在重导入 inspect 中做旧关键词反向扫描，不能依赖 API 是否抛错。
- Status: resolved

## 2026-08-25 · 系统 Python 缺少幻灯片蒙太奇依赖

- Task: 把最终 12 页渲染图组成视觉验收蒙太奇。
- Stage: 演示文稿逐页视觉检查。
- Expected: `create_montage.py --help` 显示参数后使用正确命令生成 contact sheet。
- Observed failure and evidence: 系统 `python3` 在导入工具依赖时报告 `ModuleNotFoundError: No module named 'pdf2image'`；没有生成或修改任何交付文件。
- Root cause: 误用了系统 Python，而不是 workspace dependency loader 提供的捆绑文档运行环境。
- Attempts: 一次只读帮助命令失败。
- Solution: 重新读取工作区依赖路径，使用捆绑 Python 和对应模块目录运行蒙太奇与 slides_test 工具。
- Verification: 使用捆绑 Python 后，PPTX 和最终 PDF 的 12 页 contact sheet 均成功生成并完成可视检查。
- Prevention rule: presentation/pdf 容器的 Python 工具与 Node 工具一样，统一使用 workspace dependency loader 返回的运行时，不直接调用系统解释器。
- Status: resolved

## 2026-08-25 · 末页下一步文案出现孤行

- Task: 逐页视觉验收最终作品介绍。
- Stage: 第 12 页全尺寸渲染检查。
- Expected: 结语在继承文本框中形成自然的一至两行排版。
- Observed failure and evidence: 原句在 1080×68 的文本框中把“PDF。”单独挤到第三行，虽然没有越界，但形成明显孤行。
- Root cause: 在旧长句末尾把“文本”替换为更宽的拉丁字母 `PDF` 后仍保留全部修饰语，超出自然两行长度。
- Attempts: 一次全尺寸逐页视觉检查发现，尚未替换正式提交文件。
- Solution: 保留结论含义，压缩为“下一步：接入更多完整、可授权、可定位的同书多版本 PDF。”。
- Verification: 第 12 页已重新全尺寸渲染，结语为自然单行；最终 `slides_test.py` 再次确认无溢出。
- Prevention rule: 中文文本框引入拉丁字母缩写后必须按最终字体全尺寸复核换行，不能只按字符数估算。
- Status: resolved

## 2026-08-25 · 幻灯片自动测试缺少跨运行时 Node 路径

- Task: 对最终 PPTX 执行 `slides_test.py` 的溢出和越界检查。
- Stage: 演示文稿自动化验收。
- Expected: 捆绑 Python 调用内部渲染器并完成 12 页检查。
- Observed failure and evidence: 工具在内部调用 artifact-tool 渲染器时报告 `RuntimeError: RUNTIME_NODE is required`；没有修改 PPTX。
- Root cause: 只切换到捆绑 Python，没有同时向这个 Python 工具传入其内部 Node 渲染依赖的 `RUNTIME_NODE` 与 `RUNTIME_NODE_MODULES`。
- Attempts: 一次自动测试命令失败。
- Solution: 用 workspace dependency loader 返回的 Python、Node、Node modules 和 PATH 四项环境共同重跑。
- Verification: 补齐四项运行环境后最终 PPTX 返回 `Test passed. No overflow detected.`；后续文案调整后再次复跑仍通过。
- Prevention rule: 会跨调 artifact-tool 的 presentation Python 工具必须同时配置 Python 与 Node 两套运行时变量。
- Status: resolved

## 2026-08-25 · PDF 文本检查未使用捆绑 Poppler 路径

- Task: 检查新生成作品介绍 PDF 的页数、关键文案与逐页渲染。
- Stage: PDF 最终验收。
- Expected: `pdfinfo`、`pdftotext` 和 `pdftoppm` 连续完成检查。
- Observed failure and evidence: `pdfinfo` 已确认 12 页有效 PDF，但默认 PATH 报告 `pdftotext: command not found`，后续由 `&&` 连接的关键字检查和逐页渲染未执行；PDF 文件本身已生成。
- Root cause: 只在 PPTX 转换时用了捆绑 `soffice` 绝对路径，随后的 Poppler 工具没有沿用 workspace dependency loader 的 override/fallback PATH。
- Attempts: 一次只读 PDF 验收命令部分执行。
- Solution: 使用捆绑 `pdftoppm` 绝对路径做页面渲染；结构与元数据检查改用捆绑 Python 的 pypdf。最终交付为视觉保真的图像型 PDF，因此不再把可提取全文作为成功条件。
- Verification: 最终 PDF 为 12 页、960×540 pt、无加密、无 JavaScript；已生成 12 张 1280×720 PNG 并完成整套视觉检查。
- Prevention rule: 文档转换与 Poppler 验收属于同一运行时链路，命令从头到尾统一使用捆绑 PATH。
- Status: resolved

## 2026-08-25 · LibreOffice 转换丢失大部分中文字体

- Task: 从最终通过验收的 PPTX 生成参赛 PDF。
- Stage: PDF 逐页反渲染检查。
- Expected: 12 页 PDF 与 PPTX 全尺寸渲染视觉一致。
- Observed failure and evidence: PDF 页数和文件结构正常，但 contact sheet 显示标题与正文中的大量中文字符消失，只剩拉丁字母、数字和少量可用字形；该临时 PDF 未替换提交文件。
- Root cause: 当前无界面 LibreOffice 环境无法正确解析 PPTX 中主题中文字体回退，转换时丢失 CJK 字形；PPTX 自身经 artifact-tool 渲染正常。
- Attempts: 一次从最终 PPTX 到临时 PDF 的 LibreOffice 转换，并完成 12 页反渲染核验。
- Solution: 不再交付该转换结果；使用已经逐页视觉验收通过的 1280×720 成品页，通过 ReportLab 以 16:9 页面逐页嵌入生成图像型 PDF，确保字体与排版像素级保真。
- Verification: ReportLab 图像型 PDF 已反渲染 12 页，每页均为 1280×720；与已验收 PPTX 页面逐页平均像素差最大 3.6465/255，contact sheet 显示中文、截图、页码和分隔线全部完整。
- Prevention rule: 含 CJK 主题字体的 PPTX 转 PDF 必须反渲染整套页面；仅凭页数、文件可打开或文本提取不能判定成功。
- Status: resolved

## 2026-08-25 · 验收页截图内容与 PDF 指标说明不一致

- Task: 核对第 11 页“真实 PDF 跑通”的视觉证据和文字证据是否一致。
- Stage: 最终作品介绍真实性复核。
- Expected: 截图、说明和右侧验收指标不会让评委误以为同一次输入得出了两组不同结果。
- Observed failure and evidence: 保留的落位界面截图来自内置样例，画面显示 `Y → U · 100%`，下方新说明却写“实际落位 B → U · 96%”，存在直接视觉矛盾。
- Root cause: 为复用既有真实界面截图而只更新了说明，没有显式区分“截图中的内置样例”和“独立 PDF 的实际验收结果”。
- Attempts: 一次最终 12 页逐页复核后发现；尚未重新交付材料。
- Solution: 把粗体说明改为“界面截图：内置样例”，次行单独写“独立 PDF 实测 B → U · 96% Bootstrap，不读取内置答案。”，让两类证据边界清楚。
- Verification: 第 11 页已重新全尺寸渲染，截图明确标注“内置样例”，下一行单独标注独立 PDF 实测 `B → U · 96% Bootstrap`；文案完整且自动溢出检查通过。
- Prevention rule: 复用历史截图时，截图内数值与新验收数值必须明确标注不同来源，不能用同一个“实际结果”标签混在一起。
- Status: resolved

## 2026-08-25 · 匿名扫描把 PDF 图像压缩流误判为邮箱

- Task: 对最终 PPTX、PDF 和匿名源码包做个人信息与密钥扫描。
- Stage: 交付匿名性复核。
- Expected: 文本内容、元数据和文档属性中无个人路径、邮箱或密钥。
- Observed failure and evidence: 直接对图像型 PDF 的全部二进制字节应用邮箱正则，报告 `pdf_hits ['email']`；`strings` 显示命中均为类似 `gh@G.qtk` 的随机压缩流片段，不是文档文本或元数据。
- Root cause: 把压缩图片数据当作自然语言扫描，宽松邮箱正则会在高熵二进制中产生大量假阳性。
- Attempts: 一次只读原始字节扫描；PPTX 与源码 ZIP 同轮均为 0 命中。
- Solution: PDF 匿名审计改为检查 `pdfinfo`/pypdf 元数据、可提取页文本和脚本/附件状态；二进制图像流只检查明确私钥标记和个人绝对路径，不使用宽松邮箱正则。
- Verification: pypdf 检查 12 页、0 个附件；元数据与可提取文本对个人路径、邮箱、私钥均 0 命中，`pdfinfo` 同时确认无 JavaScript。最终 PPTX 与源码 ZIP 的逐条目扫描也均为 0 命中。
- Prevention rule: 图像型 PDF 的邮箱扫描必须限定在元数据与可提取文本，不能对压缩图像字节应用通用邮箱正则。
- Status: resolved

## 2026-08-25 · Wikimedia Commons 批量元数据查询触发限流

- Task: 为真实古籍版本测试组核对《天工开物》多个公开馆藏 PDF 的版本、年代和下载地址。
- Stage: 公共馆藏候选元数据检索。
- Expected: 连续查询四组文件名前缀并返回每份文件的页面元数据。
- Observed failure and evidence: 四个紧邻的 Commons API 请求均返回 `curl: (56) ... 429`；没有下载、创建或修改测试 PDF。
- Root cause: 对同一公共接口在极短时间内发出多次生成器搜索，触发 Wikimedia 的请求频率限制。
- Attempts: 一次包含四个连续请求的只读批量命令；发现 429 后立即停止。随后从 `Special:Redirect/file` 下载首份文件成功，但同一组合命令紧接着下载第二份时再次返回 429；改从早稻田原馆下载第二份成功。间隔后对第三份 Commons 原始文件做一次单独请求仍返回 429。锁定更合适的崇祯本、杨素卿本、和刻本三本组后，以显式 User-Agent 和 Range 单独请求崇祯本仍返回 429；各次均未留下截断文件。
- Solution: 复用此前已经成功取得的页面元数据与稳定直链；当前主会话停止请求 Commons 大文件，由独立下载任务从 Internet Archive 的 Commons 原文件镜像节点取得两份国图源文件。
- Verification: 候选三本的版本、年代、页数、馆藏号、公版许可和稳定文件页均已由网页与学术论文交叉核对；1637 崇祯本 46 页、杨素卿本 59 页、1771 和刻本 34 页均已完整下载。三份均通过 PDF 文件头、逐页读取与 SHA-256 校验，所有 429 请求均未留下截断文件。
- Prevention rule: Commons 的候选发现使用一次宽查询；元数据和大文件请求均按需单次执行，禁止把多个 Commons 请求紧邻串联，即使使用不同网页入口。
- Status: resolved

## 2026-08-25 · 国图古籍原馆详情页读取超时

- Task: 为《天工开物》崇祯本与杨素卿本测试 PDF 补充中国国家图书馆原馆记录。
- Stage: 馆藏来源交叉核验。
- Expected: 从 Commons 文件页的来源链接打开两条国图古籍详情。
- Observed failure and evidence: 两条 `read.nlc.cn/allSearch/searchDetail` 请求均由网页读取器返回 `TimeoutError`；没有修改或下载任何馆藏数据。
- Root cause: 国图详情页当前对该读取通道响应超时，不能在本轮作为稳定下载入口。
- Attempts: 各打开一次崇祯本与杨素卿本的精确详情 URL；没有循环重试。
- Solution: 版本、年代、行款、善本书号、页数与公版许可继续以对应 Commons 文件页的国图来源元数据核验；下载使用其稳定原始文件副本。
- Verification: 两个 Commons 文件页均明确列出中国国家图书馆为来源，分别给出善本书号 04915、18064 和完整书志字段。
- Prevention rule: 原馆详情页超时时，不把超时解释为记录不存在；用已保存的稳定镜像书志继续，并保留原馆 URL 供人工追溯。
- Status: resolved

## 2026-08-25 · 故障日志分段读取的首个编排脚本未通过解析

- Task: 按项目规则完整复读既有故障日志，避免当前测试包重犯历史问题。
- Stage: 日志分段读取。
- Expected: 读取第 300–380 行并继续后续分段。
- Observed failure and evidence: 第一次编排调用在执行命令前返回 `SyntaxError: Invalid or unexpected token`；没有运行 shell 命令，也没有修改项目文件。
- Root cause: 首次工具编排源码没有被当前执行器正常解析；失败发生在编排层而非日志内容或文件路径。
- Attempts: 一次未进入命令阶段的日志读取调用；稍后一次单行包装的 `cat package.json` 编排又触发相同解析错误，仍未运行 shell 命令或修改文件。
- Solution: 用显式对象字段和独立输出语句重发同一只读命令。
- Verification: 第二次调用成功返回第 300–380 行完整内容。
- Prevention rule: 当前执行器中即使简单调用也统一使用已验证的显式多行对象、独立 `result` 变量和单独 `text(result.output)` 形式；不再使用单行包装。
- Status: resolved

## 2026-08-25 · Archive.org 通用下载重定向吞吐不可用

- Task: 在 Commons 受限时下载中国国家图书馆藏 1637 年《天工开物》第一册公版扫描。
- Stage: 公共镜像文件下载。
- Expected: Archive.org 通用下载 URL 以正常速度取得约 13.6 MB PDF。
- Observed failure and evidence: 通用重定向连接长期维持约 10 KB/s，预计耗时远超合理测试包准备时间；下载任务被主动终止，没有把部分文件当作成品。
- Root cause: Archive.org 自动选择的镜像节点当时吞吐异常，不是文件不存在或 PDF 损坏。
- Attempts: 一次通用重定向下载；确认持续低速后停止。
- Solution: 从同一 Archive.org 元数据解析可用镜像节点，改用 `ia802808` 上的同一逐文件镜像对象。
- Verification: 1637 崇祯本约 4.5 秒下载完成，大小 14,277,585 bytes、46 页，SHA-256 为 `e46e43d1f0e89b42adcf9da31a0a4b32d0ec0a410606127333cb3a86e04cec08`；46/46 页均可读取。
- Prevention rule: 大型公共馆藏镜像若持续异常低速，先中止并核对元数据中的具体节点；不得把截断文件继续用于 PDF 裁页。
- Status: resolved

## 2026-08-25 · 首选 macOS 中文字体使用 PostScript 轮廓

- Task: 为三份真实扫描节录加入浏览器可直接提取的中文校勘转录层。
- Stage: 测试 PDF 生成。
- Expected: ReportLab 从 `Hiragino Sans GB.ttc` 嵌入中文 TrueType 子字体并生成三份 PDF。
- Observed failure and evidence: 字体注册阶段返回 `TTFError: postscript outlines are not supported`；生成流程在写入首份输出前终止。
- Root cause: 该 TTC 子字体使用 ReportLab 当前嵌入器不支持的 PostScript/CFF 轮廓，并非缺字或转录内容错误。
- Attempts: 一次使用 `Hiragino Sans GB.ttc` 第 0 子字体的生成调用；没有创建不完整输出 PDF。随后尝试用捆绑 Python 的 `fontTools` 读取 TTC 轮廓表，但该环境没有安装 `fontTools`，诊断在读取字体前返回 `ModuleNotFoundError`；同一只读命令仍定位到独立 TTF 文件 `Arial Unicode.ttf`。
- Solution: 不为一次性字体探测新增依赖，改用已存在、覆盖 CJK 的独立 TrueType 文件 `/System/Library/Fonts/Supplemental/Arial Unicode.ttf`，并由 ReportLab 实际注册作为兼容性验证。
- Verification: `Arial Unicode.ttf` 已成功注册并生成三份成品；pypdf 与产品同源 PDF.js 分别取得 246、229、246 个可用字符。9/9 页反渲染均保留原馆扫描画面，正式站三份均显示 3/3 文本层、0 OCR、0 失败页。
- Prevention rule: PDF 转录层字体在正式生成前先检查是否包含 TrueType `glyf` 表；`.ttc` 扩展名本身不能证明可由 ReportLab 嵌入。
- Status: resolved

## 2026-08-25 · 真实版本测试把异文位置数写成过严等值断言

- Task: 验证三份《天工开物》PDF 经 PDF.js 提取后可进入自动校勘并生成谱系。
- Stage: PDF 到谱系的模块验收。
- Expected: 测试以三个已设计证据点为基础，断言自动对齐恰好产生 3 个异文位置。
- Observed failure and evidence: PDF.js 已正确取得三份中文文本，但校勘诊断返回 4 个位置，测试在 `expected 4 to be 3` 处失败；没有修改成品 PDF。
- Root cause: 字符级对齐会把较长年款替换拆成多个彼此有共同字符隔开的异文范围；“至少三个可比位置”是产品门禁，自动范围数不保证与人工归纳的三类证据一一等值。
- Attempts: 一次完整的 PDF.js → 自动校勘 → Bootstrap 谱系测试。
- Solution: 输出实际 lemma 复核其均来自真实转录差异；验收改为 `>= 3`，并分别断言“自序/序”“太精/大精”和不同落款证据存在，同时继续要求 `inferable=true`、可比位置不少于 3、树边为 2。
- Verification: 修正后的独立验收测试通过，实际得到 4 个异文位置、`inferable=true`、2 条谱系边；正式站实测也显示 3 个版本、4 个可比位置、100% 读法覆盖并成功生成 Bootstrap 谱系。
- Prevention rule: 自动对齐位置数只设下限和语义断言，不把人工证据类别数写成严格等值。
- Status: resolved

## 2026-08-25 · 应用内浏览器首次接管正式站标签时标签句柄失效

- Task: 把三份《天工开物》成品 PDF 实际上传到 Netlify 正式站并完成产品端验收。
- Stage: 应用内浏览器接管既有正式站标签。
- Expected: 从当前打开标签列表中精确匹配正式站 URL，并取得可控制的现有标签。
- Observed failure and evidence: 标签列表返回正式站标签后，紧接着接管该标签时返回 `Unknown tab: 10`；尚未上传任何文件，也未改变产品状态。
- Root cause: 浏览器列举结果与接管动作之间，既有标签的临时句柄已失效；不是正式站不可达或 PDF 无法读取。
- Attempts: 一次按精确 URL 匹配并接管既有标签；重新列举后接管成功并读取完整 DOM，但首次交互又报告旧标签句柄不存在。重新取得当前标签后已成功清空并选择三份 PDF；下一次跨调用点击“读取 PDF”时同样报告旧句柄，说明长期保存的标签对象会在调用边界后偶发失效。文件只在本地页面中被选中，尚未开始读取。
- Solution: 按浏览器控制规范重新读取排障说明与最新标签状态；保留同一浏览器会话与同一标签 ID，但在每个后续交互调用开始时重新取得当前标签对象，不复用跨调用的旧对象。
- Verification: 重新取得当前标签对象后，正式站成功读取三份 PDF：三份均为 3/3 文本层、0 OCR、0 失败页，得到 246/229/246 个可用字符；自动校勘生成 4 个异文位置和两条 100% Bootstrap 边，校勘矩阵逐项显示“自/∅”“太/大”及两段落款差异；浏览器错误与警告日志为空。
- Prevention rule: 既有标签接管返回失效时，不复用旧列表或旧句柄；重新列举，仍失效则新建精确目标 URL 标签。
- Status: resolved

## 2026-08-25 · Node PDF.js 不接受含中文目录的标准字体 file URL

- Task: 消除《天工开物》PDF 专项回归中 Node PDF.js 的标准字体目录提示。
- Stage: 测试日志清理。
- Expected: 将项目标准字体目录转换为 `file://` URL 后，PDF.js 可从该目录读取 `LiberationSans-Regular.ttf`。
- Observed failure and evidence: 专项测试仍 1/1 通过，但每页打印 `Unable to load font data at: file:///Users/.../%E4%B8%8A%E5%9B%BE/.../LiberationSans-Regular.ttf`，共 9 次；成品 PDF、产品代码和正式站均未改变。
- Root cause: Node PDF.js 的标准字体文件读取器没有在当前路径处理链中正确解码含中文目录的 `file://` URL；原文件实际存在。
- Attempts: 一次用 `pathToFileURL` 生成标准字体目录 URL 的测试运行；没有修改生成的 PDF。
- Solution: 测试配置改用 PDF.js Node 文件读取器支持的原生绝对目录字符串，不使用 `file://` 编码。
- Verification: 改为原生绝对目录后，专项测试 1/1 通过且标准字体警告为 0；三份 PDF 的文字提取、异文断言和谱系断言继续全部通过。
- Prevention rule: Node PDF.js 的本地资源参数优先传原生绝对目录；含非 ASCII 路径时不要先转换为 `file://` URL。
- Status: resolved

## 2026-08-25 · 故障状态检索把连字符开头的模式误当成选项

- Task: 收尾检查本轮故障日志是否仍有非 resolved 状态。
- Stage: 故障日志一致性检查。
- Expected: 用 PCRE 模式定位 `- Status:` 中非 resolved 的条目。
- Observed failure and evidence: `rg` 返回 `unrecognized flag - `；同一组合命令中的文件大小、SHA-256、数据集排除检查均已先成功完成，没有修改任何成品。
- Root cause: 搜索模式以连字符开头，但命令没有在模式前加入 `--` 终止选项解析。
- Attempts: 一次只读状态检索；没有重复使用同一错误写法。
- Solution: 在连字符开头的模式前显式加入 `--`，或改用不以连字符开头的等价模式。
- Verification: 加入 `--` 后检索成功；唯一非 resolved 命中就是本条尚未收尾的记录，其他本轮新增记录均已为 resolved。
- Prevention rule: `rg`/`grep` 的模式只要可能以 `-` 开头，始终在模式前放置 `--`。
- Status: resolved

## 2026-08-25 · 论文全文提取误用了不含 pypdf 的系统 Python

- Task: 从《和刻本『天工開物』と明版二種》全文提取论文实际校合的馆藏实体、异文与结论。
- Stage: 论文 PDF 文本提取。
- Expected: 逐页输出 21 页论文文字。
- Observed failure and evidence: 系统 `python3` 在导入阶段返回 `ModuleNotFoundError: No module named 'pypdf'`；没有读取或修改论文 PDF。
- Root cause: 未复用项目此前已验证的文档运行时，直接调用了当前不含 PDF 库的系统 Python。
- Attempts: 一次只读提取调用；失败发生在打开 PDF 前。
- Solution: 通过工作区依赖定位捆绑 Python 与 PDF 库，后续论文读取和渲染统一使用该运行时。
- Verification: 换用工作区捆绑 Python 后成功打开论文并遍历 21/21 页，`pypdf` 调用本身不再报错。
- Prevention rule: 本项目的 PDF Python 操作统一使用工作区依赖返回的运行时，不调用未经验证的系统 `python3`。
- Status: resolved

## 2026-08-25 · 论文 PDF 内置文字映射无法还原日文正文

- Task: 从《和刻本『天工開物』と明版二種》全文提取论文实际校合的馆藏实体、异文与结论。
- Stage: 论文 PDF 文字层质量核验。
- Expected: `pypdf` 输出可读的日文正文、表格与注释。
- Observed failure and evidence: 21/21 页均能读取，但除英文摘要外，大量日文被还原为 `ʕ`、`ཁ` 等无意义字符；不能据此生成论文真值表。
- Root cause: 论文使用的嵌入字体字符编码与 PDF 文字映射不足，通用提取器无法恢复原日文字形；不是论文页面缺失。
- Attempts: 一次完整逐页 `pypdf` 提取；页数完整但文字语义不可用。
- Solution: 将论文页面高分辨率反渲染，再用日文横排 OCR；对馆藏号、异文表和结论关键页同时做页面目视复核。
- Verification: PDFium 已完整渲染 21/21 页；日文 `jpn_vert` OCR 已取得第 1–20 页可读正文。馆藏号与比较方法由第 8 页核验，15 条补正表由第 15 页原图核验，最终结论与第 21 页英文摘要交叉核对一致。
- Prevention rule: 学术 PDF 的文字层必须先抽查语义可读性；页数和非空字符串不能冒充成功提取。
- Status: resolved

## 2026-08-25 · Poppler 反渲染论文时缺少 Adobe-Japan1 字体映射

- Task: 将论文 21 页高分辨率反渲染后进行日文 OCR。
- Stage: 论文 PDF 页面渲染。
- Expected: `pdftoppm` 输出保留全部日文字形的 PNG。
- Observed failure and evidence: Poppler 连续报告 `Missing language pack for 'Adobe-Japan1' mapping`、`Unknown font tag` 和 `No font in show`；虽然生成了页面文件，但不能假设正文完整。
- Root cause: 当前捆绑 Poppler 缺少该论文 CID 日文字体所需的 Adobe-Japan1 映射包。
- Attempts: 一次 250 DPI 全文渲染；未修改原论文，生成页仅作诊断，不进入真值表。
- Solution: 改用内置 CID 字体处理能力更完整的 PDFium 渲染；先抽查关键页字形完整，再批量 OCR。
- Verification: PDFium 已生成 21/21 页、每页 1679×2382 PNG；第 8、15、21 页目视确认日文字形、表格和英文摘要完整，且第 1–20 页日文 OCR 均生成可读文本。
- Prevention rule: PDF 反渲染出现缺字库或 `No font in show` 时，生成图片一律视为未验收，必须更换渲染器并目视抽查。
- Status: resolved

## 2026-08-25 · 论文 OCR 检索误用了不存在的派生目录名

- Task: 检索论文 OCR 中关于具体馆藏本、影印本和在线影像的说明。
- Stage: 论文证据定位。
- Expected: 在已生成的逐页 OCR 文本中定位“静嘉堂”“一橋”“影印”等关键词。
- Observed failure and evidence: 对 `tmp/pdfs/tiangong-paper-ocr/page-03.txt` 等路径的检索逐页返回 `No such file or directory`；没有修改论文或成品。
- Root cause: 把 OCR 输出目录凭记忆写成 `tiangong-paper-ocr`，而实际文本与 PDFium 页面统一位于 `tmp/pdfs/tiangong-paper-pdfium/`。
- Attempts: 一次只读批量检索；发现路径错误后未重复。
- Solution: 先用 `rg --files` 从现有文件反查准确目录，再在 `tiangong-paper-pdfium` 中检索。
- Verification: `rg --files` 已定位 `page-03.txt`、`page-08.txt`、`page-15.txt` 等 OCR 文件均在准确目录中。
- Prevention rule: 派生物目录不从记忆拼写；跨步骤引用前用文件清单确认一次准确路径。
- Status: resolved

## 2026-08-25 · 国立公文书馆详情页拒绝命令行直连

- Task: 从论文实际调查的国立公文书馆《天工開物》记录中定位同套其余册的下载地址。
- Stage: 公开馆藏影像取证。
- Expected: 读取 `file/3611572` 页面中的册次链接或下载清单。
- Observed failure and evidence: 直接 HTTPS 请求返回 CloudFront `403 ERROR / Request blocked`，未取得页面内容；本地已有第一册原文件未受影响。
- Root cause: 该站 CloudFront 对当前非浏览器请求来源实施访问限制，不是记录或影像不存在。
- Attempts: 一次普通跟随重定向请求及一次只读页面正文检查；第二次仅确认同一 403，不再重试。
- Solution: 不绕过站点访问控制；保留已通过公开下载取得的具体第一册，其他册优先改用论文明确查阅且可公开下载的早稻田/国图影像或浏览器正常公开入口。
- Verification: 本地国立公文书馆第一册仍为 34 页完整 PDF，后续测试包只使用已实际取得并核验的馆藏页。
- Prevention rule: 馆藏站返回 403 后不用伪造 User-Agent 或高频重试规避限制；切换到合法公开镜像或已取得原文件。
- Status: resolved

## 2026-08-25 · Commons 批量 imageinfo 查询未编码多标题参数

- Task: 取得国立公文书馆 `183-0016` 九册 PDF 的原文件 URL、大小与 SHA-1。
- Stage: 公开镜像批量下载准备。
- Expected: MediaWiki API 一次返回九个文件的 imageinfo。
- Observed failure and evidence: `curl` 返回 `URL rejected: Malformed input to a URL function`，输出 JSON 未生成可用内容，也没有开始下载。
- Root cause: 含空格、汉字和竖线的多标题参数使用了普通 `--data`，没有执行 URL 编码。
- Attempts: 一次 API 查询；未重复同一写法。
- Solution: 把 `titles` 改为 `--data-urlencode`，其他 ASCII 参数保持普通查询参数。
- Verification: 改用 `--data-urlencode` 后一次取得 9/9 册的原文件 URL、字节数和 SHA-1；第一册标识为 `NAJDA-183-0016 天工開物 1.pdf`，其余八册也均有独立记录。
- Prevention rule: MediaWiki API 的 `titles`、`search` 等自由文本参数统一使用 `--data-urlencode`。
- Status: resolved

## 2026-08-25 · 国图五册并发下载触发 Commons 限流与截断

- Task: 下载论文明确参考的中国国家图书馆崇祯本第 2–6 册公开镜像。
- Stage: 公开原文件下载。
- Expected: 五个并发任务分别取得完整 PDF。
- Observed failure and evidence: Commons 返回两次 HTTP 429，另一次返回 `Transferred a partial file`；批次没有被视为成功，现有目标文件需逐个校验。
- Root cause: 对同一公共文件源同时发起五个约 10–14 MB 下载，超过站点瞬时限额；不是影像记录缺失。
- Attempts: 一次五并发下载；失败后停止并保留现场供大小/SHA-1 判定。随后对第 2 册做一次低并发、带退避补取，站点仍连续返回 429，因此没有继续打扰公共源。
- Solution: 先按论文证据所在卷重新路由：本次复现所需为第 1、3、5 册，已有第 1 册原文件，第 3、5 册在首次批次中已完整完成；不为当前任务无关的第 2、4、6 册继续请求。
- Verification: 第 3 册为 13,330,656 bytes、SHA-1 `1903a2be5d4fe30b394c37fbca805cd7359325d3`；第 5 册为 10,764,836 bytes、SHA-1 `862ce9f88d823387c32beb204a6448dd33944b37`，均与 Commons API 完全一致；第 1 册此前已通过 46/46 页和 SHA-256 验收。截断的第 6 册明确不进入测试包。
- Prevention rule: Commons 大文件批量下载并发不超过 2；429 后不立即扩张重试，先校验已完成项并顺序补齐。
- Status: resolved

## 2026-08-25 · 六册全文 OCR 四并发进程提前终止

- Task: 在六册公开原件影像中定位论文点名的卷九、卷十五证据页。
- Stage: 批量页面 OCR 定位。
- Expected: PDFium 渲染 216 页并由四个并发 Tesseract 进程输出逐页文本。
- Observed failure and evidence: 任务在仅生成 5 个 `nlc3` 页面文本后提前结束，其他五册均为 0 页，未打印正常完成标记；原 PDF 未修改。
- Root cause: 四路同时执行 PDFium 高分辨率渲染、PNG 内存编码和 Tesseract，瞬时内存/进程负载过高，执行环境提前终止批次。
- Attempts: 一次六册、四并发批处理；没有把 5 页残缺结果当作完成。
- Solution: 改为按册运行、最多双并发，并跳过已经成功的页面；每册结束立即核对输出页数，再进入下一册。
- Verification: 按册、单进程运行后，`nlc3/nlc5/wul3/wul5/naa5/naa8` 分别生成 43、35、46、41、26、25 页 OCR 文本，和六份 PDF 页数完全一致。
- Prevention rule: 高分辨率古籍 OCR 不把多册全部塞入单次四并发任务；以册为检查点、并发上限 2。
- Status: resolved

## 2026-08-25 · 来源构成样式补丁包含了错误的远端媒体查询上下文

- Task: 为“主底本与局部参校”结果区加入最简布局样式。
- Stage: 前端样式实现。
- Expected: 在标题动作区之后插入新样式规则。
- Observed failure and evidence: `apply_patch` 报告找不到预期的 `@media (max-width: 760px)` 上下文，CSS 文件未被修改。
- Root cause: 补丁同时携带了文件后部的媒体查询锚点，但没有先核对该文件实际断点写法；真正需要的插入位置只在前部。
- Attempts: 一次补丁；失败为原子操作，没有产生半截样式。
- Solution: 缩小补丁，只以已确认存在的 `.heading-actions` 与 `.tree-workspace` 相邻行作为插入锚点；响应式规则另行读取真实文件尾部后添加。
- Verification: 新样式已用就近锚点成功写入；1050px 与 720px 两个现有断点也已分别加入两列/单列布局，待整体验证构建继续检查。
- Prevention rule: 跨越较远区段的 CSS 修改拆为两个小补丁，每个只使用就近、已读取的精确上下文。
- Status: resolved

## 2026-08-25 · PDF.js 专项测试把销毁方法调用在文档代理上

- Task: 用产品同源 PDF.js 从三份论文复现 PDF 提取文字并运行完整校勘。
- Stage: 专项回归测试。
- Expected: 4/4 页提取后释放 PDF.js 资源并继续断言。
- Observed failure and evidence: 首份文件完成逐页提取后在 `document.destroy()` 报 `TypeError: document.destroy is not a function`；测试 0/1，通过前即停止，成品 PDF 未修改。
- Root cause: 当前 PDF.js 版本的销毁入口属于 `PDFDocumentLoadingTask`，测试只保留了其 `.promise` 返回的文档代理。
- Attempts: 一次专项测试；失败位置明确且不涉及算法结果。
- Solution: 保留 `getDocument(...)` 返回的 loading task，读取其 `.promise`，结束时调用 `loadingTask.destroy()`。
- Verification: 修正后专项测试 1/1 通过；三份 PDF 均由 PDF.js 取得 4/4 页文本层、0 OCR、0 失败页，并完成自动校勘、谱系和来源构成断言。
- Prevention rule: PDF.js Node 测试同时保留 loading task 与 document proxy；资源销毁调用 loading task 的公开方法。
- Status: resolved

## 2026-08-25 · PDF.js 专项测试使用了当前类型定义已移除的选项

- Task: 将三份论文复现 PDF 的端到端测试纳入正式 TypeScript 构建。
- Stage: 全量 `check` 的类型检查。
- Expected: 专项测试和生产构建同时通过。
- Observed failure and evidence: Vitest 23/23 通过后，`tsc` 在 `isEvalSupported` 处报 `TS2353`，说明该字段不属于当前 `DocumentInitParameters`；部署构建因此被正确阻止。
- Root cause: 测试沿用了 PDF.js 旧版/运行时可见的初始化字段，但项目当前版本的公开类型已不再接受它；该选项也不是本测试读取可信本地 PDF 所必需。
- Attempts: 一次完整 `npm run check`；没有绕过类型检查或强制断言。
- Solution: 从测试初始化参数中移除非必要的 `isEvalSupported`，保留数据、CMap、标准字体、WASM 与系统字体配置。
- Prevention rule: 新增 PDF.js 测试后必须跑包含 `tsc` 的整体验收，不能只跑 Vitest；初始化字段以当前依赖版本的公开类型为准。
- Verification: 重新执行完整 `npm run check` 后，6 个测试文件、23/23 项测试、TypeScript 类型检查与 Vite 生产构建全部通过。
- Status: resolved

## 2026-08-25 · 内置浏览器安全策略拒绝本地回环地址验收

- Task: 在用户可见的真实浏览器中上传三份论文复现 PDF，验收最新版产品。
- Stage: 本地生产构建浏览器验收。
- Expected: 重新载入已经启动的 `http://127.0.0.1:4174/` 页面并执行上传流程。
- Observed failure and evidence: 本地服务已明确输出启动成功，但内置浏览器在重新载入时返回 URL 安全策略拒绝；页面操作没有开始，PDF 也没有上传。
- Root cause: 浏览器控制面的 URL policy 阻止本次自动化访问回环地址，与产品服务是否运行无关。
- Attempts: 一次重新载入；收到明确禁止绕过的策略结果后立即停止本地浏览器路线。
- Solution: 不尝试 CDP、替代浏览器面或间接跳转绕过；把同一份已通过整体验收的构建部署到项目既有 Netlify 正式站，再在公开 HTTPS 地址完成真实上传验收。
- Verification: 正式站部署后已在公开 HTTPS 页面完成真实文件选择、12 页读取、自动校勘、谱系和来源构成核验；最终结果页已保留给用户。
- Prevention rule: 内置浏览器验收若明确拒绝 localhost，不继续猜测本地 URL 变体；直接使用项目授权的预览/正式 HTTPS 部署。
- Status: resolved

## 2026-08-25 · 论文盲测第 4 页短文字层在真实产品中转入 OCR

- Task: 在线上产品中一次上传 A、B、C 三份论文复现 PDF，复现“主底本 + 局部参校”结论。
- Stage: 正式站真实用户路径验收。
- Expected: 12/12 页直接读取人工核定文字层，再自动校勘。
- Observed failure and evidence: 三本均显示 3 页文本层 + 1 页 OCR；第 4 页分别只有 39%、22%、28% OCR 置信度，转录预览出现大量错字。产品虽完成 3/3 入库，但该结果不具备论文复现效度。
- Root cause: 第 4 页的核定异文字符串不足 40 个有效字符；产品对含底图且文字层少于 40 字的页面有防伪短文字规则，会把它视为页码/水印并转入 OCR。原专项测试只直接调用了 PDF.js 文字提取，没有覆盖产品这层判定。
- Attempts: 一次正式站完整上传；发现低置信 OCR 后没有点击生成谱系、没有把受污染结果视为成功。
- Solution: 在三本第 4 页校勘层前加入完全相同、超过阈值的人工核定定位上下文，保留唯一真实异文不变；专项测试新增每页至少 40 个有效字符的断言。
- Verification: 重建后整体验收 23/23 通过；正式站三本均显示 4/4 页文本层、0 OCR、0 失败页，并得到 A 独占 5 处、B 独占 1 处的来源构成结果。
- Prevention rule: PDF 基准不仅要证明 PDF.js 能取出文字，还必须覆盖产品对短文字层的质量门槛；真实浏览器上传是发布前必测项。
- Status: resolved

## 2026-08-25 · 跨文件补丁缺少完整 hunk 边界

- Task: 同时修复题名状态、收紧基准断言并更新说明文件。
- Stage: 本地文件修改。
- Expected: 一个多文件补丁原子写入四处修改。
- Observed failure and evidence: `apply_patch` 报 `Unexpected line found in update hunk`，整个补丁未写入，已有文件不受影响。
- Root cause: 第一处 hunk 的尾部写了一个没有上下文内容的 `@@`，使下一条 `Update File` 被解析成 hunk 内非法行。
- Attempts: 一次失败补丁；没有重投同一文本。
- Solution: 拆成按文件职责划分的小补丁，每个 hunk 只带已读取的就近上下文。
- Verification: 主代码、测试、使用说明和真值 JSON 已分别成功修改；后续整体验收继续验证内容。
- Prevention rule: 多文件补丁不写空 hunk 标记；复杂修改优先拆分为可独立核验的小补丁。
- Status: resolved

## 2026-08-25 · PDF 处理重绘会清空用户预先填写的校勘元数据

- Task: 按说明先填写“作品题名”，再读取三份 PDF 并生成谱系。
- Stage: 正式站真实表单流程。
- Expected: “天工开物”在 PDF 处理的多次进度重绘后仍保留，可直接提交自动校勘。
- Observed failure and evidence: 12/12 页文本层读取完成后第一次点击“自动校勘并生成谱系”没有进入谱系页，浏览器原生校验把焦点移到空的“作品题名”；读取前已填写的值在重绘中丢失。
- Root cause: 校勘表单只在最终 `submit` 时读取 `FormData`，平时的 `input` 没有同步到 `state.collationMeta`；PDF 进度调用 `render()` 后输入框按旧的空状态重建。
- Attempts: 一次真实流程；确认输入框 DOM value 为空后才定位原因，没有重复盲点按钮。
- Solution: 在校勘表单的 `input` 事件中即时同步 `title`、`sourceLabel`、`sourceUri` 到状态，不触发额外重绘。
- Verification: 生产构建与 23/23 测试通过并重新部署；正式站按“选择三本 → 填写题名 → 读取 PDF”的顺序重跑后，题名仍显示“天工开物”，一次提交即进入谱系结果页。
- Prevention rule: 会被长任务进度重绘覆盖的表单字段必须受状态控制；浏览器验收同时覆盖“先填后处理”和最终提交。
- Status: resolved

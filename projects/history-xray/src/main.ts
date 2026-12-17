import "./style.css";
import "./v2.css";
import "./v3.css";

type KnowledgeKind = "人物" | "官职" | "地点" | "政权" | "机构" | "事件" | "典故" | "制度" | "年代";

type Cue = {
  id: number;
  start: number;
  end: number;
  text: string;
};

type Source = { label: string; url: string };

type KnowledgeEntry = {
  id: string;
  title: string;
  mention: string;
  aliases: string[];
  kind: KnowledgeKind;
  era: string;
  definition: string;
  vivid: string;
  corner: string;
  sources: Source[];
  confidence: "high" | "medium";
  cueIds: number[];
};

type AnalysisResult = {
  episodeSummary: string;
  cards: KnowledgeEntry[];
  relationships: Relationship[];
  meta: { model: string; provider?: "openai" | "codex-local" | "fixture"; webSearch: boolean; durationMs: number; cueCount: number; requestId?: string };
};

type Relationship = {
  id: string;
  subject: string;
  object: string;
  relation: string;
  explanation: string;
  revealedAtCueId: number;
  evidenceCueIds: number[];
  basis: "structured_data" | "historical_source" | "subtitle_explicit";
  sourceLabel: string;
  sourceUrl: string;
  confidence: "high" | "medium";
};

type ServiceStatus = {
  ready: boolean;
  provider: "openai" | "codex-local" | "fixture";
  model: string;
  webSearch: boolean;
  officialData?: boolean;
  connectors?: { cbdbSqlite: boolean; cnkgraph: boolean; shl: boolean; wikidata: boolean };
};

type Match = {
  start: number;
  end: number;
  text: string;
  entry: KnowledgeEntry;
};

type EvidenceRecord = {
  id: string;
  provider: string;
  dataset: string;
  recordId: string;
  status: "official_live" | "structured_snapshot" | "matched_candidate" | "verified_web";
  title: string;
  fact: string;
  url: string;
  fields: Array<{ label: string; value: string }>;
};

type EvidenceDetail = {
  records: EvidenceRecord[];
  aliases: Array<{ name: string; type: string }>;
  offices: Array<{ name: string; period: string; place: string; source: string }>;
  places: Array<{ name: string; type: string; period: string; source: string }>;
  relations: Array<{ name: string; relation: string; source: string; url: string }>;
  sourceLedger: Array<{ title: string; locator: string; url: string }>;
  sections: Array<{ id: string; title: string; subtitle: string; items: Array<{ label: string; value: string; note?: string; url?: string }> }>;
  limitations: string[];
  generatedAt: string;
};

type AuditEntry = {
  id: string;
  title: string;
  kind: KnowledgeKind;
  structuredRecords: number;
  officialRecords: number;
  sourceRecords: number;
  limitations: number;
  status: "verified" | "source_only" | "failed";
};

type AnalysisAudit = {
  generatedAt: string;
  checked: number;
  structuredHits: number;
  officialHits: number;
  sourceOnly: number;
  failed: number;
  entries: AuditEntry[];
};

type EpisodeMemory = {
  episodeNumber: number;
  title: string;
  era: string;
  subtitleHash: string;
  progressSeconds: number;
  durationSeconds: number;
  updatedAt: string;
  cards: KnowledgeEntry[];
  relationships: Relationship[];
};

type SeriesProject = { id: string; name: string; episodes: EpisodeMemory[] };
type KnowledgeDensity = "quiet" | "standard" | "curious";

const appElement = document.querySelector<HTMLDivElement>("#app");
if (!appElement) throw new Error("缺少应用根节点");
appElement.classList.add("clarity-ui");

const icon = (name: string) => {
  const paths: Record<string, string> = {
    upload: '<path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5"/>',
    caption: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h4M7 14h7"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/>',
    spark: '<path d="m12 2 1.4 5.5L17 9l-3.6 1.5L12 16l-1.4-5.5L7 9l3.6-1.5L12 2ZM5 16l.8 2.2L8 19l-2.2.8L5 22l-.8-2.2L2 19l2.2-.8L5 16Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1.1l2-2A5 5 0 0 0 12 4l-1 1M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1-1"/>',
    shield: '<path d="M12 3 5 6v5c0 4.6 2.8 8 7 10 4.2-2 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    retry: '<path d="M20 7v5h-5M4 17v-5h5M6.2 9a7 7 0 0 1 11.5-2L20 12M4 12l2.3 5a7 7 0 0 0 11.5-2"/>',
    play: '<path d="m9 6 9 6-9 6V6Z"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name] ?? ""}</svg>`;
};

appElement.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="历史 X-Ray 首页">
        <span class="brand-seal">史</span>
        <span class="brand-type"><strong>历史 X-RAY</strong><small>随剧情出现的历史解释</small></span>
      </a>
      <div class="topbar-center" aria-label="当前项目">
        <span class="live-dot" id="serviceDot"></span>
        <span id="sessionLabel">新建观看项目</span>
      </div>
      <div class="topbar-actions">
        <div class="density-control" id="densityControl" aria-label="知识提示密度">
          <button type="button" data-density="quiet">安静</button>
          <button type="button" data-density="standard" class="is-active">标准</button>
          <button type="button" data-density="curious">好奇</button>
        </div>
        <button class="quiet-button methods-button" id="methodsButton" type="button"><span class="methods-long">方法与数据</span><span class="methods-short">方法</span></button>
        <button class="xray-master is-on" id="xrayMasterToggle" type="button" aria-pressed="true"><span>X-RAY</span><strong>开</strong></button>
        <button class="quiet-button is-hidden" id="knowledgeButton" type="button">${icon("layers")} 本集</button>
        <button class="quiet-button is-hidden" id="editProjectButton" type="button">${icon("retry")} 重新分析</button>
        <button class="primary-button" id="newProjectButton" type="button">${icon("plus")} 导入一集</button>
      </div>
    </header>

    <main class="workspace">
      <section class="viewer-column" aria-label="视频播放器">
        <div class="viewer-frame is-setup" id="dropZone">
          <video id="video" preload="metadata" playsinline aria-label="历史剧视频"></video>
          <div class="demo-scene" id="demoScene" aria-hidden="true">
            <div class="demo-sky"><i></i><i></i><i></i></div>
            <div class="demo-palace"><span></span><span></span><span></span><span></span><span></span></div>
            <div class="demo-figures"><i></i><i></i><i></i></div>
            <div class="demo-mist"></div>
            <small>生成式演示场景 · 历史事实连接真实数据源</small>
          </div>
          <div class="viewer-shade"></div>
          <div class="viewer-meta is-hidden" id="viewerMeta">
            <span id="videoBadge">本地视频</span>
            <span id="cueStatus">等待播放</span>
          </div>

          <section class="project-gate" id="projectGate" aria-labelledby="projectTitle">
            <div class="gate-intro" id="gateIntro">
              <span class="gate-kicker"><i></i> HISTORY X-RAY</span>
              <h1 id="projectTitle">看懂这句话，<br />不用离开这部剧。</h1>
              <p>陌生人物、官职、地点和典故，只在你需要的时候解释。悬停预览，点击固定，不提前剧透。</p>
              <div class="gate-actions">
                <button class="demo-button" id="demoButton" type="button">${icon("play")} 立即体验 30 秒</button>
                <button class="import-button" id="openImportButton" type="button">导入自己的视频与字幕 ${icon("arrow")}</button>
              </div>
              <p class="product-contrast"><strong>搜索给你人物的一生。</strong><span>X-Ray 只解释当前这句话。</span></p>
            </div>

            <div class="project-form is-hidden" id="importPanel">
              <header class="import-heading">
                <div><span>导入一集</span><h2>视频留在本机，字幕建立知识层</h2></div>
                <button id="closeImportButton" type="button" aria-label="返回体验页">${icon("close")}</button>
              </header>
              <p class="import-lead">拖入视频和 SRT 即可开始播放。剧名会自动从文件名填写，也可以稍后再改。</p>
              <div class="context-fields">
                <label><span>剧名</span><input id="seriesInput" type="text" maxlength="80" placeholder="自动填写，也可以修改" /></label>
                <label><span>集数</span><input id="episodeInput" type="number" min="1" max="9999" value="1" /></label>
                <label class="optional-field"><span>本集标题 · 选填</span><input id="titleInput" type="text" maxlength="80" placeholder="例如：纳土之议" /></label>
                <label class="optional-field"><span>时代线索 · 选填</span><input id="eraInput" type="text" maxlength="80" placeholder="例如：五代至宋初" /></label>
              </div>

              <div class="asset-grid">
                <button class="asset-drop" id="gateVideoButton" type="button">
                  <span class="asset-number">01</span>
                  <span class="asset-icon">${icon("film")}</span>
                  <span class="asset-copy"><strong>选择完整视频</strong><small id="gateVideoName">MP4、WebM 或 MOV</small></span>
                  <span class="asset-state" id="videoState">未选择</span>
                </button>
                <button class="asset-drop" id="gateSubtitleButton" type="button">
                  <span class="asset-number">02</span>
                  <span class="asset-icon">${icon("caption")}</span>
                  <span class="asset-copy"><strong>选择 SRT 字幕</strong><small id="gateSubtitleName">自动读取整集时间码</small></span>
                  <span class="asset-state" id="subtitleState">未选择</span>
                </button>
              </div>

              <div class="service-line" id="serviceLine">
                <span class="service-indicator"></span>
                <span id="serviceText">正在连接历史分析服务…</span>
              </div>

              <button class="analyze-button" id="analyzeButton" type="button" disabled>
                <span><strong>开始播放并生成 X-Ray</strong><small id="analyzeHint">请先选择视频和字幕</small></span>
                ${icon("arrow")}
              </button>
              <p class="privacy-note">${icon("shield")} 视频不会上传。字幕分析在后台进行，完成前也可以正常播放。</p>
            </div>
          </section>

          <div class="knowledge-corner is-off" id="knowledgeCorner" aria-live="polite" hidden>
            <div class="corner-kicker"><span>${icon("spark")}</span> 此刻多知道一点</div>
            <p id="cornerText"></p>
          </div>

          <div class="subtitle-layer" id="subtitleLayer" aria-live="polite"></div>

          <aside class="hover-card" id="hoverCard" aria-hidden="true" inert>
            <button class="card-close" id="cardClose" type="button" aria-label="关闭知识卡">${icon("close")}</button>
            <div class="card-heading">
              <span class="card-kind" id="cardKind"></span>
              <span class="card-era" id="cardEra"></span>
            </div>
            <h2 id="cardTitle"></h2>
            <div class="card-explanation"><span>是什么</span><p class="card-definition" id="cardDefinition"></p></div>
            <div class="card-explanation is-vivid"><span>这句里为什么重要</span><p class="card-vivid" id="cardVivid"></p></div>
            <div class="card-memory is-hidden" id="cardMemory"></div>
            <div class="card-relations is-hidden" id="cardRelations"></div>
            <button class="card-deep-dive" id="cardDeepDive" type="button">
              <span><strong>为什么可信</strong><small>区分数据库事实、字幕事实和系统解释</small></span>
              ${icon("arrow")}
            </button>
            <footer><span class="verified-mark">来源</span><span id="cardSources"></span></footer>
          </aside>

          <div class="analysis-mask" id="analysisMask" aria-live="polite">
            <div class="analysis-workbench">
              <div class="analysis-topline"><span>整集分析</span><strong id="analysisPercent">0%</strong></div>
              <div class="analysis-progress"><i id="analysisProgress"></i></div>
              <h2 id="analysisStage">正在读取字幕时间轴</h2>
              <p id="analysisDetail">先看完整上下文，再判断哪些内容真的值得打断观众。</p>
              <div class="analysis-steps">
                <span class="is-active">识别</span><span>消歧</span><span>核验</span><span>写卡</span>
              </div>
              <button id="cancelAnalysisButton" type="button">停止生成</button>
            </div>
          </div>

          <div class="demo-controls is-hidden" id="demoControls">
            <button id="demoPlayToggle" type="button" aria-label="暂停演示">${icon("pause")}</button>
            <div class="demo-progress"><i id="demoProgress"></i></div>
            <time id="demoTime">00:00</time>
            <span>太平年 · 北望新朝</span>
          </div>

          <div class="drop-hint" id="dropHint">
            ${icon("upload")}
            <strong>松手即可加入项目</strong>
            <span>可同时拖入视频和 SRT 字幕</span>
          </div>
        </div>

        <div class="viewer-bottom-bar is-hidden" id="viewerBottomBar">
          <div class="current-file">
            <span class="file-icon">${icon("caption")}</span>
            <div><small>当前字幕</small><strong id="subtitleFilename"></strong></div>
          </div>
          <div class="viewer-tools">
            <span class="tool-label">字幕校准</span>
            <button class="nudge-button" type="button" data-offset="-0.5" aria-label="字幕提前0.5秒">−0.5s</button>
            <output id="offsetOutput">0.0s</output>
            <button class="nudge-button" type="button" data-offset="0.5" aria-label="字幕延后0.5秒">+0.5s</button>
          </div>
        </div>
      </section>

      <aside class="side-panel" aria-label="项目与知识设置">
        <button class="panel-close" id="panelClose" type="button" aria-label="关闭本集线索">${icon("close")}</button>
        <section class="panel-section source-section">
          <div class="section-heading">
            <div><span>01</span><h2>当前项目</h2></div>
            <span class="local-only">视频仅本地</span>
          </div>
          <div class="project-empty" id="projectEmpty">选择一集完整视频和对应字幕，系统会先分析整集，再进入观看。</div>
          <div class="project-ready is-hidden" id="projectReady">
            <strong id="projectName"></strong>
            <p id="episodeSummary"></p>
            <div class="project-facts"><span id="cueCount">0 句字幕</span><span id="cardCount">0 个词条</span></div>
          </div>
          <input id="videoInput" type="file" accept="video/*,.mp4,.webm,.mov,.m4v" hidden />
          <input id="subtitleInput" type="file" accept=".srt,text/plain,application/x-subrip" hidden />
        </section>

        <section class="panel-section feature-section">
          <div class="section-heading"><div><span>02</span><h2>观看方式</h2></div></div>
          <label class="feature-toggle is-disabled" id="cornerToggleLabel">
            <span class="feature-copy">
              <span class="feature-symbol">${icon("spark")}</span>
              <span><strong>知识角</strong><small>左下角跟随剧情补一句</small></span>
            </span>
            <input id="cornerToggle" type="checkbox" checked disabled />
            <span class="switch" aria-hidden="true"></span>
          </label>
          <div class="feature-note">关键词不会自动展开。把鼠标停在字幕上，才会出现历史介绍。</div>
        </section>

        <section class="panel-section index-section">
          <div class="section-heading">
            <div><span>03</span><h2>本集关键词</h2></div>
            <strong class="found-count" id="foundCount">等待分析</strong>
          </div>
          <div class="index-summary is-empty" id="indexSummary">
            <span>${icon("info")}</span><p><strong>尚未建立知识层</strong><small>整集分析完成后会出现在这里</small></p>
          </div>
          <div class="entity-index" id="entityIndex"></div>
        </section>

        <section class="panel-section memory-section">
          <div class="section-heading"><div><span>04</span><h2>跨集记忆</h2></div><strong class="found-count" id="memoryCount">0 集</strong></div>
          <div class="series-memory" id="seriesMemory"><p>填写剧集项目名后，每一集的人物和观看进度都会留在这台设备上。</p></div>
        </section>
      </aside>
    </main>

    <section class="methods-page" id="methodsPage" aria-hidden="true" aria-label="方法与数据" inert>
      <header class="methods-header">
        <a class="brand" id="methodsBrand" href="#" aria-label="历史 X-Ray 首页"><span class="brand-seal">史</span><span class="brand-type"><strong>历史 X-RAY</strong><small>方法与数据</small></span></a>
        <button id="methodsClose" type="button">回到观看 ${icon("close")}</button>
      </header>
      <main class="methods-main">
        <section class="methods-hero">
          <span>METHOD & DATA</span>
          <h1>先让观众看懂，<br />再让每句话经得起追问。</h1>
          <p>产品界面负责不打扰地解释剧情；这一页负责说明数据从哪里来、AI 做了什么，以及哪些结论仍然不能说。</p>
          <button id="methodsDemoButton" type="button">立即体验播放器 ${icon("arrow")}</button>
        </section>

        <section class="methods-section methods-problem">
          <header><span>01</span><div><h2>为什么不是搜索或百科</h2><p>三种工具回答的是不同问题。</p></div></header>
          <div class="comparison-table">
            <article><small>搜索 / 百科</small><strong>这个人一生发生了什么？</strong><p>信息完整，但需要暂停、离开视频并自己判断哪些与当前剧情有关。</p></article>
            <article><small>通用问答</small><strong>你想问什么？</strong><p>需要组织问题，回答结构和来源不稳定，也可能提前透露后续剧情。</p></article>
            <article class="is-primary"><small>历史 X-Ray</small><strong>这句话里，我为什么要认识他？</strong><p>只使用当前已经播放的剧情，解释完立即回到视频。</p></article>
          </div>
        </section>

        <section class="methods-section">
          <header><span>02</span><div><h2>一条字幕怎样变成知识卡</h2><p>AI 不负责发明历史事实，只负责选择、消歧和表达。</p></div></header>
          <ol class="method-flow">
            <li><b>1</b><div><strong>读取整集字幕</strong><p>知道人物在前后文中的身份，也知道哪些关系还没有揭示。</p></div></li>
            <li><b>2</b><div><strong>连接规范实体</strong><p>用姓名、时代和上下文连接上海图书馆、CBDB、纪年、地名与诗文记录。</p></div></li>
            <li><b>3</b><div><strong>拆开事实与解释</strong><p>数据库事实、字幕事实和系统推断分别保存，不混成一句“AI 总结”。</p></div></li>
            <li><b>4</b><div><strong>按剧情时刻展示</strong><p>默认不弹窗；悬停预览，点击固定，未揭示关系不出现。</p></div></li>
          </ol>
        </section>

        <section class="methods-section">
          <header><span>03</span><div><h2>开放数据各自负责什么</h2><p id="methodsServiceStatus">正在读取当前连接状态…</p></div></header>
          <div class="data-roles">
            <article><span>上海图书馆</span><strong>规范名与稳定标识</strong><p>确认“这个名字指向谁”，为跨库连接提供骨架。</p><i id="methodShl">检测中</i></article>
            <article><span>CBDB</span><strong>人物、任官与关系字段</strong><p>提供生卒、政权、任官、地点和明确关系记录。</p><i id="methodCbdb">检测中</i></article>
            <article><span>CNKGraph</span><strong>诗文原句与上下文</strong><p>把字幕中的诗句或典故带回作品、原句和前后文。</p><i id="methodCnk">检测中</i></article>
            <article><span>Wikidata</span><strong>现代坐标与跨库核对</strong><p>补充现代地点坐标，并帮助核对跨数据库实体。</p><i id="methodWiki">检测中</i></article>
          </div>
        </section>

        <section class="methods-section audit-section">
          <header><span>04</span><div><h2>当前这一集，真的跑出了什么</h2><p>不是宣传数字。每次换字幕都会重新生成一张可下载的运行收据。</p></div></header>
          <div class="audit-console" id="auditConsole">
            <div class="audit-empty" id="auditEmpty"><span>等待一集真实字幕</span><strong>导入并完成分析后，这里会出现本次请求、字幕指纹、来源覆盖和逐条开放数据核验。</strong><p>内置体验会明确标成演示，不冒充现场生成。</p></div>
            <div class="audit-ready is-hidden" id="auditReady">
              <div class="audit-head"><div><span id="auditMode">现场生成</span><strong id="auditProject">当前剧集</strong><p id="auditRequest">等待运行信息</p></div><i id="auditTimestamp">刚刚</i></div>
              <div class="audit-metrics">
                <article><strong id="auditCueCount">0</strong><span>字幕句数</span></article>
                <article><strong id="auditCardCount">0</strong><span>知识词条</span></article>
                <article><strong id="auditSourceCoverage">0%</strong><span>来源回链</span></article>
                <article><strong id="auditRelationCount">0</strong><span>有据关系</span></article>
              </div>
              <dl class="audit-ledger">
                <div><dt>字幕指纹</dt><dd id="auditHash">未生成</dd></div>
                <div><dt>分析引擎</dt><dd id="auditEngine">未记录</dd></div>
                <div><dt>实际耗时</dt><dd id="auditDuration">未记录</dd></div>
                <div><dt>开放数据</dt><dd id="auditConnectorSummary">等待连接</dd></div>
              </dl>
              <div class="audit-verification" id="auditVerification">
                <div><span id="auditProgressLabel">尚未逐条核验</span><strong id="auditProgressValue">—</strong></div>
                <div class="audit-progress"><i id="auditProgressBar"></i></div>
                <p id="auditProgressCopy">点击“核验全部词条”，系统会逐条请求真实证据接口，并保留未命中与失败。</p>
                <div class="audit-results" id="auditResults"></div>
              </div>
              <div class="audit-actions">
                <button id="runAuditButton" type="button">核验全部词条</button>
                <button id="auditSpotcheckButton" type="button">现场抽查一条</button>
                <button id="downloadAuditButton" type="button">下载运行收据</button>
              </div>
            </div>
          </div>
        </section>

        <section class="methods-section boundary-section">
          <header><span>05</span><div><h2>系统怎样避免一本正经地胡说</h2><p>可信度不是一个绿色标签，而是可以打开检查的边界。</p></div></header>
          <div class="boundary-grid">
            <article><strong>只展示可命中的字幕实体</strong><p>模型输出的词条必须在原字幕中出现，否则不会进入播放器。</p></article>
            <article><strong>关系必须有揭示时间</strong><p>相邻字幕不算人物关系；关系双方未出场时不会展示。</p></article>
            <article><strong>来源必须可以回链</strong><p>卡片保留数据集名称、记录编号或原始链接；未命中不会写成“不存在”。</p></article>
            <article><strong>推断必须明确标注</strong><p>“这句里为什么重要”是基于字幕与数据库事实的剧情解释，不冒充史料原话。</p></article>
          </div>
          <p class="methods-limit">当前边界：CBDB 姓名接口可能只返回首个候选，商业使用前也需重新核验各数据源授权。产品会显示这一限制，不把自动结果描述为人工终审。</p>
        </section>
      </main>
    </section>

    <section class="evidence-stage" id="evidenceStage" aria-hidden="true" aria-label="为什么可信" inert>
      <div class="evidence-sheet">
        <header class="evidence-header">
          <div class="evidence-brand"><span class="brand-seal">史</span><span><strong>为什么可信</strong><small>事实、字幕与解释分开阅读</small></span></div>
          <div class="evidence-header-meta"><span class="evidence-live-dot"></span><span id="evidenceGeneratedAt">正在读取</span></div>
          <button class="evidence-close" id="evidenceClose" type="button">回到剧情 ${icon("close")}</button>
        </header>
        <main class="evidence-main">
          <section class="evidence-hero">
            <div><span class="evidence-kind" id="evidenceKind"></span><span class="evidence-era" id="evidenceEra"></span></div>
            <h2 id="evidenceTitle"></h2>
            <div class="evidence-context-line"><time id="evidenceMomentTime">00:00</time><strong id="evidenceAppearance">第 1 次出现</strong><span id="evidenceFirstSeen">第一次见到 00:00</span></div>
          </section>

          <section class="claim-stack" aria-label="事实与解释">
            <article class="claim-database"><span>数据库事实</span><p id="evidenceDefinition"></p></article>
            <article class="claim-subtitle"><span>当前字幕事实</span><blockquote id="evidenceQuote"></blockquote></article>
            <article class="claim-inference"><span>系统解释</span><p id="evidenceVivid"></p><small>这是对当前剧情的理解，不是史料记载的原话。</small></article>
          </section>

          <section class="evidence-memory-row">
            <div class="previous-memory is-hidden" id="evidencePreviousMemory"></div>
            <div class="appearance-track" id="appearanceTrack"></div>
          </section>

          <section class="evidence-spine" aria-label="本次读取概况">
            <div class="spine-heading"><span>本次读取概况</span></div>
            <div class="spine-nodes" id="spineNodes"></div>
          </section>

          <div class="evidence-loading" id="evidenceLoading">
            <span></span><div><strong>正在读取原始记录</strong><small>连接上海图书馆、CBDB 与本次核验来源</small></div>
          </div>

          <div class="evidence-content is-hidden" id="evidenceContent">
            <section class="evidence-section">
              <div class="evidence-section-heading"><span>01</span><div><h3>数据库记录</h3><p>可以继续打开核对的真实记录，不是百科摘要。</p></div></div>
              <div class="record-grid" id="evidenceRecords"></div>
            </section>

            <section class="evidence-section evidence-section-grid relation-first">
              <div>
                <div class="evidence-section-heading compact"><span>02</span><div><h3 id="relationSectionTitle">当前已知关系</h3><p id="relationSectionCopy">只显示此刻已经揭示且有依据的关系</p></div></div>
                <div class="relation-list" id="evidenceRelations"></div>
              </div>
              <div>
                <div class="evidence-section-heading compact"><span>03</span><div><h3 id="profileSectionTitle">资料库详情</h3><p id="profileSectionCopy">别名、任官和地点记录按需展开</p></div></div>
                <div class="facet-block" id="profileFacets"></div>
              </div>
            </section>

            <section class="evidence-section structured-section is-hidden" id="structuredEvidenceSection">
              <div class="evidence-section-heading"><span>04</span><div><h3>相关结构化内容</h3><p>职官、诗文、历史地名、机构、事件与纪年。</p></div></div>
              <div class="structured-evidence" id="structuredEvidence"></div>
            </section>

            <section class="evidence-section ledger-section">
              <div class="evidence-section-heading"><span>05</span><div><h3>来源与数据边界</h3><p>每一项保留来源名、记录位置和仍然不能断言的部分。</p></div></div>
              <div class="source-ledger" id="sourceLedger"></div>
              <div class="evidence-limitations" id="evidenceLimitations"></div>
            </section>
          </div>
        </main>
      </div>
    </section>

    <div class="toast" id="toast" role="status"></div>
  </div>
`;

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`找不到界面元素：${selector}`);
  return found;
}

const video = element<HTMLVideoElement>("#video");
const projectGate = element<HTMLElement>("#projectGate");
const seriesInput = element<HTMLInputElement>("#seriesInput");
const episodeInput = element<HTMLInputElement>("#episodeInput");
const titleInput = element<HTMLInputElement>("#titleInput");
const eraInput = element<HTMLInputElement>("#eraInput");
const videoInput = element<HTMLInputElement>("#videoInput");
const subtitleInput = element<HTMLInputElement>("#subtitleInput");
const analyzeButton = element<HTMLButtonElement>("#analyzeButton");
const subtitleLayer = element<HTMLDivElement>("#subtitleLayer");
const knowledgeCorner = element<HTMLDivElement>("#knowledgeCorner");
const cornerText = element<HTMLParagraphElement>("#cornerText");
const hoverCard = element<HTMLElement>("#hoverCard");
const analysisMask = element<HTMLDivElement>("#analysisMask");
const dropZone = element<HTMLDivElement>("#dropZone");
const dropHint = element<HTMLDivElement>("#dropHint");
const cornerToggle = element<HTMLInputElement>("#cornerToggle");
const entityIndex = element<HTMLDivElement>("#entityIndex");
const offsetOutput = element<HTMLOutputElement>("#offsetOutput");
const toast = element<HTMLDivElement>("#toast");
const evidenceStage = element<HTMLElement>("#evidenceStage");
const evidenceLoading = element<HTMLElement>("#evidenceLoading");
const evidenceContent = element<HTMLElement>("#evidenceContent");
const xrayMasterToggle = element<HTMLButtonElement>("#xrayMasterToggle");
const importPanel = element<HTMLElement>("#importPanel");
const demoControls = element<HTMLElement>("#demoControls");
const demoPlayToggle = element<HTMLButtonElement>("#demoPlayToggle");
const methodsPage = element<HTMLElement>("#methodsPage");

let serviceStatus: ServiceStatus | null = null;
let videoFile: File | null = null;
let subtitleFile: File | null = null;
let videoObjectUrl: string | null = null;
let cues: Cue[] = [];
let entries: KnowledgeEntry[] = [];
let relationships: Relationship[] = [];
let currentCueIndex = -2;
let subtitleOffset = 0;
let analysisComplete = false;
let cardLocked = false;
let hideCardTimer = 0;
let toastTimer = 0;
let dragDepth = 0;
let analysisController: AbortController | null = null;
let progressTimer = 0;
let cachedResult: AnalysisResult | null = null;
let subtitleHash = "";
let bypassCache = false;
let activeCardEntry: KnowledgeEntry | null = null;
let evidenceController: AbortController | null = null;
let videoWasPlayingBeforeEvidence = false;
let xrayEnabled = localStorage.getItem("history-xray-master") !== "off";
let knowledgeDensity = (localStorage.getItem("history-xray-density") as KnowledgeDensity | null) ?? "standard";
let lastProgressSavedAt = 0;
let demoMode = false;
let demoPlaying = false;
let demoCurrentTime = 0;
let demoLastFrame = 0;
let demoAnimationFrame = 0;
let playbackWasActiveBeforeMethods = false;
let analysisMeta: AnalysisResult["meta"] | null = null;
let analysisAudit: AnalysisAudit | null = null;
let auditRunning = false;
let auditController: AbortController | null = null;
const evidenceCache = new Map<string, EvidenceDetail>();
const seriesStorageKey = "history-xray-series-v1";

const demoCues: Cue[] = [
  { id: 1, start: 0, end: 5, text: "杭州宫城夜雨，吴越群臣入殿。" },
  { id: 2, start: 5, end: 11, text: "吴越国王钱弘俶召重臣元德昭上前议事。" },
  { id: 3, start: 11, end: 17, text: "枢密使已在殿外，等候军令。" },
  { id: 4, start: 17, end: 23, text: "建隆元年，赵匡胤在开封建立宋朝。" },
  { id: 5, start: 23, end: 30, text: "元德昭说：臣请大王以百姓为重。" },
  { id: 6, start: 30, end: 38, text: "床前明月光，疑是地上霜。" },
];

const demoEntries: KnowledgeEntry[] = [
  { id: "demo-hangzhou", title: "杭州", mention: "杭州", aliases: ["杭州"], kind: "地点", era: "五代·吴越", definition: "吴越国的都城和政治中心，位置在今天的浙江杭州。", vivid: "镜头来到杭州，就进入了钱氏吴越作出国家决定的核心地带。", corner: "这不是普通城市镜头：杭州正是吴越政权的心脏。", sources: [{ label: "上海图书馆地名数据", url: "https://opendata.library.sh.cn/" }], confidence: "high", cueIds: [1] },
  { id: "demo-wuyue", title: "吴越", mention: "吴越", aliases: ["吴越", "吴越国"], kind: "政权", era: "907—978", definition: "五代十国时期由钱氏建立、以杭州为中心的地方政权。", vivid: "它地盘不大，却要在强邻之间决定是抵抗、周旋还是归附。", corner: "这场议事谈的不是一城得失，而是整个吴越的去路。", sources: [{ label: "上海图书馆开放数据", url: "https://opendata.library.sh.cn/" }], confidence: "high", cueIds: [1, 2] },
  { id: "demo-qian", title: "钱弘俶", mention: "钱弘俶", aliases: ["钱弘俶", "钱俶"], kind: "人物", era: "五代·吴越", definition: "吴越国末期的国王，948年至978年在位。", vivid: "这场戏里，是否改变吴越的方向，最终要由他作出决定。", corner: "钱弘俶是这一刻的最终决策者。", sources: [{ label: "CBDB 人物资料", url: "https://cbdb.fas.harvard.edu/cbdbapi/person?id=3037" }], confidence: "high", cueIds: [2] },
  { id: "demo-yuan", title: "元德昭", mention: "元德昭", aliases: ["元德昭"], kind: "人物", era: "五代·吴越", definition: "吴越重臣，长期参与钱弘俶时期的机密政事。", vivid: "他不是传话人，而是能当面影响国王判断的核心谋臣。", corner: "元德昭能被叫到殿前，说明这件事已经进入最高决策圈。", sources: [{ label: "CBDB 人物资料", url: "https://cbdb.fas.harvard.edu/cbdbapi/person?id=4139" }], confidence: "high", cueIds: [2, 5] },
  { id: "demo-office", title: "枢密使", mention: "枢密使", aliases: ["枢密使"], kind: "官职", era: "五代至宋初", definition: "掌管军政机密、参与军事决策的高级官员。", vivid: "他在殿外等候，说明正在讨论的已经是军国大事。", corner: "军情送到枢密使这一层，已不是普通地方事务。", sources: [{ label: "CBDB 历代职官", url: "https://projects.iq.harvard.edu/cbdb/home" }], confidence: "high", cueIds: [3] },
  { id: "demo-era", title: "建隆元年", mention: "建隆元年", aliases: ["建隆"], kind: "年代", era: "北宋·960年", definition: "宋太祖赵匡胤建隆年号的第一年，即公元960年。", vivid: "宋朝刚刚建立，吴越必须重新判断该怎样与北方新政权相处。", corner: "年号把剧情钉在公元960年；元德昭此时仍在世。", sources: [{ label: "中国历史纪年", url: "https://projects.iq.harvard.edu/cbdb/home" }], confidence: "high", cueIds: [4] },
  { id: "demo-poem", title: "《静夜思》", mention: "床前明月光", aliases: ["床前明月光", "疑是地上霜", "静夜思"], kind: "典故", era: "盛唐", definition: "“床前明月光”出自李白《静夜思》。", vivid: "单看是月色，放回全诗才知道它把人物的心带回了故乡。", corner: "下一句是“疑是地上霜”，再往后才真正落到思乡。", sources: [{ label: "CNKGraph 诗文原典", url: "https://cnkgraph.com/Writing/26460" }], confidence: "high", cueIds: [6] },
];

const demoRelationships: Relationship[] = [{
  id: "demo-rel-qian-yuan", subject: "钱弘俶", object: "元德昭", relation: "君臣",
  explanation: "字幕明确称钱弘俶为吴越国王、元德昭为重臣，两人的君臣关系在这一刻已经揭示。",
  revealedAtCueId: 2, evidenceCueIds: [2], basis: "subtitle_explicit", sourceLabel: "本集字幕明示", sourceUrl: "", confidence: "high",
}];

const seriesId = (name: string) => name.trim().normalize("NFKC").toLowerCase().replace(/\s+/g, "-").slice(0, 80);
const episodeNumber = () => Math.max(1, Math.min(9999, Number.parseInt(episodeInput.value, 10) || 1));

const loadSeriesProjects = (): SeriesProject[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(seriesStorageKey) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed as SeriesProject[] : [];
  } catch { return []; }
};

const saveSeriesProjects = (projects: SeriesProject[]) => {
  try { localStorage.setItem(seriesStorageKey, JSON.stringify(projects)); } catch { /* 本地空间不足不影响播放。 */ }
};

const currentSeries = () => {
  const id = seriesId(seriesInput.value);
  return id ? loadSeriesProjects().find((project) => project.id === id) ?? null : null;
};

const currentEpisodeMemory = () => currentSeries()?.episodes.find((episode) => episode.episodeNumber === episodeNumber()) ?? null;

const persistEpisode = (includeAnalysis = true) => {
  const name = seriesInput.value.trim();
  if (!name || (!analysisComplete && !includeAnalysis)) return;
  const projects = loadSeriesProjects();
  const id = seriesId(name);
  let project = projects.find((item) => item.id === id);
  if (!project) {
    project = { id, name, episodes: [] };
    projects.push(project);
  }
  project.name = name;
  const number = episodeNumber();
  const previous = project.episodes.find((episode) => episode.episodeNumber === number);
  const memory: EpisodeMemory = {
    episodeNumber: number,
    title: titleInput.value.trim() || `第 ${number} 集`,
    era: eraInput.value.trim(),
    subtitleHash: subtitleHash || previous?.subtitleHash || "",
    progressSeconds: video.currentTime || previous?.progressSeconds || 0,
    durationSeconds: Number.isFinite(video.duration) ? video.duration : previous?.durationSeconds || 0,
    updatedAt: new Date().toISOString(),
    cards: includeAnalysis && entries.length ? entries : previous?.cards || [],
    relationships: includeAnalysis && relationships.length ? relationships : previous?.relationships || [],
  };
  project.episodes = [...project.episodes.filter((episode) => episode.episodeNumber !== number), memory].sort((a, b) => a.episodeNumber - b.episodeNumber);
  saveSeriesProjects(projects);
};

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
})[character] ?? character);

const showToast = (message: string) => {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3000);
};

const renderSeriesMemory = () => {
  const project = currentSeries();
  const container = element<HTMLElement>("#seriesMemory");
  const count = element<HTMLElement>("#memoryCount");
  if (!project?.episodes.length) {
    count.textContent = "0 集";
    container.innerHTML = `<p>${seriesInput.value.trim() ? "这个剧集项目还没有已完成的分析。" : "填写剧集项目名后，每一集的人物和观看进度都会留在这台设备上。"}</p>`;
    return;
  }
  count.textContent = `${project.episodes.length} 集`;
  container.innerHTML = project.episodes.slice(-6).reverse().map((episode) => {
    const people = episode.cards.filter((card) => card.kind === "人物").length;
    const progress = episode.durationSeconds > 0 ? Math.min(100, Math.round(episode.progressSeconds / episode.durationSeconds * 100)) : 0;
    return `<button type="button" class="memory-episode ${episode.episodeNumber === episodeNumber() ? "is-current" : ""}" data-memory-episode="${episode.episodeNumber}">
      <span>第 ${episode.episodeNumber} 集</span><div><strong>${escapeHtml(episode.title)}</strong><small>${people} 人物 · ${episode.relationships.length} 真实关系 · 观看 ${progress}%</small><i style="--progress:${progress}%"></i></div>
    </button>`;
  }).join("");
  container.querySelectorAll<HTMLButtonElement>("[data-memory-episode]").forEach((button) => button.addEventListener("click", () => {
    const target = project.episodes.find((episode) => episode.episodeNumber === Number(button.dataset.memoryEpisode));
    if (!target || target.episodeNumber === episodeNumber()) return;
    const seriesName = project.name;
    if (analysisComplete) resetProject(false);
    seriesInput.value = seriesName;
    episodeInput.value = String(target.episodeNumber);
    titleInput.value = target.title;
    eraInput.value = target.era || "";
    refreshCachedResult();
    renderSeriesMemory();
    showToast(`已切到第 ${target.episodeNumber} 集，请重新选择这集的视频和字幕；历史记忆仍在`);
  }));
};

const previousAppearances = (entry: KnowledgeEntry) => {
  if (demoMode && entry.kind === "人物") {
    return [{
      episodeNumber: 3, title: "初入宫城", era: "五代·吴越", subtitleHash: "demo-episode-3",
      progressSeconds: 0, durationSeconds: 0, updatedAt: new Date().toISOString(), cards: [entry], relationships: [],
    } satisfies EpisodeMemory];
  }
  const current = episodeNumber();
  return (currentSeries()?.episodes ?? [])
    .filter((episode) => episode.episodeNumber < current && episode.cards.some((card) => card.kind === entry.kind && (card.title === entry.title || card.aliases.some((alias) => entry.aliases.includes(alias)))))
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
};

const syncXrayState = (announce = false) => {
  appElement.classList.toggle("xray-off", !xrayEnabled);
  xrayMasterToggle.classList.toggle("is-on", xrayEnabled);
  xrayMasterToggle.setAttribute("aria-pressed", String(xrayEnabled));
  xrayMasterToggle.setAttribute("aria-label", xrayEnabled ? "关闭 X-Ray" : "打开 X-Ray");
  xrayMasterToggle.title = xrayEnabled ? "关闭所有历史提示" : "打开历史提示";
  xrayMasterToggle.querySelector("strong")!.textContent = xrayEnabled ? "开" : "关";
  localStorage.setItem("history-xray-master", xrayEnabled ? "on" : "off");
  if (!xrayEnabled) {
    hideKnowledgeCard(true);
    setCorner(null);
    if (evidenceStage.classList.contains("is-visible")) closeEvidence(false);
  }
  currentCueIndex = -2;
  updatePlayback();
  if (announce) showToast(xrayEnabled ? "X-Ray 已打开：关键词提示恢复" : "X-Ray 已关闭：只保留原视频和普通字幕");
};

const parseTimecode = (value: string): number | null => {
  const match = value.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})$/);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000;
};

const parseSrt = (source: string): Cue[] => {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  return normalized.split(/\n{2,}/).map((block, blockIndex) => {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    const timeLineIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeLineIndex < 0) return null;
    const [startText, endWithSettings] = lines[timeLineIndex].split("-->");
    const endText = endWithSettings?.trim().split(/\s+/)[0] ?? "";
    const start = parseTimecode(startText);
    const end = parseTimecode(endText);
    const text = lines.slice(timeLineIndex + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (start === null || end === null || end <= start || !text) return null;
    return { id: blockIndex + 1, start, end, text } satisfies Cue;
  }).filter((cue): cue is Cue => cue !== null).sort((a, b) => a.start - b.start);
};

const makeHash = async (source: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const contextFingerprint = () => {
  const source = `${seriesInput.value.trim().toLowerCase()}|${episodeNumber()}|${titleInput.value.trim().toLowerCase()}|${eraInput.value.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};

const cacheKey = (hash: string) => `history-xray-analysis-v3:${hash}:${contextFingerprint()}`;

const loadCachedResult = (hash: string): AnalysisResult | null => {
  try {
    const value = localStorage.getItem(cacheKey(hash));
    if (!value) return null;
    const parsed = JSON.parse(value) as AnalysisResult;
    return Array.isArray(parsed.cards) && parsed.meta ? { ...parsed, relationships: Array.isArray(parsed.relationships) ? parsed.relationships : [] } : null;
  } catch {
    return null;
  }
};

const saveCachedResult = (hash: string, result: AnalysisResult) => {
  try {
    localStorage.setItem(cacheKey(hash), JSON.stringify(result));
  } catch {
    // 缓存失败不影响当前观看。
  }
};

const refreshCachedResult = () => {
  cachedResult = subtitleHash && !bypassCache ? loadCachedResult(subtitleHash) : null;
  updateGate();
};

const safeHref = (value: string) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
};

const ensureSafetyIdentifier = () => {
  const key = "history-xray-safety-id";
  const current = localStorage.getItem(key);
  if (current) return current;
  const created = `viewer-${crypto.randomUUID()}`;
  localStorage.setItem(key, created);
  return created;
};

const formatTime = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = Math.floor(seconds % 60);
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
};

const playbackTime = () => demoMode ? demoCurrentTime : video.currentTime;

const setPlaybackTime = (seconds: number) => {
  if (demoMode) {
    demoCurrentTime = Math.max(0, Math.min(37.9, seconds));
    element<HTMLElement>("#demoProgress").style.width = `${demoCurrentTime / 38 * 100}%`;
    element<HTMLElement>("#demoTime").textContent = formatTime(demoCurrentTime);
  } else {
    video.currentTime = Math.max(0, seconds);
  }
  currentCueIndex = -2;
  updatePlayback();
};

const updateDemoButton = () => {
  demoPlayToggle.innerHTML = icon(demoPlaying ? "pause" : "play");
  demoPlayToggle.setAttribute("aria-label", demoPlaying ? "暂停演示" : "继续演示");
};

const tickDemo = (timestamp: number) => {
  if (!demoPlaying || !demoMode) return;
  if (!demoLastFrame) demoLastFrame = timestamp;
  const delta = Math.min(0.1, (timestamp - demoLastFrame) / 1000);
  demoLastFrame = timestamp;
  demoCurrentTime += delta;
  if (demoCurrentTime >= 38) {
    demoCurrentTime = 0;
    currentCueIndex = -2;
  }
  element<HTMLElement>("#demoProgress").style.width = `${demoCurrentTime / 38 * 100}%`;
  element<HTMLElement>("#demoTime").textContent = formatTime(demoCurrentTime);
  updatePlayback();
  demoAnimationFrame = requestAnimationFrame(tickDemo);
};

const setDemoPlaying = (playing: boolean) => {
  demoPlaying = playing;
  demoLastFrame = 0;
  cancelAnimationFrame(demoAnimationFrame);
  updateDemoButton();
  if (playing) demoAnimationFrame = requestAnimationFrame(tickDemo);
};

const stopDemo = () => {
  setDemoPlaying(false);
  demoMode = false;
  demoCurrentTime = 0;
  dropZone.classList.remove("is-demo");
  demoControls.classList.add("is-hidden");
};

const syncDensityState = (announce = false) => {
  document.querySelectorAll<HTMLButtonElement>("[data-density]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.density === knowledgeDensity);
  });
  localStorage.setItem("history-xray-density", knowledgeDensity);
  currentCueIndex = -2;
  updatePlayback();
  if (announce) {
    const labels: Record<KnowledgeDensity, string> = { quiet: "安静：每句最多提示一个重点", standard: "标准：兼顾剧情与理解", curious: "好奇：显示更多可探索词条" };
    showToast(labels[knowledgeDensity]);
  }
};

const startDemo = () => {
  resetProject(false);
  xrayEnabled = true;
  syncXrayState();
  demoMode = true;
  demoCurrentTime = 0;
  seriesInput.value = "太平年";
  episodeInput.value = "6";
  titleInput.value = "北望新朝";
  eraInput.value = "五代至北宋初";
  cues = demoCues;
  entries = demoEntries;
  relationships = demoRelationships;
  analysisComplete = true;
  analysisMeta = { model: "内置演示数据", provider: "fixture", webSearch: false, durationMs: 0, cueCount: demoCues.length };
  analysisAudit = null;
  projectGate.classList.add("is-hidden");
  importPanel.classList.add("is-hidden");
  dropZone.className = "viewer-frame is-ready is-demo";
  appElement.classList.add("experience-ready");
  element<HTMLElement>("#viewerMeta").classList.remove("is-hidden");
  element<HTMLElement>("#viewerBottomBar").classList.add("is-hidden");
  element<HTMLElement>("#videoBadge").textContent = "太平年 · 第 6 集";
  element<HTMLElement>("#cueStatus").textContent = "X-Ray 演示";
  element<HTMLElement>("#projectEmpty").classList.add("is-hidden");
  element<HTMLElement>("#projectReady").classList.remove("is-hidden");
  element<HTMLElement>("#projectName").textContent = "太平年 · 第 6 集 · 北望新朝";
  element<HTMLElement>("#episodeSummary").textContent = "公元960年，吴越君臣正在判断如何面对刚刚建立的宋朝。";
  element<HTMLElement>("#cueCount").textContent = `${cues.length} 句字幕`;
  element<HTMLElement>("#cardCount").textContent = `${entries.length} 个可靠词条`;
  element<HTMLElement>("#sessionLabel").textContent = "太平年 · 第 6 集";
  element<HTMLElement>("#knowledgeButton").classList.remove("is-hidden");
  element<HTMLElement>("#editProjectButton").classList.add("is-hidden");
  cornerToggle.disabled = false;
  element<HTMLElement>("#cornerToggleLabel").classList.remove("is-disabled");
  demoControls.classList.remove("is-hidden");
  renderIndex();
  renderAnalysisAudit();
  currentCueIndex = -2;
  updatePlayback();
  setDemoPlaying(true);
  showToast("X-Ray 已开启：把鼠标停在字幕中的亮色词上");
};

const showImporter = () => {
  projectGate.classList.remove("is-hidden");
  importPanel.classList.remove("is-hidden");
  element<HTMLElement>("#gateIntro").classList.add("is-importing");
  dropZone.classList.add("is-setup");
};

const hideImporter = () => {
  importPanel.classList.add("is-hidden");
  element<HTMLElement>("#gateIntro").classList.remove("is-importing");
};

const clearVideoObjectUrl = () => {
  if (!videoObjectUrl) return;
  URL.revokeObjectURL(videoObjectUrl);
  videoObjectUrl = null;
};

const updateGate = () => {
  element<HTMLElement>("#gateVideoName").textContent = videoFile?.name ?? "MP4、WebM 或 MOV";
  element<HTMLElement>("#videoState").textContent = videoFile ? "已选择" : "未选择";
  element<HTMLElement>("#videoState").classList.toggle("is-ready", Boolean(videoFile));
  element<HTMLElement>("#gateSubtitleName").textContent = subtitleFile ? `${subtitleFile.name} · ${cues.length} 句` : "自动读取整集时间码";
  element<HTMLElement>("#subtitleState").textContent = subtitleFile ? "已读取" : "未选择";
  element<HTMLElement>("#subtitleState").classList.toggle("is-ready", Boolean(subtitleFile));

  const ready = Boolean(videoFile && subtitleFile && cues.length && serviceStatus?.ready);
  analyzeButton.disabled = !ready;
  const hint = element<HTMLElement>("#analyzeHint");
  if (!serviceStatus?.ready) hint.textContent = "历史分析服务尚未连接";
  else if (!videoFile || !subtitleFile) hint.textContent = "请先选择视频和字幕";
  else if (cachedResult) hint.textContent = "发现这份字幕的上次分析结果";
  else hint.textContent = `${cues.length} 句字幕 · 播放时在后台完成核验`;
  analyzeButton.querySelector("strong")!.textContent = cachedResult ? "立即进入上次知识层" : "开始播放并生成 X-Ray";
};

const setServiceStatus = (status: ServiceStatus | null) => {
  serviceStatus = status;
  const serviceLine = element<HTMLDivElement>("#serviceLine");
  const serviceText = element<HTMLSpanElement>("#serviceText");
  const serviceDot = element<HTMLSpanElement>("#serviceDot");
  serviceLine.classList.toggle("is-ready", Boolean(status?.ready));
  serviceLine.classList.toggle("is-error", !status?.ready);
  serviceDot.classList.toggle("is-error", !status?.ready);
  if (!status) serviceText.textContent = "无法连接历史分析服务";
  else if (!status.ready) serviceText.textContent = "历史分析服务尚未配置，请联系管理员";
  else if (status.provider === "fixture") serviceText.textContent = "本地验收服务已连接";
  else if (status.provider === "codex-local") {
    const connectors = status.connectors;
    const capabilities = [status.webSearch ? "来源核验" : "未启用联网核验", status.officialData ? "开放数据展开" : "无开放数据展开", connectors?.cbdbSqlite ? "职官/地名/纪年库" : "远程资料库"];
    serviceText.textContent = `Codex 本地分析已连接 · ${capabilities.join(" + ")}`;
  }
  else {
    const connectors = status.connectors;
    const capabilities = [status.webSearch ? "来源核验" : "未启用联网核验", status.officialData ? "开放数据展开" : "无开放数据展开", connectors?.cbdbSqlite ? "职官/地名/纪年库" : "远程资料库"];
    serviceText.textContent = `历史分析服务已连接 · ${capabilities.join(" + ")}`;
  }
  const connectorState = (id: string, ready: boolean | undefined) => {
    const target = element<HTMLElement>(id);
    target.textContent = ready ? "当前已连接" : "当前未连接";
    target.classList.toggle("is-ready", Boolean(ready));
  };
  element<HTMLElement>("#methodsServiceStatus").textContent = status?.ready
    ? `当前服务正常 · ${status.provider === "codex-local" ? "本地 Codex 分析" : status.provider === "fixture" ? "验收数据" : "模型服务"}`
    : "当前服务未连接；观看页仍可播放本地视频，但不能生成新知识卡。";
  connectorState("#methodShl", status?.connectors?.shl);
  connectorState("#methodCbdb", status?.connectors?.cbdbSqlite);
  connectorState("#methodCnk", status?.connectors?.cnkgraph);
  connectorState("#methodWiki", status?.connectors?.wikidata);
  renderAnalysisAudit();
  updateGate();
};

const refreshServiceStatus = async () => {
  try {
    const response = await fetch("/api/status", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("status failed");
    setServiceStatus(await response.json() as ServiceStatus);
  } catch {
    setServiceStatus(null);
  }
};

const loadVideoFile = (file: File) => {
  const supported = file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
  if (!supported) {
    showToast("请选择 MP4、WebM 或 MOV 视频");
    return;
  }
  clearVideoObjectUrl();
  videoFile = file;
  videoObjectUrl = URL.createObjectURL(file);
  video.src = videoObjectUrl;
  video.load();
  if (!seriesInput.value.trim()) seriesInput.value = file.name.replace(/.[^.]+$/, "").replace(/[-_]?第?\d+集.*$/u, "") || "我的历史剧";
  if (!titleInput.value.trim()) titleInput.value = file.name.replace(/\.[^.]+$/, "");
  dropZone.classList.add("has-video");
  refreshCachedResult();
};

const loadSubtitleFile = async (file: File) => {
  if (!/\.srt$/i.test(file.name) && file.type !== "text/plain" && file.type !== "application/x-subrip") {
    showToast("请选择 SRT 字幕文件");
    return;
  }
  if (file.size > 2_000_000) {
    showToast("字幕超过 2MB，请确认是否选错文件");
    return;
  }
  const bytes = await file.arrayBuffer();
  let source = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (source.includes("�")) {
    try {
      source = new TextDecoder("gb18030", { fatal: false }).decode(bytes);
    } catch {
      // 浏览器不支持 GB18030 时继续用 UTF-8 结果，并由后续格式校验提示用户。
    }
  }
  const parsed = parseSrt(source);
  if (!parsed.length) {
    showToast("没有读到有效字幕，请检查 SRT 时间格式");
    return;
  }
  if (parsed.length > 5000) {
    showToast("字幕超过 5000 句，请按剧集拆分后再分析");
    return;
  }
  subtitleFile = file;
  cues = parsed;
  if (!seriesInput.value.trim()) seriesInput.value = file.name.replace(/\.[^.]+$/, "").replace(/[-_]?第?\d+集.*$/u, "") || "我的历史剧";
  subtitleHash = await makeHash(source);
  bypassCache = false;
  refreshCachedResult();
  showToast(`已读取 ${cues.length} 句字幕${cachedResult ? "，找到上次分析结果" : ""}`);
};

const progressStages = [
  { at: 0, title: "正在读取整集字幕", detail: "先看完整上下文，再判断哪些内容真的值得提示。", step: 0 },
  { at: 24, title: "正在识别并消歧", detail: "区分同名人物、不同朝代的官职和容易混淆的地点。", step: 1 },
  { at: 48, title: "正在核验历史事实", detail: "为每张卡寻找可点击来源，没有依据的内容不会进入播放器。", step: 2 },
  { at: 72, title: "正在写成两句话", detail: "第一句给准确定义，第二句让初中生马上听懂。", step: 3 },
];

const setAnalysisProgress = (percent: number) => {
  const rounded = Math.max(0, Math.min(100, Math.round(percent)));
  element<HTMLElement>("#analysisPercent").textContent = `${rounded}%`;
  element<HTMLElement>("#analysisProgress").style.width = `${rounded}%`;
  const stage = [...progressStages].reverse().find((item) => rounded >= item.at) ?? progressStages[0];
  element<HTMLElement>("#analysisStage").textContent = stage.title;
  element<HTMLElement>("#analysisDetail").textContent = stage.detail;
  document.querySelectorAll<HTMLElement>(".analysis-steps span").forEach((item, index) => {
    item.classList.toggle("is-active", index <= stage.step);
  });
};

const stopProgress = () => {
  window.clearInterval(progressTimer);
  progressTimer = 0;
};

const completeAnalysis = (result: AnalysisResult, fromCache = false) => {
  entries = result.cards;
  relationships = Array.isArray(result.relationships) ? result.relationships : [];
  analysisMeta = result.meta;
  analysisAudit = null;
  evidenceCache.clear();
  analysisComplete = true;
  currentCueIndex = -2;
  analysisMask.classList.remove("is-visible");
  projectGate.classList.add("is-hidden");
  dropZone.classList.remove("is-setup");
  dropZone.classList.remove("is-analyzing");
  dropZone.classList.add("is-ready");
  appElement.classList.add("experience-ready");
  video.controls = true;
  void video.play().catch(() => { /* 浏览器可能要求用户再次点击播放，不影响后台分析。 */ });
  const remembered = currentEpisodeMemory();
  const resumeAt = remembered && (!subtitleHash || !remembered.subtitleHash || remembered.subtitleHash === subtitleHash) ? remembered.progressSeconds : 0;
  video.currentTime = Number.isFinite(resumeAt) ? Math.max(0, Math.min(resumeAt, Number.isFinite(video.duration) ? Math.max(0, video.duration - 1) : resumeAt)) : 0;
  element<HTMLElement>("#viewerMeta").classList.remove("is-hidden");
  element<HTMLElement>("#viewerBottomBar").classList.remove("is-hidden");
  element<HTMLElement>("#editProjectButton").classList.remove("is-hidden");
  element<HTMLElement>("#knowledgeButton").classList.remove("is-hidden");
  element<HTMLElement>("#projectEmpty").classList.add("is-hidden");
  element<HTMLElement>("#projectReady").classList.remove("is-hidden");
  const episodeLabel = `${seriesInput.value.trim() || "未命名剧集"} · 第 ${episodeNumber()} 集`;
  element<HTMLElement>("#projectName").textContent = titleInput.value.trim() ? `${episodeLabel} · ${titleInput.value.trim()}` : episodeLabel;
  element<HTMLElement>("#episodeSummary").textContent = result.episodeSummary || "整集知识层已建立。";
  element<HTMLElement>("#cueCount").textContent = `${cues.length} 句字幕`;
  element<HTMLElement>("#cardCount").textContent = `${entries.length} 个词条`;
  element<HTMLElement>("#sessionLabel").textContent = episodeLabel;
  element<HTMLElement>("#subtitleFilename").textContent = subtitleFile?.name ?? "";
  element<HTMLElement>("#videoBadge").textContent = episodeLabel;
  cornerToggle.disabled = false;
  element<HTMLElement>("#cornerToggleLabel").classList.remove("is-disabled");
  renderIndex();
  renderAnalysisAudit();
  persistEpisode(true);
  renderSeriesMemory();
  updatePlayback();
  showToast(fromCache ? `已恢复本集分析${resumeAt > 1 ? `，接着 ${formatTime(resumeAt)} 看` : ""}` : `整集分析完成：${entries.length} 个词条、${relationships.length} 条真实关系已进入播放器`);
};

const runAnalysis = async () => {
  if (!videoFile || !subtitleFile || !cues.length || !serviceStatus?.ready) return;
  if (!seriesInput.value.trim()) seriesInput.value = titleInput.value.trim() || "我的历史剧";
  if (cachedResult) {
    completeAnalysis(cachedResult, true);
    return;
  }
  analysisController?.abort();
  analysisController = new AbortController();
  projectGate.classList.add("is-hidden");
  dropZone.classList.remove("is-setup");
  dropZone.classList.add("is-ready", "is-analyzing");
  appElement.classList.add("experience-ready");
  video.controls = true;
  void video.play().catch(() => { /* 浏览器可能要求用户再次点击播放，不影响后台分析。 */ });
  element<HTMLElement>("#viewerMeta").classList.remove("is-hidden");
  element<HTMLElement>("#videoBadge").textContent = `${seriesInput.value.trim()} · 第 ${episodeNumber()} 集`;
  analysisMask.classList.add("is-visible");
  setAnalysisProgress(3);
  const startedAt = Date.now();
  progressTimer = window.setInterval(() => {
    const elapsed = Date.now() - startedAt;
    const estimate = 4 + 86 * (1 - Math.exp(-elapsed / 55_000));
    setAnalysisProgress(Math.min(91, estimate));
  }, 900);

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal: analysisController.signal,
      body: JSON.stringify({
        cues,
        context: {
          title: [seriesInput.value.trim(), `第 ${episodeNumber()} 集`, titleInput.value.trim()].filter(Boolean).join(" · "),
          era: eraInput.value.trim(),
          audience: "中国初中生",
        },
        safetyIdentifier: ensureSafetyIdentifier(),
      }),
    });
    let payload: AnalysisResult & { error?: { message?: string } };
    try {
      payload = await response.json() as AnalysisResult & { error?: { message?: string } };
    } catch {
      throw new Error("历史分析服务返回格式异常，请稍后重试");
    }
    if (!response.ok) throw new Error(payload.error?.message || "整集分析失败");
    setAnalysisProgress(100);
    if (subtitleHash) saveCachedResult(subtitleHash, payload);
    bypassCache = false;
    window.setTimeout(() => completeAnalysis(payload), 260);
  } catch (error) {
    analysisMask.classList.remove("is-visible");
    dropZone.classList.remove("is-analyzing");
    projectGate.classList.remove("is-hidden");
    importPanel.classList.remove("is-hidden");
    element<HTMLElement>("#gateIntro").classList.add("is-importing");
    if (error instanceof DOMException && error.name === "AbortError") showToast("已取消整集分析");
    else showToast(error instanceof Error ? error.message : "整集分析失败，请重试");
  } finally {
    stopProgress();
    analysisController = null;
  }
};

const kindPriority: Record<KnowledgeKind, number> = {
  人物: 10, 事件: 9, 官职: 8, 制度: 8, 典故: 8, 政权: 7, 机构: 7, 地点: 6, 年代: 5,
};

const entriesForCue = (cueId: number) => entries
  .filter((entry) => entry.cueIds.includes(cueId))
  .sort((a, b) => kindPriority[b.kind] - kindPriority[a.kind] || (a.confidence === "high" ? -1 : 1))
  .slice(0, knowledgeDensity === "quiet" ? 1 : knowledgeDensity === "standard" ? 2 : 5);

const matchesForCue = (cue: Cue): Match[] => {
  const terms = entriesForCue(cue.id).flatMap((entry) => [...new Set([entry.mention, entry.title, ...entry.aliases])]
    .filter(Boolean).map((term) => ({ term, entry })))
    .sort((a, b) => b.term.length - a.term.length || kindPriority[b.entry.kind] - kindPriority[a.entry.kind]);
  const matches: Match[] = [];
  let cursor = 0;
  while (cursor < cue.text.length) {
    const hit = terms.find(({ term }) => cue.text.startsWith(term, cursor));
    if (!hit) {
      cursor += 1;
      continue;
    }
    matches.push({ start: cursor, end: cursor + hit.term.length, text: hit.term, entry: hit.entry });
    cursor += hit.term.length;
  }
  return matches;
};

const highlightedText = (cue: Cue) => {
  if (!xrayEnabled) return escapeHtml(cue.text);
  const matches = matchesForCue(cue);
  if (!matches.length) return escapeHtml(cue.text);
  let html = "";
  let cursor = 0;
  for (const match of matches) {
    html += escapeHtml(cue.text.slice(cursor, match.start));
    html += `<button class="entity-token" type="button" data-entry="${escapeHtml(match.entry.id)}">${escapeHtml(match.text)}</button>`;
    cursor = match.end;
  }
  return html + escapeHtml(cue.text.slice(cursor));
};

const hideKnowledgeCard = (force = false) => {
  if (cardLocked && !force) return;
  window.clearTimeout(hideCardTimer);
  hoverCard.classList.remove("is-visible");
  hoverCard.setAttribute("aria-hidden", "true");
  hoverCard.inert = true;
  if (force) cardLocked = false;
};

const showKnowledgeCard = (entry: KnowledgeEntry, anchor: HTMLElement, lock = false) => {
  if (!xrayEnabled) return;
  window.clearTimeout(hideCardTimer);
  cardLocked = lock;
  activeCardEntry = entry;
  element<HTMLElement>("#cardKind").textContent = entry.kind;
  element<HTMLElement>("#cardEra").textContent = entry.era;
  element<HTMLElement>("#cardTitle").textContent = entry.title;
  element<HTMLElement>("#cardDefinition").textContent = entry.definition;
  element<HTMLElement>("#cardVivid").textContent = entry.vivid;
  const previous = previousAppearances(entry);
  const cardMemory = element<HTMLElement>("#cardMemory");
  cardMemory.classList.toggle("is-hidden", previous.length === 0);
  cardMemory.innerHTML = previous.length
    ? `<span>你见过${entry.kind === "人物" ? "他" : "它"}</span><strong>第 ${previous.at(-1)!.episodeNumber} 集首次出现</strong>`
    : "";
  const momentIndex = currentCueIndex >= 0 ? currentCueIndex : Math.max(0, cues.findIndex((cue) => entry.cueIds.includes(cue.id)));
  const momentRelations = relationships.filter((relation) => {
    const revealIndex = cues.findIndex((cue) => cue.id === relation.revealedAtCueId);
    return revealIndex >= 0 && revealIndex <= momentIndex && (relation.subject === entry.title || relation.object === entry.title);
  }).slice(0, 3);
  const cardRelations = element<HTMLElement>("#cardRelations");
  cardRelations.classList.toggle("is-hidden", momentRelations.length === 0);
  cardRelations.innerHTML = momentRelations.length
    ? `<span>当前关系</span>${momentRelations.map((relation) => `<p><strong>${escapeHtml(relation.subject === entry.title ? relation.object : relation.subject)}</strong><i>${escapeHtml(relation.relation)}</i></p>`).join("")}`
    : "";
  element<HTMLElement>("#cardDeepDive").querySelector("small")!.textContent = entry.kind === "人物"
    ? "查看数据库记录、字幕依据和解释边界"
    : "查看原始记录、字幕依据和解释边界";
  const sources = entry.sources.flatMap((source) => {
    const href = safeHref(source.url);
    return href ? [{ ...source, url: href }] : [];
  });
  element<HTMLElement>("#cardSources").innerHTML = sources.length
    ? sources.map((source, index) =>
      `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a>${index < sources.length - 1 ? " · " : ""}`
    ).join("")
    : "来源暂不可用";
  hoverCard.classList.add("is-visible");
  hoverCard.setAttribute("aria-hidden", "false");
  hoverCard.inert = false;
  hoverCard.style.left = "24px";
  hoverCard.style.top = "24px";
  requestAnimationFrame(() => {
    const playerBox = dropZone.getBoundingClientRect();
    const anchorBox = anchor.getBoundingClientRect();
    const cardBox = hoverCard.getBoundingClientRect();
    const preferredLeft = anchorBox.left - playerBox.left + anchorBox.width / 2 - cardBox.width / 2;
    const left = Math.max(18, Math.min(preferredLeft, playerBox.width - cardBox.width - 18));
    const preferredTop = anchorBox.top - playerBox.top - cardBox.height - 22;
    hoverCard.style.left = `${left}px`;
    hoverCard.style.top = `${preferredTop > 58 ? preferredTop : 62}px`;
  });
};

const evidenceStatusLabel: Record<EvidenceRecord["status"], string> = {
  official_live: "官方实时记录",
  structured_snapshot: "结构化资料快照",
  matched_candidate: "姓名与时代匹配",
  verified_web: "联网核验来源",
};

const cueForEvidence = (entry: KnowledgeEntry) => {
  const current = currentCueIndex >= 0 ? cues[currentCueIndex] : null;
  if (current && entry.cueIds.includes(current.id)) return current;
  return firstCueForEntry(entry) ?? null;
};

const closeEvidence = (resume = true) => {
  evidenceController?.abort();
  evidenceController = null;
  evidenceStage.classList.remove("is-visible");
  evidenceStage.setAttribute("aria-hidden", "true");
  evidenceStage.inert = true;
  document.body.classList.remove("evidence-open");
  if (resume && videoWasPlayingBeforeEvidence && !demoMode) void video.play();
  videoWasPlayingBeforeEvidence = false;
};

const openMethods = () => {
  playbackWasActiveBeforeMethods = demoMode ? demoPlaying : !video.paused;
  if (demoMode) setDemoPlaying(false);
  else video.pause();
  hideKnowledgeCard(true);
  closeEvidence(false);
  methodsPage.classList.add("is-visible");
  methodsPage.setAttribute("aria-hidden", "false");
  methodsPage.inert = false;
  document.body.classList.add("methods-open");
  renderAnalysisAudit();
  methodsPage.scrollTop = 0;
};

const closeMethods = (resume = true) => {
  methodsPage.classList.remove("is-visible");
  methodsPage.setAttribute("aria-hidden", "true");
  methodsPage.inert = true;
  document.body.classList.remove("methods-open");
  if (resume && playbackWasActiveBeforeMethods) {
    if (demoMode) setDemoPlaying(true);
    else void video.play();
  }
  playbackWasActiveBeforeMethods = false;
};

const connectorSummary = () => {
  const connectors = serviceStatus?.connectors;
  if (!connectors) return "未取得连接状态";
  const labels = [
    [connectors.shl, "上图"],
    [connectors.cbdbSqlite, "CBDB"],
    [connectors.cnkgraph, "CNKGraph"],
    [connectors.wikidata, "Wikidata"],
  ] as const;
  const ready = labels.filter(([connected]) => connected).map(([, label]) => label);
  return `${ready.length}/${labels.length} 已连接${ready.length ? ` · ${ready.join("、")}` : ""}`;
};

const currentReceipt = () => {
  const linkedCards = entries.filter((entry) => entry.sources.some((source) => Boolean(safeHref(source.url)))).length;
  const relationEvidence = relationships.filter((relation) => relation.evidenceCueIds.length > 0 && (relation.basis === "subtitle_explicit" || Boolean(safeHref(relation.sourceUrl)))).length;
  return {
    schema: "history-xray-analysis-receipt-v1",
    generatedAt: new Date().toISOString(),
    mode: demoMode ? "built_in_demo" : "live_analysis",
    project: {
      series: seriesInput.value.trim() || "未命名剧集",
      episode: episodeNumber(),
      title: titleInput.value.trim(),
      era: eraInput.value.trim(),
    },
    input: {
      subtitleFile: subtitleFile?.name ?? (demoMode ? "内置演示字幕" : ""),
      subtitleSha256: subtitleHash || null,
      cueCount: cues.length,
    },
    analysis: {
      requestId: analysisMeta?.requestId ?? null,
      provider: analysisMeta?.provider ?? null,
      model: analysisMeta?.model ?? null,
      durationMs: analysisMeta?.durationMs ?? null,
      webSearch: analysisMeta?.webSearch ?? false,
      cardCount: entries.length,
      linkedCardCount: linkedCards,
      linkedCardCoverage: entries.length ? Math.round(linkedCards / entries.length * 100) : 0,
      relationshipCount: relationships.length,
      evidencedRelationshipCount: relationEvidence,
    },
    connectors: serviceStatus?.connectors ?? null,
    cards: entries.map((entry) => ({ id: entry.id, title: entry.title, kind: entry.kind, era: entry.era, confidence: entry.confidence, cueIds: entry.cueIds, sources: entry.sources })),
    relationships,
    evidenceAudit: analysisAudit,
  };
};

const renderAnalysisAudit = () => {
  const empty = element<HTMLElement>("#auditEmpty");
  const ready = element<HTMLElement>("#auditReady");
  const hasAnalysis = analysisComplete && entries.length > 0;
  empty.classList.toggle("is-hidden", hasAnalysis);
  ready.classList.toggle("is-hidden", !hasAnalysis);
  if (!hasAnalysis) return;

  const receipt = currentReceipt();
  const linkedCoverage = receipt.analysis.linkedCardCoverage;
  element<HTMLElement>("#auditMode").textContent = demoMode ? "内置体验 · 不算现场生成" : "本次真实生成";
  element<HTMLElement>("#auditMode").classList.toggle("is-demo", demoMode);
  element<HTMLElement>("#auditProject").textContent = [receipt.project.series, `第 ${receipt.project.episode} 集`, receipt.project.title].filter(Boolean).join(" · ");
  element<HTMLElement>("#auditRequest").textContent = demoMode
    ? "用于熟悉交互；导入自己的 SRT 后才会生成请求编号"
    : `请求 ${receipt.analysis.requestId || "本地缓存恢复"}`;
  element<HTMLElement>("#auditTimestamp").textContent = analysisAudit
    ? `核验于 ${new Date(analysisAudit.generatedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`
    : "等待逐条核验";
  element<HTMLElement>("#auditCueCount").textContent = String(receipt.input.cueCount);
  element<HTMLElement>("#auditCardCount").textContent = String(receipt.analysis.cardCount);
  element<HTMLElement>("#auditSourceCoverage").textContent = `${linkedCoverage}%`;
  element<HTMLElement>("#auditRelationCount").textContent = `${receipt.analysis.evidencedRelationshipCount}/${receipt.analysis.relationshipCount}`;
  element<HTMLElement>("#auditHash").textContent = receipt.input.subtitleSha256 ? `${receipt.input.subtitleSha256.slice(0, 16)}…` : "内置演示无文件指纹";
  element<HTMLElement>("#auditEngine").textContent = `${receipt.analysis.provider || "未知"} · ${receipt.analysis.model || "未记录"}`;
  element<HTMLElement>("#auditDuration").textContent = receipt.analysis.durationMs === null ? "未记录" : receipt.analysis.durationMs === 0 ? "内置演示" : `${(receipt.analysis.durationMs / 1000).toFixed(1)} 秒`;
  element<HTMLElement>("#auditConnectorSummary").textContent = connectorSummary();

  const button = element<HTMLButtonElement>("#runAuditButton");
  button.disabled = auditRunning;
  button.textContent = auditRunning ? "正在逐条核验…" : analysisAudit ? "重新核验全部词条" : "核验全部词条";
  element<HTMLButtonElement>("#auditSpotcheckButton").disabled = auditRunning || entries.length === 0;
  element<HTMLButtonElement>("#downloadAuditButton").disabled = auditRunning;

  const results = element<HTMLElement>("#auditResults");
  if (!analysisAudit) {
    element<HTMLElement>("#auditProgressLabel").textContent = auditRunning ? "正在连接开放数据" : "尚未逐条核验";
    element<HTMLElement>("#auditProgressValue").textContent = auditRunning ? "0%" : "—";
    element<HTMLElement>("#auditProgressBar").style.width = auditRunning ? "2%" : "0";
    element<HTMLElement>("#auditProgressCopy").textContent = "点击“核验全部词条”，系统会逐条请求真实证据接口，并保留未命中与失败。";
    results.innerHTML = "";
    return;
  }
  const verifiedRate = analysisAudit.checked ? Math.round(analysisAudit.structuredHits / analysisAudit.checked * 100) : 0;
  element<HTMLElement>("#auditProgressLabel").textContent = "逐条核验完成";
  element<HTMLElement>("#auditProgressValue").textContent = `${verifiedRate}% 结构化命中`;
  element<HTMLElement>("#auditProgressBar").style.width = "100%";
  element<HTMLElement>("#auditProgressCopy").textContent = `${analysisAudit.checked} 个词条全部实际请求：${analysisAudit.structuredHits} 个命中结构化记录，${analysisAudit.sourceOnly} 个仅保留核验来源，${analysisAudit.failed} 个读取失败或无记录。`;
  results.innerHTML = analysisAudit.entries.map((item) => `<button type="button" class="audit-result result-${item.status}" data-audit-entry="${escapeHtml(item.id)}" aria-label="抽查${escapeHtml(item.title)}"><i></i><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.kind)} · ${item.structuredRecords} 条结构化记录 · ${item.sourceRecords} 条来源</small></div><span>${item.status === "verified" ? "已命中" : item.status === "source_only" ? "仅来源" : "未命中"}</span></button>`).join("");
};

const updateAuditProgress = (checked: number, total: number, title: string) => {
  const percent = total ? Math.round(checked / total * 100) : 0;
  element<HTMLElement>("#auditProgressLabel").textContent = checked ? `已核验 ${checked}/${total}` : "正在连接开放数据";
  element<HTMLElement>("#auditProgressValue").textContent = `${percent}%`;
  element<HTMLElement>("#auditProgressBar").style.width = `${Math.max(2, percent)}%`;
  element<HTMLElement>("#auditProgressCopy").textContent = title ? `刚刚完成：${title}` : "正在逐条请求真实证据接口。";
};

const runAnalysisAudit = async () => {
  if (auditRunning || !analysisComplete || !entries.length) return;
  auditRunning = true;
  analysisAudit = null;
  auditController?.abort();
  auditController = new AbortController();
  renderAnalysisAudit();
  const audited: AuditEntry[] = [];
  const batchSize = 4;
  try {
    for (let index = 0; index < entries.length; index += batchSize) {
      const batch = entries.slice(index, index + batchSize);
      const batchResults = await Promise.all(batch.map(async (entry): Promise<AuditEntry> => {
        try {
          let detail = evidenceCache.get(entry.id);
          if (!detail) {
            const response = await fetch("/api/evidence", {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              signal: auditController?.signal,
              body: JSON.stringify({ entry: { ...entry, contextText: firstCueForEntry(entry)?.text || "" } }),
            });
            const payload = await response.json() as EvidenceDetail & { error?: { message?: string } };
            if (!response.ok) throw new Error(payload.error?.message || "开放数据读取失败");
            detail = payload;
            evidenceCache.set(entry.id, payload);
          }
          const structuredRecords = detail.records.filter((record) => record.status !== "verified_web").length;
          const officialRecords = detail.records.filter((record) => record.status === "official_live").length;
          const sourceRecords = detail.records.filter((record) => record.status === "verified_web").length;
          return { id: entry.id, title: entry.title, kind: entry.kind, structuredRecords, officialRecords, sourceRecords, limitations: detail.limitations.length, status: structuredRecords > 0 ? "verified" : detail.records.length > 0 ? "source_only" : "failed" };
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") throw error;
          return { id: entry.id, title: entry.title, kind: entry.kind, structuredRecords: 0, officialRecords: 0, sourceRecords: 0, limitations: 1, status: "failed" };
        }
      }));
      audited.push(...batchResults);
      updateAuditProgress(audited.length, entries.length, audited.at(-1)?.title || "");
    }
    analysisAudit = {
      generatedAt: new Date().toISOString(),
      checked: audited.length,
      structuredHits: audited.filter((item) => item.status === "verified").length,
      officialHits: audited.filter((item) => item.officialRecords > 0).length,
      sourceOnly: audited.filter((item) => item.status === "source_only").length,
      failed: audited.filter((item) => item.status === "failed").length,
      entries: audited,
    };
    showToast(`核验完成：${analysisAudit.structuredHits}/${analysisAudit.checked} 个词条命中结构化记录`);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) showToast("本集核验中断，可稍后重新运行");
  } finally {
    auditRunning = false;
    auditController = null;
    renderAnalysisAudit();
  }
};

const spotcheckAuditEntry = (requestedId = "") => {
  if (!entries.length) return;
  const verifiedIds = analysisAudit?.entries.filter((item) => item.status === "verified").map((item) => item.id) ?? [];
  const candidates = entries.filter((entry) => verifiedIds.includes(entry.id));
  const pool = (candidates.length ? candidates : entries).slice().sort((first, second) => {
    const score = (entry: KnowledgeEntry) => {
      const hasMemory = previousAppearances(entry).length > 0;
      const hasRelation = relationships.some((relation) => relation.subject === entry.title || relation.object === entry.title);
      return (entry.kind === "人物" ? 10 : 0) + (hasMemory ? 8 : 0) + (hasRelation ? 6 : 0) + (entry.kind === "典故" ? 2 : 0);
    };
    return score(second) - score(first);
  });
  const entry = entries.find((item) => item.id === requestedId) ?? pool[0]!;
  const cue = firstCueForEntry(entry);
  if (!cue) return;
  closeMethods(false);
  if (demoMode) setDemoPlaying(false);
  else video.pause();
  setPlaybackTime(Math.max(0, cue.start - subtitleOffset + 0.05));
  currentCueIndex = -2;
  updatePlayback();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const token = subtitleLayer.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entry.id)}"]`);
    if (token) showKnowledgeCard(entry, token, true);
    else void openEvidence(entry);
  }));
  showToast(`现场抽查：${entry.title} · 已跳到首次出现位置`);
};

const downloadAnalysisReceipt = () => {
  if (!analysisComplete) return;
  const receipt = currentReceipt();
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safeName = `${receipt.project.series}-第${receipt.project.episode}集-XRay运行收据`.replace(/[\\/:*?"<>|]/g, "-");
  anchor.href = url;
  anchor.download = `${safeName}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  showToast("运行收据已下载：包含字幕指纹、请求编号和逐条核验结果");
};

const renderEvidenceShell = (entry: KnowledgeEntry) => {
  const momentCue = cueForEvidence(entry);
  const currentTime = momentCue?.start ?? playbackTime() + subtitleOffset;
  const appearances = entry.cueIds
    .map((cueId) => cues.find((cue) => cue.id === cueId))
    .filter((cue): cue is Cue => Boolean(cue))
    .sort((a, b) => a.start - b.start);
  const seenAppearances = appearances.filter((cue) => cue.start <= currentTime + 0.01);
  const firstSeen = appearances[0];
  const quote = momentCue?.text ?? entry.mention;
  const mentionIndex = quote.indexOf(entry.mention);
  element<HTMLElement>("#evidenceMomentTime").textContent = formatTime(momentCue?.start ?? playbackTime());
  element<HTMLElement>("#evidenceQuote").innerHTML = mentionIndex >= 0
    ? `${escapeHtml(quote.slice(0, mentionIndex))}<mark>${escapeHtml(entry.mention)}</mark>${escapeHtml(quote.slice(mentionIndex + entry.mention.length))}`
    : escapeHtml(quote);
  element<HTMLElement>("#evidenceAppearance").textContent = `你在本集第 ${Math.max(1, seenAppearances.length)} 次见到${entry.kind === "人物" ? "他" : "它"}`;
  element<HTMLElement>("#evidenceFirstSeen").textContent = firstSeen ? `第一次见到 ${formatTime(firstSeen.start)}` : "首次出现时间未找到";
  const previous = previousAppearances(entry);
  const previousMemory = element<HTMLElement>("#evidencePreviousMemory");
  previousMemory.classList.toggle("is-hidden", previous.length === 0);
  previousMemory.innerHTML = previous.length ? `<span>跨集记忆</span><strong>第 ${previous.at(-1)!.episodeNumber} 集见过${entry.kind === "人物" ? "他" : "它"}</strong><small>最早是第 ${previous[0]!.episodeNumber} 集 · 只保留已经播放过的内容</small>` : "";
  element<HTMLElement>("#appearanceTrack").innerHTML = seenAppearances.map((cue, index) => `
    <button type="button" data-evidence-seek="${cue.start}" class="${cue.id === momentCue?.id ? "is-current" : ""}">
      <i></i><span>第 ${index + 1} 次</span><time>${formatTime(cue.start)}</time>
    </button>`).join("");
  element<HTMLElement>("#evidenceKind").textContent = entry.kind;
  element<HTMLElement>("#evidenceEra").textContent = entry.era;
  element<HTMLElement>("#evidenceTitle").textContent = entry.title;
  element<HTMLElement>("#evidenceDefinition").textContent = entry.definition;
  element<HTMLElement>("#evidenceVivid").textContent = entry.vivid;
  element<HTMLElement>("#profileSectionTitle").textContent = entry.kind === "人物" ? "资料库详情" : "结构化详情";
  element<HTMLElement>("#profileSectionCopy").textContent = entry.kind === "人物" ? "别名、任官和地点记录按需展开" : "当前来源开放的结构化字段";
  element<HTMLElement>("#relationSectionTitle").textContent = entry.kind === "人物" ? "当前已知关系" : "当前剧情关联";
  element<HTMLElement>("#relationSectionCopy").textContent = entry.kind === "人物" ? "只显示此刻已经揭示且有依据的关系" : "只显示此刻已经出现的相关人物";
  element<HTMLElement>("#evidenceGeneratedAt").textContent = "正在连接真实数据记录";
  evidenceLoading.innerHTML = `<span></span><div><strong>正在读取原始记录</strong><small>连接上海图书馆、CBDB 与本次核验来源</small></div>`;
  evidenceLoading.classList.remove("is-hidden");
  evidenceContent.classList.add("is-hidden");
  element<HTMLElement>("#spineNodes").innerHTML = `
    <span><i>01</i><strong>剧情字幕</strong><small>${formatTime(momentCue?.start ?? 0)} · 第 ${Math.max(1, seenAppearances.length)} 次出现</small></span>
    <span class="is-loading"><i>02</i><strong>开放数据</strong><small>正在连接</small></span>
    <span class="is-loading"><i>03</i><strong>${entry.kind === "人物" ? "人物关系" : "剧情关联"}</strong><small>正在连接</small></span>
    <span class="is-loading"><i>04</i><strong>史料出处</strong><small>正在连接</small></span>`;
};

const renderEvidenceRecords = (records: EvidenceRecord[]) => {
  const container = element<HTMLElement>("#evidenceRecords");
  container.innerHTML = records.length ? records.map((record, index) => {
    const url = safeHref(record.url);
    return `<article class="data-record record-${record.status}">
      <div class="record-topline"><span>${String(index + 1).padStart(2, "0")}</span><strong>${escapeHtml(evidenceStatusLabel[record.status])}</strong></div>
      <p class="record-provider">${escapeHtml(record.provider)}</p>
      <h4>${escapeHtml(record.title)}</h4>
      <p>${escapeHtml(record.fact)}</p>
      <dl>${record.fields.map((field) => `<div><dt>${escapeHtml(field.label)}</dt><dd>${escapeHtml(field.value)}</dd></div>`).join("")}</dl>
      ${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">打开原始记录 ${icon("arrow")}</a>` : ""}
      <small>${escapeHtml(record.dataset)} · ${escapeHtml(record.recordId)}</small>
    </article>`;
  }).join("") : `<div class="evidence-empty">这类词条目前只有知识卡核验结果，还没有命中可展开的结构化记录。</div>`;
};

const renderProfileFacets = (detail: EvidenceDetail) => {
  const aliases = detail.aliases.length
    ? `<div class="facet-group"><h4>名字与称呼</h4><div class="alias-cloud">${detail.aliases.map((alias) => `<span><strong>${escapeHtml(alias.name)}</strong><small>${escapeHtml(alias.type)}</small></span>`).join("")}</div></div>`
    : "";
  const offices = detail.offices.length
    ? `<details class="facet-details"><summary>完整任官记录 <span>${detail.offices.length} 条 · 可能超出当前剧情</span></summary><div>${detail.offices.map((office) => `<article><strong>${escapeHtml(office.name)}</strong><span>${escapeHtml(office.period)} · ${escapeHtml(office.place)}</span><small>${escapeHtml(office.source)}</small></article>`).join("")}</div></details>`
    : "";
  const places = detail.places.length
    ? `<details class="facet-details"><summary>地点记录 <span>${detail.places.length} 条</span></summary><div>${detail.places.map((place) => `<article><strong>${escapeHtml(place.name)}</strong><span>${escapeHtml(place.type)} · ${escapeHtml(place.period)}</span><small>${escapeHtml(place.source)}</small></article>`).join("")}</div></details>`
    : "";
  element<HTMLElement>("#profileFacets").innerHTML = aliases || offices || places
    ? `${aliases}${offices}${places}`
    : `<div class="evidence-empty">当前来源没有开放更多结构化字段。</div>`;
};

const renderStructuredEvidence = (detail: EvidenceDetail) => {
  const section = element<HTMLElement>("#structuredEvidenceSection");
  const container = element<HTMLElement>("#structuredEvidence");
  section.classList.toggle("is-hidden", detail.sections.length === 0);
  container.innerHTML = detail.sections.map((group) => `<article class="structured-group">
    <header><span>${escapeHtml(group.title)}</span><small>${escapeHtml(group.subtitle)}</small></header>
    <div>${group.items.map((item) => {
      const url = safeHref(item.url || "");
      return `<section><label>${escapeHtml(item.label)}</label><strong>${escapeHtml(item.value)}</strong>${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">打开原始记录 ${icon("arrow")}</a>` : ""}</section>`;
    }).join("")}</div>
  </article>`).join("");
};

const renderEvidenceRelations = (entry: KnowledgeEntry, detail: EvidenceDetail) => {
  const momentCue = cueForEvidence(entry);
  const momentIndex = Math.max(0, momentCue ? cues.findIndex((cue) => cue.id === momentCue.id) : currentCueIndex);
  const knownPeople = entries.filter((candidate) => candidate.kind === "人物" && cues.findIndex((cue) => cue.id === firstCueForEntry(candidate)?.id) <= momentIndex);
  const knownNames = new Set(knownPeople.flatMap((candidate) => [candidate.title, candidate.mention, ...candidate.aliases]));
  const currentRelations = relationships.filter((relation) => {
    const revealIndex = cues.findIndex((cue) => cue.id === relation.revealedAtCueId);
    return revealIndex >= 0 && revealIndex <= momentIndex && knownNames.has(relation.subject) && knownNames.has(relation.object)
      && (relation.subject === entry.title || relation.object === entry.title);
  }).map((relation) => ({
    name: relation.subject === entry.title ? relation.object : relation.subject,
    relation: relation.relation,
    source: `${relation.basis === "subtitle_explicit" ? "剧情明确说出" : relation.basis === "structured_data" ? "结构化数据" : "史料核验"} · ${relation.sourceLabel}`,
    url: relation.sourceUrl,
    tone: "data",
    explanation: relation.explanation,
  }));
  const priorRelations = (currentSeries()?.episodes ?? []).filter((episode) => episode.episodeNumber < episodeNumber()).flatMap((episode) => episode.relationships
    .filter((relation) => {
      if (relation.subject !== entry.title && relation.object !== entry.title) return false;
      const otherName = relation.subject === entry.title ? relation.object : relation.subject;
      return knownNames.has(otherName);
    })
    .map((relation) => ({
      name: relation.subject === entry.title ? relation.object : relation.subject,
      relation: relation.relation,
      source: `第 ${episode.episodeNumber} 集已确认 · ${relation.sourceLabel}`,
      url: relation.sourceUrl,
      tone: "memory",
      explanation: relation.explanation,
    })));
  const databaseRelations = detail.relations.filter((relation) => knownNames.has(relation.name)).map((relation) => ({
    name: relation.name, relation: relation.relation, source: `CBDB 明确关系字段 · ${relation.source}`, url: relation.url, tone: "data", explanation: "这条关系直接来自 CBDB 的亲属或社会关系字段。",
  }));
  const items = [...databaseRelations, ...currentRelations, ...priorRelations]
    .filter((item, index, all) => all.findIndex((other) => other.name === item.name && other.relation === item.relation) === index).slice(0, 8);
  element<HTMLElement>("#evidenceRelations").innerHTML = items.length ? items.map((item) => {
    const url = safeHref(item.url);
    return `<article class="relation-item relation-${item.tone}"><i></i><div><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.relation)}</span><p>${escapeHtml(item.explanation)}</p><small>${escapeHtml(item.source)}</small></div>${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="打开${escapeHtml(item.name)}的记录">${icon("arrow")}</a>` : ""}</article>`;
  }).join("") : `<div class="evidence-empty">当前没有“双方已出场、且有明确证据”的关系。相邻字幕不会被算成关系。</div>`;
};

const renderSourceLedger = (detail: EvidenceDetail) => {
  element<HTMLElement>("#sourceLedger").innerHTML = detail.sourceLedger.length ? detail.sourceLedger.map((source, index) => {
    const url = safeHref(source.url);
    return `<article><span>${String(index + 1).padStart(2, "0")}</span><div><strong>${escapeHtml(source.title)}</strong><small>${escapeHtml(source.locator)}</small></div>${url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">查看 ${icon("arrow")}</a>` : `<em>仅有目录坐标</em>`}</article>`;
  }).join("") : `<div class="evidence-empty">来源只提供了核验链接，没有开放页码或目录坐标。</div>`;
  element<HTMLElement>("#evidenceLimitations").innerHTML = detail.limitations.length
    ? `<strong>数据边界</strong>${detail.limitations.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}`
    : "";
};

const renderEvidenceDetail = (entry: KnowledgeEntry, detail: EvidenceDetail) => {
  const officialCount = detail.records.filter((record) => record.status === "official_live").length;
  const structuredCount = detail.records.filter((record) => record.status !== "verified_web").length;
  element<HTMLElement>("#evidenceGeneratedAt").textContent = `读取于 ${new Date(detail.generatedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}`;
  element<HTMLElement>("#spineNodes").innerHTML = `
    <span><i>01</i><strong>剧情字幕</strong><small>${entry.cueIds.length} 个关联时间点</small></span>
    <span class="is-ready"><i>02</i><strong>开放数据</strong><small>${structuredCount} 个结构化坐标${officialCount ? ` · ${officialCount} 个上图实体` : ""}</small></span>
    <span class="is-ready"><i>03</i><strong>${entry.kind === "人物" ? "人物关系" : "剧情关联"}</strong><small>${detail.relations.length} 条字段记录</small></span>
    <span class="is-ready"><i>04</i><strong>史料出处</strong><small>${detail.sourceLedger.length} 条来源坐标</small></span>`;
  renderEvidenceRecords(detail.records);
  renderProfileFacets(detail);
  renderEvidenceRelations(entry, detail);
  renderStructuredEvidence(detail);
  renderSourceLedger(detail);
  evidenceLoading.classList.add("is-hidden");
  evidenceContent.classList.remove("is-hidden");
};

const openEvidence = async (entry: KnowledgeEntry) => {
  activeCardEntry = entry;
  videoWasPlayingBeforeEvidence = demoMode ? demoPlaying : !video.paused;
  hideKnowledgeCard(true);
  renderEvidenceShell(entry);
  evidenceStage.classList.add("is-visible");
  evidenceStage.setAttribute("aria-hidden", "false");
  evidenceStage.inert = false;
  document.body.classList.add("evidence-open");
  evidenceStage.scrollTop = 0;
  const cached = evidenceCache.get(entry.id);
  if (cached) {
    renderEvidenceDetail(entry, cached);
    return;
  }
  evidenceController?.abort();
  evidenceController = new AbortController();
  try {
    const response = await fetch("/api/evidence", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal: evidenceController.signal,
      body: JSON.stringify({ entry: { ...entry, contextText: cueForEvidence(entry)?.text || "" } }),
    });
    const payload = await response.json() as EvidenceDetail & { error?: { message?: string } };
    if (!response.ok) throw new Error(payload.error?.message || "开放数据读取失败");
    evidenceCache.set(entry.id, payload);
    renderEvidenceDetail(entry, payload);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return;
    evidenceLoading.innerHTML = `<span class="is-error"></span><div><strong>历史背面暂时没有翻开</strong><small>${escapeHtml(error instanceof Error ? error.message : "开放数据读取失败")}</small></div>`;
  } finally {
    evidenceController = null;
  }
};

const bindEntityTokens = () => {
  subtitleLayer.querySelectorAll<HTMLButtonElement>(".entity-token").forEach((token) => {
    const entry = entries.find((item) => item.id === token.dataset.entry);
    if (!entry) return;
    token.addEventListener("pointerenter", () => showKnowledgeCard(entry, token));
    token.addEventListener("pointerleave", () => {
      hideCardTimer = window.setTimeout(() => hideKnowledgeCard(), 140);
    });
    token.addEventListener("focus", () => showKnowledgeCard(entry, token));
    token.addEventListener("blur", () => hideKnowledgeCard());
    token.addEventListener("click", (event) => {
      event.stopPropagation();
      showKnowledgeCard(entry, token, true);
    });
  });
};

const setCorner = (cue: Cue | null) => {
  if (!analysisComplete || !xrayEnabled || !cornerToggle.checked) {
    knowledgeCorner.classList.add("is-off");
    return;
  }
  const entry = cue ? entriesForCue(cue.id).find((item) => item.corner) : null;
  if (!entry) {
    knowledgeCorner.classList.add("is-off");
    return;
  }
  cornerText.textContent = entry.corner;
  knowledgeCorner.classList.remove("is-off");
};

const updatePlayback = () => {
  if (!analysisComplete) return;
  const subtitleTime = playbackTime() + subtitleOffset;
  const nextCueIndex = cues.findIndex((cue) => subtitleTime >= cue.start && subtitleTime <= cue.end);
  if (nextCueIndex === currentCueIndex) return;
  currentCueIndex = nextCueIndex;
  hideKnowledgeCard(true);
  const cue = nextCueIndex >= 0 ? cues[nextCueIndex] : null;
  if (!cue) {
    subtitleLayer.classList.remove("is-visible");
    subtitleLayer.innerHTML = "";
    setCorner(null);
    element<HTMLElement>("#cueStatus").textContent = "等待下一句";
    return;
  }
  subtitleLayer.innerHTML = highlightedText(cue);
  subtitleLayer.classList.add("is-visible");
  element<HTMLElement>("#cueStatus").textContent = `${formatTime(cue.start)} · 第 ${nextCueIndex + 1} 句`;
  setCorner(cue);
  bindEntityTokens();
};

const saveProgress = (force = false) => {
  if (demoMode || !analysisComplete || !seriesInput.value.trim()) return;
  const now = Date.now();
  if (!force && now - lastProgressSavedAt < 5000) return;
  lastProgressSavedAt = now;
  persistEpisode(false);
  if (force) renderSeriesMemory();
};

const firstCueForEntry = (entry: KnowledgeEntry) => cues.find((cue) => entry.cueIds.includes(cue.id));

const renderIndex = () => {
  const indexed = entries.map((entry) => ({ entry, cue: firstCueForEntry(entry) }))
    .filter((item): item is { entry: KnowledgeEntry; cue: Cue } => Boolean(item.cue))
    .sort((a, b) => a.cue.start - b.cue.start || kindPriority[b.entry.kind] - kindPriority[a.entry.kind]);
  element<HTMLElement>("#foundCount").textContent = `${indexed.length} 个`;
  const summary = element<HTMLDivElement>("#indexSummary");
  summary.classList.toggle("is-empty", indexed.length === 0);
  summary.innerHTML = indexed.length
    ? `<span>${icon("check")}</span><p><strong>知识层已经就绪</strong><small>点击词条可跳到第一次出现</small></p>`
    : `<span>${icon("info")}</span><p><strong>没有可靠词条</strong><small>这集仍可正常播放，系统不会编造内容</small></p>`;
  entityIndex.innerHTML = indexed.map(({ entry, cue }) => `
    <button class="index-item" type="button" data-seek="${cue.start}">
      <span class="index-kind kind-dot-${entry.kind}"></span>
      <span class="index-name"><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(entry.kind)} · ${escapeHtml(entry.era)}</small></span>
      <time>${formatTime(cue.start)}</time>
    </button>`).join("");
  entityIndex.querySelectorAll<HTMLButtonElement>("[data-seek]").forEach((button) => {
    button.addEventListener("click", () => {
      setPlaybackTime(Math.max(0, Number(button.dataset.seek) - subtitleOffset + 0.05));
      if (demoMode) setDemoPlaying(true);
      else void video.play();
    });
  });
};

const editCurrentProject = () => {
  if (demoMode) setDemoPlaying(false);
  else video.pause();
  hideKnowledgeCard(true);
  projectGate.classList.remove("is-hidden");
  importPanel.classList.remove("is-hidden");
  element<HTMLElement>("#gateIntro").classList.add("is-importing");
  dropZone.classList.add("is-setup");
  dropZone.classList.remove("is-ready");
  video.controls = false;
  bypassCache = true;
  cachedResult = null;
  updateGate();
};

const resetProject = (askFirst = false) => {
  if (askFirst && (videoFile || subtitleFile) && !window.confirm("新建项目会关闭当前视频，已完成的字幕分析仍会保存在这台设备上。继续吗？")) return false;
  analysisController?.abort();
  auditController?.abort();
  stopProgress();
  stopDemo();
  clearVideoObjectUrl();
  videoFile = null;
  subtitleFile = null;
  cues = [];
  entries = [];
  relationships = [];
  cachedResult = null;
  subtitleHash = "";
  bypassCache = false;
  analysisComplete = false;
  analysisMeta = null;
  analysisAudit = null;
  auditRunning = false;
  appElement.classList.remove("experience-ready", "panel-open");
  closeEvidence(false);
  evidenceCache.clear();
  activeCardEntry = null;
  currentCueIndex = -2;
  subtitleOffset = 0;
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.controls = false;
  titleInput.value = "";
  seriesInput.value = "";
  episodeInput.value = "1";
  eraInput.value = "";
  offsetOutput.textContent = "0.0s";
  projectGate.classList.remove("is-hidden");
  importPanel.classList.add("is-hidden");
  element<HTMLElement>("#gateIntro").classList.remove("is-importing");
  analysisMask.classList.remove("is-visible");
  dropZone.className = "viewer-frame is-setup";
  subtitleLayer.innerHTML = "";
  subtitleLayer.classList.remove("is-visible");
  knowledgeCorner.classList.add("is-off");
  element<HTMLElement>("#viewerMeta").classList.add("is-hidden");
  element<HTMLElement>("#viewerBottomBar").classList.add("is-hidden");
  element<HTMLElement>("#editProjectButton").classList.add("is-hidden");
  element<HTMLElement>("#knowledgeButton").classList.add("is-hidden");
  element<HTMLElement>("#projectEmpty").classList.remove("is-hidden");
  element<HTMLElement>("#projectReady").classList.add("is-hidden");
  element<HTMLElement>("#sessionLabel").textContent = "新建观看项目";
  element<HTMLElement>("#foundCount").textContent = "等待分析";
  element<HTMLElement>("#indexSummary").className = "index-summary is-empty";
  element<HTMLElement>("#indexSummary").innerHTML = `<span>${icon("info")}</span><p><strong>尚未建立知识层</strong><small>整集分析完成后会出现在这里</small></p>`;
  renderAnalysisAudit();
  entityIndex.innerHTML = "";
  cornerToggle.checked = false;
  cornerToggle.disabled = true;
  element<HTMLElement>("#cornerToggleLabel").classList.add("is-disabled");
  renderSeriesMemory();
  updateGate();
  return true;
};

element<HTMLButtonElement>("#gateVideoButton").addEventListener("click", () => videoInput.click());
element<HTMLButtonElement>("#gateSubtitleButton").addEventListener("click", () => subtitleInput.click());
element<HTMLButtonElement>("#demoButton").addEventListener("click", startDemo);
element<HTMLButtonElement>("#openImportButton").addEventListener("click", showImporter);
element<HTMLButtonElement>("#closeImportButton").addEventListener("click", hideImporter);
element<HTMLButtonElement>("#newProjectButton").addEventListener("click", () => {
  if (resetProject(true)) showImporter();
});
element<HTMLButtonElement>("#methodsButton").addEventListener("click", openMethods);
element<HTMLButtonElement>("#methodsClose").addEventListener("click", () => closeMethods());
element<HTMLAnchorElement>("#methodsBrand").addEventListener("click", (event) => {
  event.preventDefault();
  closeMethods();
});
element<HTMLButtonElement>("#methodsDemoButton").addEventListener("click", () => {
  const shouldStartDemo = !analysisComplete;
  closeMethods(false);
  if (shouldStartDemo) startDemo();
});
element<HTMLButtonElement>("#runAuditButton").addEventListener("click", () => void runAnalysisAudit());
element<HTMLButtonElement>("#auditSpotcheckButton").addEventListener("click", () => spotcheckAuditEntry());
element<HTMLButtonElement>("#downloadAuditButton").addEventListener("click", downloadAnalysisReceipt);
element<HTMLElement>("#auditResults").addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-audit-entry]") : null;
  if (target?.dataset.auditEntry) spotcheckAuditEntry(target.dataset.auditEntry);
});
element<HTMLButtonElement>("#editProjectButton").addEventListener("click", editCurrentProject);
element<HTMLButtonElement>("#knowledgeButton").addEventListener("click", () => appElement.classList.toggle("panel-open"));
element<HTMLButtonElement>("#panelClose").addEventListener("click", () => appElement.classList.remove("panel-open"));
element<HTMLButtonElement>("#cancelAnalysisButton").addEventListener("click", () => analysisController?.abort());
analyzeButton.addEventListener("click", () => void runAnalysis());
demoPlayToggle.addEventListener("click", () => setDemoPlaying(!demoPlaying));

document.querySelectorAll<HTMLButtonElement>("[data-density]").forEach((button) => {
  button.addEventListener("click", () => {
    const density = button.dataset.density;
    if (density !== "quiet" && density !== "standard" && density !== "curious") return;
    knowledgeDensity = density;
    syncDensityState(true);
  });
});

videoInput.addEventListener("change", () => {
  const file = videoInput.files?.[0];
  if (file) loadVideoFile(file);
  videoInput.value = "";
});

subtitleInput.addEventListener("change", () => {
  const file = subtitleInput.files?.[0];
  if (file) void loadSubtitleFile(file);
  subtitleInput.value = "";
});

titleInput.addEventListener("input", refreshCachedResult);
eraInput.addEventListener("input", refreshCachedResult);
seriesInput.addEventListener("input", () => { refreshCachedResult(); renderSeriesMemory(); });
episodeInput.addEventListener("input", () => { refreshCachedResult(); renderSeriesMemory(); });

video.addEventListener("timeupdate", () => { updatePlayback(); saveProgress(); });
video.addEventListener("seeking", updatePlayback);
video.addEventListener("loadedmetadata", updatePlayback);
video.addEventListener("pause", () => saveProgress(true));
video.addEventListener("ended", () => saveProgress(true));
video.addEventListener("error", () => showToast("浏览器无法播放这个视频格式，请换用 MP4（H.264）或 WebM"));

cornerToggle.addEventListener("change", () => {
  setCorner(currentCueIndex >= 0 ? cues[currentCueIndex] : null);
  showToast(cornerToggle.checked ? "知识角已打开" : "知识角已关闭");
});

document.querySelectorAll<HTMLButtonElement>("[data-offset]").forEach((button) => {
  button.addEventListener("click", () => {
    subtitleOffset = Math.max(-10, Math.min(10, subtitleOffset + Number(button.dataset.offset)));
    offsetOutput.textContent = `${subtitleOffset > 0 ? "+" : ""}${subtitleOffset.toFixed(1)}s`;
    currentCueIndex = -2;
    updatePlayback();
  });
});

element<HTMLButtonElement>("#cardClose").addEventListener("click", () => hideKnowledgeCard(true));
element<HTMLButtonElement>("#cardDeepDive").addEventListener("click", (event) => {
  event.stopPropagation();
  if (activeCardEntry) void openEvidence(activeCardEntry);
});
element<HTMLButtonElement>("#evidenceClose").addEventListener("click", () => closeEvidence());
element<HTMLElement>("#appearanceTrack").addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-evidence-seek]") : null;
  if (!target) return;
  setPlaybackTime(Math.max(0, Number(target.dataset.evidenceSeek) - subtitleOffset + 0.05));
  closeEvidence();
  if (demoMode) setDemoPlaying(true);
});
hoverCard.addEventListener("pointerenter", () => window.clearTimeout(hideCardTimer));
hoverCard.addEventListener("pointerleave", () => {
  if (!cardLocked) hideCardTimer = window.setTimeout(() => hideKnowledgeCard(), 140);
});

document.addEventListener("pointerdown", (event) => {
  if (!cardLocked) return;
  const target = event.target;
  if (target instanceof Node && !hoverCard.contains(target) && !subtitleLayer.contains(target)) hideKnowledgeCard(true);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && methodsPage.classList.contains("is-visible")) {
    closeMethods();
    return;
  }
  if (event.key === "Escape" && evidenceStage.classList.contains("is-visible")) closeEvidence();
  const target = event.target;
  if (event.key.toLowerCase() === "x" && !(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
    xrayEnabled = !xrayEnabled;
    syncXrayState(true);
  }
});

xrayMasterToggle.addEventListener("click", () => {
  xrayEnabled = !xrayEnabled;
  syncXrayState(true);
});

dropZone.addEventListener("dragenter", (event) => {
  event.preventDefault();
  dragDepth += 1;
  dropHint.classList.add("is-visible");
});
dropZone.addEventListener("dragover", (event) => event.preventDefault());
dropZone.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropHint.classList.remove("is-visible");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropHint.classList.remove("is-visible");
  const files = [...(event.dataTransfer?.files ?? [])];
  const selectedVideo = files.find((file) => file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name));
  const selectedSubtitle = files.find((file) => /\.srt$/i.test(file.name));
  if (selectedVideo) loadVideoFile(selectedVideo);
  if (selectedSubtitle) void loadSubtitleFile(selectedSubtitle);
  if (!selectedVideo && !selectedSubtitle) showToast("这里支持视频文件和 SRT 字幕");
});

window.addEventListener("beforeunload", () => { saveProgress(true); clearVideoObjectUrl(); });

video.controls = false;
renderSeriesMemory();
syncXrayState();
syncDensityState();
void refreshServiceStatus();

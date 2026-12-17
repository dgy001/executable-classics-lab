import "./rights.css";

type Manifest = {
  snapshot_date: string;
  release: {
    dataset_label: string;
    description: string;
    full_research_corpus_emitted: boolean;
  };
  research_universe_counts: {
    strong_relation_edges: number;
    strong_unique_records: number;
  };
  public_outputs: Array<{
    relation_edges: number;
    unique_records: number;
  }>;
  auxiliary_sources?: Array<{
    provider: string;
    external_issue_count: number;
    mapped_candidate_record_count: number;
    issue_metadata_corroborated_count: number;
    page_content_pending_human_transcription_count: number;
    page_field_conflict_or_ambiguity_count: number;
    bibliographic_verified_count: number;
    page_verified_count: number;
    collection_url: string;
    public_asset_policy: string;
  }>;
};

const witnesses = [
  ["自强不息", "《周易·乾·象》", "逐字（简繁归一后）", "2404991"],
  ["厚德载物", "《周易·坤·象》", "逐字（简繁归一后）", "2404999"],
  ["天下为公", "《礼记·礼运》", "逐字（简繁归一后）", "2626644"],
  ["实事求是", "《汉书》卷五十三", "逐字（简繁归一后）", "1458329"],
  ["民为邦本", "《尚书·五子之歌》", "“为”替换“惟”", "2616187"],
  ["任重道远", "《论语·泰伯》", "删“而”的压缩形式", "2120928"],
  ["格物致知", "《礼记·大学》", "倒序并合，非连续原文", "2644779"],
] as const;

function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const app = document.querySelector<HTMLDivElement>("#rights-app")!;

if (!app) {
  throw new Error("Rights page root is missing");
}

function render(manifest: Manifest | null): void {
  const publicOutput = manifest?.public_outputs[0];
  const publicEdges = publicOutput?.relation_edges ?? 53;
  const publicRecords = publicOutput?.unique_records ?? 53;
  const researchEdges =
    manifest?.research_universe_counts.strong_relation_edges ?? 572;
  const researchRecords =
    manifest?.research_universe_counts.strong_unique_records ?? 569;
  const snapshot = manifest?.snapshot_date ?? "2026-07-30";
  const releaseLabel =
    manifest?.release.dataset_label ?? "公开精选样本 · 每句最多 8 条";
  const independent = manifest?.auxiliary_sources?.[0];
  const independentIssues = independent?.external_issue_count ?? 3;
  const independentRecords =
    independent?.issue_metadata_corroborated_count ?? 9;
  const pendingPageSignals =
    independent?.page_content_pending_human_transcription_count ?? 1;
  const pageConflicts =
    independent?.page_field_conflict_or_ambiguity_count ?? 1;

  app.innerHTML = `
    <header class="rights-header">
      <a class="rights-wordmark" href="/">
        <span>经史入题</span>
        <small>返回铅字旅行</small>
      </a>
      <nav aria-label="页面导航">
        <a href="/workbench.html">证据校样台</a>
        <a href="/source-manifest.json" target="_blank" rel="noreferrer">机器清单</a>
      </nav>
    </header>

    <main id="rights-main">
      <section class="rights-hero" aria-labelledby="rights-title">
        <p class="rights-kicker">PROVENANCE / RIGHTS / RELEASE BOUNDARY</p>
        <h1 id="rights-title">公开的，<em>与扣住的。</em></h1>
        <p class="rights-lead">
          可访问不等于可再分发，索引不等于全文，作品 URI 也不等于一句话的页码。
          这页把作品真正使用的每一层材料、许可依据和停止位置摊在桌面上。
        </p>
        <div class="release-seal">
          <span>当前公开模式</span>
          <strong>${escapeHtml(releaseLabel)}</strong>
          <p>${escapeHtml(
            manifest?.release.description ??
              "公开版按时间序列确定性抽取最小切片；它不是完整研究语料，也不是全国总体样本。",
          )}</p>
        </div>
      </section>

      <section class="rights-ledger" aria-label="公开与保留数量">
        <article>
          <span>公开关系</span>
          <strong>${publicEdges}</strong>
          <small>精选题名关系</small>
        </article>
        <article>
          <span>公开书目</span>
          <strong>${publicRecords}</strong>
          <small>去重索引记录</small>
        </article>
        <article class="is-withheld">
          <span>内部关系</span>
          <strong>${researchEdges}</strong>
          <small>竞赛／本地保存</small>
        </article>
        <article class="is-withheld">
          <span>内部书目</span>
          <strong>${researchRecords}</strong>
          <small>不作公众批量下载</small>
        </article>
      </section>

      <section class="source-section">
        <div class="source-index">01</div>
        <div class="source-copy">
          <p class="source-kicker">OFFICIAL INDEX METADATA</p>
          <h2>《全国报刊索引》题名与书目元数据</h2>
          <p>
            数据来源为《全国报刊索引》编辑部／上海图书馆。本作品只使用题名、作者、
            刊名、年卷期页和记录标识等索引字段；未取得、未展示报刊全文、原始版面、
            扫描影像或历史人物未见于史料的言论。
          </p>
          <div class="boundary-line">
            <strong>许可位置</strong>
            <span>本届竞赛非商业使用；未建立公众批量再分发或商业使用许可。</span>
          </div>
          <div class="boundary-line">
            <strong>发布处理</strong>
            <span>公开站只载入 ${publicRecords} 条精选书目；完整 ${researchRecords} 条仅留竞赛／本地模式。</span>
          </div>
        </div>
      </section>

      <section class="source-section">
        <div class="source-index">02</div>
        <div class="source-copy">
          <p class="source-kicker">INDEPENDENT ISSUE CORROBORATION</p>
          <h2>Internet Archive《良友》逐期扫描</h2>
          <p>
            外部实验把 ${independentRecords} 条《良友》候选映射到
            ${independentIssues} 个独立扫描期次。期次元数据只复核刊名、年份与期号：
            其中 ${pendingPageSignals} 条存在待人工逐字转录的页内内容信号，
            ${pageConflicts} 条存在页码冲突或编目口径歧义。
          </p>
          <div class="boundary-line">
            <strong>已获得</strong>
            <span>${independentRecords} 条期次级旁证；不是 ${independentRecords} 条文章级书目核验。</span>
          </div>
          <div class="boundary-line">
            <strong>停止位置</strong>
            <span><code>bibliographic_verified = 0</code>；<code>page_verified = 0</code>。</span>
          </div>
          <a
            class="source-link"
            href="${escapeHtml(
              independent?.collection_url ??
                "https://archive.org/details/liangyou_magazine",
            )}"
            target="_blank"
            rel="noreferrer"
          >打开 Internet Archive《良友》集合 →</a>
          <p>
            公开站只提供稳定外链与状态说明，不镜像扫描页；冻结响应、哈希和 OCR
            只保留在竞赛／本地研究证据包。
          </p>
        </div>
      </section>

      <section class="source-section">
        <div class="source-index">03</div>
        <div class="source-copy">
          <p class="source-kicker">LINKED OPEN DATA</p>
          <h2>上海图书馆古籍作品身份</h2>
          <p>
            《周易》的上海图书馆 work URI 用于作品身份与目录关联，只连接
            “自强不息”“厚德载物”两条短语的作品层来源。它不证明某一版本、某一页
            或某一具体字形，也不授予古籍全文和页影像的复制权。
          </p>
          <a
            class="source-link"
            href="http://data.library.sh.cn/gj/resource/work/uxl77dqet786a16v"
            target="_blank"
            rel="noreferrer"
          >打开《周易》作品 URI →</a>
        </div>
      </section>

      <section class="source-section is-witnesses">
        <div class="source-index">04</div>
        <div class="source-copy">
          <p class="source-kicker">FIXED TEXT WITNESSES</p>
          <h2>七个固定修订，不把成语倒写成原文</h2>
          <p>
            短句文本见证来自中文维基文库固定修订。对其转录／编辑层文字按
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
            作保守复用，并逐条保留修订号与人工变更说明。
          </p>
          <div class="witness-table" role="table" aria-label="七条短语固定修订">
            ${witnesses
              .map(
                ([phrase, source, relation, revision]) => `
                  <a
                    class="witness-row"
                    role="row"
                    href="https://zh.wikisource.org/wiki/Special:PermanentLink/${revision}"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <strong role="cell">${escapeHtml(phrase)}</strong>
                    <span role="cell">${escapeHtml(source)}</span>
                    <span role="cell">${escapeHtml(relation)}</span>
                    <code role="cell">修订 ${revision}</code>
                  </a>
                `,
              )
              .join("")}
          </div>
        </div>
      </section>

      <section class="source-section">
        <div class="source-index">05</div>
        <div class="source-copy">
          <p class="source-kicker">TYPE / CODE / SOUND</p>
          <h2>字体、代码与程序化声音</h2>
          <p>
            网页通过 Google Fonts 远程加载字体：Ma Shan Zheng 与 Noto Serif SC
            使用 OFL-1.1，Special Elite 使用 Apache-2.0。远程请求会连接
            Google 字体服务；断网时使用系统字体降级。当前公开站不分发字体二进制。
          </p>
          <p>
            铅字排版、界面代码、内联噪声纹理和 Web Audio 印刷声为团队原创。
            当前未向公众授予整个项目的通用开源许可；作品仍受竞赛规则及第三方数据
            条款约束。
          </p>
          <div class="license-links">
            <a href="https://github.com/google/fonts/blob/main/ofl/mashanzheng/OFL.txt" target="_blank" rel="noreferrer">Ma Shan Zheng · OFL</a>
            <a href="https://github.com/google/fonts/blob/main/ofl/notoserifsc/OFL.txt" target="_blank" rel="noreferrer">Noto Serif SC · OFL</a>
            <a href="https://github.com/google/fonts/blob/main/apache/specialelite/LICENSE.txt" target="_blank" rel="noreferrer">Special Elite · Apache-2.0</a>
          </div>
        </div>
      </section>

      <section class="stop-note">
        <span>停印线</span>
        <p>
          当前 <code>bibliographic_verified = 0</code>，
          <code>page_verified = 0</code>。机器词面预标不是人工标签，本机校样不是
          正式双盲金标准。没有新证据时，作品停在索引级。
        </p>
      </section>
    </main>

    <footer class="rights-footer">
      <p>权利与来源审计：${escapeHtml(snapshot)} · 非法律意见</p>
      <p>
        <a href="/source-manifest.json" target="_blank" rel="noreferrer">读取机器来源清单</a>
        · <a href="/">返回首页</a>
      </p>
    </footer>
  `;
}

fetch("/source-manifest.json")
  .then((response) => {
    if (!response.ok) throw new Error(`Manifest HTTP ${response.status}`);
    return response.json() as Promise<Manifest>;
  })
  .then((manifest) => render(manifest))
  .catch(() => render(null));

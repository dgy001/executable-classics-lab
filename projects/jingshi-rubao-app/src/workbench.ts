import "./workbench.css";
import workbench from "./data/workbench.json";

type Phrase = (typeof workbench.phrases)[number];
type WorkbenchRecord = Phrase["records"][number];
type AnnotationLabel =
  | "title_direct"
  | "title_variant"
  | "reject_candidate"
  | "needs_page";

type Annotation = {
  edge_id: string;
  label: AnnotationLabel;
  note: string;
  updated_at: string;
  scope: "local_single_reviewer_title_only";
};

type AnnotationStore = Record<string, Annotation>;

const STORAGE_KEY = "jingshi-rubao-annotations-v1";
const PAGE_SIZE = 24;
const appNode = document.querySelector<HTMLDivElement>("#workbench-app");

if (!appNode) {
  throw new Error("#workbench-app was not found");
}
const app: HTMLDivElement = appNode;

const matchLabels: Record<string, string> = {
  normalized_substring: "原字连续",
  accepted_historical_variant: "历史异体",
};

const relationLabels: Record<string, string> = {
  verbatim_substring_after_script_normalization: "简繁归一后为连续原文",
  modernized_lexical_variant_after_script_normalization: "现代换字变体",
  compressed_formulation_after_script_normalization: "删去虚词的压缩形式",
  later_reordered_compound_not_verbatim: "后世配对与倒序并合",
};

const annotationLabels: Record<AnnotationLabel, string> = {
  title_direct: "题名直接复用",
  title_variant: "题名异体复用",
  reject_candidate: "排除候选",
  needs_page: "待原页判断",
};

let phraseIndex = 0;
let selectedDecade: number | null = null;
let matchFilter = "all";
let searchQuery = "";
let page = 1;
let selectedEdgeId = "";
let annotations = loadAnnotations();

restoreFromHash();
ensureSelection();
render();

app.addEventListener("click", (event) => {
  const target = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");
  if (!target) return;
  const action = target.dataset.action;

  if (action === "select-phrase") {
    phraseIndex = Number(target.dataset.phraseIndex);
    selectedDecade = null;
    matchFilter = "all";
    searchQuery = "";
    page = 1;
    selectedEdgeId = "";
    ensureSelection();
    render();
  }

  if (action === "select-decade") {
    const value = Number(target.dataset.decade);
    selectedDecade = selectedDecade === value ? null : value;
    page = 1;
    selectedEdgeId = "";
    ensureSelection();
    render();
  }

  if (action === "select-record") {
    selectedEdgeId = target.dataset.edgeId ?? "";
    updateHash();
    render();
  }

  if (action === "previous-page") {
    page = Math.max(1, page - 1);
    selectFirstOnPage();
    render();
  }

  if (action === "next-page") {
    page = Math.min(totalPages(), page + 1);
    selectFirstOnPage();
    render();
  }

  if (action === "reset-filters") {
    selectedDecade = null;
    matchFilter = "all";
    searchQuery = "";
    page = 1;
    selectedEdgeId = "";
    ensureSelection();
    render();
  }

  if (action === "annotate") {
    const label = target.dataset.label as AnnotationLabel;
    const record = selectedRecord();
    if (!record || !annotationLabels[label]) return;
    annotations[record.edge_id] = {
      edge_id: record.edge_id,
      label,
      note: annotations[record.edge_id]?.note ?? "",
      updated_at: new Date().toISOString(),
      scope: "local_single_reviewer_title_only",
    };
    saveAnnotations();
    render();
  }

  if (action === "export-annotations") {
    exportAnnotations();
  }

  if (action === "export-filtered") {
    exportFilteredCsv();
  }

  if (action === "copy-citation") {
    void copyCitation();
  }
});

app.addEventListener("submit", (event) => {
  const form = (event.target as HTMLElement).closest<HTMLFormElement>("#filter-form");
  if (!form) return;
  event.preventDefault();
  const formData = new FormData(form);
  searchQuery = String(formData.get("search") ?? "").trim();
  matchFilter = String(formData.get("match") ?? "all");
  page = 1;
  selectedEdgeId = "";
  ensureSelection();
  render();
});

app.addEventListener("input", (event) => {
  const textarea = (event.target as HTMLElement).closest<HTMLTextAreaElement>(
    "#annotation-note",
  );
  if (!textarea) return;
  const record = selectedRecord();
  if (!record) return;
  const existing = annotations[record.edge_id];
  annotations[record.edge_id] = {
    edge_id: record.edge_id,
    label: existing?.label ?? "needs_page",
    note: textarea.value,
    updated_at: new Date().toISOString(),
    scope: "local_single_reviewer_title_only",
  };
  saveAnnotations();
  updateAnnotationProgress();
});

document.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement;
  if (target.matches("input, textarea, select")) return;
  if (!target.closest(".ledger-row") && target !== document.body) return;
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  event.preventDefault();
  moveSelection(event.key === "ArrowDown" ? 1 : -1);
});

function currentPhrase(): Phrase {
  return workbench.phrases[phraseIndex];
}

function filteredRecords(): WorkbenchRecord[] {
  const normalizedQuery = normalize(searchQuery);
  return currentPhrase().records.filter((record) => {
    if (selectedDecade !== null && record.decade !== selectedDecade) return false;
    if (matchFilter !== "all" && record.match_type !== matchFilter) return false;
    if (!normalizedQuery) return true;
    const haystack = normalize(
      [
        record.title,
        record.magazine,
        record.authors.join(""),
        record.year,
        record.volume,
        record.issue,
        record.page,
      ].join(""),
    );
    return haystack.includes(normalizedQuery);
  });
}

function visibleRecords(): WorkbenchRecord[] {
  const start = (page - 1) * PAGE_SIZE;
  return filteredRecords().slice(start, start + PAGE_SIZE);
}

function totalPages(): number {
  return Math.max(1, Math.ceil(filteredRecords().length / PAGE_SIZE));
}

function selectedRecord(): WorkbenchRecord | undefined {
  return currentPhrase().records.find((record) => record.edge_id === selectedEdgeId);
}

function ensureSelection(): void {
  const records = filteredRecords();
  page = Math.min(page, Math.max(1, Math.ceil(records.length / PAGE_SIZE)));
  if (!records.some((record) => record.edge_id === selectedEdgeId)) {
    selectedEdgeId = records[0]?.edge_id ?? "";
  }
  updateHash();
}

function selectFirstOnPage(): void {
  selectedEdgeId = visibleRecords()[0]?.edge_id ?? "";
  updateHash();
}

function moveSelection(direction: number): void {
  const records = filteredRecords();
  if (records.length === 0) return;
  const current = Math.max(
    0,
    records.findIndex((record) => record.edge_id === selectedEdgeId),
  );
  const next = Math.max(0, Math.min(records.length - 1, current + direction));
  selectedEdgeId = records[next].edge_id;
  page = Math.floor(next / PAGE_SIZE) + 1;
  updateHash();
  render();
  document
    .querySelector<HTMLElement>(`[data-edge-id="${selectedEdgeId}"]`)
    ?.focus({ preventScroll: true });
}

function restoreFromHash(): void {
  const edge = new URLSearchParams(location.hash.replace(/^#/, "")).get("edge");
  if (!edge) return;
  const index = workbench.phrases.findIndex((phrase) =>
    phrase.records.some((record) => record.edge_id === edge),
  );
  if (index < 0) return;
  phraseIndex = index;
  selectedEdgeId = edge;
  const recordIndex = workbench.phrases[index].records.findIndex(
    (record) => record.edge_id === edge,
  );
  page = Math.floor(recordIndex / PAGE_SIZE) + 1;
}

function updateHash(): void {
  const hash = selectedEdgeId ? `edge=${selectedEdgeId}` : "";
  history.replaceState(null, "", `${location.pathname}${hash ? `#${hash}` : ""}`);
}

function render(): void {
  const phrase = currentPhrase();
  const records = filteredRecords();
  const visible = visibleRecords();
  const selected = selectedRecord();
  const isPublicSample = workbench.release.is_curated_public_sample;
  const decadeCounts = phrase.counts.decades as unknown as Record<string, number>;
  const maxDecadeCount = Math.max(1, ...Object.values(decadeCounts));
  const pageCount = totalPages();
  const relationMetricLabel = isPublicSample ? "样本关系" : "强候选关系";
  const recordMetricLabel = isPublicSample ? "样本书目" : "去重书目";
  const fourthMetricLabel = isPublicSample ? "每句上限" : "隔离模糊项";
  const fourthMetricValue = isPublicSample
    ? workbench.release.selection.per_phrase_limit
    : workbench.stats.api_fuzzy_only_records;
  const fourthMetricUnit = isPublicSample ? "条" : "条";

  app.innerHTML = `
    <div class="workbench-grain" aria-hidden="true"></div>
    <header class="proof-header">
      <a class="proof-wordmark" href="/">
        <span>经史入题</span>
        <small>返回铅字旅行</small>
      </a>
      <p>
        <span class="release-mode-badge ${
          isPublicSample ? "is-public" : "is-competition"
        }">${escapeHtml(workbench.release.dataset_label)}</span>
        七句题名证据校样台 · 1833—1949
      </p>
      <div class="proof-header-actions">
        <a href="${escapeHtml(workbench.release.download_path)}" download>${escapeHtml(
          workbench.release.download_label,
        )}</a>
        <a href="/source-manifest.json" target="_blank" rel="noreferrer">来源清单</a>
      </div>
    </header>

    <main>
      <section class="bench-intro" aria-labelledby="workbench-title">
        <div>
          <p class="proof-kicker">RESEARCH PROOF / SNAPSHOT 2026-07-30</p>
          <h1 id="workbench-title">把宏大叙事，<br /><em>压回每一条证据。</em></h1>
        </div>
        <p class="bench-boundary">${escapeHtml(workbench.claim_boundary)}</p>
        <div class="release-notice ${
          isPublicSample ? "is-public" : "is-competition"
        }">
          <strong>${escapeHtml(workbench.release.dataset_label)}</strong>
          <span>${escapeHtml(workbench.release.description)}</span>
        </div>
        <dl class="proof-metrics">
          <div><dt>固定原典</dt><dd>${workbench.stats.phrase_count}<small>句</small></dd></div>
          <div><dt>${relationMetricLabel}</dt><dd>${workbench.stats.strong_relation_edges}<small>条</small></dd></div>
          <div><dt>${recordMetricLabel}</dt><dd>${workbench.stats.strong_unique_records}<small>条</small></dd></div>
          <div><dt>${fourthMetricLabel}</dt><dd>${fourthMetricValue}<small>${fourthMetricUnit}</small></dd></div>
        </dl>
      </section>

      <section class="bench-grid" aria-label="七句题名研究工作区">
        <aside class="type-case" aria-label="七条古典短语">
          <div class="case-heading">
            <span>铅字匣</span>
            <small>选择一句</small>
          </div>
          <div class="phrase-switcher">
            ${workbench.phrases
              .map(
                (item, index) => `
                  <button
                    class="phrase-key ${index === phraseIndex ? "is-active" : ""}"
                    type="button"
                    data-action="select-phrase"
                    data-phrase-index="${index}"
                    aria-pressed="${index === phraseIndex}"
                  >
                    <span>${escapeHtml(item.query_phrase)}</span>
                    <small>${item.counts.strong_edges}</small>
                  </button>
                `,
              )
              .join("")}
          </div>
          <p class="case-note">
            ${
              isPublicSample
                ? "数字表示当前公开精选样本数；每句最多八条，不代表完整研究语料或全国历史流行率。"
                : "数字表示完整竞赛研究语料中，字符串或登记异体字直接支持的关系数，不是全国历史流行率。"
            }
          </p>
        </aside>

        <section class="candidate-ledger" id="candidate-ledger" aria-labelledby="ledger-title">
          <div class="source-proof">
            <div class="source-mark" aria-hidden="true">${escapeHtml(phrase.query_phrase[0])}</div>
            <p class="proof-kicker">${escapeHtml(phrase.source_work)} · ${escapeHtml(
              phrase.source_section,
            )}</p>
            <h2 id="ledger-title">${escapeHtml(phrase.query_phrase)}</h2>
            <blockquote>${escapeHtml(phrase.source_context_original)}</blockquote>
            <div class="source-proof-meta">
              <span class="${phrase.is_verbatim_after_script_normalization ? "verified" : "qualified"}">
                ${escapeHtml(
                  relationLabels[phrase.relation_to_source] ?? phrase.relation_to_source,
                )}
              </span>
              <a href="${escapeHtml(
                phrase.source_evidence.permanent_url,
              )}" target="_blank" rel="noreferrer">
                ${escapeHtml(phrase.source_evidence.provider)}固定修订 ${
                  phrase.source_evidence.revision_id
                }
              </a>
            </div>
            ${
              phrase.cautions.length
                ? `<p class="source-caution">${escapeHtml(phrase.cautions[0])}</p>`
                : ""
            }
          </div>

          <div class="decade-ruler" aria-label="${escapeHtml(phrase.query_phrase)}年代分布">
            ${[1870, 1880, 1890, 1900, 1910, 1920, 1930, 1940]
              .map((decade) => {
                const count = decadeCounts[String(decade)] ?? 0;
                const height = (count / maxDecadeCount) * 100;
                return `
                  <button
                    type="button"
                    data-action="select-decade"
                    data-decade="${decade}"
                    aria-pressed="${selectedDecade === decade}"
                    ${count === 0 ? "disabled" : ""}
                  >
                    <span class="bar" style="--bar-height:${height}%"></span>
                    <strong>${count}</strong>
                    <small>${decade}s</small>
                  </button>
                `;
              })
              .join("")}
          </div>

          <form class="filter-strip" id="filter-form">
            <label>
              <span>账页检索</span>
              <input name="search" value="${escapeHtml(searchQuery)}" placeholder="题名、刊物、作者" />
            </label>
            <label>
              <span>字形关系</span>
              <select name="match">
                <option value="all" ${matchFilter === "all" ? "selected" : ""}>全部强候选</option>
                <option value="normalized_substring" ${
                  matchFilter === "normalized_substring" ? "selected" : ""
                }>原字连续</option>
                <option value="accepted_historical_variant" ${
                  matchFilter === "accepted_historical_variant" ? "selected" : ""
                }>历史异体</option>
              </select>
            </label>
            <button type="submit">筛选</button>
            <button type="button" class="quiet" data-action="reset-filters">复原</button>
          </form>

          <div class="ledger-heading">
            <p>
              ${isPublicSample ? "当前精选样本" : "当前账页"} <strong>${
                records.length
              }</strong> 条
              ${selectedDecade === null ? "" : ` · ${selectedDecade}s`}
            </p>
            <button type="button" data-action="export-filtered">${
              isPublicSample ? "导出当前样本 CSV" : "导出当前 CSV"
            }</button>
          </div>

          <div class="ledger-rows" aria-label="题名候选列表">
            ${
              visible.length
                ? visible.map((record) => renderLedgerRow(record, phrase)).join("")
                : `<p class="empty-ledger">这组筛选没有记录。这里的“没有”只表示当前冻结语料未命中。</p>`
            }
          </div>

          <nav class="ledger-pagination" aria-label="候选账页分页">
            <button type="button" data-action="previous-page" ${page <= 1 ? "disabled" : ""}>← 上一页</button>
            <span>${page} / ${pageCount}</span>
            <button type="button" data-action="next-page" ${
              page >= pageCount ? "disabled" : ""
            }>下一页 →</button>
          </nav>
        </section>

        <aside class="proof-slip" aria-label="当前记录证据与标注">
          ${selected ? renderProofSlip(selected, phrase) : renderEmptyProof()}
        </aside>
      </section>
    </main>

    <footer class="workbench-footer">
      <p>《经史入题》· ${escapeHtml(workbench.release.dataset_label)}</p>
      <p>
        方向键切换候选 · 标注仅保存在本机浏览器 ·
        <a href="/rights.html">来源与权利</a>
      </p>
    </footer>
  `;
  updateAnnotationProgress();
}

function renderLedgerRow(record: WorkbenchRecord, phrase: Phrase): string {
  const annotation = annotations[record.edge_id];
  const externalEvidence = record.independent_evidence;
  const ledgerState = externalEvidence
    ? `外部期次${annotation ? " · 已标" : ""}`
    : annotation
      ? annotationLabels[annotation.label]
      : "未标";
  return `
    <button
      class="ledger-row ${record.edge_id === selectedEdgeId ? "is-current" : ""}"
      type="button"
      data-action="select-record"
      data-edge-id="${record.edge_id}"
      aria-current="${record.edge_id === selectedEdgeId}"
    >
      <span class="ledger-year">${record.year}</span>
      <span class="ledger-title">${highlightWitness(record.title, phrase)}</span>
      <span class="ledger-publication">${escapeHtml(record.magazine)}</span>
      <span class="ledger-match">${escapeHtml(
        matchLabels[record.match_type] ?? record.match_type,
      )}</span>
      <span class="ledger-state ${annotation ? "is-annotated" : ""} ${
        externalEvidence ? "has-external" : ""
      }">
        ${escapeHtml(ledgerState)}
      </span>
    </button>
  `;
}

function renderProofSlip(record: WorkbenchRecord, phrase: Phrase): string {
  const annotation = annotations[record.edge_id];
  const externalEvidence = record.independent_evidence;
  const authors = record.authors.length ? record.authors.join("、") : "索引未载";
  const volumeIssue =
    [record.volume, record.issue].filter(Boolean).join(" / ") || "索引未载";
  return `
    <div class="slip-topline">
      <span>PROOF ${escapeHtml(record.edge_id.slice(-8).toUpperCase())}</span>
      <span>${record.year}</span>
    </div>
    <p class="proof-kicker">当前题名</p>
    <h2>${highlightWitness(record.title, phrase)}</h2>

    <dl class="record-fields">
      <div><dt>刊物</dt><dd>${escapeHtml(record.magazine)}</dd></div>
      <div><dt>作者</dt><dd>${escapeHtml(authors)}</dd></div>
      <div><dt>卷 / 期</dt><dd>${escapeHtml(volumeIssue)}</dd></div>
      <div><dt>页码</dt><dd>${escapeHtml(record.page || "索引未载")}</dd></div>
      <div><dt>字形关系</dt><dd>${escapeHtml(
        matchLabels[record.match_type] ?? record.match_type,
      )}</dd></div>
    </dl>

    <div class="evidence-ladder" aria-label="证据等级">
      <p><span class="is-done">01</span>古典原句固定修订</p>
      <p><span class="is-done">02</span>报刊题名索引</p>
      <p><span class="${externalEvidence ? "is-partial" : ""}">03</span>${
        externalEvidence ? "外部期次旁证（非文章书目核验）" : "独立书目复核"
      }</p>
      <p><span class="${
        externalEvidence?.page_content_assessment_status
          ? externalEvidence.page_content_assessment_status ===
              "page_field_conflict_or_ambiguity"
            ? "is-conflict"
            : "is-partial"
          : ""
      }">04</span>${pageEvidenceLabel(externalEvidence)}</p>
      <p><span>05</span>双人复用标注</p>
    </div>

    <div class="boundary-stamp">
      <strong>${externalEvidence ? "旁证不等于升格" : "停在索引级"}</strong>
      <p>${externalEvidence ? externalBoundaryText(externalEvidence) : "未见原页，不把题名关系升级为正文引用，也不推断作者意图。"}</p>
    </div>

    ${externalEvidence ? renderIndependentEvidence(externalEvidence) : ""}

    <section class="annotation-block" aria-labelledby="annotation-title">
      <div class="annotation-heading">
        <h3 id="annotation-title">本机校样标注</h3>
        <span id="annotation-progress"></span>
      </div>
      <div class="annotation-options">
        ${(Object.keys(annotationLabels) as AnnotationLabel[])
          .map(
            (label) => `
              <button
                type="button"
                data-action="annotate"
                data-label="${label}"
                aria-pressed="${annotation?.label === label}"
              >
                ${escapeHtml(annotationLabels[label])}
              </button>
            `,
          )
          .join("")}
      </div>
      <label class="annotation-note">
        <span>判断依据 / 待查事项</span>
        <textarea id="annotation-note" rows="4">${escapeHtml(annotation?.note ?? "")}</textarea>
      </label>
      <p class="annotation-boundary">${escapeHtml(workbench.annotation_boundary)}</p>
    </section>

    <div class="slip-actions">
      <button type="button" data-action="copy-citation">复制书目线索</button>
      <button type="button" data-action="export-annotations">导出本机标注</button>
      <p id="slip-live" aria-live="polite"></p>
    </div>
  `;
}

function pageEvidenceLabel(
  evidence: WorkbenchRecord["independent_evidence"],
): string {
  if (!evidence?.page_content_assessment_status) return "原始报刊页";
  if (
    evidence.page_content_assessment_status ===
    "page_content_corroborated_pending_human_transcription"
  ) {
    return "页内内容信号（待人工逐字转录）";
  }
  if (
    evidence.page_content_assessment_status ===
    "page_field_conflict_or_ambiguity"
  ) {
    return "页码冲突／口径歧义";
  }
  return "原始报刊页状态待核";
}

function externalBoundaryText(
  evidence: NonNullable<WorkbenchRecord["independent_evidence"]>,
): string {
  if (
    evidence.page_content_assessment_status ===
    "page_field_conflict_or_ambiguity"
  ) {
    return "扫描定位与索引页码存在冲突；保持未决，不把它包装成已核验或反例。";
  }
  if (
    evidence.page_content_assessment_status ===
    "page_content_corroborated_pending_human_transcription"
  ) {
    return "扫描页出现内容信号，但完整题名尚未由独立人类逐字转录；严格状态仍为 0。";
  }
  return "外部来源只复核了刊名、年份与期号，未明确给出文章题名和页码；严格状态仍为 0。";
}

function renderIndependentEvidence(
  evidence: NonNullable<WorkbenchRecord["independent_evidence"]>,
): string {
  return `
    <section class="independent-proof" aria-labelledby="independent-proof-title">
      <p class="proof-kicker">INDEPENDENT ISSUE CORROBORATION</p>
      <h3 id="independent-proof-title">Internet Archive 外部期次旁证</h3>
      <dl>
        <div><dt>外部刊名</dt><dd>${escapeHtml(
          evidence.external_container,
        )}</dd></div>
        <div><dt>年 / 期</dt><dd>${escapeHtml(
          `${evidence.external_year} / ${evidence.external_issue}`,
        )}</dd></div>
        <div><dt>严格书目核验</dt><dd>否</dd></div>
        <div><dt>严格原页核验</dt><dd>否</dd></div>
      </dl>
      <div class="independent-links">
        <a href="${escapeHtml(
          evidence.item_uri,
        )}" target="_blank" rel="noreferrer">打开外部期次 →</a>
        ${
          evidence.page_uri
            ? `<a href="${escapeHtml(
                evidence.page_uri,
              )}" target="_blank" rel="noreferrer">打开页位线索 →</a>`
            : ""
        }
      </div>
      <p>链接用于复核，不在本站镜像扫描页；期次旁证不能替代文章级题名与页码证明。</p>
    </section>
  `;
}

function renderEmptyProof(): string {
  return `
    <div class="empty-proof">
      <p class="proof-kicker">NO PROOF SELECTED</p>
      <h2>没有符合筛选条件的账页。</h2>
      <p>复原筛选后继续核对；不要把当前空集解释成历史上的不存在。</p>
    </div>
  `;
}

function highlightWitness(title: string, phrase: Phrase): string {
  const witnesses = [phrase.query_phrase, ...phrase.accepted_variants]
    .filter((value, index, values) => value && values.indexOf(value) === index)
    .map((value) => ({ value, index: title.indexOf(value) }))
    .filter((item) => item.index >= 0)
    .sort((a, b) => a.index - b.index || b.value.length - a.value.length);
  const witness = witnesses[0];
  if (!witness) return escapeHtml(title);
  return `${escapeHtml(title.slice(0, witness.index))}<mark>${escapeHtml(
    witness.value,
  )}</mark>${escapeHtml(title.slice(witness.index + witness.value.length))}`;
}

function loadAnnotations(): AnnotationStore {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAnnotations(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(annotations));
}

function updateAnnotationProgress(): void {
  const target = document.querySelector<HTMLElement>("#annotation-progress");
  if (!target) return;
  const phrase = currentPhrase();
  const count = phrase.records.filter((record) => annotations[record.edge_id]).length;
  target.textContent = `${count} / ${phrase.records.length}`;
}

function exportAnnotations(): void {
  const payload = {
    schema_version: "1.0.0",
    exported_at: new Date().toISOString(),
    snapshot_date: workbench.snapshot_date,
    release_mode: workbench.release.mode,
    dataset_label: workbench.release.dataset_label,
    scope: "local_single_reviewer_title_only",
    annotation_boundary: workbench.annotation_boundary,
    annotations: Object.values(annotations),
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `jingshi-rubao-annotations-${new Date().toISOString().slice(0, 10)}.json`,
    "application/json",
  );
}

function exportFilteredCsv(): void {
  const phrase = currentPhrase();
  const header = [
    "edge_id",
    "phrase",
    "year",
    "title",
    "authors",
    "magazine",
    "volume",
    "issue",
    "page",
    "match_type",
    "local_annotation",
    "local_note",
  ];
  const rows = filteredRecords().map((record) => {
    const annotation = annotations[record.edge_id];
    return [
      record.edge_id,
      phrase.query_phrase,
      record.year,
      record.title,
      record.authors.join("、"),
      record.magazine,
      record.volume,
      record.issue,
      record.page,
      record.match_type,
      annotation?.label ?? "",
      annotation?.note ?? "",
    ];
  });
  const csv = [header, ...rows]
    .map((row) => row.map((value) => csvCell(String(value))).join(","))
    .join("\n");
  downloadBlob(
    `\uFEFF${csv}`,
    `jingshi-rubao-${workbench.release.mode}-${phrase.slug}-filtered.csv`,
    "text/csv;charset=utf-8",
  );
}

async function copyCitation(): Promise<void> {
  const record = selectedRecord();
  const live = document.querySelector<HTMLElement>("#slip-live");
  if (!record) return;
  const author = record.authors.length ? `${record.authors.join("、")}：` : "";
  const citation = `${author}《${record.title}》，《${record.magazine}》，${record.year}年，${
    record.volume ? `卷${record.volume}，` : ""
  }${record.issue ? `第${record.issue}期，` : ""}${record.page || "页码未载"}。`;
  try {
    await navigator.clipboard.writeText(citation);
    if (live) live.textContent = "书目线索已复制；原页状态仍未升级。";
  } catch {
    if (live) live.textContent = "浏览器未允许剪贴板，请手动记录。";
  }
}

function downloadBlob(content: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

function normalize(value: string | number): string {
  return String(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s，。、“”‘’：；？！,.:"'()[\]【】《》—–-]+/g, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

import { useEffect, useMemo, useState } from "react";
import rawCollection from "./data/cohorts.json";
import type {
  CareerData,
  CohortCollection,
  CohortDefinition,
  JourneyStep,
  Person,
  Place,
  Stage,
  TransitionEdge,
  TransitionOption,
} from "./types";

const collection = rawCollection as unknown as CohortCollection;
const MAX_STEPS = 6;
const numberFormat = new Intl.NumberFormat("zh-CN");
const turnNames = ["第一回", "第二回", "第三回", "第四回", "第五回", "第六回"];
const turnTitles = ["一纸除授", "初入官场", "去留之间", "仕路转折", "渐入深水", "最后一程"];

function formatNumber(value: number) {
  return numberFormat.format(value);
}

function placeWithCoordinates(stage: Stage | null): Place | null {
  if (!stage) return null;
  return stage.places.find((place) => place.x !== null && place.y !== null) ?? null;
}

function placeLabel(stage: Stage | null) {
  if (!stage || stage.places.length === 0) return "任职地点未详";
  return [...new Set(stage.places.map((place) => place.name))].slice(0, 3).join(" · ");
}

function buildEdges(people: Person[]) {
  const edges: TransitionEdge[] = [];
  for (const person of people) {
    const stages = person.track.stages;
    if (stages[0]?.sequence === 1) {
      edges.push({ person, from: null, to: stages[0], isEntry: true });
    }
    for (let index = 0; index < stages.length - 1; index += 1) {
      const from = stages[index];
      const to = stages[index + 1];
      if (to.sequence === from.sequence + 1) {
        edges.push({ person, from, to, isEntry: false });
      }
    }
  }
  return edges;
}

function edgeKey(edge: TransitionEdge) {
  return `${edge.person.personId}:${edge.from?.sequence ?? "entry"}:${edge.to.sequence}`;
}

function evidenceScore(edge: TransitionEdge, data: CareerData) {
  const originHasCoordinates = edge.person.origin.x !== null && edge.person.origin.y !== null;
  const fromHasCoordinates = edge.from ? placeWithCoordinates(edge.from) !== null : originHasCoordinates;
  const toHasCoordinates = placeWithCoordinates(edge.to) !== null;
  return (
    (toHasCoordinates ? 12 : 0) +
    (fromHasCoordinates ? 7 : 0) +
    (edge.to.firstYear ? 3 : 0) +
    (edge.person.entry.age === data.cohort.targetAge ? 4 : 0) +
    Math.min(edge.person.track.stageCount, 10) / 10
  );
}

function buildOptions(
  currentFamily: string,
  allEdges: TransitionEdge[],
  usedEdgeKeys: Set<string>,
  data: CareerData,
) {
  const relevant = allEdges.filter(
    (edge) =>
      !usedEdgeKeys.has(edgeKey(edge)) &&
      (currentFamily === "entry" ? edge.isEntry : !edge.isEntry && edge.from?.family === currentFamily),
  );
  const grouped = new Map<string, TransitionEdge[]>();
  for (const edge of relevant) {
    const group = grouped.get(edge.to.family) ?? [];
    group.push(edge);
    grouped.set(edge.to.family, group);
  }

  const options: TransitionOption[] = [...grouped.entries()].map(([family, edges]) => {
    const peopleCount = new Set(edges.map((edge) => edge.person.personId)).size;
    const representative = [...edges].sort(
      (a, b) => evidenceScore(b, data) - evidenceScore(a, data),
    )[0];
    const outgoingCount = allEdges.filter(
      (edge) => !edge.isEntry && edge.from?.family === family,
    ).length;
    const nextEdges = allEdges.filter(
      (edge) =>
        !edge.isEntry &&
        !usedEdgeKeys.has(edgeKey(edge)) &&
        edge.from?.family === family,
    );
    return {
      family,
      familyInfo: data.families[family],
      edges,
      peopleCount,
      transitionCount: edges.length,
      representative,
      outgoingCount,
      recordedShare: relevant.length === 0 ? 0 : Math.round((edges.length / relevant.length) * 100),
      nextRouteCount: new Set(nextEdges.map((edge) => edge.to.family)).size,
      nextEvidenceCount: nextEdges.length,
    };
  });

  if (currentFamily === "entry") {
    const preferred = ["hanlin", "county", "capital", "prefecture", "education"];
    options.sort((a, b) => preferred.indexOf(a.family) - preferred.indexOf(b.family));
  } else {
    options.sort(
      (a, b) =>
        b.peopleCount - a.peopleCount ||
        b.outgoingCount - a.outgoingCount ||
        b.transitionCount - a.transitionCount,
    );

    const deadEnd = options.find((option) => option.nextRouteCount === 0);
    if (deadEnd) {
      const continuing = options.filter((option) => option.nextRouteCount > 0).slice(0, 2);
      return [...continuing, deadEnd];
    }
  }
  return options.slice(0, 3);
}

function rarityLabel(option: TransitionOption) {
  if (option.peopleCount === 1) return "孤例路线";
  if (option.recordedShare <= 20) return "稀见路线";
  if (option.recordedShare <= 35) return "少见路线";
  return "常见路线";
}

function optionPoints(option: TransitionOption) {
  const rarityBonus = Math.max(0, 45 - option.recordedShare);
  const deadEndBonus = option.nextRouteCount === 0 ? 25 : 0;
  return 100 + rarityBonus + deadEndBonus;
}

function drawHistoricalEdge(option: TransitionOption, steps: JourneyStep[], data: CareerData) {
  const usedPeople = new Set(steps.map((step) => step.edge.person.personId));
  const freshPeople = option.edges.filter((edge) => !usedPeople.has(edge.person.personId));
  const candidates = freshPeople.length > 0 ? freshPeople : option.edges;
  const ranked = [...candidates].sort((a, b) => evidenceScore(b, data) - evidenceScore(a, data));
  const pool = ranked.slice(0, Math.max(1, Math.ceil(ranked.length * 0.65)));
  const randomIndex = globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % pool.length
    : Math.floor(Math.random() * pool.length);
  return pool[randomIndex];
}

function pathArchetype(steps: JourneyStep[]) {
  const counts = new Map<string, number>();
  steps.forEach((step) => counts.set(step.option.family, (counts.get(step.option.family) ?? 0) + 1));
  const local = (counts.get("county") ?? 0) + (counts.get("prefecture") ?? 0);
  const central = (counts.get("hanlin") ?? 0) + (counts.get("capital") ?? 0);
  const provincial = counts.get("provincial") ?? 0;
  if (local >= Math.ceil(steps.length / 2)) return "地方历练型";
  if (central >= Math.ceil(steps.length / 2)) return "中枢馆阁型";
  if (provincial >= 2) return "封疆转任型";
  return "多线转任型";
}

function lcsLength(left: string[], right: string[]) {
  const matrix = Array.from({ length: left.length + 1 }, () =>
    Array<number>(right.length + 1).fill(0),
  );
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      matrix[i][j] =
        left[i - 1] === right[j - 1]
          ? matrix[i - 1][j - 1] + 1
          : Math.max(matrix[i - 1][j], matrix[i][j - 1]);
    }
  }
  return matrix[left.length][right.length];
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-cn">史实重开</span>
      <span className="brand-en">REAL LIVES</span>
    </div>
  );
}

function DataSeal({ data }: { data: CareerData }) {
  return (
    <div className="data-seal" aria-label="数据版本">
      <span className="seal-dot" />
      CBDB {data.meta.snapshotDate} · ZERO FICTION PATH
    </div>
  );
}

function CohortFunnel({ data }: { data: CareerData }) {
  const cohort = data.cohort;
  const rows = [
    { label: `${cohort.origin}清代${cohort.entry}`, value: cohort.allEntryPeople },
    { label: `年龄 ${cohort.ageBand[0]}—${cohort.ageBand[1]} 岁`, value: cohort.ageBandPeople },
    { label: "至少 4 条清代任职", value: cohort.eligibleAgeBandPeople },
    { label: "可连续追踪", value: cohort.continuousCareerPeople },
  ];
  return (
    <div className="cohort-funnel" aria-label="样本筛选漏斗">
      {rows.map((row, index) => (
        <div className={index === rows.length - 1 ? "funnel-row funnel-final" : "funnel-row"} key={row.label}>
          <span>{row.label}</span>
          <strong>{formatNumber(row.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function SetupScreen({
  data,
  definitions,
  selected,
  playerName,
  onNameChange,
  onSelect,
  onStart,
}: {
  data: CareerData;
  definitions: CohortDefinition[];
  selected: CohortDefinition;
  playerName: string;
  onNameChange: (name: string) => void;
  onSelect: (key: string) => void;
  onStart: () => void;
}) {
  const regions = [...new Set(definitions.map((item) => item.region))];
  const ageBands = [...new Set(definitions.map((item) => item.ageLabel))];
  const entries = [...new Set(definitions.map((item) => item.entry))];
  const firstOptions = useMemo(
    () => buildOptions("entry", buildEdges(data.people), new Set(), data),
    [data],
  );
  const choose = (changes: Partial<Pick<CohortDefinition, "region" | "ageLabel" | "entry">>) => {
    const next = definitions.find(
      (item) =>
        item.region === (changes.region ?? selected.region) &&
        item.ageLabel === (changes.ageLabel ?? selected.ageLabel) &&
        item.entry === (changes.entry ?? selected.entry),
    );
    if (next) onSelect(next.key);
  };

  return (
    <main className="game-shell setup-screen page-enter">
      <header className="game-header">
        <Brand />
        <span className="edition-label">清代仕途篇 · 一局约 3 分钟</span>
        <DataSeal data={data} />
      </header>

      <section className="opening-copy">
        <div className="opening-kicker"><i /> 66 万真实人物构成的命运机器</div>
        <h1>如果重开在清代，<br /><em>你会走到哪一步？</em></h1>
        <p>不是 AI 编一段古代人生。你做出的每一次选择，都必须有真实历史人物走过。</p>
      </section>

      <section className="rebirth-board" aria-label="投胎设置">
        <div className="rebirth-form">
          <div className="board-heading">
            <div>
              <span>NEW LIFE</span>
              <h2>设定你的开局</h2>
            </div>
            <strong>01</strong>
          </div>

          <label className="name-field">
            <span>这次人生的名字</span>
            <input
              value={playerName}
              onChange={(event) => onNameChange(event.target.value.slice(0, 10))}
              placeholder="无名仕子"
              aria-label="这次人生的名字"
            />
            <small>只用于结算卡，不参与历史匹配</small>
          </label>

          <div className="setting-row setting-locked">
            <span className="setting-label">时代</span>
            <div className="setting-options"><strong>清代</strong><small>1644—1911 · 当前篇章</small></div>
          </div>
          <div className="setting-row">
            <span className="setting-label">籍贯</span>
            <div className="setting-options">
              {regions.map((region) => (
                <button
                  className={region === selected.region ? "setting-button active" : "setting-button"}
                  aria-pressed={region === selected.region}
                  onClick={() => choose({ region })}
                  key={region}
                >{region}</button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span className="setting-label">入仕年龄</span>
            <div className="setting-options">
              {ageBands.map((ageLabel) => (
                <button
                  className={ageLabel === selected.ageLabel ? "setting-button active" : "setting-button"}
                  aria-pressed={ageLabel === selected.ageLabel}
                  onClick={() => choose({ ageLabel })}
                  key={ageLabel}
                >{ageLabel}</button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span className="setting-label">入仕方式</span>
            <div className="setting-options">
              {entries.map((entry) => (
                <button
                  className={entry === selected.entry ? "setting-button active" : "setting-button"}
                  aria-pressed={entry === selected.entry}
                  onClick={() => choose({ entry })}
                  key={entry}
                >{entry}</button>
              ))}
            </div>
          </div>
        </div>

        <aside className="fate-preview" aria-live="polite">
          <div className="fate-ready"><span /> 命运池已生成</div>
          <div className="fate-number">
            <strong>{formatNumber(data.cohort.continuousCareerPeople)}</strong>
            <span>位真人</span>
          </div>
          <p>{selected.region} · {selected.ageLabel} · {selected.entry}，拥有可连续排序的清代任职记录。</p>

          <div className="mission-card">
            <span>本局目标</span>
            <strong>用真实证据走满六回</strong>
            <p>常见路线后路更多；稀见路线得分更高，也更可能因史料中断提前结算。</p>
          </div>

          <div className="first-directions">
            <span>你的第一站可能出现</span>
            {firstOptions.map((option, index) => (
              <div key={option.family}>
                <i>{String.fromCharCode(65 + index)}</i>
                <strong>{option.familyInfo.label}</strong>
                <small>{option.peopleCount} 位真人前例</small>
              </div>
            ))}
          </div>

          <button className="start-game" onClick={onStart}>
            <span><small>准备好了</small>投身此世</span>
            <b aria-hidden="true">→</b>
          </button>
        </aside>
      </section>

      <section className="rules-strip" aria-label="本局规则">
        <div><span>01</span><strong>每一步必须有真人前例</strong></div>
        <div><span>02</span><strong>记录缺失绝不脑补</strong></div>
        <div><span>03</span><strong>随时可查原始证据</strong></div>
        <details>
          <summary>查看样本口径</summary>
          <div className="funnel-popover">
            <CohortFunnel data={data} />
            <p>这些数字只描述当前数据库中满足条件且记录充分的人物，不代表整个清代社会的真实概率。</p>
          </div>
        </details>
      </section>
    </main>
  );
}

type MapSegment = {
  index: number;
  from: Place | null;
  to: Place | null;
  person: Person;
  isEntry: boolean;
};

function CoordinateAtlas({ steps, result = false }: { steps: JourneyStep[]; result?: boolean }) {
  const segments: MapSegment[] = steps.map((step, index) => {
    const edge = step.edge;
    const from = edge.from ? placeWithCoordinates(edge.from) : edge.person.origin;
    const to = placeWithCoordinates(edge.to);
    return { index, from, to, person: edge.person, isEntry: edge.isEntry };
  });
  const drawableCount = segments.filter((segment) => segment.from && segment.to).length;
  const toX = (longitude: number) => ((longitude - 73) / 62) * 760;
  const toY = (latitude: number) => ((54 - latitude) / 38) * 500;

  return (
    <div className={`atlas ${result ? "atlas-result" : ""}`}>
      <div className="atlas-heading">
        <div><span>CAREER ATLAS</span><strong>你的仕途足迹</strong></div>
        <small>{drawableCount} / {segments.length} 段可绘制</small>
      </div>
      <svg viewBox="0 0 760 500" role="img" aria-label="CBDB 历史地点坐标图">
        <defs>
          <marker id="route-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" />
          </marker>
          <pattern id="atlas-grid" width="76" height="50" patternUnits="userSpaceOnUse">
            <path d="M 76 0 L 0 0 0 50" fill="none" />
          </pattern>
        </defs>
        <rect className="atlas-grid" width="760" height="500" fill="url(#atlas-grid)" />
        <text x="24" y="478" className="axis-note">历史地点经纬坐标 · 非行政边界地图</text>
        <text x="714" y="36" className="compass">北 ↑</text>
        {steps.length === 0 && (
          <g className="origin-preview">
            <circle cx="380" cy="240" r="42" />
            <circle cx="380" cy="240" r="7" />
            <text x="380" y="308" textAnchor="middle">等待第一纸任命</text>
          </g>
        )}
        {segments.map((segment) => {
          if (!segment.from || !segment.to || segment.from.x === null || segment.from.y === null || segment.to.x === null || segment.to.y === null) return null;
          const x1 = toX(segment.from.x);
          const y1 = toY(segment.from.y);
          const x2 = toX(segment.to.x);
          const y2 = toY(segment.to.y);
          const bend = Math.max(24, Math.abs(x2 - x1) * 0.18);
          const path = `M ${x1} ${y1} Q ${(x1 + x2) / 2} ${Math.min(y1, y2) - bend} ${x2} ${y2}`;
          const active = segment.index === segments.length - 1;
          return (
            <g className={`route-segment ${segment.isEntry ? "route-entry" : ""} ${active ? "route-active" : ""}`} key={`${segment.person.personId}-${segment.index}`}>
              <path d={path} markerEnd="url(#route-arrow)" />
              <circle cx={x1} cy={y1} r="4" />
              {active && <circle className="route-pulse" cx={x2} cy={y2} r="13" />}
              <circle cx={x2} cy={y2} r={active ? 7 : 5} />
              <text x={x2 + 11} y={y2 - 10}>{segment.index + 1} · {segment.to.name}</text>
            </g>
          );
        })}
      </svg>
      <p className="atlas-note">实线为真人相邻任职地点；籍贯到首任地以虚线表示，不冒充实际行程。</p>
    </div>
  );
}

function CareerLedger({ steps, data, playerName }: { steps: JourneyStep[]; data: CareerData; playerName: string }) {
  const score = steps.reduce((sum, step) => sum + step.points, 0);
  return (
    <aside className="career-ledger">
      <div className="ledger-person">
        <span className="avatar-seal">{(playerName.trim() || "仕").slice(0, 1)}</span>
        <div><small>本局人物</small><strong>{playerName.trim() || "无名仕子"}</strong></div>
      </div>
      <div className="ledger-origin">
        <span>{data.cohort.dynasty}</span>
        <span>{data.cohort.origin}</span>
        <span>{data.cohort.entry}</span>
      </div>
      <div className="ledger-score">
        <div><small>史实分</small><strong>{score}</strong></div>
        <div><small>证据链</small><strong>{steps.length} / {MAX_STEPS}</strong></div>
      </div>
      <div className="ledger-title"><span>YOUR LIFE</span><strong>仕途履历</strong></div>
      <div className="ledger-track">
        <div className="ledger-node completed">
          <i>始</i><div><strong>{data.cohort.entry}入仕</strong><small>{data.cohort.ageBand[0]}—{data.cohort.ageBand[1]} 岁</small></div>
        </div>
        {steps.map((step, index) => (
          <div className="ledger-node completed" key={`${step.edge.person.personId}-${index}`}>
            <i>{index + 1}</i><div><strong>{step.option.familyInfo.short}</strong><small>{step.edge.to.title}</small></div>
          </div>
        ))}
        {Array.from({ length: MAX_STEPS - steps.length }).map((_, index) => (
          <div className="ledger-node" key={`empty-${index}`}>
            <i>{steps.length + index + 1}</i><div><strong>命数未定</strong></div>
          </div>
        ))}
      </div>
      <div className="ledger-rule"><span>通关条件</span><p>走满六回。稀见路线分高，但史料后路可能更少。</p></div>
    </aside>
  );
}

function WhyDrawer({ data, option, onClose }: { data: CareerData; option: TransitionOption; onClose: () => void }) {
  const isEntryOption = option.edges.every((edge) => edge.isEntry);
  const seen = new Set<number>();
  const examples = option.edges.filter((edge) => {
    if (seen.has(edge.person.personId)) return false;
    seen.add(edge.person.personId);
    return true;
  }).slice(0, 3);

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="why-drawer" role="dialog" aria-modal="true" aria-label="为什么会有这条路径" onMouseDown={(event) => event.stopPropagation()}>
        <button className="drawer-close" onClick={onClose} aria-label="关闭">×</button>
        <div className="drawer-intro">
          <span className="drawer-eyebrow">WHY THIS PATH?</span>
          <h2>这条命运，不是编的。</h2>
          <div className="drawer-count">
            <div><strong>{option.peopleCount}</strong><span>位真人前例</span></div>
            <div><strong>{option.transitionCount}</strong><span>{isEntryOption ? "条首任记录" : "条相邻转任"}</span></div>
            <div><strong>{option.recordedShare}%</strong><span>当前匹配记录占比</span></div>
          </div>
          <p>{isEntryOption
            ? `第一站只纳入清代${data.cohort.entry}入仕明确、且履历来源存在任职序号 1 的人物。`
            : "只纳入同一人物、同一史料来源、任职序号恰好相邻的两条记录；缺口不会被补齐。"}</p>
        </div>
        <div className="evidence-list">
          {examples.map((edge, index) => {
            const targetRecord = edge.to.records[0];
            return (
              <article className="evidence-card" key={`${edge.person.personId}-${edge.to.sequence}`}>
                <span className="evidence-index">真人 {String(index + 1).padStart(2, "0")}</span>
                <div className="evidence-person">
                  <span className="person-monogram">{edge.person.name.slice(0, 1)}</span>
                  <div><h3>{edge.person.name}</h3><a href={edge.person.cbdbUrl} target="_blank" rel="noreferrer">打开 CBDB #{edge.person.personId} ↗</a></div>
                </div>
                <div className="evidence-path"><span>{edge.from ? edge.from.title : `${data.cohort.entry}入仕`}</span><b>→</b><span>{edge.to.title}</span></div>
                <div className="evidence-meta">
                  <span>{placeLabel(edge.to)}</span>
                  <span>{edge.to.firstYear ? `${edge.to.firstYear} 年` : "任职年未详"}</span>
                  <span>{edge.person.source.title}</span>
                </div>
                <code>person {edge.person.personId} / posting {targetRecord.postingId} / office {targetRecord.officeId} / source {targetRecord.sourceId}{targetRecord.pages ? ` / ${targetRecord.pages}` : ""}</code>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function DecisionTurn({
  data,
  steps,
  options,
  onChoose,
  onWhy,
  onFinish,
}: {
  data: CareerData;
  steps: JourneyStep[];
  options: TransitionOption[];
  onChoose: (option: TransitionOption) => void;
  onWhy: (option: TransitionOption) => void;
  onFinish: () => void;
}) {
  const current = steps.at(-1);
  const finishedEarly = options.length === 0;
  return (
    <section className="turn-card decision-turn page-enter">
      <div className="turn-heading">
        <span>{turnNames[steps.length]} · {turnTitles[steps.length]}</span>
        <small>{steps.length + 1} / {MAX_STEPS}</small>
      </div>
      <h1>{current ? "下一步，你敢押哪条路？" : "第一纸任命，你想押哪条路？"}</h1>
      <p className="turn-story">{current
        ? `你刚刚走到「${current.option.familyInfo.short}」。常见路后路更多，稀见路得分更高；后路为 0 会提前结算。`
        : `你的名字进入铨选名册。先选仕途方向，系统再从该方向的真人首任记录中抽取一个结果。`}</p>

      {!finishedEarly ? (
        <div className="destiny-options">
          {options.map((option, index) => (
            <article className="destiny-option" key={option.family}>
              <button className="destiny-main" onClick={() => onChoose(option)}>
                <span className="destiny-letter">{String.fromCharCode(65 + index)}</span>
                <span className="destiny-copy">
                  <small>{rarityLabel(option)}</small>
                  <strong>{option.familyInfo.label}</strong>
                  <span>{option.familyInfo.description}</span>
                </span>
                <span className={option.nextRouteCount === 0 ? "destiny-odds danger" : "destiny-odds"}>
                  <strong>{option.nextRouteCount === 0 ? "断档" : option.nextRouteCount}</strong>
                  <small>{option.nextRouteCount === 0 ? "现存记录无后路" : "类真实后路"}</small>
                </span>
                <span className="destiny-arrow">押这条 →</span>
              </button>
              <button className="why-button" onClick={() => onWhy(option)}>
                查看历史底牌 <span>{option.peopleCount} 位真人 · 本回 +{optionPoints(option)} 分</span>
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="source-break">
          <span>证据链断裂 · 本局未通关</span>
          <h2>这条稀见仕途，没有更多连续记录。</h2>
          <p>你走到了第 {steps.length} 回。游戏不会为了让你通关而编造下一站。</p>
          <button onClick={onFinish}>结算这次残局 →</button>
        </div>
      )}
      <p className="probability-note">抽取会优先采用资料完整、且本局尚未出现过的人物记录；“稀见”只描述当前匹配记录，不代表社会概率。</p>
    </section>
  );
}

function DrawingTurn({ step, index }: { step: JourneyStep; index: number }) {
  return (
    <section className="turn-card drawing-turn page-enter" aria-live="polite">
      <div className="draw-machine" aria-hidden="true">
        <span>{step.option.edges.slice(0, 5).map((edge) => edge.person.name.slice(0, 1)).join(" · ")}</span>
        <i />
      </div>
      <span className="draw-kicker">{turnNames[index]} · 命运抽取中</span>
      <h1>正在翻检<br /><em>{step.option.transitionCount}</em> 条真人履历</h1>
      <p>方向已经选定。具体官职、地点和历史见证人即将揭晓。</p>
      <div className="draw-progress"><i /></div>
    </section>
  );
}

function TurnReveal({ step, index, onWhy, onContinue }: { step: JourneyStep; index: number; onWhy: () => void; onContinue: () => void }) {
  const edge = step.edge;
  return (
    <section className="turn-card reveal-turn page-enter" aria-live="polite">
      <div className="reveal-stamp"><span>命运落定</span><small>HISTORICAL RECORD DRAWN</small></div>
      <span className="reveal-kicker">{turnNames[index]} · {rarityLabel(step.option)} · +{step.points} 史实分</span>
      <h1>你抽到了<br /><em>{step.option.familyInfo.label}</em></h1>
      <div className="appointment-card">
        <span className="appointment-label">本次任职</span>
        <strong>{edge.to.title}</strong>
        <small>{placeLabel(edge.to)}</small>
      </div>
      <div className="witness-card">
        <span className="person-monogram">{edge.person.name.slice(0, 1)}</span>
        <div><small>这一步沿用的真人记录</small><strong>{edge.person.name}</strong><span>CBDB #{edge.person.personId} · {edge.to.firstYear ? `${edge.to.firstYear} 年` : "任职年未详"}</span></div>
        <a href={edge.person.cbdbUrl} target="_blank" rel="noreferrer">原始记录 ↗</a>
      </div>
      <div className="reveal-actions">
        <button className="secondary-action" onClick={onWhy}>
          {step.option.peopleCount > 1
            ? `查看另外 ${step.option.peopleCount - 1} 位前例`
            : "查看这条路径的证据"}
        </button>
        <button className="primary-action" onClick={onContinue}>{index + 1 >= MAX_STEPS ? "完成这一生" : "继续下一回"} →</button>
      </div>
    </section>
  );
}

function JourneyScreen({
  data,
  playerName,
  steps,
  options,
  phase,
  onChoose,
  onWhy,
  onContinue,
  onFinish,
  onRestart,
}: {
  data: CareerData;
  playerName: string;
  steps: JourneyStep[];
  options: TransitionOption[];
  phase: "choose" | "drawing" | "reveal";
  onChoose: (option: TransitionOption) => void;
  onWhy: (option: TransitionOption) => void;
  onContinue: () => void;
  onFinish: () => void;
  onRestart: () => void;
}) {
  const revealed = steps.at(-1);
  const visibleSteps = phase === "drawing" ? steps.slice(0, -1) : steps;
  const progress = visibleSteps.length;
  return (
    <main className="game-shell journey-screen page-enter">
      <header className="game-header journey-header">
        <Brand compact />
        <div className="game-progress">
          <span>仕途进度 {progress} / {MAX_STEPS}</span>
          <div><i style={{ width: `${(progress / MAX_STEPS) * 100}%` }} /></div>
        </div>
        <button className="text-action" onClick={onRestart}>重新投胎</button>
      </header>
      <CareerLedger steps={visibleSteps} data={data} playerName={playerName} />
      {phase === "choose" || !revealed ? (
        <DecisionTurn data={data} steps={steps} options={options} onChoose={onChoose} onWhy={onWhy} onFinish={onFinish} />
      ) : phase === "drawing" ? (
        <DrawingTurn step={revealed} index={steps.length - 1} />
      ) : (
        <TurnReveal step={revealed} index={steps.length - 1} onWhy={() => onWhy(revealed.option)} onContinue={onContinue} />
      )}
      <section className="map-panel">
        <CoordinateAtlas steps={visibleSteps} />
        <div className="map-ledger">
          <span>本局证据</span>
          <strong>{visibleSteps.length === 0 ? "等待第一条路径" : `${visibleSteps.length} 条真实履历边`}</strong>
          <small>{visibleSteps.length > 0 ? `最新：${visibleSteps.at(-1)?.edge.person.name} · CBDB #${visibleSteps.at(-1)?.edge.person.personId}` : "选择后，地点会落在图上"}</small>
        </div>
      </section>
    </main>
  );
}

function ResultScreen({ data, playerName, steps, onRestart }: { data: CareerData; playerName: string; steps: JourneyStep[]; onRestart: () => void }) {
  const [copied, setCopied] = useState(false);
  const chosenFamilies = steps.map((step) => step.option.family);
  const prototypes = data.people
    .map((person) => {
      const personFamilies = person.track.stages.map((stage) => stage.family);
      const common = lcsLength(chosenFamilies, personFamilies);
      const score = Math.round((2 * common * 100) / Math.max(chosenFamilies.length + personFamilies.length, 1));
      return { person, score, common };
    })
    .sort((a, b) => b.score - a.score || b.common - a.common || a.person.personId - b.person.personId)
    .slice(0, 3);
  const shorter = data.people.filter((person) => person.track.stageCount < steps.length).length;
  const lengthPercentile = Math.round((shorter / data.people.length) * 100);
  const identity = playerName.trim() || "无名仕子";
  const totalPoints = steps.reduce((sum, step) => sum + step.points, 0);
  const archetype = pathArchetype(steps);
  const completed = steps.length >= MAX_STEPS;
  const rareChoices = steps.filter((step) => step.option.recordedShare <= 20).length;

  async function copyLifeCard() {
    const path = [`${data.cohort.entry}入仕`, ...steps.map((step) => `${step.edge.to.title}（${placeLabel(step.edge.to)}）`)].join(" → ");
    const text = `我的「史实重开」：${identity}\n${completed ? "六回通关" : `第 ${steps.length} 回史料中断`} · ${archetype} · ${totalPoints} 史实分\n清代 · ${data.cohort.origin} · ${data.cohort.entry}\n${path}\n每一步都曾有真实历史人物走过。`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopied(true);
    }
  }

  return (
    <main className="game-shell result-screen page-enter">
      <header className="game-header result-header">
        <Brand compact />
        <span>{completed ? "六回通关" : "证据链断裂"} · {steps.length} / {MAX_STEPS} 条路径成立</span>
        <button className="text-action" onClick={onRestart}>再活一次 ↺</button>
      </header>

      <section className="result-hero">
        <span>YOUR HISTORICAL LIFE</span>
        <h1>{completed ? `${identity}，六回成卷。` : `${identity}，仕途止于第 ${steps.length} 回。`}<br /><em>{archetype}</em></h1>
        <p>{completed ? "你通关了：六个箭头全部在真实记录中成立。" : "你选择的路线失去后续史料；游戏在证据边界前停下。"}</p>
        <div className="game-result-stats">
          <div><strong>{totalPoints}</strong><span>史实分</span></div>
          <div><strong>{steps.length} / {MAX_STEPS}</strong><span>证据链</span></div>
          <div><strong>{rareChoices}</strong><span>次稀见选择</span></div>
        </div>
        <button className="share-action" onClick={copyLifeCard}>{copied ? "已复制人生卡 ✓" : "复制我的人生卡"}</button>
      </section>

      <section className="life-scroll">
        <div className="scroll-heading"><span>仕途总览</span><small>一条首任记录 + {Math.max(steps.length - 1, 0)} 条相邻转任</small></div>
        <div className="life-path">
          <div className="life-stage entry"><i>始</i><span>入仕</span><strong>{data.cohort.entry}</strong><small>{data.cohort.origin} · {data.cohort.ageBand[0]}—{data.cohort.ageBand[1]} 岁</small></div>
          {steps.map((step, index) => (
            <div className="life-stage" key={`${step.edge.person.personId}-${index}`}>
              <i>{String(index + 1).padStart(2, "0")}</i><span>{step.option.familyInfo.short}</span><strong>{step.edge.to.title}</strong><small>{placeLabel(step.edge.to)}</small>
            </div>
          ))}
          <div className="life-stage ending"><i>终</i><span>证据收束</span><strong>{steps.length >= MAX_STEPS ? "六回走完" : "史料中断"}</strong><small>没有虚构下一站</small></div>
        </div>
      </section>

      <section className="result-atlas"><CoordinateAtlas steps={steps} result /></section>

      <aside className="result-insight">
        <div className="length-score">
          <span>履历记录长度位置</span>
          <strong>{lengthPercentile}<sup>%</sup></strong>
          <p>长于当前 {data.cohort.continuousCareerPeople} 位同条件样本中 {lengthPercentile}% 的已记录履历片段。只比较记录长度，不代表官阶高低。</p>
        </div>
        <div className="prototype-list">
          <div className="prototype-heading"><span>最像你的三位真人</span><small>官职门类序列匹配</small></div>
          {prototypes.map(({ person, score }, index) => (
            <a className="prototype" href={person.cbdbUrl} target="_blank" rel="noreferrer" key={person.personId}>
              <i>{String(index + 1).padStart(2, "0")}</i>
              <span className="person-monogram">{person.name.slice(0, 1)}</span>
              <span className="prototype-name">{person.name}<small>CBDB #{person.personId}</small></span>
              <strong>{score}%</strong>
              <span className="prototype-track">{person.track.stages.slice(0, 4).map((stage) => data.families[stage.family].short).join(" → ")}</span>
            </a>
          ))}
        </div>
      </aside>

      <footer className="result-footer">
        <p><strong>科学口径：</strong>同一人物 + 同一史料来源 + 任职序号相邻。序号缺口不连边，地点缺失不绘制，年份缺失不推算。</p>
        <p>CBDB {data.meta.snapshotDate} · {formatNumber(data.database.people)} 人 · 数据仅描述有记录样本</p>
      </footer>
    </main>
  );
}

export default function App() {
  const [cohortKey, setCohortKey] = useState(collection.defaultKey);
  const [playerName, setPlayerName] = useState("无名仕子");
  const [screen, setScreen] = useState<"setup" | "journey" | "result">("setup");
  const [phase, setPhase] = useState<"choose" | "drawing" | "reveal">("choose");
  const [steps, setSteps] = useState<JourneyStep[]>([]);
  const [whyOption, setWhyOption] = useState<TransitionOption | null>(null);
  const selected = collection.definitions.find((item) => item.key === cohortKey) ?? collection.definitions[0];
  const data = collection.datasets[selected.key];
  const allEdges = useMemo(() => buildEdges(data.people), [data]);
  const currentFamily = steps.at(-1)?.option.family ?? "entry";
  const options = useMemo(
    () => buildOptions(currentFamily, allEdges, new Set(steps.map((step) => edgeKey(step.edge))), data),
    [currentFamily, allEdges, steps, data],
  );

  useEffect(() => {
    if (!whyOption) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWhyOption(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [whyOption]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [screen, phase, steps.length]);

  useEffect(() => {
    if (screen !== "journey" || phase !== "drawing") return;
    const timer = window.setTimeout(() => setPhase("reveal"), 1050);
    return () => window.clearTimeout(timer);
  }, [screen, phase]);

  function start() {
    setSteps([]);
    setPhase("choose");
    setScreen("journey");
  }

  function selectCohort(key: string) {
    setCohortKey(key);
    setSteps([]);
    setWhyOption(null);
  }

  function choose(option: TransitionOption) {
    const edge = drawHistoricalEdge(option, steps, data);
    setSteps((current) => [...current, { option, edge, points: optionPoints(option) }]);
    setPhase("drawing");
  }

  function continueJourney() {
    if (steps.length >= MAX_STEPS) {
      setScreen("result");
      return;
    }
    setPhase("choose");
  }

  function restart() {
    setWhyOption(null);
    setSteps([]);
    setPhase("choose");
    setScreen("setup");
  }

  return (
    <>
      {screen === "setup" && (
        <SetupScreen
          data={data}
          definitions={collection.definitions}
          selected={selected}
          playerName={playerName}
          onNameChange={setPlayerName}
          onSelect={selectCohort}
          onStart={start}
        />
      )}
      {screen === "journey" && (
        <JourneyScreen
          data={data}
          playerName={playerName}
          steps={steps}
          options={options}
          phase={phase}
          onChoose={choose}
          onWhy={setWhyOption}
          onContinue={continueJourney}
          onFinish={() => setScreen("result")}
          onRestart={restart}
        />
      )}
      {screen === "result" && <ResultScreen data={data} playerName={playerName} steps={steps} onRestart={restart} />}
      {whyOption && <WhyDrawer data={data} option={whyOption} onClose={() => setWhyOption(null)} />}
    </>
  );
}

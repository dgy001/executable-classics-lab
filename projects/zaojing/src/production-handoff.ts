import type { AuditFinding, Claim, EvidenceStatus, ResearchSession } from "./types.ts";

export type ProductionLane = "script" | "art" | "wardrobe" | "props" | "transport" | "graphics" | "research";
export type ProductionGate = "script-lock" | "design-lock" | "procurement" | "rehearsal" | "reference-ready";

export interface ProductionHandoffItem {
  id: string;
  claimId: string;
  title: string;
  status: EvidenceStatus;
  lane: ProductionLane;
  laneCode: string;
  laneLabel: string;
  gate: ProductionGate;
  gateCode: string;
  gateLabel: string;
  action: string;
  lineNumbers: number[];
  sourceCount: number;
  researchDimension?: string;
}

export interface ProductionHandoff {
  items: ProductionHandoffItem[];
  counts: {
    stopBeforeLock: number;
    verifyBeforeCommit: number;
    referenceReady: number;
    activeLanes: number;
  };
  note: string;
}

const laneMeta: Record<ProductionLane, { code: string; label: string }> = {
  script: { code: "SCRIPT", label: "编剧 / 策划" },
  art: { code: "ART", label: "美术 / 置景" },
  wardrobe: { code: "WARDROBE", label: "服装 / 造型" },
  props: { code: "PROPS", label: "道具 / 陈设" },
  transport: { code: "MOBILITY", label: "交通 / 场务" },
  graphics: { code: "GRAPHICS", label: "平面 / 字效" },
  research: { code: "RESEARCH", label: "考据 / 资料" },
};

const gateMeta: Record<ProductionGate, { code: string; label: string }> = {
  "script-lock": { code: "LOCK SCRIPT", label: "锁稿前" },
  "design-lock": { code: "LOCK DESIGN", label: "视觉定稿前" },
  procurement: { code: "BEFORE ORDER", label: "采购 / 制作前" },
  rehearsal: { code: "BEFORE REHEARSAL", label: "排练前" },
  "reference-ready": { code: "REFERENCE READY", label: "可进入参考板" },
};

const dimensionLane: Record<string, ProductionLane> = {
  服装: "wardrobe",
  交通: "transport",
  建筑: "art",
  店铺: "art",
  广告: "graphics",
  食物: "props",
  物价: "props",
  语言: "script",
  家具: "props",
  道具: "props",
};

function productionLane(claim: Claim): ProductionLane {
  if (claim.researchDimension && dimensionLane[claim.researchDimension]) return dimensionLane[claim.researchDimension]!;
  const signal = `${claim.title} ${claim.text}`;
  if (/视觉语言/.test(signal)) return "graphics";
  if (/称谓|路名|对白|方言|口语|语言|旁白/.test(signal)) return "script";
  if (/服装|穿着|大衣|旗袍|制服|丝袜|鞋|帽|校徽|领巾/.test(signal)) return "wardrobe";
  if (/交通|乘车|电车|黄包车|汽车|车型|车站|站点|线路|换乘/.test(signal)) return "transport";
  if (/道具|物件|书包|笔记本|相机|电话|托盘|票根|检票钳|收银机|算盘|餐券|菜单|价格|物价|食物|饮品|桌椅|家具|陈设/.test(signal)) return "props";
  if (/广告|招牌|海报|字体|字效|标识|路牌|包装|视觉语言/.test(signal)) return "graphics";
  if (/建筑|店铺|道路|路名|街道|场馆|戏院|电影院|咖啡馆|饭店|地址|室内|空间/.test(signal)) return "art";
  return "research";
}

function productionGate(claim: Claim, lane: ProductionLane): ProductionGate {
  if (claim.status === "anachronism") return "script-lock";
  if (claim.status === "supported") return "reference-ready";
  if (lane === "wardrobe" || lane === "props") return "procurement";
  if (lane === "script") return "rehearsal";
  return "design-lock";
}

function concise(value: string, maxLength = 112): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 1)}…` : normalized;
}

function nextAction(claim: Claim, gate: ProductionGate, laneLabel: string): string {
  if (claim.status === "anachronism") {
    return concise(`锁稿前改写或替换这项设定；${claim.caveat}`);
  }
  if (claim.status === "supported") {
    return concise(`进入${laneLabel}参考板；按当前证据覆盖范围执行，超出部分继续核实。`);
  }
  const gateLabel = gateMeta[gate].label;
  if (claim.sourceRefs.length === 0 && claim.query) {
    return concise(`${gateLabel}完成“${claim.query}”检索并判读原文；零命中不得当作不存在。`);
  }
  return concise(`${gateLabel}核对现有材料是否直接覆盖该场景；${claim.caveat}`);
}

function statusRank(status: EvidenceStatus): number {
  return status === "anachronism" ? 0 : status === "verify" ? 1 : 2;
}

function lineNumbersFor(claimId: string, audit: AuditFinding[]): number[] {
  return [...new Set(audit.filter((finding) => finding.claimRef === claimId).map((finding) => finding.line))].sort((a, b) => a - b);
}

export function buildProductionHandoff(
  session: Pick<ResearchSession, "claims" | "audit" | "parsed">,
): ProductionHandoff {
  if (!session.parsed.scope.eligible) {
    return {
      items: [],
      counts: { stopBeforeLock: 0, verifyBeforeCommit: 0, referenceReady: 0, activeLanes: 0 },
      note: "输入尚未通过 1920–1949 上海范围门禁，因此没有生成制作部门交接任务。",
    };
  }

  const items = session.claims.map<ProductionHandoffItem>((claim) => {
    const lane = productionLane(claim);
    const gate = productionGate(claim, lane);
    return {
      id: `handoff-${claim.id}`,
      claimId: claim.id,
      title: claim.title,
      status: claim.status,
      lane,
      laneCode: laneMeta[lane].code,
      laneLabel: laneMeta[lane].label,
      gate,
      gateCode: gateMeta[gate].code,
      gateLabel: gateMeta[gate].label,
      action: nextAction(claim, gate, laneMeta[lane].label),
      lineNumbers: lineNumbersFor(claim.id, session.audit),
      sourceCount: claim.sourceRefs.length,
      researchDimension: claim.researchDimension,
    };
  }).sort((left, right) => {
    const statusDifference = statusRank(left.status) - statusRank(right.status);
    if (statusDifference) return statusDifference;
    const sourceDifference = left.sourceCount - right.sourceCount;
    if (sourceDifference) return sourceDifference;
    const lineDifference = (left.lineNumbers[0] ?? Number.MAX_SAFE_INTEGER) - (right.lineNumbers[0] ?? Number.MAX_SAFE_INTEGER);
    return lineDifference || left.claimId.localeCompare(right.claimId);
  });

  return {
    items,
    counts: {
      stopBeforeLock: items.filter((item) => item.status === "anachronism").length,
      verifyBeforeCommit: items.filter((item) => item.status === "verify").length,
      referenceReady: items.filter((item) => item.status === "supported").length,
      activeLanes: new Set(items.map((item) => item.lane)).size,
    },
    note: "交接优先级由三态、剧本行号与考据维度确定性推导；它不估算未经项目验证的工时或金额。",
  };
}

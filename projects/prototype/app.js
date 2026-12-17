const defaults = {
  title: "城市漫游：从地名读懂上海",
  venue: "east",
  date: "2026-08-08",
  time: "14",
  capacity: 100,
  waitlist: 12,
  reminder: "24",
};

const form = document.querySelector("#scenario-form");
const evidenceButton = document.querySelector("#evidence-button");
const evidencePanel = document.querySelector("#evidence-panel");
const evidenceIcon = document.querySelector("#evidence-icon");
const resetButton = document.querySelector("#reset-button");

const fields = {
  title: document.querySelector("#activity-title"),
  venue: document.querySelector("#venue"),
  date: document.querySelector("#event-date"),
  time: document.querySelector("#event-time"),
  capacity: document.querySelector("#capacity"),
  waitlist: document.querySelector("#waitlist"),
  reminder: document.querySelector("#reminder"),
};

const outputs = {
  demandRange: document.querySelector("#demand-range"),
  demandNote: document.querySelector("#demand-note"),
  breachRisk: document.querySelector("#breach-risk"),
  cancelRisk: document.querySelector("#cancel-risk"),
  breachBar: document.querySelector("#breach-bar"),
  cancelBar: document.querySelector("#cancel-bar"),
  basePlanBar: document.querySelector("#base-plan-bar"),
  policyPlanBar: document.querySelector("#policy-plan-bar"),
  basePlanValue: document.querySelector("#base-plan-value"),
  policyPlanValue: document.querySelector("#policy-plan-value"),
  recommendationTitle: document.querySelector("#recommendation-title"),
  recommendationCopy: document.querySelector("#recommendation-copy"),
  signalList: document.querySelector("#signal-list"),
};

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

function readScenario() {
  return {
    title: fields.title.value.trim(),
    venue: fields.venue.value,
    date: fields.date.value,
    time: Number(fields.time.value),
    capacity: clamp(Number(fields.capacity.value) || 100, 20, 500),
    waitlist: clamp(Number(fields.waitlist.value) || 0, 0, 100),
    reminder: Number(fields.reminder.value),
  };
}

function calculateScenario(scenario) {
  const date = new Date(`${scenario.date}T12:00:00`);
  const weekday = Number.isNaN(date.getTime()) ? 6 : date.getDay();
  const isWeekend = weekday === 0 || weekday === 6;
  const venueFactor = {
    east: 1,
    huaihai: 0.78,
    xujiahui: 0.66,
  }[scenario.venue];
  const timeFactor =
    scenario.time === 13 || scenario.time === 14
      ? 1.08
      : scenario.time === 9
        ? 0.98
        : 0.88;
  const weekendFactor = isWeekend ? 1.12 : 0.94;
  const titleFactor = scenario.title.length > 15 ? 1.04 : 0.98;
  const centralDemand =
    scenario.capacity * venueFactor * timeFactor * weekendFactor * titleFactor;
  const uncertainty = Math.max(8, centralDemand * 0.1);
  const lowDemand = Math.max(0, Math.round(centralDemand - uncertainty));
  const highDemand = Math.round(centralDemand + uncertainty);

  const breachRisk = clamp(
    0.25 +
      (isWeekend ? 0.025 : -0.01) +
      (scenario.time >= 17 ? 0.035 : 0) +
      (scenario.reminder === 0 ? 0.02 : 0),
    0.12,
    0.48,
  );
  const cancelRisk = clamp(
    0.235 +
      (isWeekend ? 0.018 : 0) +
      (scenario.time === 9 ? 0.025 : 0) +
      (scenario.capacity > 180 ? 0.02 : 0),
    0.1,
    0.45,
  );

  const expectedReservations = Math.min(centralDemand, scenario.capacity);
  const baseFulfilled = Math.round(
    expectedReservations * (1 - breachRisk - cancelRisk * 0.35),
  );
  const reminderAssumption =
    scenario.reminder === 0 ? 0 : scenario.reminder === 12 ? 0.02 : 0.04;
  const waitlistRecovered = Math.min(
    scenario.waitlist * 0.6,
    scenario.capacity - baseFulfilled,
  );
  const policyFulfilled = Math.round(
    clamp(
      baseFulfilled +
        expectedReservations * reminderAssumption +
        waitlistRecovered,
      0,
      scenario.capacity,
    ),
  );

  return {
    weekday,
    isWeekend,
    lowDemand,
    highDemand,
    breachRisk,
    cancelRisk,
    baseFulfilled,
    policyFulfilled,
    demandPressure: centralDemand / scenario.capacity,
  };
}

function renderScenario(scenario, result) {
  outputs.demandRange.textContent = `${result.lowDemand}–${result.highDemand}`;
  outputs.breachRisk.textContent = `${(result.breachRisk * 100).toFixed(1)}%`;
  outputs.cancelRisk.textContent = `${(result.cancelRisk * 100).toFixed(1)}%`;
  outputs.breachBar.style.width = `${result.breachRisk * 100}%`;
  outputs.cancelBar.style.width = `${result.cancelRisk * 100}%`;
  outputs.basePlanValue.textContent = result.baseFulfilled;
  outputs.policyPlanValue.textContent = result.policyFulfilled;
  outputs.basePlanBar.style.width = `${(result.baseFulfilled / scenario.capacity) * 100}%`;
  outputs.policyPlanBar.style.width = `${(result.policyFulfilled / scenario.capacity) * 100}%`;

  if (result.highDemand >= scenario.capacity) {
    outputs.demandNote.textContent =
      result.demandPressure >= 1
        ? "该条件组合处于历史高需求区间，需求可能接近或超过开放名额。"
        : "中心估计略低于开放名额，但预测区间上沿已触及容量，建议保留候补。";
    outputs.recommendationTitle.textContent = `保留 ${scenario.waitlist} 个候补名额`;
    outputs.recommendationCopy.textContent =
      "先用提醒确认意向，再依据系统明确记录的取消与违约风险进行递补。";
  } else {
    outputs.demandNote.textContent =
      "该条件组合的需求低于开放名额，可优先优化触达与活动标题表达。";
    outputs.recommendationTitle.textContent = "先验证需求，再扩大名额";
    outputs.recommendationCopy.textContent =
      "候补名额不是当前主矛盾；建议比较相邻时段并观察低样本警告。";
  }

  const signals = [
    result.isWeekend ? "周末" : "工作日",
    `${String(scenario.time).padStart(2, "0")}:00 时段`,
    scenario.reminder ? `提前 ${scenario.reminder} 小时提醒` : "无额外提醒",
    "历史履约记录",
  ];
  outputs.signalList.textContent = signals.join("、");
}

function updateScenario() {
  const scenario = readScenario();
  const result = calculateScenario(scenario);
  renderScenario(scenario, result);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  updateScenario();
});

resetButton.addEventListener("click", () => {
  Object.entries(defaults).forEach(([key, value]) => {
    fields[key].value = value;
  });
  updateScenario();
});

evidenceButton.addEventListener("click", () => {
  const isHidden = evidencePanel.hidden;
  evidencePanel.hidden = !isHidden;
  evidenceIcon.textContent = isHidden ? "－" : "＋";
});

updateScenario();

const samples = {
  rabbit: "好像有个农夫捡到一只自己撞树死掉的兔子，从此就不种田了，只在树旁等兔子。",
  banquet: "有人在宴会上假装舞剑助兴，其实想趁机杀掉刘邦，旁边另一个人一直用身体挡着。",
  print: "负荆请罪",
};

const appBase = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const appUrl = (path = "") => `${appBase}${path.replace(/^\/+/, "")}`;

function suiteHomeUrl() {
  if (["127.0.0.1", "localhost"].includes(window.location.hostname) && window.location.port === "4173") {
    return "http://127.0.0.1:8799/";
  }
  const suiteBase = appBase.replace(/compiler\/$/, "");
  return new URL(suiteBase, window.location.origin).href;
}

function playUrl(runId) {
  return appUrl(`play?run=${encodeURIComponent(runId)}&returnTo=${encodeURIComponent(suiteHomeUrl())}`);
}

const input = document.querySelector("#classic-input");
const compileButton = document.querySelector("#compile-button");
const savedButton = document.querySelector("#saved-game-button");
const savedStatus = document.querySelector("#saved-game-status");
const progress = document.querySelector("#compile-progress");
const progressText = document.querySelector("#compile-progress-text");
const progressFill = document.querySelector("#compile-progress-fill");
const sourceFound = document.querySelector("#source-found");
const resolvedTitle = document.querySelector("#resolved-title");
const resolvedWork = document.querySelector("#resolved-work");
const resolvedReason = document.querySelector("#resolved-reason");
const resolvedText = document.querySelector("#resolved-text");
const generationSteps = [...document.querySelectorAll("#generation-steps li")];
const generationClose = document.querySelector("#generation-close");
const returnParent = document.querySelector("#return-parent");
const toast = document.querySelector("#toast");
let toastTimer;

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2200);
}

document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = samples[button.dataset.sample];
    input.focus();
  });
});

async function latestGame() {
  const response = await fetch(appUrl("api/latest"), { cache: "no-store" });
  if (!response.ok) throw new Error("还没有生成好的世界");
  return response.json();
}

async function discoverSavedGame() {
  try {
    const saved = await latestGame();
    savedButton.disabled = false;
    savedStatus.textContent = `${saved.schema?.title || "最近的典籍世界"} · 已经准备好`;
  } catch {
    savedButton.disabled = true;
    savedStatus.textContent = "生成一次以后就会出现在这里";
  }
}

function updateProgress(job) {
  const total = Math.max(1, Number(job.total) || 1);
  const percentage = job.status === "resolving"
    ? 6
    : job.status === "compiling"
      ? 14
    : job.status === "generating"
      ? 18 + (Number(job.completed || 0) / total) * 72
      : job.status === "assembling"
        ? 94
        : job.status === "complete"
          ? 100
          : 4;
  progressText.textContent = job.message || "正在生成…";
  progressFill.style.width = `${Math.min(100, percentage)}%`;
  const stageIndex = job.status === "complete" ? 5
    : job.status === "assembling" ? 4
      : job.status === "generating" ? 3
        : job.status === "compiling" ? 2
          : job.resolution ? 1 : 0;
  generationSteps.forEach((step, index) => {
    step.classList.toggle("is-done", index < stageIndex || job.status === "complete");
    step.classList.toggle("is-active", index === stageIndex && job.status !== "complete");
  });
  if (job.resolution) {
    sourceFound.hidden = false;
    resolvedTitle.textContent = job.resolution.title || "已辨认典故";
    resolvedWork.textContent = job.resolution.work || "";
    resolvedReason.textContent = job.resolution.recognition || "已经找到与这条线索对应的原文。";
    const canonical = String(job.resolution.canonicalText || "");
    resolvedText.textContent = canonical.length > 180 ? `${canonical.slice(0, 180)}……` : canonical;
  }
}

async function waitForJob(jobId) {
  for (;;) {
    const response = await fetch(appUrl(`api/jobs/${jobId}`), { cache: "no-store" });
    if (!response.ok) throw new Error("生成任务不见了，请再试一次");
    const job = await response.json();
    updateProgress(job);
    if (job.status === "complete") return job;
    if (job.status === "failed") throw new Error(job.message || "这次生成没有完成");
    await new Promise((resolve) => window.setTimeout(resolve, 900));
  }
}

async function compileClassic() {
  const text = input.value.trim();
  if (!text) {
    showToast("说一点你记得的情节，或者贴一小段原文吧");
    input.focus();
    return;
  }
  compileButton.disabled = true;
  progress.classList.add("is-visible");
  progress.classList.remove("has-error");
  sourceFound.hidden = true;
  generationClose.hidden = true;
  generationSteps.forEach((step, index) => {
    step.classList.toggle("is-active", index === 0);
    step.classList.remove("is-done");
  });
  progressFill.style.width = "3%";
  progressText.textContent = "正在判断这是一段原文，还是一条典故线索…";
  try {
    const response = await fetch(appUrl("api/generate"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "无法开始生成");
    const job = await waitForJob(payload.jobId);
    window.location.assign(playUrl(job.id));
  } catch (error) {
    showToast(error.message);
    progressText.textContent = error.message;
    progress.classList.add("has-error");
    generationClose.hidden = false;
    compileButton.disabled = false;
  }
}

compileButton.addEventListener("click", compileClassic);
returnParent.addEventListener("click", () => {
  window.location.assign(suiteHomeUrl());
});
generationClose.addEventListener("click", () => {
  progress.classList.remove("is-visible", "has-error");
  generationClose.hidden = true;
  input.focus();
});
savedButton.addEventListener("click", async () => {
  try {
    const saved = await latestGame();
    window.location.assign(playUrl(saved.runId || "latest"));
  } catch (error) {
    showToast(error.message);
  }
});

discoverSavedGame();

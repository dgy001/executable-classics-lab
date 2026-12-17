(() => {
  if (window.top !== window || document.documentElement.dataset.historyXrayInjected) return;
  document.documentElement.dataset.historyXrayInjected = "true";

  const defaultSelectors = [
    ".bpx-player-subtitle-panel-text",
    ".txp_subtitles",
    ".txp_subtitle_item",
    ".iqp-subtitle",
    ".iqp-player-subtitle",
    ".xgplayer-texttrack",
    ".xgplayer-subtitle",
    ".subtitle-item-text",
    "[class*='player-subtitle']",
    "[class*='video-subtitle']",
    "[class*='caption-text']"
  ];
  const state = {
    endpoint: "http://127.0.0.1:8790",
    selectors: defaultSelectors,
    enabled: true,
    cues: [],
    cards: [],
    relationships: [],
    lastText: "",
    lastAnalyzedCount: 0,
    currentText: "",
    currentSource: "正在寻找字幕",
    request: null,
    evidenceRequest: null,
    card: null,
    video: null,
    lastCaptionAt: 0
  };

  const escapeHtml = (value) => String(value || "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;"
  })[character] || character);
  const safeUrl = (value) => {
    try { const url = new URL(value); return /^https?:$/.test(url.protocol) ? url.toString() : ""; } catch { return ""; }
  };
  const storageGet = (keys) => new Promise((resolve) => chrome.storage.sync.get(keys, resolve));
  const storageSet = (value) => new Promise((resolve) => chrome.storage.sync.set(value, resolve));

  const host = document.createElement("div");
  host.id = "history-xray-extension";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      :host{all:initial}*{box-sizing:border-box}.root{position:fixed;z-index:2147483647;inset:0;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#201d18}.master{pointer-events:auto;position:absolute;right:20px;bottom:20px;display:flex;align-items:center;gap:7px;padding:8px 11px;border:1px solid rgba(255,255,255,.24);border-radius:999px;background:rgba(24,21,18,.88);box-shadow:0 8px 26px rgba(0,0,0,.28);color:#fff;cursor:pointer}.master span{font-size:10px;font-weight:800;letter-spacing:.12em}.master b{padding:2px 7px;border-radius:99px;background:#a73b31;font-size:10px}.root.off .master{opacity:.7}.root.off .corner,.root.off .keywords,.root.off .popup,.root.off .status{display:none}.status{position:absolute;right:20px;bottom:64px;padding:6px 10px;border-radius:8px;background:rgba(24,21,18,.78);color:rgba(255,255,255,.78);font-size:10px;box-shadow:0 4px 18px rgba(0,0,0,.22)}.status.good:before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;border-radius:50%;background:#70bb83}.corner{position:absolute;left:24px;bottom:24px;width:min(330px,calc(100vw - 48px));padding:13px 15px;border-left:3px solid #b4473d;border-radius:5px;background:rgba(248,244,234,.94);box-shadow:0 12px 36px rgba(0,0,0,.3);opacity:0;transform:translateY(8px);transition:.2s}.corner.show{opacity:1;transform:none}.corner small{display:block;color:#a43b32;font-size:9px;font-weight:800;letter-spacing:.12em}.corner p{margin:5px 0 0;font:600 13px/1.55 Georgia,"Songti SC",serif}.keywords{position:absolute;left:50%;bottom:26px;display:flex;gap:7px;max-width:min(680px,70vw);transform:translateX(-50%);pointer-events:auto}.keyword{padding:6px 10px;border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(22,20,18,.76);backdrop-filter:blur(10px);color:#fff;font:600 12px inherit;cursor:pointer}.keyword:hover,.keyword:focus{background:#a33c33;outline:none}.popup{pointer-events:auto;position:absolute;left:50%;bottom:70px;width:min(390px,calc(100vw - 30px));transform:translateX(-50%);padding:18px;border:1px solid rgba(129,111,85,.2);border-radius:15px;background:#f8f4ea;box-shadow:0 18px 60px rgba(0,0,0,.38)}.popup.hidden{display:none}.popup header{display:flex;align-items:center;gap:8px}.popup header span{padding:3px 7px;border-radius:99px;background:#a43b32;color:#fff;font-size:9px}.popup header small{color:#786f63;font-size:10px}.popup h3{margin:10px 0 7px;font:700 24px/1.2 Georgia,"Songti SC",serif}.popup .definition{margin:0;font:700 14px/1.65 Georgia,"Songti SC",serif}.popup .vivid{margin:7px 0 0;color:#655d52;font-size:12px;line-height:1.6}.popup footer{display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:11px;border-top:1px solid rgba(80,68,53,.13)}.popup footer span{color:#7a7166;font-size:9px}.popup button{border:0;border-radius:8px;padding:7px 10px;background:#29241f;color:#fff;font:600 11px inherit;cursor:pointer}.deep{max-height:42vh;overflow:auto;margin-top:13px;padding-top:12px;border-top:1px solid rgba(80,68,53,.13)}.deep article{margin-top:9px;padding:10px;border-radius:9px;background:rgba(73,62,48,.055)}.deep strong,.deep small{display:block}.deep strong{font:700 13px/1.5 Georgia,"Songti SC",serif}.deep small{margin-top:3px;color:#746b5f;font-size:10px;line-height:1.5}.deep a{display:block;margin-top:5px;color:#a43b32;font-size:10px;text-decoration:none}@media(max-width:620px){.corner{left:12px;bottom:70px}.keywords{bottom:26px;max-width:72vw;overflow:auto}.status{display:none}.master{right:10px;bottom:16px}.keyword{white-space:nowrap}}
    </style>
    <div class="root">
      <div class="status">正在寻找字幕</div>
      <div class="corner"><small>此刻多知道一点</small><p></p></div>
      <div class="keywords"></div>
      <section class="popup hidden"></section>
      <button class="master" type="button"><span>X-RAY</span><b>开</b></button>
    </div>`;
  document.documentElement.appendChild(host);
  const root = shadow.querySelector(".root");
  const status = shadow.querySelector(".status");
  const corner = shadow.querySelector(".corner");
  const keywordBox = shadow.querySelector(".keywords");
  const popup = shadow.querySelector(".popup");
  const master = shadow.querySelector(".master");

  const visible = (element) => {
    if (!(element instanceof HTMLElement)) return false;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return box.width > 2 && box.height > 2 && style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0;
  };
  const largestVideo = () => [...document.querySelectorAll("video")].filter(visible).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
  const cleanText = (value) => String(value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

  const nativeCaption = (video) => {
    for (const track of [...(video?.textTracks || [])]) {
      const cues = [...(track.activeCues || [])];
      const value = cleanText(cues.map((cue) => cue.text).join(" "));
      if (value) return { text: value, source: `播放器字幕轨 · ${track.label || track.language || "当前字幕"}` };
    }
    return null;
  };

  const domCaption = (video) => {
    const videoBox = video?.getBoundingClientRect();
    const candidates = [];
    for (const selector of state.selectors) {
      try {
        for (const element of document.querySelectorAll(selector)) {
          if (!visible(element)) continue;
          const value = cleanText(element.textContent);
          if (value.length < 2 || value.length > 180) continue;
          const box = element.getBoundingClientRect();
          let score = box.width;
          if (videoBox && box.top >= videoBox.top && box.bottom <= videoBox.bottom + 80) score += 10000;
          candidates.push({ text: value, source: `页面字幕节点 · ${selector}`, score });
        }
      } catch { /* 用户自定义选择器无效时跳过。 */ }
    }
    return candidates.sort((a, b) => b.score - a.score)[0] || null;
  };

  const cardsForText = (caption) => state.cards.filter((card) => [card.mention, card.title, ...(card.aliases || [])].some((term) => term && caption.includes(term)));
  const renderPopup = (card, deep) => {
    state.card = card;
    const sources = (card.sources || []).map((source) => safeUrl(source.url) ? `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a>` : "").filter(Boolean).join(" · ");
    popup.innerHTML = `<header><span>${escapeHtml(card.kind)}</span><small>${escapeHtml(card.era)}</small></header><h3>${escapeHtml(card.title)}</h3><p class="definition">${escapeHtml(card.definition)}</p><p class="vivid">${escapeHtml(card.vivid)}</p><footer><span>${sources || "来源待核验"}</span><button type="button" data-deep>${deep ? "收起数据" : "展开数据源"}</button></footer>${deep || ""}`;
    popup.classList.remove("hidden");
    popup.querySelector("[data-deep]")?.addEventListener("click", () => deep ? renderPopup(card, "") : loadEvidence(card));
  };

  const loadEvidence = async (card) => {
    state.evidenceRequest?.abort();
    state.evidenceRequest = new AbortController();
    renderPopup(card, `<div class="deep"><article><strong>正在读取开放数据</strong><small>人物、职官、原典、地点和纪年会按类型展开。</small></article></div>`);
    try {
      const response = await fetch(`${state.endpoint}/api/evidence`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: state.evidenceRequest.signal,
        body: JSON.stringify({ entry: { ...card, contextText: state.currentText } })
      });
      const detail = await response.json();
      if (!response.ok) throw new Error(detail?.error?.message || "读取失败");
      const groups = [
        ...(detail.records || []).slice(0, 4).map((item) => ({ title: item.title, value: item.fact, url: item.url })),
        ...(detail.sections || []).flatMap((group) => (group.items || []).slice(0, 5).map((item) => ({ title: item.label, value: item.value, url: item.url })))
      ];
      const deep = `<div class="deep">${groups.length ? groups.map((item) => `<article><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.value)}</small>${safeUrl(item.url) ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">打开原始记录</a>` : ""}</article>`).join("") : `<article><strong>没有结构化命中</strong><small>系统不会用搜索摘要冒充数据库记录。</small></article>`}</div>`;
      renderPopup(card, deep);
    } catch (error) {
      if (error?.name === "AbortError") return;
      renderPopup(card, `<div class="deep"><article><strong>数据源暂时不可用</strong><small>${escapeHtml(error?.message || "请稍后再试")}</small></article></div>`);
    }
  };

  const render = () => {
    root.classList.toggle("off", !state.enabled);
    master.querySelector("b").textContent = state.enabled ? "开" : "关";
    status.textContent = state.currentSource;
    status.classList.toggle("good", Boolean(state.currentText));
    const cards = cardsForText(state.currentText);
    keywordBox.innerHTML = cards.map((card) => `<button class="keyword" type="button" data-card="${escapeHtml(card.id)}">${escapeHtml(card.mention)}</button>`).join("");
    const cornerCard = cards.find((card) => card.corner);
    corner.classList.toggle("show", Boolean(cornerCard));
    corner.querySelector("p").textContent = cornerCard?.corner || "";
    keywordBox.querySelectorAll("[data-card]").forEach((button) => {
      const card = cards.find((item) => item.id === button.dataset.card);
      if (!card) return;
      button.addEventListener("mouseenter", () => renderPopup(card, ""));
      button.addEventListener("focus", () => renderPopup(card, ""));
      button.addEventListener("click", () => renderPopup(card, ""));
    });
  };

  const analyze = async () => {
    if (state.cues.length < 2 || state.cues.length === state.lastAnalyzedCount) return;
    state.request?.abort();
    state.request = new AbortController();
    state.lastAnalyzedCount = state.cues.length;
    status.textContent = "正在核验这段历史";
    try {
      const response = await fetch(`${state.endpoint}/api/analyze`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: state.request.signal,
        body: JSON.stringify({ cues: state.cues.slice(-80), context: { title: document.title, audience: "中国初中生" } })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error?.message || "分析服务未连接");
      const byId = new Map(state.cards.map((card) => [card.id, card]));
      for (const card of result.cards || []) byId.set(card.id, card);
      state.cards = [...byId.values()];
      state.relationships = result.relationships || [];
      state.currentSource = state.currentText ? state.currentSource : "等待下一句字幕";
      render();
    } catch (error) {
      if (error?.name === "AbortError") return;
      state.currentSource = `服务未连接 · ${error?.message || "请检查设置"}`;
      render();
    }
  };

  const acceptCaption = (caption, video) => {
    state.currentText = caption?.text || "";
    state.currentSource = caption?.source || (video ? "播放器未暴露可读取字幕" : "页面中还没有视频");
    if (caption?.text && caption.text !== state.lastText) {
      const now = Math.max(0, video?.currentTime || performance.now() / 1000);
      const previous = state.cues.at(-1);
      if (previous) previous.end = Math.max(previous.start + 0.4, now);
      state.cues.push({ id: state.cues.length + 1, start: now, end: now + 4, text: caption.text });
      if (state.cues.length > 240) {
        state.cues = state.cues.slice(-160).map((cue, index) => ({ ...cue, id: index + 1 }));
        state.lastAnalyzedCount = 0;
      }
      state.lastText = caption.text;
      state.lastCaptionAt = Date.now();
      window.clearTimeout(state.analyzeTimer);
      state.analyzeTimer = window.setTimeout(analyze, state.cues.length < 6 ? 1800 : 3200);
    }
    render();
  };

  master.addEventListener("click", async () => {
    state.enabled = !state.enabled;
    await storageSet({ enabled: state.enabled });
    if (!state.enabled) popup.classList.add("hidden");
    render();
  });
  shadow.addEventListener("pointerdown", (event) => {
    if (!popup.contains(event.target) && !event.target.closest?.(".keyword")) popup.classList.add("hidden");
  });

  const tick = () => {
    state.video = largestVideo();
    host.style.display = state.video ? "" : "none";
    const caption = nativeCaption(state.video) || domCaption(state.video);
    acceptCaption(caption, state.video);
  };

  storageGet(["endpoint", "selectors", "enabled"]).then((settings) => {
    if (typeof settings.endpoint === "string" && /^https?:\/\//.test(settings.endpoint)) state.endpoint = settings.endpoint.replace(/\/$/, "");
    if (Array.isArray(settings.selectors) && settings.selectors.length) state.selectors = [...defaultSelectors, ...settings.selectors].slice(0, 40);
    if (typeof settings.enabled === "boolean") state.enabled = settings.enabled;
    render();
    tick();
    window.setInterval(tick, 350);
  });
})();

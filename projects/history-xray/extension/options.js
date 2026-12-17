const endpoint = document.querySelector("#endpoint");
const selectors = document.querySelector("#selectors");
const status = document.querySelector("#status");
chrome.storage.sync.get(["endpoint", "selectors"], (settings) => {
  if (settings.endpoint) endpoint.value = settings.endpoint;
  if (Array.isArray(settings.selectors)) selectors.value = settings.selectors.join("\n");
});
document.querySelector("#save").addEventListener("click", () => {
  const value = endpoint.value.trim().replace(/\/$/, "");
  if (!/^https?:\/\//.test(value)) { status.textContent = "请输入 http:// 或 https:// 地址"; return; }
  const customSelectors = selectors.value.split("\n").map((item) => item.trim()).filter(Boolean).slice(0, 20);
  chrome.storage.sync.set({ endpoint: value, selectors: customSelectors }, () => {
    status.textContent = "已保存，刷新视频页面后生效";
    setTimeout(() => { status.textContent = ""; }, 2500);
  });
});

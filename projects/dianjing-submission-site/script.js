async function loadOfficialRecords() {
  const status = document.querySelector("#data-status-text");
  const list = document.querySelector("#record-list");

  try {
    const response = await fetch("./data/official-data.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    status.textContent = `已读取 ${payload.records.length} 条官方作品目录记录 · 快照 ${payload.retrieved_at.slice(0, 10)}`;
    list.innerHTML = payload.records
      .map(
        (record) => `
          <article class="record-card">
            <span>${payload.source_dataset}</span>
            <h3>${record.title}</h3>
            <code>${record.uri.replace("http://data.library.sh.cn/gj/resource/", "")}</code>
          </article>`,
      )
      .join("");
  } catch (error) {
    status.textContent = "官方数据快照已随作品打包；当前浏览器未能动态读取。";
  }
}

loadOfficialRecords();

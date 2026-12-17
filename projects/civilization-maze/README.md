# 文明迷宫

把上海图书馆开放知识图谱变成一座可进入、可选择、可逐边查证的迷宫。

一个人物是一间房，一部古籍是一道门；只有人物与古籍之间存在真实 `creatorOf` / `creator` 关系时，两个房间才会连通。默认谜题从鲁迅出发，经 3 道古籍门、6 个图跳到达苏轼，并提供两条真实但会消耗步数的旁支。

![文明迷宫通关界面](output/playwright/victory.png)

## 已完成

- 可现场输入起点与终点，生成局面并计算最短图距离。
- 默认演示链路逐边核验，人物、古籍实例、馆藏单件均保留 URI。
- 每扇门先打开证据抽屉，再允许进入下一间房。
- 证据包含责任者原文、馆藏机构、索书号、标识符与可直接运行的 SPARQL 查询。
- 真实错误分支、六跳限制、失败结算、胜利结算与本局证据账本。
- FastAPI 图服务、上海图书馆实时 SPARQL 查询、本地证据缓存与离线演示降级。
- 桌面端和移动端响应式界面。

## 默认六跳链路

```text
鲁迅
→《会稽典录二卷存疑一卷》
→ 虞预
→《会稽典录》
→ 陶宗仪
→《志林》
→ 苏轼
```

所有实体坐标和馆藏证据集中在 [`data/demo-graph.json`](data/demo-graph.json)。这份缓存不是手写的虚构关系：每条关系均已通过上海图书馆开放 SPARQL 端点回查，并保留查询日期、源图、实例 URI 和可用的单件信息。

## 运行

需要 Node.js 20+ 与 Python 3.11+。

```bash
npm install
uv venv .venv
uv pip install --python .venv/bin/python -r requirements.txt
npm run build
./.venv/bin/uvicorn server:app --host 127.0.0.1 --port 8791
```

打开 <http://127.0.0.1:8791>。

开发模式下，另开一个终端运行 `npm run dev`，访问 <http://127.0.0.1:5178>；Vite 会把 `/api` 代理到 8791 端口。

## 验证

```bash
npm test
npm run build
./.venv/bin/python -m py_compile server.py app/graph_service.py
```

健康探针：`GET /api/health`。默认局接口：

```bash
curl -X POST http://127.0.0.1:8791/api/games \
  -H 'Content-Type: application/json' \
  -d '{"start":"鲁迅","target":"苏轼"}'
```

## 真实性边界

当前版本不会宣称“任意两位历史人物一定可达”。这是开放图谱本身的连通性问题，不应靠虚构边来掩盖。

- 缓存中的演示人物与链路：可离线生成，逐边可核验。
- 其他精确人名：实时查询上海图书馆人名规范图；若两人能通过 1–3 个古籍实例在六个图跳内相连，就生成实时局面。
- 人名不存在、同名消歧不足、上游超时或六跳内无通路：接口会返回明确失败，不会伪造关系。
- 要达到评委任取两人时的稳定低延迟，需要把人物、书目、地点、机构、事件等全量离线导入 Neo4j 等图数据库，完成跨库实体对齐、同名消歧、增量更新与证据快照。本 MVP 已把数据契约、路径模型和证据交互跑通，但没有把这一生产级全量导入伪装成已经完成。

## 结构

- `src/main.ts`：三屏交互、证据抽屉、路径行走与结算。
- `src/graph.ts`：本地最短路径、邻接关系与证据查询生成。
- `app/graph_service.py`：实时人名定位、六跳路径搜索与书目/馆藏元数据拼装。
- `data/demo-graph.json`：已核验默认谜题和真实旁支。
- `tests/graph.test.ts`：六跳、最短路径与证据完整性测试。

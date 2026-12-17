# ChronoLint API

ChronoLint 目前是纯后端服务：不包含 HTML、CSS、浏览器入口或静态页面。

## 当前真实能力

- 接收原始历史文字，确定性提取时间和人物语法位置；
- 从普通中文句子提取人物、机构、事件、地点和明确角色称谓；
- 默认实时查询上海图书馆人名规范库与机构规范库，返回人物稳定 URI、生卒年、机构稳定 URI和成立年；
- 对上图公开 SPARQL 暂不提供的任职日期、事件日期和地点坐标，查询 Wikidata 的 P39/P580/P582、P585/P580 与 P625 声明；
- 接收外部 AI 或人工已经抽取的结构化 claims；
- 接收调用方提供的证据包，不把规则写死在内置人物上；
- 执行死亡后出现、出生前出现、任职冲突、事件时间冲突、机构成立前出现、时空冲突六类规则；
- 返回 JSON、纯文本报告或 SVG 图片报告；
- 对未知实体明确返回 Unknown，不把“没找到”写成“历史上不存在”。

每条诊断的 `evidence` 都保留真实提供方、数据集、记录 ID、事实、查询快照和实体链接。上海图书馆与 Wikidata 的事实不会混写成同一来源。当前没有接入 LLM；原始文字使用确定性中文语法和实时证据字典链接，复杂指代可能漏抽。内置数据明确标为 development fixture，只有请求显式传入 `"evidenceMode":"fixture"` 才会使用。

## 启动

```bash
npm install
npm run build
npm start
```

默认监听 `http://127.0.0.1:4177`。可通过 `CHRONOLINT_HOST`、`CHRONOLINT_PORT` 修改。

在服务已启动时运行完整 API 验收：

```bash
npm run verify:api
```

当前包版本为 0.5.0。0.3.0 的可用基线只支持上图人物身份与生卒年；0.4.0 增加机构成立、任职起止、事件日期和地点坐标的实时来源，并把六条规则全部纳入默认实时验收；0.5.0 保留 0.4.0 恢复包，新增纯文本流式进度，不改变六条规则的判断语义。

## 原始文字请求

```bash
curl -sS http://127.0.0.1:4177/v1/compile \
  -H 'content-type: application/json' \
  --data '{"text":"1920年，盛宣怀在上海主持会议。"}'
```

这条请求不会读取内置盛宣怀记录；服务会实时查询上海图书馆人名规范库与地点证据，并在结果中返回 `mode: "official_live"`、稳定人物 URI、地点实体与查询快照。所需证据提供方全部不可用时返回明确的 `503 OFFICIAL_DATA_UNAVAILABLE`，不会静默降级到夹具；单个提供方失败但另一个来源可以完成查询时，失败会进入 `lookup.providers` 和 `limitations`。

一次真实覆盖六条规则的请求：

```bash
curl -sS http://127.0.0.1:4177/v1/compile \
  -H 'content-type: application/json' \
  --data '{"text":"1920年，盛宣怀在上海主持会议。1800年，盛宣怀在上海参加活动。1910年，袁世凯担任中华民国大总统。1888年，商务印书馆在上海出版教科书。1919年5月2日，五四运动在北京爆发。1912年5月4日，盛宣怀在上海活动；1912年5月4日，盛宣怀也在北京授课。"}'
```

当前真实记录会分别触发 `E101`、`E102`、`W201`、`E401`、`E301` 和 `W501`。这条验收不使用 `evidenceMode: "fixture"`。

## 纯文本与图片

```bash
curl -sS http://127.0.0.1:4177/v1/compile.txt \
  -H 'content-type: application/json' \
  --data '{"text":"1888年，商务印书馆在上海出版教科书。"}'

curl -sS http://127.0.0.1:4177/v1/compile.svg \
  -H 'content-type: application/json' \
  --data '{"text":"1919年5月2日，五四运动在北京爆发。"}' \
  -o report.svg
```

## 有进度的纯文本流

冷启动查询公共数据时，可调用 NDJSON 接口持续读取进度，不必等最终 JSON 才知道服务是否仍在工作：

```bash
curl -N http://127.0.0.1:4177/v1/compile.ndjson \
  -H 'content-type: application/json' \
  --data '{"text":"1920年，盛宣怀在上海主持会议。"}'
```

每行都是独立 JSON。`progress` 和 `heartbeat` 行包含真实阶段数、候选实体总数、已完成/总证据查询数、当前提供方、每秒完成数和失败项；最终 `result` 行包含完整编译结果。上游故障会以 `error` 行结束，不会被写成 notFound。该接口是纯文本 API，不包含页面。

## 结构化 claims

`claims` 允许外部 LLM 只负责抽取，ChronoLint 负责证据查询与确定性判断。默认实时模式下，`people` 可直接传精确人名：

```json
{
  "claims": [
    {
      "sentence": "1920年，盛宣怀在上海主持会议。",
      "year": 1920,
      "people": ["盛宣怀"],
      "places": ["上海"],
      "confidence": 0.98
    }
  ]
}
```

## 调用方证据包

请求可附带 `evidence`，其中人物、机构和事件记录必须保留 `source`：

```json
{
  "text": "1901年，张某参加会议。",
  "evidence": {
    "id": "my-evidence",
    "label": "用户核验数据",
    "version": "1",
    "people": [
      {
        "id": "person-zhang",
        "name": "张某",
        "aliases": [],
        "birthYear": 1842,
        "deathYear": 1898,
        "roles": [],
        "source": {
          "institution": "示例机构",
          "dataset": "示例人名库",
          "recordId": "Z-001",
          "fact": "张某 · 1842—1898"
        }
      }
    ],
    "organizations": [],
    "events": [],
    "places": [],
    "distances": []
  }
}
```

## 显式开发夹具

只有离线开发回归需要使用夹具：

```json
{
  "text": "1920年，盛宣怀在上海主持会议。",
  "evidenceMode": "fixture"
}
```

`evidence` 与 `evidenceMode` 不能同时提交，避免来源模式被覆盖或混淆。

如果上游已经完成人物消歧，结构化 claim 的 `people` 也可以直接传上海图书馆稳定人物 URI。结果会标记 `entityLinkMethod: "stable_uri"`；上图精确名称唯一命中标记 `exact_name_unique`；Wikidata 结合实体类型、名称、检索顺序和地点国家信息选择唯一高分实体时标记 `ranked_search_unique`。三者不会被混为同一置信层级。

## 其他接口

- `GET /`：纯文本接口说明；
- `GET /health`：健康检查；
- `GET /v1/capabilities`：如实返回官方数据已连接范围、默认模式和仍未连接能力；
- `GET /v1/rules`：六类规则；
- `GET /v1/example`：示例请求；
- `POST /v1/compile.ndjson`：持续返回阶段、计数、心跳、失败项和最终结果；
- `POST /v1/extract`：只返回确定性语法抽取和实体链接后的 claims。

限制：请求体 256 KiB、文字 50,000 字符、claims 1,000 条、证据实体 5,000 条。

上海图书馆端点默认是 `https://data1.library.sh.cn/sparql/`，可用 `CHRONOLINT_SHL_SPARQL_ENDPOINT` 修改；Wikidata API 默认是 `https://www.wikidata.org/w/api.php`，可用 `CHRONOLINT_WIKIDATA_API_ENDPOINT` 修改。Wikidata 请求串行限速、按 429 重试并在进程内缓存；缓存只在当前服务进程内复用，服务重启即失效，避免把旧快照长期冒充实时查询。

`lookup.byType` 分别报告人物、机构、事件和地点的 requested / matched / ambiguous / notFound；`lookup.providers` 用 `ok`、`unavailable` 或 `not_requested` 区分已成功查询、查询失败和本次不需要该提供方。同名多实体或候选分数无法拉开时返回 Unknown，不会擅自挑选。唯一姓名或检索高分仍不等于完整上下文人物消歧，来源 URI 必须保留供复核。

# 经史入题 · 一句话的铅字旅行

这是《经史入题》研究项目的公众体验与证据校样台。界面以印刷机、铅字和纸带为
叙事装置：首展展示“自强不息”在 1898—1949 年八条真实报刊题名索引中的出现，
校样台则在明确的发布模式下呈现七句题名关系。

## 当前证据边界

- 古典端：《周易·乾·象》原句已固定到公开、不可变的文本修订；
- 作品端：上海图书馆《周易》work URI 仅用于作品身份对齐；
- 报刊端：八条记录来自全国报刊索引的题名与书目元数据；
- 报刊原页尚未核验，因此不得把这些记录写成正文引用或作者意图；
- AIGC 只允许承担环境、转场和明确标识的情境重构。

展品 JSON 不是手填样例。`scripts/build_exhibit.py` 会从研究证据仓中按
年份、刊名和题名精确选择八条记录；任一选择器无法唯一解析时构建立即失败。
同一脚本还会生成 `public/source-manifest.json`，固定上游语料、原典注册表
和原始快照索引的 SHA-256。

## 权利安全的发布模式

`scripts/build_workbench.py` 支持显式的 `WORKBENCH_RELEASE_MODE`：

- `public`（默认且用于 `npm run build`）：只生成确定性的公开精选样本。七句按
  各自的时间序列等距抽取、包含首尾、每句最多 8 条。由于“厚德载物”完整研究
  语料只有 5 条，当前公开结果为 **53 条关系**，接近 56 条上限。产物名为
  `curated-research-sample.json`；不会生成或复制完整的
  `research-corpus.json`。
- `competition`：保留冻结的 572 条关系、569 条去重书目，只供本届竞赛的
  非商业使用与本地核验。该构建会醒目标示“请勿公开部署”，并生成
  `research-corpus.json`。

两个模式不会同时保留：每次构建都会先删除另一模式的旧产物。公开构建结束后，
`scripts/validate_release.py` 会再次检查 `src/data`、`public` 和 `dist`：

- 总公开关系数不得超过 56；
- 每句不得超过 8 条；
- 公开界面和 JSON 必须标为“公开精选样本”；
- `public/` 与 `dist/` 中不得出现完整语料文件；
- 来源清单的模式与实际产物必须一致。

公开样本是可解释的展示切片，不是完整 569 条研究语料，也不是全国总体样本。
报刊题名/篇名索引元数据不得被解释为全文、原报版面或扫描影像授权。

## 本地运行

```bash
npm install
npm run dev
```

开发地址为 `http://127.0.0.1:8791/`。

默认的权利安全公开构建：

```bash
npm run build
```

需要在本地核验竞赛完整语料时：

```bash
npm run dev:competition
npm run build:competition
```

也可以直接调用数据脚本：

```bash
WORKBENCH_RELEASE_MODE=public python3 scripts/build_workbench.py
WORKBENCH_RELEASE_MODE=competition python3 scripts/build_workbench.py
```

运行发布门禁测试：

```bash
npm test
```

构建会先重新生成 `src/data/exhibit.json` 和相应模式的
`src/data/workbench.json`，再执行 TypeScript 检查、Vite 打包和产物门禁。
前端不读取或发送竞赛密钥；源码、浏览器请求和构建产物均不得包含凭据。

## 生产发布

当前权利安全的正式公开评审站：

- 首页：<https://jingshi-rubao-2026.netlify.app/>
- 研究工作台：<https://jingshi-rubao-2026.netlify.app/workbench.html>
- 权利与来源：<https://jingshi-rubao-2026.netlify.app/rights.html>

2026-07-31 的生产回验结果为：上述三个入口及公开 JSON/manifest/favicon 均
HTTP 200；`research-corpus.json` 为 HTTP 404；线上公开数据为 7 句、53 条关系、
53 条书目。最新公开构建还通过 Chromium、Firefox、WebKit、iPhone 15 WebKit
仿真与 Pixel 10 Chromium 仿真的跨浏览器检查；证据抽屉的模态语义、焦点闭环、
Escape 关闭和焦点返回已在生产 WebKit 中复核。实体设备和屏幕阅读器仍需人工检查。

Netlify 是本次正式评审地址，部署命令必须指向刚通过公开门禁的 `dist/`：

```bash
npm test
npm run build
npx netlify deploy --prod --dir dist --no-build
```

Cloudflare Pages 只保留为可选镜像。若启用，也只允许部署默认公开模式：

```bash
npm ci
npm run build
npx wrangler whoami
npx wrangler pages deploy dist --project-name jingshi-rubao-public
```

`wrangler.jsonc` 固定了静态目录和兼容日期；`public/_headers` 提供基础安全头与
哈希资源缓存策略。若 `whoami` 未显示已认证账户，停止部署并先完成官方 OAuth，
不得改用匿名临时账户冒充正式生产地址。任何时候都不得把
`npm run build:competition` 生成的目录上传到公开主机。

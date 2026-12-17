# 📜 Executable Classics Lab · 典籍可运行实验室

> **What if ancient Chinese books had a `Run` button?**
> *35 interactive digital humanities prototypes: playable Song-dynasty movable-type workshops, zero-AI-video browser shadow plays, History X-Ray for period dramas, computational edition genealogy (`Version DNA`), and knowledge-graph mazes.*
>
> *如果古籍不只是“被阅读”，而是可以被点击“运行”？本仓库收录我在上海图书馆开放数据竞赛与数字人文实验期间打造的 35 个可玩、可考据、可交互原型。*

Most digital-humanities archives ask visitors to type keywords into a search box. **Executable Classics Lab** flips that around: *drop a raindrop on Jiangnan, step inside a 1935 Shanghai cinema light-cone, assemble movable clay type from Shen Kuo's _Dream Pool Essays_, or trace a path from Lu Xun to Su Shi across verified book-creator edges.*

---

### 🗂️ Showcase Directory (35 Prototypes under `projects/`)

#### 1. "Executable Classics" Engine (典境 / 典籍.exe / 运行典籍)
| Project | Concept |
| :--- | :--- |
| [`dianji-exe/`](./projects/dianji-exe) | **典籍.exe** — *"Give ancient books a Run button"* |
| [`book2world-mvp/`](./projects/book2world-mvp) | **运行典籍 · 活字工坊** — Paste classical text (*梦溪笔谈·活板*) → auto-assemble a 6-stage movable-type pixel simulation |
| [`dianjing-world/`](./projects/dianjing-world) & [`dianjing-mvp/`](./projects/dianjing-mvp) | **典境** — Interactive 5-stage classical allusion scene engine |
| [`dianjing-handmade-yueyang/`](./projects/dianjing-handmade-yueyang) & [`interactive-handscroll/`](./projects/interactive-handscroll) | **观澜 · 岳阳楼记** — Pre-compiled interactive handscrolls with zero runtime AI latency |
| [`rudian-game/`](./projects/rudian-game) & [`diangu-mvp/`](./projects/diangu-mvp) | **入典 / 拾典** — Turn any classical allusion into a touch-explorable silk painting |

#### 2. Historical Research, Fact-Checking & Textual Criticism
| Project | Concept |
| :--- | :--- |
| [`zaojing/`](./projects/zaojing) | **造境** — AI historical-accuracy workbench for film/game writers, art directors & costume teams |
| [`history-xray/`](./projects/history-xray) | **历史 X-Ray** — Subtitle knowledge overlay (local SRT + Chrome extension) for watching historical dramas |
| [`version-dna/`](./projects/version-dna) | **版本 DNA 2.0** — Character-level collation & dated stemma/genealogy inference from ancient book PDFs |
| [`motif/`](./projects/motif) | **关系反搜 MOTIF** — Describe a relationship pattern first, then reverse-search real historical figures |
| [`parallax/`](./projects/parallax) | **异闻 PARALLAX** — *"Ground News for history"* — clusters contemporaneous texts by narrative disagreement |
| [`muse-search/`](./projects/muse-search) & [`chronolint/`](./projects/chronolint) | Classical Chinese visual motif retrieval & backend historical consistency linter |

#### 3. Zero-AI-Video Browser Shadow Plays (纯前端实时皮影微剧)
Layered SVG + articulated sprite-sheet dramas driven directly in the browser without video generation:
* [`hongmen-shadowplay-full/`](./projects/hongmen-shadowplay-full) & [`hongmen-microplay/`](./projects/hongmen-microplay) (*鸿门宴*)
* [`wusong-tiger-shadowplay/`](./projects/wusong-tiger-shadowplay) (*武松打虎*, 8 acts)
* [`shouzhudaitu-shadowplay/`](./projects/shouzhudaitu-shadowplay) (*守株待兔*, 6 acts)
* [`juejiaoshu-shadowplay/`](./projects/juejiaoshu-shadowplay) (*与山巨源绝交书*) & [`pipa-tree-shadowplay/`](./projects/pipa-tree-shadowplay) (*庭有枇杷树*)

#### 4. Open-Data Exhibitions & Cultural Games
* [`Jiangnan-clan-migration-map/`](./projects/Jiangnan-clan-migration-map) (**江南雨谱**) — Raindrop-triggered Jiangnan genealogy map
* [`night-1935/`](./projects/night-1935) (**1935·从银幕响起**) — Three.js 3D projector light-cone archive of *风云儿女*'s 1935 premiere
* [`playbill-night/`](./projects/playbill-night) (**三夜上海**) — City night-walk across 897 Shanghai Library opera playbills
* [`civilization-maze/`](./projects/civilization-maze) (**文明迷宫**) — Walk from Lu Xun to Su Shi via verified `creatorOf` edges
* [`real-lives/`](./projects/real-lives) (**史实重开**) — Qing-dynasty career simulator grounded in real CBDB records
* [`ancient-cat-app/`](./projects/ancient-cat-app) (**猫谱 · 古法相猫镜**) — Match cat photos to Qing-dynasty *Maoyuan* (*猫苑*) coat lore & gongbi mythical-beast cards
* [`motion-heritage/`](./projects/motion-heritage) (**身段库**) — Browser MoveNet Thunder 2D skeletal pose extraction for opera & folk dance
* [`jingshi-rubao-app/`](./projects/jingshi-rubao-app), [`infinite-museum/`](./projects/infinite-museum), [`gutenberg-workshop/`](./projects/gutenberg-workshop), [`flipbook-app/`](./projects/flipbook-app), [`agency-game/`](./projects/agency-game), [`prototype/`](./projects/prototype), [`dianjing-submission-site/`](./projects/dianjing-submission-site)

---

### 🚀 Running Individual Prototypes

Each subdirectory under `projects/` is self-contained:
* Zero-dependency HTML prototypes (like `gutenberg-workshop/` or `*-shadowplay/`) open directly via `index.html`.
* Node/Vite prototypes include their own `package.json` (`npm install && npm run dev`).

*(Note: Runtime-generated image caches, `.env` secrets, and multi-hundred-MB competition database snapshots such as raw CBDB SQLite dumps have been excluded.)*

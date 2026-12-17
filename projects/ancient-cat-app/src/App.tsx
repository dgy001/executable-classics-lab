import { useEffect, useRef, useState } from "react";
import { analyzePhotos, generateCardArt, generateGameSprites, getHealth, preparePhoto, removeSpriteChroma } from "./api";
import { downloadCard } from "./cardExport";
import type { AnalyzeResponse, ApiHealth, PreparedImage } from "./types";

type Step = "empty" | "preparing" | "ready" | "analyzing" | "result" | "forging" | "card" | "sprite-forging" | "game" | "error";

const loadingCopy = ["正在看毛色与花纹", "正在辨认额斑与尾色", "正在对照《猫苑》", "正在核对古籍原页", "正在编成猫谱"];
const forgingCopy = ["正在提取本猫神韵", "正在铺陈工笔矿彩", "正在构筑云山纵深", "正在封入异兽卡"];

function App() {
  const [step, setStep] = useState<Step>("empty");
  const [photos, setPhotos] = useState<PreparedImage[]>([]);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loadingIndex, setLoadingIndex] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(8);
  const [forgeProgress, setForgeProgress] = useState(6);
  const [forgeIndex, setForgeIndex] = useState(0);
  const [cardArt, setCardArt] = useState("");
  const [cardError, setCardError] = useState("");
  const [gameSprites, setGameSprites] = useState("");
  const [health, setHealth] = useState<ApiHealth | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth(null));
  }, []);

  useEffect(() => {
    if (step !== "analyzing") return undefined;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const seconds = (performance.now() - started) / 1000;
      setLoadingProgress(Math.min(92, 8 + 84 * (1 - Math.exp(-seconds / 18))));
      setLoadingIndex(Math.min(Math.floor(seconds / 7), loadingCopy.length - 1));
    }, 350);
    return () => window.clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step !== "forging") return undefined;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const seconds = (performance.now() - started) / 1000;
      setForgeProgress(Math.min(94, 6 + 88 * (1 - Math.exp(-seconds / 28))));
      setForgeIndex(Math.min(Math.floor(seconds / 11), forgingCopy.length - 1));
    }, 400);
    return () => window.clearInterval(timer);
  }, [step]);

  async function receiveFiles(files: FileList | File[]) {
    const incoming = Array.from(files).slice(0, 5);
    if (!incoming.length) return;
    setError("");
    setStep("preparing");
    try {
      const next: PreparedImage[] = [];
      for (const file of incoming) next.push(await preparePhoto(file));
      photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
      setPhotos(next);
      setResult(null);
      setCardArt("");
      setGameSprites("");
      setCardError("");
      setStep("ready");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "照片读取失败。" );
      setStep("error");
    }
  }

  async function forgeCard() {
    if (!result || !photos[0] || step === "forging") return;
    setCardError("");
    setGameSprites("");
    setForgeProgress(6);
    setForgeIndex(0);
    setStep("forging");
    try {
      const response = await generateCardArt(result, photos[0]);
      setCardArt(`data:${response.image.mimeType};base64,${response.image.data}`);
      setStep("card");
    } catch (reason) {
      setCardError(reason instanceof Error ? reason.message : "古风形象生成失败，请再试一次。" );
      setStep("result");
    }
  }

  async function saveCard() {
    if (!result || !cardArt || !match) return;
    try {
      await downloadCard(result.card, cardArt, match);
    } catch (reason) {
      setCardError(reason instanceof Error ? reason.message : "卡片保存失败。" );
    }
  }

  async function launchGame() {
    if (!result || !cardArt || step === "sprite-forging") return;
    if (gameSprites) {
      setStep("game");
      return;
    }
    setCardError("");
    setStep("sprite-forging");
    try {
      const response = await generateGameSprites(result, cardArt);
      const rawSheet = `data:${response.image.mimeType};base64,${response.image.data}`;
      setGameSprites(await removeSpriteChroma(rawSheet));
      setStep("game");
    } catch (reason) {
      setCardError(reason instanceof Error ? reason.message : "猫猫还没学会这套动作，请再试一次。" );
      setStep("card");
    }
  }

  async function analyze() {
    if (!photos.length || step === "analyzing") return;
    setError("");
    setLoadingIndex(0);
    setLoadingProgress(8);
    setStep("analyzing");
    try {
      setResult(await analyzePhotos(photos));
      setStep("result");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "识别失败，请稍后重试。" );
      setStep("error");
    }
  }

  function reset() {
    photos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setPhotos([]);
    setResult(null);
    setCardArt("");
    setGameSprites("");
    setCardError("");
    setError("");
    setLoadingIndex(0);
    setLoadingProgress(8);
    setStep("empty");
    if (inputRef.current) inputRef.current.value = "";
  }

  const match = result?.matches[0];
  const configured = health?.gemini.configured ?? true;

  return (
    <main className="page">
      <header className="masthead">
        <a href="#top" className="logo"><span>猫</span>猫谱</a>
        <p>古籍相猫 · 测试版</p>
      </header>

      <section className={`flow-card step-${step}`} id="top">
        <input
          ref={inputRef}
          className="file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
          capture="environment"
          multiple
          onChange={(event) => event.target.files && void receiveFiles(event.target.files)}
        />

        {(step === "empty" || step === "preparing") && (
          <button
            className={`entry ${dragging ? "dragging" : ""}`}
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void receiveFiles(event.dataTransfer.files);
            }}
          >
            <PhotoIcon />
            <h1>{step === "preparing" ? "正在收取照片…" : "给你家的猫拍张照"}</h1>
            <p>自动对应古籍中的相猫名称与评价</p>
            <span>拍照或选择照片</span>
            <small>单张可初判，多角度会更准</small>
          </button>
        )}

        {step === "ready" && (
          <div className="ready-view">
            <PhotoStrip photos={photos} />
            <div className="ready-copy">
              <span className="overline">已收到 {photos.length} 张</span>
              <h1>现在开始相猫</h1>
              <p>AI只辨认看得见的毛色、四足、额斑与尾色；古籍名称由规则库决定。</p>
            </div>
            <button className="primary" type="button" onClick={analyze} disabled={!configured}>开始识别 <Arrow /></button>
            <button className="text-button" type="button" onClick={() => inputRef.current?.click()}>重新选择</button>
            {!configured && <p className="inline-error">服务端尚未配置 Gemini Key。</p>}
          </div>
        )}

        {step === "analyzing" && (
          <div className="loading-view" aria-live="polite">
            <PhotoStrip photos={photos} muted />
            <div className="scan-line" aria-hidden="true" />
            <div className="loading-seal">相</div>
            <h1>{loadingCopy[loadingIndex]}</h1>
            <p>Gemini 识别表型 · 古籍规则确定名称</p>
            <div className="progress"><span style={{ width: `${loadingProgress}%` }} /></div>
          </div>
        )}

        {step === "result" && match && (
          <div className="result-view">
            <PhotoStrip photos={photos} />
            <div className="result-heading">
              <div>
                <span className="overline">照片可见外观</span>
                <h1>{result.card.commonName}</h1>
                <p>{result.analysis.plain_summary}</p>
              </div>
              <div className="score" style={{ "--score": `${match.confidence * 3.6}deg` } as React.CSSProperties}>
                <span>{match.confidence}</span>
              </div>
            </div>

            <p className="ancient-candidate"><span>古籍第一关联</span><b>{match.name}</b><small>{match.status} · {match.confidence}%</small></p>

            <div className="forge-panel">
              <div>
                <span>下一步 · 异兽炼形</span>
                <strong>生成古风立体收藏卡</strong>
                <small>保留本猫花色，转成工笔异兽形象并封入数值卡。</small>
              </div>
              <button type="button" onClick={forgeCard} disabled={health?.image?.configured === false}>炼成异兽卡 <Arrow /></button>
            </div>
            {cardError && <p className="card-error">{cardError}</p>}

            {result.catDossier && <RelevantEvidence result={result} />}

            <div className="result-actions">
              <a href={match.evidence.instanceUri} target="_blank" rel="noreferrer">查看古籍书目</a>
              <button type="button" onClick={reset}>再相一只</button>
            </div>
          </div>
        )}

        {step === "forging" && result && (
          <div className="forging-view" aria-live="polite">
            <div className="forge-orbit" aria-hidden="true">
              <img src={photos[0]?.previewUrl} alt="正在转化的猫照片" />
              <i /><i /><i />
              <b>{result.card.trait}</b>
            </div>
            <span className="overline">AI 古风炼形</span>
            <h1>{forgingCopy[forgeIndex]}</h1>
            <p>保留毛色与面部特征 · 生成空间纵深画面 · 程序叠加可靠文字</p>
            <div className="progress forge-progress"><span style={{ width: `${forgeProgress}%` }} /></div>
          </div>
        )}

        {step === "card" && result && match && cardArt && (
          <div className="card-view">
            <span className="overline">猫谱已成 · 正面藏形，背面藏典</span>
            <CollectibleCard art={cardArt} result={result} />
            <button className="game-launch" type="button" onClick={launchGame}>
              <span>下一步</span><b>放它去闯一关</b><small>AI生成走路×2 · 出爪×2</small><Arrow />
            </button>
            <div className="card-actions">
              <button className="primary" type="button" onClick={saveCard}>保存高清正面</button>
              <button className="text-button" type="button" onClick={forgeCard}>重新炼制画面</button>
              <button className="text-button" type="button" onClick={reset}>再相一只</button>
            </div>
            {cardError && <p className="card-error">{cardError}</p>}
          </div>
        )}

        {step === "sprite-forging" && result && cardArt && (
          <div className="sprite-forging-view" aria-live="polite">
            <span className="overline">正在教会它两招</span>
            <div className="sprite-training" aria-hidden="true">
              {[0, 1, 2, 3].map((frame) => <i key={frame} style={{ backgroundImage: `url(${cardArt})` }} />)}
            </div>
            <h1>猫猫正在练习走路与出爪</h1>
            <p>同一只猫 · 两帧行走 · 两帧攻击</p>
            <div className="training-dots"><i /><i /><i /></div>
          </div>
        )}

        {step === "game" && result && gameSprites && (
          <SideScrollerGame
            sheet={gameSprites}
            result={result}
            onBack={() => setStep("card")}
            onReset={reset}
          />
        )}

        {step === "error" && (
          <div className="error-view">
            <div className="error-mark">未</div>
            <h1>这次没有看清</h1>
            <p>{error}</p>
            <button className="primary" type="button" onClick={photos.length ? analyze : () => inputRef.current?.click()}>再试一次</button>
            <button className="text-button" type="button" onClick={reset}>返回</button>
          </div>
        )}
      </section>

      <footer className="page-footer">
        <span>{health?.gemini.model || "gemini-3.7-flash"} · 图像 {health?.image?.model || "gemini-3.1-flash-image"}</span>
        <span>照片仅用于本次识别，不写入项目</span>
      </footer>
    </main>
  );
}

function CollectibleCard({ art, result }: { art: string; result: AnalyzeResponse }) {
  const [flipped, setFlipped] = useState(false);
  const match = result.matches[0];
  const profile = result.card;
  const culture = selectCardCulture(result);

  function tilt(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty("--card-rx", `${(0.5 - y) * 12}deg`);
    event.currentTarget.style.setProperty("--card-ry", `${(x - 0.5) * 14}deg`);
    event.currentTarget.style.setProperty("--shine-x", `${x * 100}%`);
    event.currentTarget.style.setProperty("--shine-y", `${y * 100}%`);
  }

  function untilt(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.style.setProperty("--card-rx", "0deg");
    event.currentTarget.style.setProperty("--card-ry", "0deg");
  }

  return (
    <div className="card-stage">
      <div className="collectible-shell" onPointerMove={tilt} onPointerLeave={untilt}>
        <div
          className={`collectible ${flipped ? "is-flipped" : ""}`}
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={flipped ? "返回异兽卡正面" : "翻至古籍文化背面"}
          onClick={() => setFlipped((value) => !value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setFlipped((value) => !value);
            }
          }}
        >
          <div className="card-side card-side-front">
            <div className="card-depth depth-one" />
            <div className="card-depth depth-two" />
            <article className="card-face card-front">
            <img className="card-art" src={art} alt={`${profile.name}古风异兽形象`} />
            <div className="card-atmosphere" />
            <div className="card-foil" />
            <header className="card-topline">
              <span>{profile.rarity.label}</span>
              <b>{"✦".repeat(profile.rarity.stars)}</b>
              <small>{profile.cardNo}</small>
            </header>
            <div className="trait-script" aria-label={`纹相 ${profile.trait}`}>
              {[...profile.trait].slice(0, 4).map((character, index) => <span key={`${character}-${index}`}>{character}</span>)}
            </div>
            <div className="card-identity">
              <small>{profile.rank}</small>
              <h2>{profile.name}</h2>
              <p>{visibleSignature(result)}</p>
            </div>
            <div className="stat-grid">
              <Stat label="生命" value={profile.stats.vitality} />
              <Stat label="武力" value={profile.stats.force} />
              <Stat label="敏捷" value={profile.stats.agility} />
              <Stat label="灵识" value={profile.stats.spirit} />
            </div>
            <div className="card-skills">
              {profile.skills.map((skill) => <span key={skill}>{skill}</span>)}
            </div>
              <footer className="card-source">纹相契合 {match.confidence}% · 灵力 {profile.totalPower}</footer>
            </article>
          </div>

          <div className="card-side card-side-back">
            <div className="card-depth depth-one back-depth-one" />
            <div className="card-depth depth-two back-depth-two" />
            <article className="card-face card-back">
            <div className="back-cloud" aria-hidden="true" />
            <header className="back-topline">
              <span>背典</span>
              <small>卷藏 · {profile.cardNo.slice(-4)}</small>
            </header>
            <div className="back-title">
              <small>猫谱异闻 · 一猫一页</small>
              <h2>{culture.title}</h2>
              <p>{culture.kicker}</p>
            </div>

            <section className="back-primary">
              <div><span>旧谱名相</span><b>{match.name}</b><em>{match.confidence}% 契合</em></div>
              <blockquote>“{match.evidence.quote}”</blockquote>
              <p><i>谱评</i>{culture.verdict}</p>
              <cite>{match.evidence.work} · 原页第 {match.evidence.apiPage} 页</cite>
            </section>

            <div className="back-notes" aria-label="相关古籍旁证">
              {culture.notes.map((item) => (
                <section key={item.id}>
                  <small>{item.category}</small>
                  <b>{item.title}</b>
                  <p>“{item.quote}”</p>
                </section>
              ))}
            </div>

            <section className={`back-tale ${culture.verse ? "compact" : ""}`}>
              <header><span>猫谱外传</span><em>本猫口述</em></header>
              <p>{culture.tale.story}</p>
              <blockquote>“{culture.tale.motto}”</blockquote>
            </section>

            {culture.verse && (
              <aside className="back-verse">
                <span>诗画余韵</span>
                <p>“{culture.verse.quote}”</p>
                <cite>{culture.verse.source}</cite>
              </aside>
            )}

            <footer className="back-source">
              <span>旧句、名相、诗画 · 一并收入此页</span>
              <b>{profile.trait}</b>
            </footer>
            </article>
          </div>
        </div>
      </div>
      <button className="card-flip-control" type="button" onClick={() => setFlipped((value) => !value)}>
        <span aria-hidden="true">↻</span>{flipped ? "回到异兽正面" : "翻到古籍背面"}
      </button>
    </div>
  );
}

const paperMousePositions = [470, 960, 1420];

function SideScrollerGame({
  sheet,
  result,
  onBack,
  onReset,
}: {
  sheet: string;
  result: AnalyzeResponse;
  onBack: () => void;
  onReset: () => void;
}) {
  const [position, setPosition] = useState(70);
  const [walkFrame, setWalkFrame] = useState(0);
  const [attackFrame, setAttackFrame] = useState(0);
  const [attacking, setAttacking] = useState(false);
  const [defeated, setDefeated] = useState<number[]>([]);
  const [won, setWon] = useState(false);
  const [message, setMessage] = useState("向右走，遇见纸鼠就出爪。");
  const attackTimers = useRef<number[]>([]);
  const worldWidth = 1880;
  const finishLine = 1710;
  const camera = Math.max(0, Math.min(worldWidth - 700, position - 190));
  const frame = attacking ? attackFrame + 2 : walkFrame;

  function move() {
    if (won || attacking) return;
    const nextEnemy = paperMousePositions.find((enemy) => !defeated.includes(enemy) && enemy > position);
    const blockedAt = nextEnemy === undefined ? finishLine : nextEnemy - 112;
    const next = Math.min(finishLine, blockedAt, position + 34);
    if (next === position && nextEnemy !== undefined) {
      setMessage("纸鼠挡路了，给它一爪！");
      return;
    }
    if (next >= finishLine && defeated.length < paperMousePositions.length) {
      setPosition(finishLine - 34);
      setMessage(`前面就是终点，还有 ${paperMousePositions.length - defeated.length} 只纸鼠没收拾。`);
      return;
    }
    setPosition(next);
    setWalkFrame((value) => value === 0 ? 1 : 0);
    setMessage("风从画卷那头吹过来了。");
    if (next >= finishLine && defeated.length === paperMousePositions.length) setWon(true);
  }

  function attack() {
    if (won || attacking) return;
    setAttacking(true);
    setAttackFrame(0);
    const target = paperMousePositions.find((enemy) => !defeated.includes(enemy) && enemy - position >= -35 && enemy - position <= 150);
    if (target !== undefined) {
      setDefeated((items) => [...items, target]);
      setMessage("啪！纸鼠被拍回古籍里了。");
    } else {
      setMessage("这一爪抡得很圆，猫差点先把自己甩出去。");
    }
    attackTimers.current.push(window.setTimeout(() => setAttackFrame(1), 130));
    attackTimers.current.push(window.setTimeout(() => setAttacking(false), 390));
  }

  function restart() {
    setPosition(70);
    setWalkFrame(0);
    setAttackFrame(0);
    setAttacking(false);
    setDefeated([]);
    setWon(false);
    setMessage("向右走，遇见纸鼠就出爪。");
  }

  useEffect(() => {
    function useKeys(event: KeyboardEvent) {
      if (["ArrowRight", "d", "D"].includes(event.key)) {
        event.preventDefault();
        move();
      }
      if ([" ", "j", "J"].includes(event.key)) {
        event.preventDefault();
        attack();
      }
    }
    window.addEventListener("keydown", useKeys);
    return () => window.removeEventListener("keydown", useKeys);
  });

  useEffect(() => () => attackTimers.current.forEach((timer) => window.clearTimeout(timer)), []);

  return (
    <div className="game-view">
      <header className="game-heading">
        <div><span>猫谱外传 · 第一关</span><h1>纸鼠夜行</h1></div>
        <p><b>{result.card.name}</b><small>{result.card.trait}</small></p>
      </header>

      <div className="game-console">
        <div className="game-hud">
          <span>纸鼠 <b>{defeated.length}/{paperMousePositions.length}</b></span>
          <span>灵力 <b>{result.card.totalPower}</b></span>
          <span>招式 <b>{result.card.skills[0]}</b></span>
        </div>
        <div className="game-viewport">
          <div className="game-sun" />
          <div className="game-mountain mountain-far" />
          <div className="game-mountain mountain-near" />
          <div className="game-cloud cloud-one" />
          <div className="game-cloud cloud-two" />
          <div className="game-world" style={{ "--camera-x": `${-camera}px`, width: `${worldWidth}px` } as React.CSSProperties}>
            <div className="game-ground" />
            {[270, 730, 1180, 1580].map((left, index) => <i className={`game-rock rock-${index + 1}`} style={{ left }} key={left} />)}
            {paperMousePositions.filter((enemy) => !defeated.includes(enemy)).map((enemy) => (
              <div className="paper-mouse" style={{ left: enemy }} key={enemy}><i /><span>鼠</span></div>
            ))}
            <div className="finish-gate" style={{ left: finishLine + 70 }}><span>关</span><i /></div>
            <div
              className={`game-cat frame-${frame} ${attacking ? "is-attacking" : ""}`}
              style={{ left: position, backgroundImage: `url(${sheet})` }}
              aria-label={`${result.card.name}游戏角色`}
            />
          </div>
          {won && (
            <div className="win-scroll">
              <span>通关</span>
              <h2>三鼠尽退</h2>
              <p>{result.card.name}甩了甩爪，假装刚才毫不费力。</p>
              <button type="button" onClick={restart}>再跑一遍</button>
            </div>
          )}
        </div>
        <div className="game-message">{message}</div>
        <div className="game-controls">
          <button type="button" onClick={move}><kbd>→</kbd><span>前进</span></button>
          <button className="attack-control" type="button" onClick={attack}><kbd>J</kbd><span>出爪</span></button>
        </div>
      </div>

      <div className="game-actions">
        <button type="button" onClick={onBack}>返回猫谱卡</button>
        <button type="button" onClick={onReset}>换一只猫</button>
      </div>
    </div>
  );
}

type CultureItem = AnalyzeResponse["catDossier"]["relevantItems"][number];

function visibleSignature(result: AnalyzeResponse) {
  const patternNames: Record<string, string> = {
    tabby: "虎斑纹",
    solid: "纯色",
    bicolor: "双色",
    tricolor: "三色",
    tortoiseshell: "玳瑁纹",
    pointed: "重点色",
  };
  const eyeNames: Record<string, string> = {
    green: "绿眼",
    yellow: "金黄眼",
    amber: "琥珀眼",
    blue: "蓝眼",
    copper: "铜色眼",
    brown: "褐眼",
  };
  const pattern = patternNames[result.analysis.phenotype.pattern];
  const eyes = result.analysis.phenotype.eye_colors.map((color) => eyeNames[color]).filter(Boolean).join("／");
  return ["实拍表型", result.card.commonName, pattern, eyes].filter(Boolean).join(" · ");
}

function selectCardCulture(result: AnalyzeResponse) {
  const match = result.matches[0];
  const pattern = result.analysis.phenotype.pattern;
  const related = result.catDossier.relevantItems.filter((item) => item.id !== match.id);
  const verse = related.find((item) => item.category === "诗画");
  const priority = ["金丝褐", "纯黄为上", "金银眼色", "头面贵圆", "长细尖尾"];
  const notes = related
    .filter((item) => item.category !== "诗画")
    .sort((a, b) => {
      const aRank = priority.indexOf(a.title);
      const bRank = priority.indexOf(b.title);
      return (aRank < 0 ? 99 : aRank) - (bRank < 0 ? 99 : bRank);
    })
    .slice(0, 2);

  const isOrangeTabby = result.card.commonName === "橘猫" && pattern === "tabby";
  const verdict = isOrangeTabby && match.id === "CAT-COLOR-003"
    ? "暖金底色上浮着虎斑，恰好接上“金丝褐色最威豪”的古意。若把它画进猫谱，便是一团踏着云页走来的秋日流光。"
    : `${match.name}最贴近它此刻的纹相；“${result.card.trait}”便作这一页的题签。`;
  const title = result.card.commonName === "橘猫"
    ? "一身流金，入了古人的猫谱"
    : `${result.card.trait}，在旧典里留下回声`;
  const kicker = isOrangeTabby
    ? "色取暖金，纹走虎斑；尾梢一扬，像把秋光甩成了金线。"
    : `毛色、眼神与旧说在此相逢，收作“${result.card.trait}”一页。`;
  const tale = buildCardTale(result);

  return { title, kicker, verdict, tale, notes: notes as CultureItem[], verse: verse as CultureItem | undefined };
}

function buildCardTale(result: AnalyzeResponse) {
  const profile = result.card;
  const tales: Record<string, Array<{ story: string; motto: string }>> = {
    黑白猫: [
      {
        story: "想当年，本座身披玄素战袍，夜巡三更，所到之处鼠辈噤声。如今退隐江湖，不过偶尔巡视厨房。至于那袋破了口的猫粮——",
        motto: "休得捕风捉影。",
      },
      {
        story: "想当年，本座一招“梅花踏影”，方圆十里的耗子连夜搬家。如今退隐江湖，只做三件事：吃饭、晒太阳，以及监督你铲屎。至于昨夜打碎的杯子——",
        motto: "休得污我清名。",
      },
    ],
    橘猫: [
      {
        story: "想当年，本座身披金甲，踏遍百里屋脊，连晚霞见了都要让路。如今退隐江湖，唯一打不开的关隘，只剩你家的罐头柜。",
        motto: "速速开门，本座闻见了。",
      },
      {
        story: "想当年，本座一尾扫落满城秋叶，人称流金大王。如今功成身退，每日只需晒满八个时辰，便可保一方沙发温暖。",
        motto: "不是胖，是多年功力护体。",
      },
    ],
    白猫: [{ story: "想当年，本座踏雪无痕，一夜飞过十二重屋檐。如今虽归隐你家，仍坚持每日巡查刚拖完的地，并留下梅花印作为验收。", motto: "地不错，本座盖章了。" }],
    黑猫: [{ story: "想当年，本座夜行无影，来去如风，任谁也寻不到踪迹。如今这门功夫仍在，只是偶尔与黑沙发融为一体，害你坐下时大惊小怪。", motto: "是你眼力不济。" }],
    灰猫: [{ story: "想当年，本座卧看云起，早已参透世间万象。如今眉头紧锁，并非忧心天下，只是在推算厨房方才那一声究竟是不是开罐头。", motto: "天机不可泄露，罐头可以。" }],
    三花猫: [{ story: "想当年，本座身披三色霞衣，一声令下，满院猫众莫敢不从。如今是否准你摸头，仍须看本座今日心情，以及你手里有没有零食。", motto: "先上贡，再说话。" }],
    狸花猫: [{ story: "想当年，本座虎纹加身，镇守墙头，麻雀见了都要绕路。如今面对轰鸣而来的吸尘巨兽，暂避床底，不过是兵家常事。", motto: "这叫战略转移。" }],
    家猫: [{ story: "想当年，本座名震四方，来历成谜，江湖只闻其声。如今名号虽未定，饭点却从未记错，尤其擅长在开罐头之前突然现身。", motto: "名可以晚点取，饭不能。" }],
  };
  const options = tales[profile.commonName] || tales.家猫;
  const lastDigit = Number(profile.cardNo.slice(-1)) || 0;
  return options[lastDigit % options.length];
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="card-stat">
      <div><span>{label}</span><b>{value}</b></div>
      <i><em style={{ width: `${value}%` }} /></i>
    </div>
  );
}

function PhotoStrip({ photos, muted = false }: { photos: PreparedImage[]; muted?: boolean }) {
  return (
    <div className={`photo-strip count-${Math.min(photos.length, 5)} ${muted ? "muted" : ""}`}>
      {photos.map((photo, index) => <img key={photo.id} src={photo.previewUrl} alt={`猫照片${index + 1}`} />)}
    </div>
  );
}

function RelevantEvidence({ result }: { result: AnalyzeResponse }) {
  const dossier = result.catDossier;
  const primaryId = result.matches[0]?.id;
  const items = dossier.relevantItems.filter((item) => item.id !== primaryId);

  return (
    <section className="relevant-evidence">
      <header>
        <div><span>只显示与本猫有关</span><h2>另外 {items.length} 条关联</h2></div>
        <p>从 <b>{dossier.corpus.structuredRecords}</b> 条资料中筛出</p>
      </header>
      <div className="relevant-list">
        {items.map((item, index) => (
          <article className={`relevant-item tone-${item.tone}`} key={item.id}>
            <span className="relevant-number">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <p className="relevant-meta"><span>{item.category}</span><em>{item.relation}</em></p>
              <h3>{item.title}</h3>
              <blockquote>“{item.quote}”</blockquote>
              <p className="relevant-gloss">{item.gloss}</p>
              <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.source} ↗</a>
            </div>
          </article>
        ))}
      </div>
      <footer>
        <b>资料不止三部猫谱</b>
        <p>另检索 {dossier.corpus.citedSources} 处原典出处：{dossier.corpus.scope.slice(3).join("、")}等；没有匹配到本猫的内容不展示。</p>
      </footer>
    </section>
  );
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="8" y="14" width="48" height="38" rx="6" />
      <path d="m20 14 4-6h16l4 6M32 24a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
      <path d="M48 22h.1" />
    </svg>
  );
}

function Arrow() {
  return <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h22M17 1l5 5-5 5" /></svg>;
}

export default App;

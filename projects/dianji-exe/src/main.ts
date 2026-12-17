import './styles.css'
import { calculateYingBuzu, type CalculationOutcome, type YingBuzuInput, type YingBuzuResult } from './algorithm'
import { isChallengeInput, matchesTokenChallenge, scoreAnswer } from './lesson-game'
import { escapeHtml } from './render-utils'
import type { ExecutableUnit, SourceManifest, TextSegment } from './types'

type View = 'home' | 'library' | 'lesson' | 'runner' | 'method'
type RunnerMode = 'read' | 'execute'

type LessonKind = 'choice' | 'parameters' | 'token-pair'

interface LessonStep {
  id: string
  chapter: string
  title: string
  prompt: string
  kind: LessonKind
  choices?: Array<{ id: string; label: string; detail?: string }>
  correctAnswer?: string
  tokens?: string[]
  correctTokens?: string[]
  sourceSegmentIds: string[]
  successMessage: string
}

interface LessonState {
  index: number
  hearts: number
  xp: number
  streak: number
  selectedAnswer: string | null
  placedTokens: string[]
  checked: boolean
  correct: boolean | null
  feedback: string
  completed: boolean
  values: YingBuzuInput
  result: YingBuzuResult | null
}

interface AppData {
  unit: ExecutableUnit
  manifest: SourceManifest
}

interface AppState {
  view: View
  runnerMode: RunnerMode
  values: YingBuzuInput
  outcome: CalculationOutcome | null
  currentStepIndex: number
  running: boolean
  finished: boolean
  lesson: LessonState
}

const LESSON_STEPS: LessonStep[] = [
  {
    id: 'find-rates',
    chapter: '第一关 · 识题',
    title: '找到藏在古文里的两个关键数',
    prompt: '从筹牌中点出两次“每人出资”，放进空格。',
    kind: 'token-pair',
    tokens: ['5', '45', '7', '3'],
    correctTokens: ['5', '7'],
    sourceSegmentIds: ['problem-rate-1', 'problem-rate-2'],
    successMessage: '找到了。五与七是两次“所出率”。',
  },
  {
    id: 'build-divisor',
    chapter: '第二关 · 搭桥',
    title: '搭起第一座算术桥',
    prompt: '按“大数 − 小数”的顺序点击筹码，算出“法”。',
    kind: 'token-pair',
    tokens: ['5', '7', '3', '45'],
    correctTokens: ['7', '5'],
    sourceSegmentIds: ['problem-rate-1', 'problem-rate-2', 'method-divisor'],
    successMessage: '法得二。古文中的规则已经变成可执行算式。',
  },
  {
    id: 'build-dividend',
    chapter: '第三关 · 集能',
    title: '装满“实”能量罐',
    prompt: '把两次“不足”按大到小放好，求出它们的差。',
    kind: 'token-pair',
    tokens: ['3', '45', '5', '7'],
    correctTokens: ['45', '3'],
    sourceSegmentIds: ['problem-shortfall-1', 'problem-shortfall-2', 'method-dividend'],
    successMessage: '实得四十二。下一步就能“实如法而一”。',
  },
  {
    id: 'change-parameters',
    chapter: '第四关 · 改写',
    title: '改写一道全新的羊市难题',
    prompt: '把挑战卡上的 4、40、6、10 填进四个数字口袋。',
    kind: 'parameters',
    sourceSegmentIds: ['problem-rate-1', 'problem-shortfall-1', 'problem-rate-2', 'problem-shortfall-2'],
    successMessage: '新题运行成功：法为 2，实为 30。',
  },
  {
    id: 'verify-result',
    chapter: '第五关 · 开市',
    title: '找到正确价签，让羊市开门',
    prompt: '新题运行后，哪张价签同时写对了人数和羊价？',
    kind: 'choice',
    choices: [
      { id: '15-100', label: '15 人 · 100 钱', detail: '两组物价都等于 100' },
      { id: '21-150', label: '21 人 · 150 钱', detail: '这是原题答案' },
      { id: '30-120', label: '30 人 · 120 钱', detail: '把“实”误当成人数' },
    ],
    correctAnswer: '15-100',
    sourceSegmentIds: ['problem-question', 'method-division', 'method-price'],
    successMessage: '验证通过。你刚刚真的运行了一页古籍。',
  },
]

function createLessonState(): LessonState {
  return {
    index: 0,
    hearts: 3,
    xp: 0,
    streak: 0,
    selectedAnswer: null,
    placedTokens: [],
    checked: false,
    correct: null,
    feedback: '',
    completed: false,
    values: { r1: '5', s1: '45', r2: '7', s2: '3' },
    result: null,
  }
}

const appRoot = document.querySelector<HTMLDivElement>('#app')
if (!appRoot) throw new Error('App root not found')
const root: HTMLDivElement = appRoot

let data: AppData | null = null
let executionToken = 0
const state: AppState = {
  view: 'home',
  runnerMode: 'read',
  values: { r1: '5', s1: '45', r2: '7', s2: '3' },
  outcome: null,
  currentStepIndex: -1,
  running: false,
  finished: false,
  lesson: createLessonState(),
}

function assetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`
}

async function loadData(): Promise<AppData> {
  const [unitsResponse, manifestResponse] = await Promise.all([
    fetch(assetUrl('data/executable-units.json')),
    fetch(assetUrl('data/source-manifest.json')),
  ])
  if (!unitsResponse.ok || !manifestResponse.ok) throw new Error('数据文件读取失败')
  const units = (await unitsResponse.json()) as ExecutableUnit[]
  const manifest = (await manifestResponse.json()) as SourceManifest
  if (!units[0]) throw new Error('没有可执行古籍单元')
  return { unit: units[0], manifest }
}

function navigate(view: View): void {
  executionToken += 1
  state.running = false
  state.view = view
  window.scrollTo({ top: 0, behavior: 'smooth' })
  render()
}

function setRunnerMode(mode: RunnerMode): void {
  executionToken += 1
  state.running = false
  state.runnerMode = mode
  if (mode === 'read') {
    state.currentStepIndex = -1
    state.finished = false
    state.outcome = null
  }
  render()
  if (mode === 'execute') focusExecutionPanel()
}

function focusExecutionPanel(): void {
  requestAnimationFrame(() => {
    const panel = document.querySelector<HTMLElement>('.execution-pane')
    const firstInput = document.querySelector<HTMLInputElement>('.parameter-grid input')
    if (window.matchMedia('(max-width: 800px)').matches) {
      panel?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      firstInput?.focus({ preventScroll: true })
    } else {
      firstInput?.focus()
    }
  })
}

function resetExecution(): void {
  executionToken += 1
  state.outcome = null
  state.currentStepIndex = -1
  state.running = false
  state.finished = false
}

function updateValue(key: keyof YingBuzuInput, value: string): void {
  state.values[key] = value
  resetExecution()
  updateRunPanelOnly()
}

function updateRunPanelOnly(): void {
  if (!data || state.view !== 'runner' || state.runnerMode !== 'execute') return
  const target = document.querySelector<HTMLElement>('[data-run-panel]')
  if (!target) return
  target.innerHTML = renderRunPanel(data.unit)
  bindRunPanelEvents()
  updateSourceHighlights()
}

function activeSegmentIds(unit: ExecutableUnit): Set<string> {
  if (state.runnerMode === 'read' || state.currentStepIndex < 0) return new Set()
  const step = unit.executableUnit.steps[Math.min(state.currentStepIndex, unit.executableUnit.steps.length - 1)]
  const mappingIds = new Set(step.sourceMappingIds)
  return new Set(
    unit.executableUnit.sourceMappings
      .filter((mapping) => mappingIds.has(mapping.id))
      .flatMap((mapping) => mapping.segmentIds),
  )
}

function updateSourceHighlights(): void {
  if (!data) return
  const active = activeSegmentIds(data.unit)
  document.querySelectorAll<HTMLElement>('[data-segment]').forEach((segment) => {
    segment.classList.toggle('is-active-source', active.has(segment.dataset.segment ?? ''))
  })
}

function renderSegments(segments: TextSegment[], active: Set<string>): string {
  return segments
    .map(
      (segment) =>
        `<span data-segment="${escapeHtml(segment.id)}" class="source-segment${active.has(segment.id) ? ' is-active-source' : ''}">${escapeHtml(segment.text)}</span>`,
    )
    .join('')
}

function render(): void {
  if (!data) {
    root.innerHTML = `
      <main class="loading-screen" aria-live="polite">
        <div class="loading-mark">典籍<span>.exe</span></div>
        <div class="loading-line"><i></i></div>
        <p>正在校验可执行单元…</p>
      </main>`
    return
  }

  if (state.view === 'lesson') {
    root.innerHTML = renderLesson(data.unit)
    bindGlobalEvents()
    bindLessonEvents()
    return
  }

  const content =
    state.view === 'home'
      ? renderHome(data)
      : state.view === 'library'
        ? renderLibrary(data)
        : state.view === 'runner'
          ? renderRunner(data.unit)
          : renderMethod(data)

  root.innerHTML = `${renderHeader()}${content}${renderFooter()}`
  bindGlobalEvents()
  if (state.view === 'runner' && state.runnerMode === 'execute') bindRunPanelEvents()
}

function renderHeader(): string {
  return `
    <header class="site-header">
      <button class="wordmark" data-nav="home" aria-label="回到首页">典籍<span>.exe</span></button>
      <nav aria-label="主导航">
        <button data-nav="library" class="${state.view === 'library' ? 'is-current' : ''}">学习路径</button>
        <button data-nav="runner" class="${state.view === 'runner' ? 'is-current' : ''}">自由运行</button>
        <button data-nav="method" class="${state.view === 'method' ? 'is-current' : ''}">原典出处</button>
      </nav>
      <div class="header-status"><i></i> 小学四年级 · 数学思维</div>
    </header>`
}

function renderHome(appData: AppData): string {
  const count = appData.manifest.officialResourceScale.count.toLocaleString('en-US')
  return `
    <main class="home-view">
      <section class="hero">
        <div class="hero-index" aria-hidden="true">RUN<br />THE<br />PAST</div>
        <div class="hero-copy">
          <div class="eyebrow"><span>可执行古籍原型</span><b>BUILD 0001</b></div>
          <h1><span>典籍</span><em>.exe</em></h1>
          <p class="hero-statement">古籍不是只能被读，<br />它们还可以被<strong>运行</strong>。</p>
          <button class="primary-action hero-cta" data-start-lesson>
            <span>进入羊市救援任务</span>
            <svg viewBox="0 0 48 20" aria-hidden="true"><path d="M1 10h43M36 3l8 7-8 7" /></svg>
          </button>
        </div>
        <div class="hero-specimen" aria-label="可执行古籍预览">
          <div class="specimen-meta">
            <span>《九章算術》</span>
            <span>卷七 · 盈不足</span>
          </div>
          <div class="specimen-sheet">
            <div class="registration-mark">07</div>
            <p>今有共買羊，人出五，不足四十五；人出七，不足三。</p>
            <button data-start-lesson class="inline-run">
              <span class="play-triangle"></span>
              接受任务
            </button>
          </div>
          <div class="specimen-console">
            <span>法</span><b>7 − 5 = 2</b>
            <span>實</span><b>45 − 3 = 42</b>
            <span>人數</span><b>42 ÷ 2 = 21</b>
          </div>
        </div>
        <div class="hero-footnote">
          <div><b>${count}</b><span>官方古籍原文资源规模</span></div>
          <div><b>1</b><span>本项目已审核可运行段落</span></div>
          <p>规模来自 2026 竞赛公告，不代表已全部导入。</p>
        </div>
      </section>
      <section class="manifesto-band">
        <p>别人让古籍开口，</p><p>我们让古籍重新工作。</p>
        <span>文字 → 参数 → 步骤 → 结果 → 原文</span>
      </section>
    </main>`
}

function renderLibrary(appData: AppData): string {
  const count = appData.manifest.officialResourceScale.count.toLocaleString('en-US')
  const lesson = state.lesson
  const pathSteps = LESSON_STEPS.map((step, index) => {
    const isComplete = lesson.completed || index < lesson.index
    const isCurrent = !lesson.completed && index === lesson.index
    const isLocked = !isComplete && !isCurrent
    const glyphs = ['找', '桥', '算', '改', '开']
    return `
      <article class="path-stop ${isComplete ? 'is-complete' : ''} ${isCurrent ? 'is-current' : ''} ${isLocked ? 'is-locked' : ''}">
        <div class="path-copy">
          <span>${step.chapter}</span>
          <h2>${step.title}</h2>
          <p>${isComplete ? '已完成 · 获得 1 颗星' : isCurrent ? '现在出发' : '完成前一站后解锁'}</p>
        </div>
        <button class="path-node" ${isCurrent ? (lesson.index > 0 ? 'data-resume-lesson' : 'data-start-lesson') : ''} ${isLocked || isComplete ? 'disabled' : ''} aria-label="${escapeHtml(step.title)}">
          <span>${isComplete ? '✓' : glyphs[index]}</span>
        </button>
      </article>`
  }).join('')
  return `
    <main class="library-view learning-view kid-learning-view page-shell">
      <header class="learning-intro">
        <div><span class="grade-badge">小学四年级 · 数学思维</span><h1>羊市救援行动</h1><p>小九的羊市被一道古代算题锁住了。闯过 5 个任务站，亲手搭出《九章算術》的算法！</p></div>
        <div class="lesson-dashboard" aria-label="学习状态">
          <div><span class="dashboard-icon">◆</span><strong>${lesson.hearts}</strong><small>能量</small></div>
          <div><span class="dashboard-icon">★</span><strong>${lesson.xp / 10}</strong><small>任务星</small></div>
          <div><span class="dashboard-icon">↑</span><strong>${lesson.streak}</strong><small>连续成功</small></div>
        </div>
      </header>

      <section class="lesson-map" aria-label="五关学习路径">
        <div class="lesson-map-line" aria-hidden="true"></div>
        ${pathSteps}
        ${lesson.completed ? '<button class="map-replay" data-start-lesson>重新出发 · 挑战五星</button>' : ''}
      </section>

      <aside class="lesson-provenance">
        <span>本课材料</span>
        <p>《九章算術·卷七·盈不足》——题面、术文和答案已经公版文本双源对照。</p>
        <button data-open-runner="read">先看原文</button>
        <small>${count} 种为官方公布的资源规模；本项目当前完成 1 个可运行学习单元。</small>
      </aside>
    </main>`
}

function renderLesson(unit: ExecutableUnit): string {
  if (state.lesson.completed) return renderLessonComplete()
  const step = LESSON_STEPS[state.lesson.index]
  const progress = ((state.lesson.index + (state.lesson.checked && state.lesson.correct ? 1 : 0)) / LESSON_STEPS.length) * 100
  const active = new Set(step.sourceSegmentIds)
  return `
    <main class="lesson-view kid-lesson-view">
      <header class="lesson-topbar">
        <button class="lesson-exit" data-lesson-exit aria-label="退出本课">×</button>
        <div class="lesson-progress" aria-label="课程进度"><i style="width:${progress}%"></i></div>
        <div class="lesson-hearts" aria-label="剩余能量"><span>◆</span> ${state.lesson.hearts}</div>
        <div class="lesson-xp"><span>★</span> ${state.lesson.xp / 10}</div>
      </header>

      <section class="lesson-stage">
        <div class="lesson-question-head">
          <span>${step.chapter}</span>
          <button data-read-lesson>听题</button>
          <em>连续成功 ${state.lesson.streak}</em>
        </div>
        <h1>${step.title}</h1>
        <p class="lesson-prompt">${step.prompt}</p>

        <div class="lesson-playground scene-${step.id}">
          ${renderLessonScene(step)}
          <aside class="lesson-source-card">
            <div><span>原文线索</span><b>点亮的是本关线索</b></div>
            <p>${renderSegments(unit.transcription.problemSegments, active)}</p>
            ${step.sourceSegmentIds.some((id) => id.startsWith('method-')) ? `<p class="lesson-method-line">${renderSegments(unit.transcription.methodSegments, active)}</p>` : ''}
          </aside>
          <section class="scene-interaction" aria-label="本关互动区">
            <div class="interaction-label"><span>动手试试</span><b>${sceneActionLabel(step.id)}</b></div>
            ${step.kind === 'choice' ? renderLessonChoices(step) : step.kind === 'token-pair' ? renderLessonTokenGame(step) : renderLessonParameters()}
          </section>
        </div>
      </section>

      <footer class="lesson-actionbar ${state.lesson.checked ? (state.lesson.correct ? 'is-correct' : 'is-wrong') : ''}" aria-live="polite">
        <div class="lesson-feedback">
          ${state.lesson.checked ? `<span>${state.lesson.correct ? '★' : '!'}</span><div><strong>${state.lesson.correct ? '任务成功！' : '差一点，再试一次'}</strong><p>${escapeHtml(state.lesson.feedback)}</p></div>` : '<p>按题目动手完成任务，然后点“提交”。</p>'}
        </div>
        <button class="lesson-check" ${state.lesson.checked ? 'data-lesson-continue' : 'data-lesson-check'} ${!state.lesson.checked && !canCheckLessonStep(step) ? 'disabled' : ''}>
          ${state.lesson.checked ? (state.lesson.correct ? (state.lesson.index === LESSON_STEPS.length - 1 ? '领取通关星' : '前往下一站') : '重新挑战') : '提交任务'}
        </button>
      </footer>
    </main>`
}

function canCheckLessonStep(step: LessonStep): boolean {
  if (step.kind === 'choice') return Boolean(state.lesson.selectedAnswer)
  if (step.kind === 'token-pair') return state.lesson.placedTokens.length === 2
  return true
}

function sceneActionLabel(stepId: string): string {
  if (stepId === 'find-rates') return '点筹码 → 填满两个“每人出资”空格'
  if (stepId === 'build-divisor') return '按顺序点筹码 → 搭出“法”的减法桥'
  if (stepId === 'build-dividend') return '按顺序点筹码 → 装满“实”能量罐'
  if (stepId === 'change-parameters') return '照挑战卡改好四个数字口袋'
  return '点击正确价签 → 完成开市验收'
}

function renderLessonScene(step: LessonStep): string {
  const guideLines: Record<string, string> = {
    'find-rates': '羊市快开门了！帮我找到两次“人出”的筹牌。',
    'build-divisor': '把两次出资相减，才能架起通往答案的第一座桥。',
    'build-dividend': '现在数两次还缺多少。大数减小数，就能装满“实”筐。',
    'change-parameters': '原题已经会了。换上新筹牌，看古法是不是还能跑。',
    'verify-result': '最后要检查两次算出的羊价是否一样，才能开市！',
  }
  const sceneMarks: Record<string, string[]> = {
    'find-rates': ['五', '七', '羊'],
    'build-divisor': ['7', '−', '5'],
    'build-dividend': ['45', '−', '3'],
    'change-parameters': ['4', '40', '6', '10'],
    'verify-result': ['15', '100', '验'],
  }
  return `
    <section class="scene-world">
      <div class="scene-sun"></div>
      <div class="scene-hills"></div>
      <div class="scene-marks" aria-hidden="true">${sceneMarks[step.id].map((mark) => `<i>${mark}</i>`).join('')}</div>
      <div class="paper-lamb" role="img" aria-label="引导角色小九">
        <i class="lamb-ear"></i><i class="lamb-body"></i><i class="lamb-head"></i><i class="lamb-eye"></i><b>九</b>
      </div>
      <div class="guide-bubble"><strong>小九</strong><p>${guideLines[step.id]}</p></div>
    </section>`
}

function renderLessonChoices(step: LessonStep): string {
  return `<div class="lesson-choice-grid" role="group" aria-label="答案选项">
    ${(step.choices ?? []).map((choice, index) => {
      const isSelected = state.lesson.selectedAnswer === choice.id
      const isCorrect = state.lesson.checked && choice.id === step.correctAnswer
      const isWrong = state.lesson.checked && isSelected && !state.lesson.correct
      return `<button data-lesson-answer="${escapeHtml(choice.id)}" class="lesson-choice ${isSelected ? 'is-selected' : ''} ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}" ${state.lesson.checked ? 'disabled' : ''}>
        <kbd>${index + 1}</kbd><span><strong>${escapeHtml(choice.label)}</strong>${choice.detail ? `<small>${escapeHtml(choice.detail)}</small>` : ''}</span><i>${isCorrect ? '✓' : isWrong ? '×' : ''}</i>
      </button>`
    }).join('')}
  </div>`
}

function renderLessonTokenGame(step: LessonStep): string {
  const placed = state.lesson.placedTokens
  const isRates = step.id === 'find-rates'
  const result = step.id === 'build-divisor' ? '2' : step.id === 'build-dividend' ? '42' : ''
  const slotLabels = isRates ? ['第一次每人出', '第二次每人出'] : ['大数', '小数']
  return `
    <div class="token-game ${isRates ? 'is-rate-game' : 'is-formula-game'}">
      <div class="token-target" aria-label="筹码放置区">
        <button data-remove-token-index="0" class="token-slot ${placed[0] ? 'is-filled' : ''}" ${!placed[0] || state.lesson.checked ? 'disabled' : ''}>
          <small>${slotLabels[0]}</small><strong>${placed[0] ?? '?'}</strong>
        </button>
        ${isRates ? '<span class="token-join">和</span>' : '<span class="token-operator">−</span>'}
        <button data-remove-token-index="1" class="token-slot ${placed[1] ? 'is-filled' : ''}" ${!placed[1] || state.lesson.checked ? 'disabled' : ''}>
          <small>${slotLabels[1]}</small><strong>${placed[1] ?? '?'}</strong>
        </button>
        ${isRates ? '' : `<span class="token-operator">=</span><div class="token-result"><small>${step.id === 'build-divisor' ? '法' : '实'}</small><strong>${state.lesson.checked && state.lesson.correct ? result : '?'}</strong></div>`}
      </div>
      <div class="loose-tokens" role="group" aria-label="可选筹码">
        ${(step.tokens ?? []).map((token) => {
          const isPlaced = placed.includes(token)
          return `<button data-game-token="${token}" class="loose-token ${isPlaced ? 'is-placed' : ''}" ${isPlaced || state.lesson.checked ? 'disabled' : ''}><span>${token}</span><small>${Number(token) > 10 ? '不足' : '筹码'}</small></button>`
        }).join('')}
      </div>
      <button class="token-reset" data-reset-tokens ${placed.length === 0 || state.lesson.checked ? 'disabled' : ''}>撤回重放</button>
    </div>`
}

function renderLessonParameters(): string {
  const labels: Array<{ key: keyof YingBuzuInput; classical: string; modern: string; target: string }> = [
    { key: 'r1', classical: '人出四', modern: '第一次每人出资', target: '4' },
    { key: 's1', classical: '不足四十', modern: '第一次不足', target: '40' },
    { key: 'r2', classical: '人出六', modern: '第二次每人出资', target: '6' },
    { key: 's2', classical: '不足十', modern: '第二次不足', target: '10' },
  ]
  return `<div class="lesson-parameter-wrap">
    <div class="challenge-ticket"><span>CHALLENGE</span><b>4 · 40 · 6 · 10</b></div>
    <div class="lesson-parameter-grid">
      ${labels.map((item) => `<label><span>${item.classical}</span><small>${item.modern}</small><input data-lesson-input="${item.key}" inputmode="numeric" autocomplete="off" value="${escapeHtml(state.lesson.values[item.key])}" ${state.lesson.checked ? 'disabled' : ''} aria-label="${item.modern}，目标 ${item.target}" /></label>`).join('')}
    </div>
  </div>`
}

function renderLessonComplete(): string {
  return `
    <main class="lesson-view kid-lesson-view lesson-complete-view">
      <div class="completion-confetti" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <section class="completion-card">
        <span class="completion-kicker">MISSION COMPLETE</span>
        <div class="reward-stars" aria-label="获得五颗任务星"><i>★</i><i>★</i><i>★</i><i>★</i><i>★</i></div>
        <div class="completion-seal">开</div>
        <h1>羊市开门啦！</h1>
        <p>你亲手找出了关键数、搭好两道减法、运行新题并完成验算。这就是《九章算術》的“盈不足”法。</p>
        <div class="completion-stats">
          <div><span>★</span><strong>${state.lesson.xp / 10} / 5</strong><small>任务星</small></div>
          <div><span>◆</span><strong>${state.lesson.hearts}</strong><small>剩余能量</small></div>
          <div><span>↑</span><strong>${state.lesson.streak}</strong><small>连续成功</small></div>
        </div>
        <button class="completion-primary" data-nav="library">查看任务地图</button>
        <div class="completion-secondary">
          <button data-open-lesson-runner>自由运行这道题</button>
          <button data-lesson-replay>再闯一次</button>
        </div>
      </section>
    </main>`
}

function renderRunner(unit: ExecutableUnit): string {
  const active = activeSegmentIds(unit)
  const sourceRecord = unit.source
  return `
    <main class="runner-view">
      <header class="runner-titlebar">
        <button data-nav="library" class="back-link">← 学习路径</button>
        <div><span>EXECUTABLE UNIT / 0001</span><h1>《九章算術》· 盈不足</h1></div>
        <div class="source-badge"><i></i> 原文已核对</div>
      </header>

      <div class="runner-workspace ${state.runnerMode === 'execute' ? 'is-executing' : 'is-reading'}">
        <section class="source-pane" aria-label="古籍原文">
          <div class="pane-label"><span>01 / SOURCE</span><b>史料原文</b></div>
          <div class="source-sheet">
            <div class="source-furniture"><span>卷七</span><i></i><span>盈不足</span></div>
            <div class="classical-text">
              <section class="executable-passage">
                <span class="passage-label">可执行段落 001</span>
                <p>${renderSegments(unit.transcription.problemSegments, active)}</p>
              </section>
              <p class="original-answer">${unit.verification.originalAnswer}</p>
              <section class="method-passage">
                <span class="passage-label muted">术文节选</span>
                <p>${renderSegments(unit.transcription.methodSegments, active)}</p>
              </section>
            </div>
            <div class="source-stamp">核<br />对</div>
          </div>
          <div class="source-citation">
            <div><span>官方书目</span><b>${sourceRecord.edition}</b></div>
            <div><span>馆藏标识</span><b>${sourceRecord.doi} · ${sourceRecord.shelfMark}</b></div>
            <div><span>原文核对</span><b>中国哲学书电子化计划 · 维基文库</b></div>
            <p>本页为公版原文节选排印，不是馆藏扫描图。具体扫描页与图片再发布许可尚未确认。</p>
          </div>
        </section>

        <div class="mode-switch" role="group" aria-label="阅读与运行模式">
          <button data-mode="read" class="${state.runnerMode === 'read' ? 'is-active' : ''}"><span>01</span>阅读原文</button>
          <button data-mode="execute" class="${state.runnerMode === 'execute' ? 'is-active' : ''}"><span>02</span>运行此页 <i class="play-triangle"></i></button>
        </div>

        <section class="execution-pane" aria-label="运算区域" data-run-panel>
          ${state.runnerMode === 'read' ? renderReadPanel(unit) : renderRunPanel(unit)}
        </section>
      </div>
    </main>`
}

function renderReadPanel(unit: ExecutableUnit): string {
  return `
    <div class="read-panel">
      <div class="pane-label"><span>02 / INTERPRET</span><b>编辑转译</b></div>
      <div class="read-number">07<span>.06</span></div>
      <h2>这段文字里，<br />藏着一支可以修改的程序。</h2>
      <div class="translation-flow" aria-label="转译流程">
        <div><span>人出五</span><i></i><b>参数 r₁ = 5</b></div>
        <div><span>不足四十五</span><i></i><b>参数 s₁ = 45</b></div>
        <div><span>實如法而一</span><i></i><b>执行除法</b></div>
      </div>
      <button class="primary-action wide-action" data-mode="execute">
        <span>给这一页增加运行按钮</span>
        <svg viewBox="0 0 48 20" aria-hidden="true"><path d="M1 10h43M36 3l8 7-8 7" /></svg>
      </button>
      <p class="read-disclaimer">转译方式：人工审核 · 程序计算 · 无运行时大模型</p>
      <span class="unit-title">${unit.executableUnit.title}</span>
    </div>`
}

function renderRunPanel(unit: ExecutableUnit): string {
  const errors = state.outcome && !state.outcome.ok ? state.outcome.errors : []
  const result = state.outcome?.ok ? state.outcome.value : null
  const progress = state.running || state.finished ? Math.min(((state.currentStepIndex + 1) / unit.executableUnit.steps.length) * 100, 100) : 0
  return `
    <div class="run-panel">
      <div class="pane-label"><span>02 / EXECUTE</span><b>程序计算</b></div>
      <div class="execution-header">
        <div><span>RUN CONFIGURATION</span><h2>修改题面参数</h2></div>
        <div class="run-state ${state.running ? 'is-live' : state.finished ? 'is-done' : ''}">
          <i></i>${state.running ? '运行中' : state.finished ? '验证完成' : '等待运行'}
        </div>
      </div>

      <div class="parameter-grid">
        ${unit.executableUnit.parameters
          .map(
            (parameter, index) => `
              <label>
                <span><b>${String(index + 1).padStart(2, '0')}</b>${parameter.classicalLabel}</span>
                <em>${parameter.label}</em>
                <div><input data-input="${parameter.id}" inputmode="decimal" autocomplete="off" value="${escapeHtml(state.values[parameter.id])}" ${state.running ? 'disabled' : ''} /><small>${parameter.unit}</small></div>
              </label>`,
          )
          .join('')}
      </div>

      ${
        errors.length
          ? `<div class="input-errors" role="alert"><strong>本次无法运行</strong>${errors.map((error) => `<p>— ${escapeHtml(error)}</p>`).join('')}</div>`
          : ''
      }

      <button class="run-button" data-start-run ${state.running ? 'disabled' : ''}>
        <span class="run-icon">▶</span>
        <span>${state.running ? '正在逐步执行…' : state.finished ? '重新运行' : '开始运行'}</span>
        <kbd>RUN</kbd>
      </button>

      <div class="progress-track"><i style="width:${progress}%"></i></div>

      <div class="steps" aria-live="polite">
        ${unit.executableUnit.steps.map((step, index) => renderStep(step, index, result)).join('')}
      </div>

      ${state.finished && result ? renderResults(unit, result) : ''}
    </div>`
}

function renderStep(
  step: ExecutableUnit['executableUnit']['steps'][number],
  index: number,
  result: YingBuzuResult | null,
): string {
  const isActive = state.currentStepIndex === index && (state.running || state.finished)
  const isComplete = state.finished || (state.running && index < state.currentStepIndex)
  const isPending = !isActive && !isComplete
  const mapping = data?.unit.executableUnit.sourceMappings.find((item) => step.sourceMappingIds.includes(item.id))
  return `
    <article class="step ${isActive ? 'is-active' : ''} ${isComplete ? 'is-complete' : ''} ${isPending ? 'is-pending' : ''}">
      <div class="step-index">${String(index + 1).padStart(2, '0')}</div>
      <div class="step-copy">
        <div class="step-titles"><strong>${step.classicalTerm}</strong><h3>${step.title}</h3><span>${isComplete ? 'DONE' : isActive ? 'RUNNING' : 'WAIT'}</span></div>
        <p>${step.modernExplanation}</p>
        ${isActive || isComplete ? `<blockquote>原文定位｜${mapping?.excerpt ?? ''}</blockquote>` : ''}
      </div>
      <code>${result && (isActive || isComplete) ? stepFormula(step.id, result) : step.formulaTemplate}</code>
    </article>`
}

function stepFormula(stepId: string, result: YingBuzuResult): string {
  const value = (key: keyof YingBuzuResult['inputs']) => result.inputs[key].toExactString()
  if (stepId === 'divisor') return `${value('r2')} − ${value('r1')} = ${result.divisor.toDisplayString()}`
  if (stepId === 'dividend') return `${value('s1')} − ${value('s2')} = ${result.dividend.toDisplayString()}`
  if (stepId === 'people') return `${result.dividend.toExactString()} ÷ ${result.divisor.toExactString()} = ${result.people.toDisplayString()}`
  if (stepId === 'price') return `${value('r1')} × ${result.people.toExactString()} + ${value('s1')} = ${result.priceFromFirst.toDisplayString()}`
  return `${value('r2')} × ${result.people.toExactString()} + ${value('s2')} = ${result.priceFromSecond.toDisplayString()}`
}

function renderResults(unit: ExecutableUnit, result: YingBuzuResult): string {
  return `
    <section class="result-block">
      <div class="result-seal">驗</div>
      <div class="result-heading"><span>EXECUTION COMPLETE</span><h2>两条路径，得到同一个答案。</h2></div>
      <div class="answer-grid">
        <div><span>古法输出 · 人数</span><strong>${result.people.toDisplayString()}</strong><small>人</small></div>
        <div><span>古法输出 · 羊价</span><strong>${result.priceFromFirst.toDisplayString()}</strong><small>钱</small></div>
      </div>
      <div class="equation-check">
        <div><span>现代方程复核</span><code>y = r₁x + s₁ = r₂x + s₂</code></div>
        <p><i></i> ${result.verified ? '两组数据计算出的物价完全一致' : '复核不一致'}</p>
      </div>
      <div class="original-check"><span>原题所载答案</span><p>${unit.verification.originalAnswer}</p></div>
      <button class="return-source" data-return-source>← 返回产生这条规则的原文</button>
    </section>`
}

function renderMethod(appData: AppData): string {
  const record = appData.manifest.records[0]
  const textVerificationLinks = appData.manifest.records
    .filter((item) => item.id === 'ctext-yingbuzu-transcription' || item.id === 'wikisource-yingbuzu-transcription')
    .map((item) => `<a href="${escapeHtml(item.uri)}" target="_blank" rel="noreferrer">${escapeHtml(item.institution)}</a>`)
    .join(' · ')
  return `
    <main class="method-view page-shell">
      <header class="page-intro method-intro">
        <div><span class="section-number">EVIDENCE / METHOD</span><h1>方法与来源</h1><p>可信度高于自动化程度。每一层都标出它实际是什么。</p></div>
        <p class="method-quote">“项目目前只证明：<br /><strong>一段古籍</strong>可以被可靠运行。”</p>
      </header>

      <section class="layer-ledger">
        <div class="ledger-row historical"><span>01</span><h2>史料原文</h2><p>《九章算術·盈不足》的题面、术文与原题答案。原典文本属于公版，本项目使用短篇节选。</p><b>HISTORICAL SOURCE</b></div>
        <div class="ledger-row editorial"><span>02</span><h2>编辑转译</h2><p>参数命名、五个执行步骤、古代术语的现代解释与原文映射。由本项目逐项编制并审校；AIGC 参与见下方说明。</p><b>EDITORIAL</b></div>
        <div class="ledger-row computed"><span>03</span><h2>程序计算</h2><p>精确分数运算、输入约束、两组物价交叉复核与界面状态。输入变化会真实重算。</p><b>COMPUTED</b></div>
        <div class="ledger-row reviewed"><span>04</span><h2>内部核验</h2><p>题面、答案与“其一术”经两个公版文本逐句对照；计算、错误输入、分数与 sourceMapping 由自动测试覆盖。未声称馆方或独立专家审核。</p><b>INTERNAL REVIEW</b></div>
      </section>

      <section class="source-dossier">
        <div class="dossier-title"><span>OFFICIAL RECORD / 0001</span><h2>上海图书馆馆藏书目证据</h2></div>
        <dl>
          <div><dt>数据集</dt><dd>${record.dataset}</dd></div>
          <div><dt>书名 / 版本</dt><dd>${record.title} · ${record.edition}</dd></div>
          <div><dt>馆藏标识</dt><dd>${record.doi} · ${record.shelfMark}</dd></div>
          <div><dt>稳定 URI</dt><dd><a href="${escapeHtml(record.uri)}" target="_blank" rel="noreferrer">${escapeHtml(record.uri)}</a></dd></div>
          <div><dt>原文辅助核对</dt><dd>${textVerificationLinks}</dd></div>
          <div><dt>访问日期</dt><dd>${record.accessedAt}</dd></div>
          <div><dt>权利边界</dt><dd>${escapeHtml(record.license)}</dd></div>
          <div><dt>图片状态</dt><dd>${record.redistributionStatus}</dd></div>
        </dl>
      </section>

      <section class="boundary-grid">
        <div><span>已经实现</span><h3>一个可修改、可逐步执行、可复核并能回到原文的古籍算法。</h3></div>
        <div><span>尚未实现</span><h3>自动编译全部古籍、自动判定史料可信度、馆藏回写或馆方审核。</h3></div>
      </section>
      <aside class="aigc-disclosure"><b>AIGC 使用说明</b><p>界面视觉、程序初稿与编辑说明由 OpenAI Codex 辅助生成，并经自动测试、真实浏览器验收与来源审计。史料原文和上海图书馆书目记录不属于 AIGC 内容。</p></aside>
    </main>`
}

function renderFooter(): string {
  return `
    <footer class="site-footer">
      <div>典籍<span>.exe</span></div>
      <p>古籍不是过去的文字，而是尚未运行的知识。</p>
      <button data-nav="method">来源与权利边界 →</button>
    </footer>`
}

function bindGlobalEvents(): void {
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((element) => {
    element.addEventListener('click', () => navigate(element.dataset.nav as View))
  })
  document.querySelectorAll<HTMLElement>('[data-open-runner]').forEach((element) => {
    element.addEventListener('click', () => {
      resetExecution()
      state.view = 'runner'
      state.runnerMode = element.dataset.openRunner as RunnerMode
      window.scrollTo({ top: 0, behavior: 'smooth' })
      render()
      if (state.runnerMode === 'execute') focusExecutionPanel()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach((element) => {
    element.addEventListener('click', () => setRunnerMode(element.dataset.mode as RunnerMode))
  })
  document.querySelectorAll<HTMLElement>('[data-start-lesson]').forEach((element) => {
    element.addEventListener('click', () => {
      state.lesson = createLessonState()
      navigate('lesson')
    })
  })
  document.querySelectorAll<HTMLElement>('[data-resume-lesson]').forEach((element) => {
    element.addEventListener('click', () => navigate('lesson'))
  })
}

function bindLessonEvents(): void {
  document.querySelector<HTMLElement>('[data-lesson-exit]')?.addEventListener('click', () => navigate('library'))
  document.querySelector<HTMLElement>('[data-read-lesson]')?.addEventListener('click', readLessonAloud)
  document.querySelectorAll<HTMLElement>('[data-lesson-answer]').forEach((element) => {
    element.addEventListener('click', () => {
      state.lesson.selectedAnswer = element.dataset.lessonAnswer ?? null
      render()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-game-token]').forEach((element) => {
    element.addEventListener('click', () => {
      const token = element.dataset.gameToken
      if (!token || state.lesson.placedTokens.length >= 2 || state.lesson.placedTokens.includes(token)) return
      state.lesson.placedTokens.push(token)
      render()
    })
  })
  document.querySelectorAll<HTMLElement>('[data-remove-token-index]').forEach((element) => {
    element.addEventListener('click', () => {
      const index = Number(element.dataset.removeTokenIndex)
      if (!Number.isInteger(index)) return
      state.lesson.placedTokens.splice(index, 1)
      render()
    })
  })
  document.querySelector<HTMLElement>('[data-reset-tokens]')?.addEventListener('click', () => {
    state.lesson.placedTokens = []
    render()
  })
  document.querySelectorAll<HTMLInputElement>('[data-lesson-input]').forEach((input) => {
    input.addEventListener('input', () => {
      state.lesson.values[input.dataset.lessonInput as keyof YingBuzuInput] = input.value
    })
  })
  document.querySelector<HTMLElement>('[data-lesson-check]')?.addEventListener('click', checkLessonAnswer)
  document.querySelector<HTMLElement>('[data-lesson-continue]')?.addEventListener('click', continueLesson)
  document.querySelector<HTMLElement>('[data-lesson-replay]')?.addEventListener('click', () => {
    state.lesson = createLessonState()
    render()
  })
  document.querySelector<HTMLElement>('[data-open-lesson-runner]')?.addEventListener('click', () => {
    state.values = { ...state.lesson.values }
    resetExecution()
    state.view = 'runner'
    state.runnerMode = 'execute'
    render()
    focusExecutionPanel()
  })
}

function readLessonAloud(): void {
  const step = LESSON_STEPS[state.lesson.index]
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(`${step.title}。${step.prompt}`)
  utterance.lang = 'zh-CN'
  utterance.rate = 0.9
  window.speechSynthesis.speak(utterance)
}

function checkLessonAnswer(): void {
  if (state.lesson.checked || state.lesson.completed) return
  const step = LESSON_STEPS[state.lesson.index]
  let correct = false
  let feedback = ''

  if (step.kind === 'parameters') {
    const outcome = calculateYingBuzu(state.lesson.values)
    state.lesson.result = outcome.ok ? outcome.value : null
    correct = outcome.ok && isChallengeInput(state.lesson.values)
    feedback = correct
      ? `${step.successMessage} 人数 15，物价 100。`
      : outcome.ok
        ? '古法能运行，但还没有填入挑战卡上的 4、40、6、10。'
        : outcome.errors[0] ?? '请检查四个参数。'
  } else if (step.kind === 'token-pair') {
    const expected = step.correctTokens ?? []
    correct = matchesTokenChallenge(state.lesson.placedTokens, expected, step.id === 'find-rates')
    feedback = correct ? step.successMessage : lessonHint(step.id)
  } else {
    correct = state.lesson.selectedAnswer === step.correctAnswer
    feedback = correct ? step.successMessage : lessonHint(step.id)
  }

  const score = scoreAnswer(state.lesson, correct)
  state.lesson.hearts = score.hearts
  state.lesson.xp = score.xp
  state.lesson.streak = score.streak
  state.lesson.correct = correct
  state.lesson.feedback = feedback
  state.lesson.checked = true
  render()
}

function lessonHint(stepId: string): string {
  if (stepId === 'find-rates') return '找两个“人出”后面的数字：五与七。'
  if (stepId === 'build-divisor') return '“所出率，以少减多”：用 7 减 5。'
  if (stepId === 'build-dividend') return '“两不足，以少减多”：用 45 减 3。'
  return '用实除以法得人数，再回代两组条件验算物价。'
}

function continueLesson(): void {
  if (!state.lesson.checked) return
  if (!state.lesson.correct) {
    if (state.lesson.hearts === 0) state.lesson.hearts = 3
    state.lesson.checked = false
    state.lesson.correct = null
    state.lesson.feedback = ''
    state.lesson.selectedAnswer = null
    state.lesson.placedTokens = []
    render()
    return
  }

  if (state.lesson.index === LESSON_STEPS.length - 1) {
    state.lesson.completed = true
    render()
    return
  }

  state.lesson.index += 1
  state.lesson.checked = false
  state.lesson.correct = null
  state.lesson.feedback = ''
  state.lesson.selectedAnswer = null
  state.lesson.placedTokens = []
  render()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function bindRunPanelEvents(): void {
  document.querySelectorAll<HTMLInputElement>('[data-input]').forEach((input) => {
    input.addEventListener('input', () => updateValue(input.dataset.input as keyof YingBuzuInput, input.value))
  })
  document.querySelector<HTMLElement>('[data-start-run]')?.addEventListener('click', startExecution)
  document.querySelector<HTMLElement>('[data-return-source]')?.addEventListener('click', () => {
    document.querySelector<HTMLElement>('.executable-passage')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

async function startExecution(): Promise<void> {
  if (!data || state.running) return
  executionToken += 1
  const token = executionToken
  const outcome = calculateYingBuzu(state.values)
  state.outcome = outcome
  state.currentStepIndex = -1
  state.finished = false

  if (!outcome.ok) {
    updateRunPanelOnly()
    return
  }

  state.running = true
  state.currentStepIndex = 0
  updateRunPanelOnly()

  for (let index = 0; index < data.unit.executableUnit.steps.length; index += 1) {
    if (token !== executionToken) return
    state.currentStepIndex = index
    updateRunPanelOnly()
    await new Promise((resolve) => window.setTimeout(resolve, 620))
  }

  if (token !== executionToken) return
  state.running = false
  state.finished = true
  updateRunPanelOnly()
  requestAnimationFrame(() => document.querySelector<HTMLElement>('.result-block')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

loadData()
  .then((loaded) => {
    data = loaded
    const defaults = loaded.unit.executableUnit.parameters.reduce<YingBuzuInput>(
      (values, parameter) => ({ ...values, [parameter.id]: parameter.defaultValue }),
      { r1: '5', s1: '45', r2: '7', s2: '3' },
    )
    state.values = defaults
    render()
  })
  .catch((error) => {
    root.innerHTML = `<main class="fatal-error"><h1>数据校验失败</h1><p>${escapeHtml(error instanceof Error ? error.message : '未知错误')}</p></main>`
  })

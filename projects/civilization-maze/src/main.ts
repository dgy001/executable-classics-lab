import './styles.css'
import {
  buildCachedGame,
  doorById,
  doorsForPerson,
  evidenceSparql,
  evidenceUrl,
  exitsThroughDoor,
  personById,
  shortestPath,
} from './graph'
import type { DemoGraph, DoorNode, GamePayload } from './types'

type Screen = 'lobby' | 'loading' | 'game'
type Outcome = 'playing' | 'won' | 'over-limit'
type Drawer = { kind: 'door'; doorId: string } | { kind: 'ledger' } | null

interface Visit {
  personId: string
  throughDoorId: string | null
}

interface State {
  screen: Screen
  game: GamePayload | null
  currentPersonId: string
  graphSteps: number
  visits: Visit[]
  drawer: Drawer
  outcome: Outcome
  error: string
  loadingLabel: string
  startInput: string
  targetInput: string
}

const appElement = document.querySelector<HTMLDivElement>('#app')
if (!appElement) throw new Error('缺少 #app 容器')
const app: HTMLDivElement = appElement

const state: State = {
  screen: 'lobby',
  game: null,
  currentPersonId: '',
  graphSteps: 0,
  visits: [],
  drawer: null,
  outcome: 'playing',
  error: '',
  loadingLabel: '正在定位人名规范实体…',
  startInput: '鲁迅',
  targetInput: '苏轼',
}

const h = (value: unknown): string =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')

const wait = (milliseconds: number) => new Promise((resolve) => window.setTimeout(resolve, milliseconds))

function icon(name: 'maze' | 'arrow' | 'seal' | 'close' | 'evidence' | 'target' | 'shuffle' | 'copy'): string {
  const paths: Record<typeof name, string> = {
    maze: '<path d="M4 20V8a8 8 0 0 1 16 0v12M9 20V11a3 3 0 0 1 6 0v9"/>',
    arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
    seal: '<path d="M7 3h10v8H7zM5 11h14v10H5zM8 15h8M8 18h5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    evidence: '<path d="M6 3h9l3 3v15H6zM14 3v4h4M9 12h6M9 16h6"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="m18 6 3-3"/>',
    shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c2 0 3-1 4-3M14 7c1-1 2 0 3 0h3M17 4l3 3-3 3"/>',
    copy: '<rect x="8" y="8" width="11" height="12" rx="1"/><path d="M16 8V4H5v12h3"/>',
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`
}

function brand(): string {
  return `
    <a class="brand" href="#" data-action="home" aria-label="返回文明迷宫首页">
      <span class="brand-mark">${icon('maze')}</span>
      <span><b>文明迷宫</b><small>CIVILIZATION MAZE</small></span>
    </a>`
}

function shell(content: string, className = ''): string {
  return `
    <main class="site-shell ${className}">
      <div class="grain" aria-hidden="true"></div>
      <header class="topbar">
        ${brand()}
        <div class="source-status">
          <span class="live-dot"></span>
          <span>上海图书馆开放知识图谱</span>
          <em>SPARQL</em>
        </div>
        ${
          state.screen === 'game'
            ? '<button class="text-button" data-action="restart">重新开局 <span>↵</span></button>'
            : '<span class="edition-label">MVP · VERIFIED PATH</span>'
        }
      </header>
      ${content}
      <div class="sr-only" aria-live="polite">${h(state.error || state.loadingLabel)}</div>
    </main>`
}

function renderLobby(): string {
  return shell(
    `<section class="lobby">
      <div class="lobby-axis" aria-hidden="true">
        <span>135万人</span><i></i><span>一座迷宫</span>
      </div>
      <div class="hero-copy">
        <p class="eyebrow"><span>NO. 001</span> 由真实数据关系生成</p>
        <h1><span>文明</span><span>迷宫</span></h1>
        <p class="hero-lead">一个人物是一间房。<br />一本书、一个地点、一个事件是一道门。</p>
      </div>

      <form class="game-generator" id="game-form">
        <div class="generator-heading">
          <span class="tiny-label">GENERATE A MAZE</span>
          <strong>请选择两位人物</strong>
          <button type="button" class="shuffle-button" data-action="shuffle">${icon('shuffle')} 随机一局</button>
        </div>
        <div class="person-pickers">
          <label>
            <span>01 / 起点房间</span>
            <input name="start" value="${h(state.startInput)}" autocomplete="off" list="people-list" aria-label="起点人物" />
            <small>START</small>
          </label>
          <div class="route-glyph" aria-hidden="true"><i></i><span>${icon('arrow')}</span><i></i></div>
          <label>
            <span>02 / 终点房间</span>
            <input name="target" value="${h(state.targetInput)}" autocomplete="off" list="people-list" aria-label="终点人物" />
            <small>GOAL</small>
          </label>
        </div>
        <datalist id="people-list">
          <option value="鲁迅"></option><option value="苏轼"></option><option value="周作人"></option>
          <option value="郑振铎"></option><option value="虞预"></option><option value="陶宗仪"></option>
        </datalist>
        ${state.error ? `<p class="form-error"><span>!</span>${h(state.error)}</p>` : ''}
        <button class="generate-button" type="submit"><span>生成一局</span>${icon('arrow')}</button>
        <p class="generator-note"><span>◆</span> 缓存样本可离线验证；其他精确人名将查询实时图谱。</p>
      </form>

      <div class="lobby-stats">
        <div><strong>1,350,000<sup>+</sup></strong><span>人名规范实体</span></div>
        <div><strong>6</strong><span>默认最大图距离</span></div>
        <div><strong>100<em>%</em></strong><span>演示路径逐边核验</span></div>
      </div>

      <blockquote>别人把文化数据库做成一张关系图；<br />我们把它做成一座可以走进去的文明。</blockquote>
    </section>`,
    'lobby-shell',
  )
}

function renderLoading(): string {
  return shell(
    `<section class="loading-stage">
      <div class="loading-maze" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="tiny-label">REAL-TIME GRAPH SEARCH</p>
      <h2>${h(state.startInput)} <span>→</span> ${h(state.targetInput)}</h2>
      <p class="loading-label">${h(state.loadingLabel)}</p>
      <div class="loading-track"><span></span></div>
      <div class="loading-facts">
        <span>人物实体消歧</span><span>双向广度优先</span><span>馆藏单件核验</span>
      </div>
    </section>`,
    'loading-shell',
  )
}

function routeDistance(personId: string): number | null {
  if (!state.game) return null
  const path = shortestPath(personId, state.game.target, state.game.graph)
  return path ? path.length - 1 : null
}

function progressRail(game: GamePayload): string {
  return Array.from({ length: game.maxGraphSteps + 1 }, (_, index) => {
    const active = index <= state.graphSteps
    const current = index === state.graphSteps
    return `<span class="${active ? 'is-active' : ''} ${current ? 'is-current' : ''}"><i></i><small>${index}</small></span>`
  }).join('')
}

function renderTrail(graph: DemoGraph): string {
  const visits = state.visits
    .map((visit, index) => {
      const person = personById(visit.personId, graph)
      const door = visit.throughDoorId ? doorById(visit.throughDoorId, graph) : null
      return `${
        door
          ? `<li class="trail-door"><span>${String(index).padStart(2, '0')}</span><i></i><small>${h(door.title)}</small></li>`
          : ''
      }<li class="trail-person ${visit.personId === state.currentPersonId ? 'is-here' : ''}">
        <span>${String(index + 1).padStart(2, '0')}</span><i></i><strong>${h(person.name)}</strong>
      </li>`
    })
    .join('')

  return `<aside class="trail-panel">
    <div class="panel-heading"><span>已走路径</span><em>TRACE</em></div>
    <ol class="trail-list">${visits}</ol>
    <div class="trail-help"><span>?</span><p>门只在两间房存在真实数据关系时出现。</p></div>
  </aside>`
}

function renderDoor(door: DoorNode, currentId: string, graph: DemoGraph): string {
  const exits = exitsThroughDoor(door.id, currentId, graph)
  const exitNames = exits.map((person) => person.name).join('、') || '来路'
  return `<button class="door-card" data-door="${h(door.id)}" aria-label="查看通往${h(exitNames)}的${h(door.title)}">
    <span class="door-number">DOOR / ${h(door.id.slice(0, 2).toUpperCase())}</span>
    <span class="door-arch"><i></i><b>${icon('seal')}</b></span>
    <span class="door-content">
      <small>${h(door.date)} · ${door.evidence.level === 'item' ? '馆藏单件' : '古籍实例'}</small>
      <strong>《${h(door.title)}》</strong>
      <em>${h(door.edition)}</em>
    </span>
    <span class="door-action"><i></i><b>推门查证</b>${icon('arrow')}</span>
  </button>`
}

function renderGame(): string {
  if (!state.game) return renderLobby()
  const game = state.game
  const graph = game.graph
  const current = personById(state.currentPersonId, graph)
  const target = personById(game.target, graph)
  const doors = doorsForPerson(current.id, graph)
  const distance = routeDistance(current.id)
  const pathStatus = distance === null ? '无可达路径' : `距终点 ${distance} 图跳`

  return shell(
    `<section class="game-layout">
      ${renderTrail(graph)}
      <section class="maze-stage">
        <div class="game-progress">
          <span class="progress-label">本局限定 <b>${game.maxGraphSteps}</b> 图跳</span>
          <div class="progress-rail">${progressRail(game)}</div>
          <span class="progress-label align-right">已用 <b>${state.graphSteps}</b></span>
        </div>

        <div class="room-scene" data-room="${h(current.id)}">
          <div class="room-index"><span>ROOM</span><b>${h(current.roomCode)}</b></div>
          <div class="room-era">${h(current.era)}<i></i>${h(current.years)}</div>
          <div class="person-glyph" aria-hidden="true">${h(current.name.slice(0, 1))}</div>
          <div class="room-copy">
            <p class="tiny-label">当前房间 · CURRENT PERSON</p>
            <h1>${h(current.name)}</h1>
            <p class="aliases">${current.aliases.map((alias) => h(alias)).join(' · ')}</p>
            <p class="room-description">${h(current.description)}</p>
            <a class="entity-link" href="${h(current.uri)}" target="_blank" rel="noreferrer">人名规范 URI <span>${h(current.uri.split('/').pop())}</span></a>
          </div>
          <div class="distance-stamp"><small>PATH STATUS</small><strong>${h(pathStatus)}</strong><span>${state.game.mode === 'live-sparql' ? '实时图路径' : '已核验离线缓存'}</span></div>
        </div>

        <div class="doors-section">
          <div class="doors-heading"><span>这间房有 <b>${doors.length}</b> 道可核验的门</span><small>CHOOSE A VERIFIED RELATION</small></div>
          <div class="doors-grid ${doors.length === 1 ? 'single-door' : ''}">
            ${doors.map((door) => renderDoor(door, current.id, graph)).join('')}
          </div>
        </div>
      </section>
      <aside class="goal-panel">
        <div class="panel-heading"><span>本局终点</span><em>GOAL</em></div>
        <div class="goal-orbit">
          <span class="orbit-ring"></span><span class="orbit-dot"></span>
          <small>${icon('target')} 目标人物</small>
          <strong>${h(target.name)}</strong>
          <em>${h(target.era)} · ${h(target.years)}</em>
        </div>
        <dl class="game-metrics">
          <div><dt>最短图距离</dt><dd>${game.shortestGraphSteps}<small> STEPS</small></dd></div>
          <div><dt>谜题难度</dt><dd>${game.shortestGraphSteps >= 6 ? '困难' : game.shortestGraphSteps >= 4 ? '适中' : '入门'}</dd></div>
          <div><dt>关系真实性</dt><dd class="verified-word">已核验</dd></div>
        </dl>
        <button class="ledger-button" data-action="ledger">${icon('evidence')}<span><b>本局证据账本</b><small>${Math.floor(game.path.length / 2)} 道门 · 逐边可回查</small></span>${icon('arrow')}</button>
        <div class="source-boundary"><b>真实性边界</b><p>房间和门均有实体 URI。馆藏机构与索书号只在开放图谱返回时展示。</p></div>
      </aside>
      ${renderDrawer(graph)}
      ${renderOutcome(graph)}
    </section>`,
    'game-shell',
  )
}

function evidenceRows(door: DoorNode, graph: DemoGraph): string {
  const people = door.connects.map((id) => personById(id, graph))
  return `<div class="triple-chain">
    ${people
      .map(
        (person) => `<div><span class="node-dot person-dot"></span><code>${h(person.name)}</code><b>shl:creatorOf</b><code>${h(door.title)}</code><em>人物图</em></div>`,
      )
      .join('')}
    <div><span class="node-dot book-dot"></span><code>${h(door.title)}</code><b>bf:creator</b><code>${h(people.map((person) => person.name).join(' / '))}</code><em>古籍图</em></div>
  </div>`
}

function renderDoorDrawer(door: DoorNode, graph: DemoGraph): string {
  const current = personById(state.currentPersonId, graph)
  const exits = exitsThroughDoor(door.id, current.id, graph)
  return `<div class="drawer-backdrop" data-action="close-drawer"></div>
    <aside class="evidence-drawer" aria-label="馆藏证据" aria-modal="true" role="dialog">
      <div class="drawer-topline"><span>${icon('evidence')} EVIDENCE / ${h(door.evidence.level.toUpperCase())}</span><button data-action="close-drawer" aria-label="关闭">${icon('close')}</button></div>
      <div class="evidence-title">
        <p class="tiny-label">门的身份 · VERIFIED DOOR</p>
        <h2>《${h(door.title)}》</h2>
        <p>${h(door.creators)}</p>
      </div>
      <div class="verification-seal"><span>${icon('seal')}</span><div><b>${h(door.evidence.status)}</b><small>查询日期 ${h(door.evidence.retrievedAt)}</small></div></div>
      <section class="evidence-section"><h3>01 / 为什么这道门存在</h3><p>${h(door.note)}</p>${evidenceRows(door, graph)}</section>
      <section class="evidence-section"><h3>02 / 馆藏单件</h3>
        <dl class="catalog-record">
          <div><dt>馆藏</dt><dd>${h(door.evidence.holding)}</dd></div>
          <div><dt>索书号</dt><dd>${h(door.evidence.shelfMark)}</dd></div>
          <div><dt>标识符</dt><dd>${h(door.evidence.identifier)}</dd></div>
          <div><dt>版本</dt><dd>${h(door.edition)}</dd></div>
        </dl>
      </section>
      <section class="evidence-section source-section"><h3>03 / 机器可回查坐标</h3>
        <code>${h(door.evidence.instanceUri)}</code>
        <div class="source-actions">
          <a href="${h(evidenceUrl(door, graph))}" target="_blank" rel="noreferrer">现场打开 SPARQL ${icon('arrow')}</a>
          <button data-action="copy-query" data-door-id="${h(door.id)}">${icon('copy')} 复制查询</button>
        </div>
      </section>
      <div class="drawer-footer">
        <button class="secondary-button" data-action="close-drawer">留在房间</button>
        ${exits
          .map(
            (person) => `<button class="enter-button" data-enter-door="${h(door.id)}" data-exit-person="${h(person.id)}"><span>进入下一间房</span><b>${h(person.name)}</b>${icon('arrow')}</button>`,
          )
          .join('')}
      </div>
    </aside>`
}

function renderLedger(graph: DemoGraph): string {
  if (!state.game) return ''
  const routeDoors = state.game.path.filter((_, index) => index % 2 === 1).map((id) => doorById(id, graph))
  return `<div class="drawer-backdrop" data-action="close-drawer"></div>
    <aside class="evidence-drawer ledger-drawer" aria-label="本局证据账本" aria-modal="true" role="dialog">
      <div class="drawer-topline"><span>${icon('evidence')} ROUTE LEDGER / ${routeDoors.length}</span><button data-action="close-drawer" aria-label="关闭">${icon('close')}</button></div>
      <div class="evidence-title"><p class="tiny-label">本局最短路径</p><h2>逐边证据账本</h2><p>每一道门都保留人物 URI、古籍实例 URI 与馆藏坐标。</p></div>
      <ol class="ledger-list">
        ${routeDoors
          .map((door, index) => {
            const people = door.connects.map((id) => personById(id, graph))
            return `<li><span>${String(index + 1).padStart(2, '0')}</span><div><small>${h(people[0]?.name)} → ${h(people[1]?.name)}</small><h3>《${h(door.title)}》</h3><p>${h(door.creators)}</p><code>${h(door.evidence.shelfMark)}</code></div><b>${door.evidence.level === 'item' ? '单件' : '实例'} ✓</b></li>`
          })
          .join('')}
      </ol>
      <div class="ledger-summary"><span>路径图距离</span><strong>${state.game.shortestGraphSteps}</strong><span>可回查馆藏记录</span><strong>${routeDoors.length}</strong></div>
      <div class="drawer-footer"><button class="secondary-button wide" data-action="close-drawer">返回迷宫</button></div>
    </aside>`
}

function renderDrawer(graph: DemoGraph): string {
  if (!state.drawer) return ''
  if (state.drawer.kind === 'ledger') return renderLedger(graph)
  return renderDoorDrawer(doorById(state.drawer.doorId, graph), graph)
}

function routeSentence(graph: DemoGraph): string {
  if (!state.game) return ''
  return state.game.path
    .map((id, index) => (index % 2 === 0 ? personById(id, graph).name : `《${doorById(id, graph).title}》`))
    .map((label) => `<span>${h(label)}</span>`)
    .join('<i>→</i>')
}

function renderOutcome(graph: DemoGraph): string {
  if (state.outcome === 'playing' || !state.game) return ''
  const won = state.outcome === 'won'
  return `<div class="outcome-screen ${won ? 'is-won' : 'is-lost'}" role="dialog" aria-modal="true">
    <div class="outcome-seal">${won ? '通' : '困'}</div>
    <p class="tiny-label">${won ? 'PATH VERIFIED / MAZE SOLVED' : 'STEP LIMIT EXCEEDED'}</p>
    <h2>${won ? '你走通了一段文明' : '六跳已尽，路径封闭'}</h2>
    <p>${won ? `用 ${state.graphSteps} 次图跳，从${personById(state.game.start, graph).name}到达${personById(state.game.target, graph).name}。` : '真实的旁支也会通往死胡同。换一道门，再走一次。'}</p>
    ${won ? `<div class="solved-route">${routeSentence(graph)}</div>` : ''}
    ${won ? '<blockquote>别人把文化数据库做成一张关系图；我们把它做成一座可以走进去的文明。</blockquote>' : ''}
    <div class="outcome-actions"><button data-action="replay">${won ? '再走一遍' : '回到起点'}</button><button data-action="ledger">查看证据账本</button></div>
  </div>`
}

async function generateGame(start: string, target: string): Promise<void> {
  state.error = ''
  state.startInput = start.trim()
  state.targetInput = target.trim()
  if (!state.startInput || !state.targetInput) {
    state.error = '请同时填写起点和终点人物。'
    render()
    return
  }
  if (state.startInput === state.targetInput) {
    state.error = '起点和终点需要是不同的人物。'
    render()
    return
  }

  state.screen = 'loading'
  state.loadingLabel = '正在定位人名规范实体…'
  render()
  await wait(420)

  const cached = buildCachedGame(state.startInput, state.targetInput)
  if (cached) {
    state.loadingLabel = '已命中逐边核验的本地证据图…'
    render()
    await wait(460)
    startGame(cached)
    return
  }

  state.loadingLabel = '正在对 135 万人物图执行六跳路径查询…'
  render()
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 48_000)
  try {
    const response = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ start: state.startInput, target: state.targetInput }),
      signal: controller.signal,
    })
    const payload = (await response.json()) as GamePayload & { detail?: string }
    if (!response.ok) throw new Error(payload.detail || '图谱未返回可玩路径')
    startGame(payload)
  } catch (error) {
    state.screen = 'lobby'
    state.error = error instanceof Error && error.name === 'AbortError' ? '实时图查询超时，请重试或先玩已核验样本。' : error instanceof Error ? error.message : '生成失败'
    render()
  } finally {
    window.clearTimeout(timeout)
  }
}

function startGame(game: GamePayload): void {
  state.game = game
  state.screen = 'game'
  state.currentPersonId = game.start
  state.graphSteps = 0
  state.visits = [{ personId: game.start, throughDoorId: null }]
  state.drawer = null
  state.outcome = 'playing'
  render()
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}

function replay(): void {
  if (!state.game) return
  state.currentPersonId = state.game.start
  state.graphSteps = 0
  state.visits = [{ personId: state.game.start, throughDoorId: null }]
  state.drawer = null
  state.outcome = 'playing'
  render()
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}

function enterDoor(doorId: string, exitPersonId: string): void {
  if (!state.game || state.outcome !== 'playing') return
  const door = doorById(doorId, state.game.graph)
  if (!door.connects.includes(state.currentPersonId) || !door.connects.includes(exitPersonId)) return

  app.classList.add('is-transiting')
  window.setTimeout(() => {
    state.currentPersonId = exitPersonId
    state.graphSteps += 2
    state.visits.push({ personId: exitPersonId, throughDoorId: doorId })
    state.drawer = null
    if (exitPersonId === state.game?.target) state.outcome = 'won'
    else if (state.graphSteps >= (state.game?.maxGraphSteps ?? 6)) state.outcome = 'over-limit'
    render()
    window.setTimeout(() => app.classList.remove('is-transiting'), 90)
  }, 360)
}

async function copyQuery(doorId: string): Promise<void> {
  if (!state.game) return
  const door = doorById(doorId, state.game.graph)
  await navigator.clipboard.writeText(evidenceSparql(door, state.game.graph))
  const button = document.querySelector<HTMLButtonElement>('[data-action="copy-query"]')
  if (button) {
    const original = button.innerHTML
    button.textContent = '已复制查询 ✓'
    window.setTimeout(() => {
      button.innerHTML = original
    }, 1600)
  }
}

function bindEvents(): void {
  document.querySelectorAll<HTMLElement>('[data-action="home"]').forEach((element) => {
    element.addEventListener('click', (event) => {
      event.preventDefault()
      state.screen = 'lobby'
      state.drawer = null
      state.outcome = 'playing'
      state.error = ''
      render()
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    })
  })

  document.querySelector<HTMLFormElement>('#game-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget as HTMLFormElement)
    void generateGame(String(form.get('start') ?? ''), String(form.get('target') ?? ''))
  })

  document.querySelector<HTMLElement>('[data-action="shuffle"]')?.addEventListener('click', () => {
    const pairs = [
      ['鲁迅', '苏轼'],
      ['苏轼', '鲁迅'],
      ['鲁迅', '陶宗仪'],
      ['虞预', '苏轼'],
      ['周作人', '郑振铎'],
    ]
    const pair = pairs[Math.floor(Math.random() * pairs.length)] ?? pairs[0]
    state.startInput = pair?.[0] ?? '鲁迅'
    state.targetInput = pair?.[1] ?? '苏轼'
    state.error = ''
    render()
  })

  document.querySelector<HTMLElement>('[data-action="restart"]')?.addEventListener('click', () => {
    state.screen = 'lobby'
    state.drawer = null
    state.error = ''
    render()
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  })

  document.querySelectorAll<HTMLElement>('[data-door]').forEach((element) => {
    element.addEventListener('click', () => {
      const doorId = element.dataset.door
      if (!doorId) return
      state.drawer = { kind: 'door', doorId }
      render()
    })
  })

  document.querySelectorAll<HTMLElement>('[data-action="close-drawer"]').forEach((element) => {
    element.addEventListener('click', () => {
      state.drawer = null
      render()
    })
  })

  document.querySelectorAll<HTMLElement>('[data-action="ledger"]').forEach((element) => {
    element.addEventListener('click', () => {
      state.drawer = { kind: 'ledger' }
      state.outcome = state.outcome === 'won' ? 'playing' : state.outcome
      render()
    })
  })

  document.querySelectorAll<HTMLElement>('[data-enter-door]').forEach((element) => {
    element.addEventListener('click', () => {
      const doorId = element.dataset.enterDoor
      const personId = element.dataset.exitPerson
      if (doorId && personId) enterDoor(doorId, personId)
    })
  })

  document.querySelector<HTMLElement>('[data-action="replay"]')?.addEventListener('click', replay)
  document.querySelector<HTMLElement>('[data-action="copy-query"]')?.addEventListener('click', (event) => {
    const doorId = (event.currentTarget as HTMLElement).dataset.doorId
    if (doorId) void copyQuery(doorId)
  })

  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && state.drawer) {
        state.drawer = null
        render()
      }
    },
    { once: true },
  )
}

function render(): void {
  app.innerHTML = state.screen === 'lobby' ? renderLobby() : state.screen === 'loading' ? renderLoading() : renderGame()
  bindEvents()
}

render()

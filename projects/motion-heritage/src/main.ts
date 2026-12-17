import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import './style.css'
import { DEMO_VIDEOS, type DemoVideo } from './demo-videos'
import { POSE_CONNECTIONS } from './pose-connections'
import { SkeletonView } from './skeleton-view'
import type { AppPhase, Landmark, MotionCapture, MotionFrame } from './types'

const MODEL_SIZE = 256
const KEYPOINT_COUNT = 17
const MODEL_PATH = '/models/movenet-thunder/model.onnx'
const BODY_JOINTS = [0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]

type CropRegion = {
  xMin: number
  yMin: number
  width: number
  height: number
}

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <div class="brand" aria-label="身段库 Motion Heritage">
        <span class="brand-mark" aria-hidden="true"></span>
        <span class="brand-cn">身段库</span>
        <span class="brand-en">Motion Heritage / Capture</span>
      </div>
      <div class="engine-status" role="status" aria-live="polite">
        <span class="engine-dot busy" id="engine-dot"></span>
        <span id="engine-label">正在载入本地高精度模型</span>
      </div>
    </header>

    <div class="workspace">
      <section class="stage">
        <div class="stage-intro">
          <div>
            <div class="eyebrow">Video → Local Skeleton</div>
            <h1>从一段录像，拆出可检查的骨骼动作。</h1>
          </div>
          <p>MoveNet Thunder 在本机 CPU 运行。17 个主骨点、逐帧跟踪和时间防抖，原视频不离开浏览器。</p>
        </div>

        <section class="video-library" aria-labelledby="library-title">
          <div class="library-head">
            <div>
              <div class="library-kicker">MOTION SOURCE LIBRARY</div>
              <h2 id="library-title">选择一段试片，或上传自己的视频</h2>
            </div>
            <div class="library-filters" aria-label="筛选馆藏试片">
              <select class="library-filter" id="region-filter" aria-label="按地区筛选"></select>
              <select class="library-filter" id="type-filter" aria-label="按类型筛选"></select>
              <select class="library-filter" id="year-filter" aria-label="按年份筛选"></select>
            </div>
          </div>
          <div class="library-grid" id="library-grid" aria-live="polite"></div>
        </section>

        <div class="viewer">
          <div class="viewer-grid">
            <section class="pane" aria-label="原始影像与骨骼校验">
              <div class="pane-head">
                <span class="pane-label">Source + Tracking</span>
                <span class="pane-meta" id="source-meta">NO SOURCE</span>
              </div>
              <div class="video-wrap" id="video-wrap">
                <label class="empty-upload" id="drop-zone">
                  <span class="upload-glyph" aria-hidden="true"></span>
                  <strong>把戏曲视频拖到这里</strong>
                  <span>或点击选择文件<br>MP4 / MOV / WebM</span>
                  <input id="video-input" type="file" accept="video/mp4,video/quicktime,video/webm,video/*" />
                </label>
                <video id="source-video" playsinline preload="metadata"></video>
                <canvas id="pose-overlay" aria-hidden="true"></canvas>
              </div>
            </section>

            <section class="pane" aria-label="独立骨骼动作">
              <div class="pane-head">
                <span class="pane-label">Clean Skeleton</span>
                <span class="pane-meta">17 JOINTS · STABILIZED</span>
              </div>
              <div class="skeleton-host" id="skeleton-host"></div>
              <div class="skeleton-empty" id="skeleton-empty">
                <svg class="ghost-skeleton" viewBox="0 0 100 170" fill="none" aria-hidden="true">
                  <circle cx="50" cy="19" r="8" stroke="currentColor"/>
                  <path d="M50 28V64M50 40L29 65M50 40L72 63M50 64L34 105M50 64L68 104M34 105L31 150M68 104L75 149" stroke="currentColor" stroke-linecap="round"/>
                  <circle cx="29" cy="66" r="3" fill="currentColor"/><circle cx="72" cy="63" r="3" fill="currentColor"/>
                  <circle cx="34" cy="105" r="3" fill="currentColor"/><circle cx="68" cy="104" r="3" fill="currentColor"/>
                </svg>
                等待动作提取
              </div>
            </section>
          </div>

          <div class="processing-overlay" id="processing-overlay">
            <div class="processing-card">
              <div class="processing-kicker">LOCAL CPU INFERENCE</div>
              <div class="processing-title">MoveNet Thunder 正在逐帧跟踪</div>
              <div class="processing-track"><div class="processing-fill" id="processing-fill"></div></div>
              <div class="processing-stats">
                <span id="processing-percent">0%</span>
                <span id="processing-frame">FRAME 0 / 0</span>
              </div>
            </div>
          </div>

          <div class="timeline">
            <button class="play-button" id="play-button" type="button" disabled aria-label="播放动作">
              <span class="play-icon"></span>
            </button>
            <div class="timeline-main">
              <div class="time-row">
                <span class="timecode" id="timecode">00:00.00 / 00:00.00</span>
                <span class="timeline-label" id="timeline-label">等待上传视频</span>
              </div>
              <input class="scrubber" id="scrubber" type="range" min="0" max="1000" value="0" disabled aria-label="动作时间轴" />
            </div>
            <span class="frame-count" id="frame-count">0 FRAMES</span>
          </div>
        </div>
      </section>

      <aside class="sidebar">
        <section class="side-section">
          <div class="side-heading">01 · Source</div>
          <div class="empty-file" id="empty-file">尚未载入视频。人物全身清晰、单人、镜头稳定的素材效果最好。</div>
          <div class="file-card" id="file-card">
            <div class="file-icon" id="file-icon">MOV</div>
            <div class="file-details">
              <div class="file-name" id="file-name"></div>
              <div class="file-meta" id="file-meta"></div>
              <a class="source-credit" id="source-credit" target="_blank" rel="noreferrer">查看来源与许可 ↗</a>
            </div>
          </div>
        </section>

        <section class="side-section">
          <div class="side-heading">02 · Capture</div>
          <div class="model-card">
            <span class="model-chip">LOCAL</span>
            <div><strong>MoveNet Thunder</strong><small>INT8 · CPU / WASM · 6.4 MB</small></div>
          </div>
          <div class="control">
            <div class="control-row">
              <label class="control-label" for="capture-fps">采样精度</label>
              <span class="control-value" id="fps-value">8 FPS</span>
            </div>
            <select class="select" id="capture-fps">
              <option value="5">快速 · 5 FPS</option>
              <option value="8" selected>标准 · 8 FPS</option>
              <option value="12">精细 · 12 FPS</option>
            </select>
          </div>
          <div class="control">
            <div class="control-row">
              <label class="control-label" for="smoothing">时间防抖</label>
              <span class="control-value" id="smoothing-value">标准</span>
            </div>
            <select class="select" id="smoothing">
              <option value="0.78">轻微 · 保留快动作</option>
              <option value="0.58" selected>标准 · 戏曲身段</option>
              <option value="0.40">强力 · 压制抖动</option>
            </select>
          </div>
          <label class="toggle-row">
            <span><strong>叠加骨架校验</strong><small>直接检查关节是否对齐</small></span>
            <input id="overlay-toggle" type="checkbox" checked />
          </label>
        </section>

        <section class="side-section">
          <div class="side-heading">03 · Result</div>
          <div class="metrics">
            <div class="metric">
              <div class="metric-value" id="metric-frames">—</div>
              <div class="metric-label">动作帧</div>
            </div>
            <div class="metric">
              <div class="metric-value" id="metric-coverage">—</div>
              <div class="metric-label">有效覆盖</div>
            </div>
          </div>
        </section>

        <button class="primary-button" id="extract-button" type="button" disabled>用本地模型提取</button>
        <button class="secondary-button" id="download-button" type="button" disabled>下载骨骼序列 · JSON</button>
        <button class="secondary-button" id="replace-button" type="button" disabled>换一个视频</button>

        <div class="note"><strong>这版改了什么</strong><br>不再用原先的轻量 33 点模型和不可靠的单目深度。现在优先把肩、肘、腕、髋、膝、踝跟准。这是单人 2D 骨骼，不包含手指、水袖和真实深度。</div>
      </aside>
    </div>
  </main>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
`

const elements = {
  libraryGrid: document.querySelector<HTMLElement>('#library-grid')!,
  regionFilter: document.querySelector<HTMLSelectElement>('#region-filter')!,
  typeFilter: document.querySelector<HTMLSelectElement>('#type-filter')!,
  yearFilter: document.querySelector<HTMLSelectElement>('#year-filter')!,
  input: document.querySelector<HTMLInputElement>('#video-input')!,
  dropZone: document.querySelector<HTMLElement>('#drop-zone')!,
  videoWrap: document.querySelector<HTMLElement>('#video-wrap')!,
  video: document.querySelector<HTMLVideoElement>('#source-video')!,
  overlay: document.querySelector<HTMLCanvasElement>('#pose-overlay')!,
  overlayToggle: document.querySelector<HTMLInputElement>('#overlay-toggle')!,
  skeletonHost: document.querySelector<HTMLElement>('#skeleton-host')!,
  skeletonEmpty: document.querySelector<HTMLElement>('#skeleton-empty')!,
  sourceMeta: document.querySelector<HTMLElement>('#source-meta')!,
  engineDot: document.querySelector<HTMLElement>('#engine-dot')!,
  engineLabel: document.querySelector<HTMLElement>('#engine-label')!,
  fileCard: document.querySelector<HTMLElement>('#file-card')!,
  fileIcon: document.querySelector<HTMLElement>('#file-icon')!,
  emptyFile: document.querySelector<HTMLElement>('#empty-file')!,
  fileName: document.querySelector<HTMLElement>('#file-name')!,
  fileMeta: document.querySelector<HTMLElement>('#file-meta')!,
  sourceCredit: document.querySelector<HTMLAnchorElement>('#source-credit')!,
  fps: document.querySelector<HTMLSelectElement>('#capture-fps')!,
  fpsValue: document.querySelector<HTMLElement>('#fps-value')!,
  smoothing: document.querySelector<HTMLSelectElement>('#smoothing')!,
  smoothingValue: document.querySelector<HTMLElement>('#smoothing-value')!,
  extract: document.querySelector<HTMLButtonElement>('#extract-button')!,
  download: document.querySelector<HTMLButtonElement>('#download-button')!,
  replace: document.querySelector<HTMLButtonElement>('#replace-button')!,
  play: document.querySelector<HTMLButtonElement>('#play-button')!,
  scrubber: document.querySelector<HTMLInputElement>('#scrubber')!,
  timecode: document.querySelector<HTMLElement>('#timecode')!,
  timelineLabel: document.querySelector<HTMLElement>('#timeline-label')!,
  frameCount: document.querySelector<HTMLElement>('#frame-count')!,
  metricFrames: document.querySelector<HTMLElement>('#metric-frames')!,
  metricCoverage: document.querySelector<HTMLElement>('#metric-coverage')!,
  processing: document.querySelector<HTMLElement>('#processing-overlay')!,
  processingFill: document.querySelector<HTMLElement>('#processing-fill')!,
  processingPercent: document.querySelector<HTMLElement>('#processing-percent')!,
  processingFrame: document.querySelector<HTMLElement>('#processing-frame')!,
  toast: document.querySelector<HTMLElement>('#toast')!,
}

let phase: AppPhase = 'loading-model'
let session: ort.InferenceSession | null = null
let selectedFile: File | null = null
let selectedDemo: DemoVideo | null = null
let loadingDemoId: string | null = null
let demoLoadRequest = 0
let videoUrl: string | null = null
let capture: MotionCapture | null = null
let toastTimer = 0
let playbackRaf = 0
const inputCanvas = document.createElement('canvas')
inputCanvas.width = MODEL_SIZE
inputCanvas.height = MODEL_SIZE
const inputContext = inputCanvas.getContext('2d', { willReadFrequently: true })!
const skeleton = new SkeletonView(elements.skeletonHost)

const setPhase = (next: AppPhase, message?: string) => {
  phase = next
  const readyForCapture = Boolean(selectedFile && session) && next !== 'processing'
  elements.extract.disabled = !readyForCapture
  elements.fps.disabled = next === 'processing'
  elements.smoothing.disabled = next === 'processing'
  elements.input.disabled = next === 'processing'
  elements.replace.disabled = !selectedFile || next === 'processing'
  elements.download.disabled = next !== 'complete'
  elements.play.disabled = next !== 'complete'
  elements.scrubber.disabled = next !== 'complete'
  elements.engineDot.className = `engine-dot ${next === 'loading-model' || next === 'processing' ? 'busy' : next === 'error' ? 'error' : 'ready'}`
  if (message) elements.engineLabel.textContent = message
}

const toast = (message: string) => {
  window.clearTimeout(toastTimer)
  elements.toast.textContent = message
  elements.toast.classList.add('visible')
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 2400)
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '00:00.00'
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds - minutes * 60
  return `${String(minutes).padStart(2, '0')}:${remainder.toFixed(2).padStart(5, '0')}`
}

const formatBytes = (bytes: number) => bytes < 1024 * 1024
  ? `${(bytes / 1024).toFixed(0)} KB`
  : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const setFilterOptions = (select: HTMLSelectElement, label: string, values: Array<string | number>) => {
  select.innerHTML = [
    `<option value="">全部${label}</option>`,
    ...values.map((value) => `<option value="${value}">${value}${label === '年份' ? ' 年' : ''}</option>`),
  ].join('')
}

const renderDemoLibrary = () => {
  const region = elements.regionFilter.value
  const type = elements.typeFilter.value
  const year = elements.yearFilter.value
  const filtered = DEMO_VIDEOS.filter((demo) =>
    (!region || demo.region === region)
    && (!type || demo.type === type)
    && (!year || String(demo.year) === year),
  )
  if (filtered.length === 0) {
    elements.libraryGrid.innerHTML = '<div class="library-empty">这个筛选组合暂时没有试片</div>'
    return
  }
  elements.libraryGrid.innerHTML = filtered.map((demo) => {
    const active = selectedDemo?.id === demo.id
    const loading = loadingDemoId === demo.id
    const number = String(DEMO_VIDEOS.indexOf(demo) + 1).padStart(2, '0')
    return `
      <button class="library-card${active ? ' active' : ''}${loading ? ' loading' : ''}" type="button" data-demo-id="${demo.id}" aria-pressed="${active}">
        <span class="library-thumb">
          <img src="${demo.thumbnail}" alt="" />
          <span class="library-number">${number}</span>
          <span class="library-duration">00:09</span>
        </span>
        <span class="library-copy">
          <strong>${demo.title}</strong>
          <span>${demo.region} · ${demo.type} · ${demo.year}</span>
          <small>${loading ? '正在载入试片…' : demo.captureHint}</small>
        </span>
      </button>
    `
  }).join('')
}

const initDemoLibrary = () => {
  setFilterOptions(elements.regionFilter, '地区', [...new Set(DEMO_VIDEOS.map((demo) => demo.region))])
  setFilterOptions(elements.typeFilter, '类型', [...new Set(DEMO_VIDEOS.map((demo) => demo.type))])
  setFilterOptions(elements.yearFilter, '年份', [...new Set(DEMO_VIDEOS.map((demo) => demo.year))].sort((a, b) => b - a))
  renderDemoLibrary()
}

const cloneLandmarks = (landmarks: Landmark[]) => landmarks.map(({ x, y, z, visibility }) => ({ x, y, z, visibility }))

const smoothLandmarks = (current: Landmark[], previous: Landmark[], alpha: number) => {
  if (previous.length !== current.length) return cloneLandmarks(current)
  return current.map((landmark, index) => {
    const old = previous[index]
    const score = landmark.visibility ?? 0
    const effectiveAlpha = score < 0.2 ? 0.12 : alpha
    return {
      x: old.x + (landmark.x - old.x) * effectiveAlpha,
      y: old.y + (landmark.y - old.y) * effectiveAlpha,
      z: 0,
      visibility: score,
    }
  })
}

const toBodySpace = (landmarks: Landmark[]): Landmark[] => {
  if (landmarks.length < KEYPOINT_COUNT) return []
  const hipX = (landmarks[11].x + landmarks[12].x) / 2
  const hipY = (landmarks[11].y + landmarks[12].y) / 2
  const shoulderX = (landmarks[5].x + landmarks[6].x) / 2
  const shoulderY = (landmarks[5].y + landmarks[6].y) / 2
  const torso = Math.max(0.08, Math.hypot(shoulderX - hipX, shoulderY - hipY))
  return landmarks.map((point) => ({
    x: (point.x - hipX) / torso,
    y: (point.y - hipY) / torso,
    z: 0,
    visibility: point.visibility,
  }))
}

const initialCrop = (): CropRegion => {
  const width = elements.video.videoWidth || 1
  const height = elements.video.videoHeight || 1
  if (width > height) {
    const cropHeight = width / height
    return { xMin: 0, yMin: (1 - cropHeight) / 2, width: 1, height: cropHeight }
  }
  const cropWidth = height / width
  return { xMin: (1 - cropWidth) / 2, yMin: 0, width: cropWidth, height: 1 }
}

const nextCrop = (landmarks: Landmark[]): CropRegion => {
  const visibleCore = [5, 6, 11, 12].every((index) => (landmarks[index]?.visibility ?? 0) > 0.2)
  if (!visibleCore) return initialCrop()
  const videoWidth = elements.video.videoWidth
  const videoHeight = elements.video.videoHeight
  const centerX = ((landmarks[11].x + landmarks[12].x) / 2) * videoWidth
  const centerY = ((landmarks[11].y + landmarks[12].y) / 2) * videoHeight
  const shoulderX = ((landmarks[5].x + landmarks[6].x) / 2) * videoWidth
  const shoulderY = ((landmarks[5].y + landmarks[6].y) / 2) * videoHeight
  const torsoX = Math.abs(shoulderX - centerX)
  const torsoY = Math.abs(shoulderY - centerY)
  let bodyX = 0
  let bodyY = 0
  for (const index of BODY_JOINTS) {
    const point = landmarks[index]
    if ((point.visibility ?? 0) < 0.15) continue
    bodyX = Math.max(bodyX, Math.abs(point.x * videoWidth - centerX))
    bodyY = Math.max(bodyY, Math.abs(point.y * videoHeight - centerY))
  }
  const half = Math.max(72, torsoX * 2.15, torsoY * 2.15, bodyX * 1.42, bodyY * 1.42)
  const side = Math.min(Math.max(videoWidth, videoHeight) * 1.15, half * 2)
  if (!Number.isFinite(side) || side > Math.max(videoWidth, videoHeight) * 1.1) return initialCrop()
  return {
    xMin: (centerX - side / 2) / videoWidth,
    yMin: (centerY - side / 2) / videoHeight,
    width: side / videoWidth,
    height: side / videoHeight,
  }
}

const videoToTensor = (crop: CropRegion) => {
  inputContext.save()
  inputContext.fillStyle = '#000'
  inputContext.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE)
  const x0 = Math.max(0, crop.xMin)
  const y0 = Math.max(0, crop.yMin)
  const x1 = Math.min(1, crop.xMin + crop.width)
  const y1 = Math.min(1, crop.yMin + crop.height)
  if (x1 > x0 && y1 > y0) {
    inputContext.drawImage(
      elements.video,
      x0 * elements.video.videoWidth,
      y0 * elements.video.videoHeight,
      (x1 - x0) * elements.video.videoWidth,
      (y1 - y0) * elements.video.videoHeight,
      ((x0 - crop.xMin) / crop.width) * MODEL_SIZE,
      ((y0 - crop.yMin) / crop.height) * MODEL_SIZE,
      ((x1 - x0) / crop.width) * MODEL_SIZE,
      ((y1 - y0) / crop.height) * MODEL_SIZE,
    )
  }
  inputContext.restore()
  const pixels = inputContext.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data
  const input = new Int32Array(MODEL_SIZE * MODEL_SIZE * 3)
  for (let source = 0, target = 0; source < pixels.length; source += 4) {
    input[target++] = pixels[source]
    input[target++] = pixels[source + 1]
    input[target++] = pixels[source + 2]
  }
  return new ort.Tensor('int32', input, [1, MODEL_SIZE, MODEL_SIZE, 3])
}

const runInference = async (crop: CropRegion): Promise<Landmark[]> => {
  if (!session) return []
  const output = await session.run({ input: videoToTensor(crop) })
  const values = output.output_0.data as Float32Array
  const landmarks: Landmark[] = []
  for (let index = 0; index < KEYPOINT_COUNT; index += 1) {
    const offset = index * 3
    landmarks.push({
      x: crop.xMin + values[offset + 1] * crop.width,
      y: crop.yMin + values[offset] * crop.height,
      z: 0,
      visibility: values[offset + 2],
    })
  }
  return landmarks
}

const isPoseDetected = (landmarks: Landmark[]) => {
  if (landmarks.length < KEYPOINT_COUNT) return false
  const anchors = [5, 6, 11, 12]
  const visibleAnchors = anchors.filter((index) => (landmarks[index].visibility ?? 0) >= 0.14).length
  const anchorAverage = anchors.reduce((total, index) => total + (landmarks[index].visibility ?? 0), 0) / anchors.length
  const visibleBody = BODY_JOINTS.filter((index) => (landmarks[index].visibility ?? 0) >= 0.12).length
  return visibleAnchors >= 3 && visibleBody >= 7 && anchorAverage >= 0.16
}

const seekVideo = (time: number) => new Promise<void>((resolve, reject) => {
  const target = Math.min(Math.max(time, 0), Math.max(0, elements.video.duration - 0.001))
  if (Math.abs(elements.video.currentTime - target) < 0.0005) {
    resolve()
    return
  }
  const done = () => {
    cleanup()
    requestAnimationFrame(() => resolve())
  }
  const failed = () => {
    cleanup()
    reject(new Error('无法读取该视频帧'))
  }
  const cleanup = () => {
    elements.video.removeEventListener('seeked', done)
    elements.video.removeEventListener('error', failed)
  }
  elements.video.addEventListener('seeked', done, { once: true })
  elements.video.addEventListener('error', failed, { once: true })
  elements.video.currentTime = target
})

const updateProgress = (index: number, total: number) => {
  const percent = Math.round(((index + 1) / total) * 100)
  elements.processingFill.style.width = `${percent}%`
  elements.processingPercent.textContent = `${percent}%`
  elements.processingFrame.textContent = `FRAME ${index + 1} / ${total}`
}

const resizeOverlay = () => {
  const rect = elements.videoWrap.getBoundingClientRect()
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, Math.round(rect.width * ratio))
  const height = Math.max(1, Math.round(rect.height * ratio))
  if (elements.overlay.width !== width || elements.overlay.height !== height) {
    elements.overlay.width = width
    elements.overlay.height = height
  }
}

const videoDisplayRect = () => {
  const width = elements.videoWrap.clientWidth
  const height = elements.videoWrap.clientHeight
  const videoAspect = (elements.video.videoWidth || 1) / (elements.video.videoHeight || 1)
  const hostAspect = width / Math.max(1, height)
  if (videoAspect > hostAspect) {
    const displayHeight = width / videoAspect
    return { x: 0, y: (height - displayHeight) / 2, width, height: displayHeight }
  }
  const displayWidth = height * videoAspect
  return { x: (width - displayWidth) / 2, y: 0, width: displayWidth, height }
}

const drawOverlay = (landmarks: Landmark[] = []) => {
  resizeOverlay()
  const context = elements.overlay.getContext('2d')!
  const ratio = elements.overlay.width / Math.max(1, elements.videoWrap.clientWidth)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, elements.videoWrap.clientWidth, elements.videoWrap.clientHeight)
  if (!elements.overlayToggle.checked || landmarks.length < KEYPOINT_COUNT) return
  const display = videoDisplayRect()
  const point = (index: number) => ({
    x: display.x + landmarks[index].x * display.width,
    y: display.y + landmarks[index].y * display.height,
    score: landmarks[index].visibility ?? 0,
  })
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.lineWidth = 3
  context.strokeStyle = 'rgba(255, 113, 86, 0.94)'
  context.shadowColor = 'rgba(0, 0, 0, 0.72)'
  context.shadowBlur = 5
  for (const [start, end] of POSE_CONNECTIONS) {
    const a = point(start)
    const b = point(end)
    if (Math.min(a.score, b.score) < 0.16) continue
    context.beginPath()
    context.moveTo(a.x, a.y)
    context.lineTo(b.x, b.y)
    context.stroke()
  }
  context.shadowBlur = 0
  landmarks.forEach((landmark, index) => {
    if ((landmark.visibility ?? 0) < 0.16 || index > 16) return
    const p = point(index)
    context.beginPath()
    context.arc(p.x, p.y, index === 0 ? 4 : 3.2, 0, Math.PI * 2)
    context.fillStyle = index === 0 ? '#fff4e9' : '#eff5f3'
    context.fill()
  })
}

const findPlaybackFrame = (time: number) => {
  if (!capture?.frames.length) return null
  const rawIndex = Math.min(capture.frames.length - 1, Math.max(0, Math.round(time * capture.capture.fps)))
  for (let radius = 0; radius < capture.frames.length; radius += 1) {
    const before = capture.frames[rawIndex - radius]
    if (before?.detected) return before
    const after = capture.frames[rawIndex + radius]
    if (after?.detected) return after
  }
  return null
}

const syncPlayback = () => {
  const duration = elements.video.duration || 0
  const progress = duration > 0 ? elements.video.currentTime / duration : 0
  elements.scrubber.value = String(Math.round(progress * 1000))
  elements.scrubber.style.setProperty('--progress', `${progress * 100}%`)
  elements.timecode.textContent = `${formatTime(elements.video.currentTime)} / ${formatTime(duration)}`
  const frame = findPlaybackFrame(elements.video.currentTime)
  if (frame) {
    skeleton.update(frame.worldLandmarks)
    drawOverlay(frame.landmarks)
  } else {
    drawOverlay()
  }
}

const animatePlayback = () => {
  syncPlayback()
  if (!elements.video.paused) playbackRaf = requestAnimationFrame(animatePlayback)
}

const stopPlayback = () => {
  elements.video.pause()
  elements.play.classList.remove('playing')
  elements.play.setAttribute('aria-label', '播放动作')
  cancelAnimationFrame(playbackRaf)
}

const resetResult = () => {
  capture = null
  stopPlayback()
  skeleton.clear()
  drawOverlay()
  elements.skeletonEmpty.style.display = 'flex'
  elements.metricFrames.textContent = '—'
  elements.metricCoverage.textContent = '—'
  elements.frameCount.textContent = '0 FRAMES'
  elements.timelineLabel.textContent = selectedFile ? '等待提取骨骼' : '等待上传视频'
  elements.scrubber.value = '0'
  elements.scrubber.style.setProperty('--progress', '0%')
}

const loadVideoFile = (file: File, demo: DemoVideo | null = null) => {
  if (!file.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)) {
    toast('请选择 MP4、MOV 或 WebM 视频')
    return
  }
  resetResult()
  selectedFile = file
  selectedDemo = demo
  renderDemoLibrary()
  if (videoUrl) URL.revokeObjectURL(videoUrl)
  videoUrl = URL.createObjectURL(file)
  elements.video.src = videoUrl
  elements.video.load()
  elements.dropZone.style.display = 'none'
  elements.video.style.display = 'block'
  elements.fileCard.classList.add('visible')
  elements.emptyFile.style.display = 'none'
  elements.fileIcon.textContent = demo ? 'DEMO' : file.name.split('.').pop()?.slice(0, 4).toUpperCase() ?? 'MOV'
  elements.fileName.textContent = demo?.title ?? file.name
  elements.fileMeta.textContent = `${formatBytes(file.size)} · 正在读取`
  elements.sourceCredit.style.display = demo ? 'inline-flex' : 'none'
  if (demo) {
    elements.sourceCredit.href = demo.sourceUrl
    elements.sourceCredit.textContent = `${demo.license} · 查看来源 ↗`
  } else {
    elements.sourceCredit.removeAttribute('href')
  }
  elements.sourceMeta.textContent = 'LOADING'
  elements.replace.disabled = false
  elements.video.onloadedmetadata = () => {
    const { duration, videoWidth, videoHeight } = elements.video
    elements.fileMeta.textContent = demo
      ? `${demo.region} · ${demo.type} · ${demo.year} · ${formatTime(duration)}`
      : `${formatBytes(file.size)} · ${formatTime(duration)} · ${videoWidth}×${videoHeight}`
    elements.sourceMeta.textContent = demo
      ? `${demo.year} · ${demo.region} · ${formatTime(duration)}`
      : `${videoWidth}×${videoHeight} · ${formatTime(duration)}`
    elements.timecode.textContent = `00:00.00 / ${formatTime(duration)}`
    elements.timelineLabel.textContent = '视频已就绪'
    setPhase('video-ready', session ? 'MoveNet Thunder 已就绪 · 本地 CPU' : '正在载入本地模型')
  }
  elements.video.onerror = () => {
    setPhase('error', '视频读取失败')
    toast('这个视频无法读取，请尝试 MP4 或 WebM')
  }
}

const loadDemoVideo = async (demo: DemoVideo) => {
  const request = ++demoLoadRequest
  loadingDemoId = demo.id
  renderDemoLibrary()
  toast(`正在载入：${demo.title}`)
  try {
    const response = await fetch(demo.src)
    if (!response.ok) throw new Error('样片载入失败')
    const blob = await response.blob()
    if (request !== demoLoadRequest) return
    loadVideoFile(new File([blob], demo.fileName, { type: 'video/mp4' }), demo)
    toast(`已选择：${demo.title}`)
  } catch (error) {
    console.error(error)
    toast('样片载入失败，请选择其他视频')
  } finally {
    if (request === demoLoadRequest) {
      loadingDemoId = null
      renderDemoLibrary()
    }
  }
}

const extractMotion = async () => {
  if (!session || !selectedFile || !Number.isFinite(elements.video.duration)) return
  stopPlayback()
  setPhase('processing', '本地 CPU 正在提取骨骼')
  elements.processing.classList.add('visible')
  elements.processingFill.style.width = '0%'
  elements.timelineLabel.textContent = '正在分析视频'
  elements.video.muted = true
  const fps = Number(elements.fps.value)
  const smoothingAlpha = Number(elements.smoothing.value)
  const duration = elements.video.duration
  const totalFrames = Math.max(1, Math.floor(duration * fps) + 1)
  const frames: MotionFrame[] = []
  let previous: Landmark[] = []
  let crop = initialCrop()
  try {
    for (let index = 0; index < totalFrames; index += 1) {
      const time = Math.min(duration - 0.001, index / fps)
      await seekVideo(time)
      let raw = await runInference(crop)
      let detected = isPoseDetected(raw)
      const usingTrackedCrop = crop.width < 0.98 || crop.height < 0.98
      if (!detected && usingTrackedCrop) {
        raw = await runInference(initialCrop())
        detected = isPoseDetected(raw)
      }
      const landmarks = detected ? smoothLandmarks(raw, previous, smoothingAlpha) : []
      const frame: MotionFrame = {
        time: Math.max(0, time),
        detected,
        landmarks,
        worldLandmarks: detected ? toBodySpace(landmarks) : [],
      }
      frames.push(frame)
      if (detected) {
        previous = landmarks
        crop = nextCrop(raw)
        skeleton.update(frame.worldLandmarks)
        drawOverlay(frame.landmarks)
        elements.skeletonEmpty.style.display = 'none'
      } else {
        crop = initialCrop()
      }
      updateProgress(index, totalFrames)
      if (index % 2 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    const detectedFrames = frames.filter((frame) => frame.detected).length
    const coverage = detectedFrames / frames.length
    capture = {
      version: 'motion-heritage-0.2',
      source: {
        fileName: selectedFile.name,
        duration,
        width: elements.video.videoWidth,
        height: elements.video.videoHeight,
        sample: selectedDemo ? {
          id: selectedDemo.id,
          title: selectedDemo.title,
          region: selectedDemo.region,
          type: selectedDemo.type,
          year: selectedDemo.year,
          author: selectedDemo.author,
          license: selectedDemo.license,
          sourceUrl: selectedDemo.sourceUrl,
        } : undefined,
      },
      capture: {
        engine: 'ONNX Runtime Web / WASM CPU',
        model: 'MoveNet SinglePose Thunder INT8',
        fps,
        frameCount: frames.length,
        detectedFrames,
        coverage,
        coordinateSystem: '2D image-normalized coordinates; body-space preview centered at hip',
        landmarkSchema: 'MoveNet / COCO 17 keypoints',
      },
      frames,
    }
    await seekVideo(0)
    syncPlayback()
    elements.metricFrames.textContent = frames.length.toLocaleString('zh-CN')
    elements.metricCoverage.textContent = `${Math.round(coverage * 100)}%`
    elements.frameCount.textContent = `${frames.length.toLocaleString('en-US')} FRAMES`
    elements.timelineLabel.textContent = detectedFrames > 0 ? '骨骼动作已生成' : '未识别到完整人物'
    elements.skeletonEmpty.style.display = detectedFrames > 0 ? 'none' : 'flex'
    setPhase(detectedFrames > 0 ? 'complete' : 'video-ready', detectedFrames > 0 ? 'MoveNet Thunder 已完成 · 本地 CPU' : '未识别到人物 · 可调整后重试')
    toast(detectedFrames > 0 ? `完成：获得 ${detectedFrames} 帧有效骨骼` : '没有识别到完整人物，请换一段素材')
  } catch (error) {
    console.error(error)
    setPhase('error', '提取失败')
    elements.timelineLabel.textContent = '提取失败'
    toast(error instanceof Error ? error.message : '动作提取失败')
  } finally {
    elements.processing.classList.remove('visible')
  }
}

const downloadCapture = () => {
  if (!capture || !selectedFile) return
  const blob = new Blob([JSON.stringify(capture)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${selectedFile.name.replace(/\.[^.]+$/, '')}.movenet.motion.json`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  toast('骨骼序列已下载')
}

const initPoseEngine = async () => {
  try {
    ort.env.wasm.wasmPaths = { wasm: wasmUrl }
    ort.env.wasm.numThreads = 1
    ort.env.wasm.proxy = false
    session = await ort.InferenceSession.create(MODEL_PATH, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
    })
    const warmup = new ort.Tensor('int32', new Int32Array(MODEL_SIZE * MODEL_SIZE * 3), [1, MODEL_SIZE, MODEL_SIZE, 3])
    await session.run({ input: warmup })
    setPhase(selectedFile ? 'video-ready' : 'ready', 'MoveNet Thunder 已就绪 · 本地 CPU')
  } catch (error) {
    console.error(error)
    setPhase('error', '本地模型载入失败')
    toast('本地模型载入失败，请刷新页面')
  }
}

for (const filter of [elements.regionFilter, elements.typeFilter, elements.yearFilter]) {
  filter.addEventListener('change', renderDemoLibrary)
}

elements.libraryGrid.addEventListener('click', (event) => {
  const card = (event.target as HTMLElement).closest<HTMLElement>('[data-demo-id]')
  const demo = DEMO_VIDEOS.find((item) => item.id === card?.dataset.demoId)
  if (demo && phase !== 'processing') void loadDemoVideo(demo)
})

elements.input.addEventListener('change', () => {
  const file = elements.input.files?.[0]
  if (file) loadVideoFile(file)
})

for (const eventName of ['dragenter', 'dragover']) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault()
    elements.dropZone.classList.add('dragging')
  })
}

for (const eventName of ['dragleave', 'drop']) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault()
    elements.dropZone.classList.remove('dragging')
  })
}

elements.dropZone.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0]
  if (file) loadVideoFile(file)
})

elements.fps.addEventListener('change', () => {
  elements.fpsValue.textContent = `${elements.fps.value} FPS`
  if (capture) {
    resetResult()
    setPhase('video-ready', 'MoveNet Thunder 已就绪 · 请重新提取')
  }
})

elements.smoothing.addEventListener('change', () => {
  elements.smoothingValue.textContent = elements.smoothing.selectedOptions[0].textContent?.split(' · ')[0] ?? '标准'
  if (capture) {
    resetResult()
    setPhase('video-ready', 'MoveNet Thunder 已就绪 · 请重新提取')
  }
})

elements.overlayToggle.addEventListener('change', syncPlayback)
elements.extract.addEventListener('click', () => void extractMotion())
elements.download.addEventListener('click', downloadCapture)

elements.replace.addEventListener('click', () => {
  stopPlayback()
  demoLoadRequest += 1
  loadingDemoId = null
  selectedFile = null
  selectedDemo = null
  renderDemoLibrary()
  if (videoUrl) URL.revokeObjectURL(videoUrl)
  videoUrl = null
  elements.video.removeAttribute('src')
  elements.video.load()
  elements.video.style.display = 'none'
  elements.dropZone.style.display = 'flex'
  elements.input.value = ''
  elements.fileCard.classList.remove('visible')
  elements.emptyFile.style.display = 'block'
  elements.sourceMeta.textContent = 'NO SOURCE'
  elements.timecode.textContent = '00:00.00 / 00:00.00'
  resetResult()
  setPhase(session ? 'ready' : 'loading-model', session ? 'MoveNet Thunder 已就绪 · 本地 CPU' : '正在载入本地模型')
})

elements.play.addEventListener('click', async () => {
  if (!capture) return
  if (elements.video.paused) {
    if (elements.video.currentTime >= elements.video.duration - 0.05) elements.video.currentTime = 0
    await elements.video.play()
    elements.play.classList.add('playing')
    elements.play.setAttribute('aria-label', '暂停动作')
    cancelAnimationFrame(playbackRaf)
    playbackRaf = requestAnimationFrame(animatePlayback)
  } else {
    stopPlayback()
  }
})

elements.video.addEventListener('ended', () => {
  stopPlayback()
  syncPlayback()
})

elements.video.addEventListener('pause', () => {
  if (phase === 'complete') syncPlayback()
})

elements.scrubber.addEventListener('input', () => {
  if (!capture) return
  stopPlayback()
  elements.video.currentTime = (Number(elements.scrubber.value) / 1000) * elements.video.duration
  syncPlayback()
})

window.addEventListener('resize', () => capture && syncPlayback())
window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(playbackRaf)
  if (videoUrl) URL.revokeObjectURL(videoUrl)
  session?.release()
  skeleton.destroy()
})

initDemoLibrary()
void initPoseEngine()

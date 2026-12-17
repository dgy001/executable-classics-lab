export type Landmark = {
  x: number
  y: number
  z: number
  visibility?: number
}

export type MotionFrame = {
  time: number
  detected: boolean
  landmarks: Landmark[]
  worldLandmarks: Landmark[]
}

export type MotionCapture = {
  version: 'motion-heritage-0.2'
  source: {
    fileName: string
    duration: number
    width: number
    height: number
    sample?: {
      id: string
      title: string
      region: string
      type: string
      year: number
      author: string
      license: string
      sourceUrl: string
    }
  }
  capture: {
    engine: string
    model: string
    fps: number
    frameCount: number
    detectedFrames: number
    coverage: number
    coordinateSystem: string
    landmarkSchema: string
  }
  frames: MotionFrame[]
}

export type AppPhase =
  | 'loading-model'
  | 'ready'
  | 'video-ready'
  | 'processing'
  | 'complete'
  | 'error'

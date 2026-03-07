import Konva from 'konva'

export interface FlyConfig {
  fromX: number
  fromY: number
  toWheelX: number
  toWheelY: number
  toTimelineX: number
  toTimelineY: number
  color: string
  layer: Konva.Layer
  duration?: number   // seconds, default 0.4
  onComplete?: () => void
}

// Returns a cancel function that stops in-flight tweens and removes the dots.
// Call it if a second flyToCategory is triggered before the first finishes.
export function flyToCategory(config: FlyConfig): () => void {
  const duration = config.duration ?? 0.4
  let cancelled = false

  function makeDot(x: number, y: number): Konva.Circle {
    const dot = new Konva.Circle({
      x, y, radius: 14,
      fill: config.color, opacity: 0.9,
    })
    config.layer.add(dot)
    return dot
  }

  const dotWheel = makeDot(config.fromX, config.fromY)
  const dotTimeline = makeDot(config.fromX, config.fromY)

  let completed = 0
  function checkDone() {
    if (cancelled) return
    completed++
    if (completed === 2) {
      dotWheel.destroy()
      dotTimeline.destroy()
      config.layer.batchDraw()
      config.onComplete?.()
    }
  }

  const t1 = new Konva.Tween({
    node: dotWheel,
    x: config.toWheelX,
    y: config.toWheelY,
    opacity: 0.6,
    radius: 8,
    duration,
    easing: Konva.Easings.EaseInOut,
    onFinish: checkDone,
  })

  const t2 = new Konva.Tween({
    node: dotTimeline,
    x: config.toTimelineX,
    y: config.toTimelineY,
    opacity: 0.6,
    radius: 6,
    duration,
    easing: Konva.Easings.EaseInOut,
    onFinish: checkDone,
  })

  t1.play()
  t2.play()
  config.layer.batchDraw()

  return () => {
    cancelled = true
    t1.stop()
    t2.stop()
    dotWheel.destroy()
    dotTimeline.destroy()
    config.layer.batchDraw()
  }
}

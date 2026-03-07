import Konva from 'konva'

export interface TimelineDot {
  kind: 'past' | 'future' | 'current'
  color?: string  // only for past dots
}

export interface TimelineConfig {
  stageWidth: number
  y: number           // vertical center of the strip
  dotRadius?: number
  onDotClick?: (index: number) => void
}

export interface Timeline {
  layer: Konva.Layer
  setDots(dots: TimelineDot[], currentIndex: number): void
  pan(deltaX: number): void
  highlightRange(start: number, end: number): void
}

export function createTimeline(config: TimelineConfig): Timeline {
  const layer = new Konva.Layer()
  const DOT_R = config.dotRadius ?? 7
  const GAP = 28
  const anchorX = config.stageWidth / 2  // where the current dot is always rendered

  let storedDots: TimelineDot[] = []
  let storedCurrentIndex = -1
  let panOffset = 0
  let dotGroups: Konva.Group[] = []

  // Screen X of dot i given current pan state
  function dotScreenX(i: number): number {
    return anchorX + (i - storedCurrentIndex) * GAP + panOffset
  }

  function redraw() {
    layer.destroyChildren()
    dotGroups = []

    storedDots.forEach((dot, i) => {
      const x = dotScreenX(i)
      const isCurrent = i === storedCurrentIndex

      // Connector line to next dot (fixed GAP apart regardless of pan)
      if (i < storedDots.length - 1) {
        layer.add(new Konva.Line({
          points: [x + DOT_R, config.y, x + GAP - DOT_R, config.y],
          stroke: '#333', strokeWidth: 1, listening: false,
        }))
      }

      const group = new Konva.Group({ x, y: config.y })
      const circle = new Konva.Circle({
        radius: DOT_R,
        fill: dot.kind === 'past' ? (dot.color ?? '#555') : '#1a1a1a',
        stroke: isCurrent ? '#ffffff' : '#555',
        strokeWidth: isCurrent ? 2 : 1,
      })

      group.add(circle)

      if (isCurrent) {
        group.add(new Konva.Text({
          text: '[', x: -(DOT_R + 8), y: -6, fontSize: 12, fill: '#fff', listening: false,
        }))
        group.add(new Konva.Text({
          text: ']', x: DOT_R + 2, y: -6, fontSize: 12, fill: '#fff', listening: false,
        }))
      }

      if (config.onDotClick) {
        group.on('click tap', () => config.onDotClick!(i))
      }

      dotGroups.push(group)
      layer.add(group)
    })

    layer.batchDraw()
  }

  function setDots(dots: TimelineDot[], currentIndex: number) {
    storedDots = dots
    storedCurrentIndex = currentIndex
    panOffset = 0  // snap current dot back to center on each advance
    redraw()
  }

  function pan(deltaX: number) {
    const n = storedDots.length
    if (n === 0) return
    // Clamp so the first dot never scrolls past center (right bound)
    // and the last dot never scrolls past center (left bound).
    const maxPan = storedCurrentIndex * GAP
    const minPan = (storedCurrentIndex - n + 1) * GAP
    panOffset = Math.max(minPan, Math.min(maxPan, panOffset + deltaX))
    redraw()
  }

  function highlightRange(start: number, end: number) {
    dotGroups.forEach((g, i) => {
      const circle = g.findOne('Circle') as Konva.Circle
      if (i === storedCurrentIndex) return
      if (i >= start && i <= end) {
        circle.strokeWidth(2.5)
        circle.stroke('#4a9eff')
      } else {
        circle.strokeWidth(1)
        circle.stroke('#555')
      }
    })
    layer.batchDraw()
  }

  return { layer, setDots, pan, highlightRange }
}

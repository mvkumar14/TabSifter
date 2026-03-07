import Konva from 'konva'
import type { CategoryEntity } from '../db/types'

// Compass position → angle in degrees (0 = right, CCW)
const SLOT_ANGLES: Record<string, number> = {
  'N': 270, 'NE': 315, 'E': 0,
  'SE': 45, 'S': 90, 'SW': 135,
  'W': 180, 'NW': 225,
}

export interface WheelConfig {
  cx: number
  cy: number
  wheelRadius: number  // R — category centers sit on this circumference
}

export interface CategoryCircle {
  group: Konva.Group
  categoryId: string
  slot: string
}

export function drawWheelRing(layer: Konva.Layer, config: WheelConfig): Konva.Circle {
  const ring = new Konva.Circle({
    x: config.cx,
    y: config.cy,
    radius: config.wheelRadius,
    stroke: '#2a2a2a',
    strokeWidth: 1,
    fill: 'transparent',
    listening: false,
  })
  layer.add(ring)
  layer.batchDraw()
  return ring
}

export function categoryPosition(
  slot: string,
  config: WheelConfig
): { x: number; y: number } {
  const deg = SLOT_ANGLES[slot]
  if (deg === undefined) throw new Error(`categoryPosition: unknown slot "${slot}"`)
  const rad = (deg * Math.PI) / 180
  return {
    x: config.cx + config.wheelRadius * Math.cos(rad),
    y: config.cy + config.wheelRadius * Math.sin(rad),
  }
}

export function addCategoryCircle(
  layer: Konva.Layer,
  category: CategoryEntity,
  slot: string,
  config: WheelConfig
): CategoryCircle {
  const pos = categoryPosition(slot, config)
  const r = config.wheelRadius / 8

  const group = new Konva.Group({ x: pos.x, y: pos.y })

  const circle = new Konva.Circle({
    radius: r,
    fill: category.color,
    opacity: 0.85,
  })

  const label = new Konva.Text({
    text: category.name,
    fontSize: 11,
    fill: '#ffffff',
    align: 'center',
    width: r * 3,
    x: -(r * 1.5),
    y: r + 4,
    listening: false,
  })

  group.add(circle, label)
  layer.add(group)

  // Entrance tween
  group.scale({ x: 0, y: 0 })
  new Konva.Tween({
    node: group,
    scaleX: 1,
    scaleY: 1,
    duration: 0.25,
    easing: Konva.Easings.BackEaseOut,
  }).play()

  layer.batchDraw()
  return { group, categoryId: category.id, slot }
}

export function pulseCategoryCircle(circle: CategoryCircle): void {
  const tween = new Konva.Tween({
    node: circle.group,
    scaleX: 1.3,
    scaleY: 1.3,
    duration: 0.12,
    easing: Konva.Easings.EaseOut,
    onFinish: () => {
      new Konva.Tween({
        node: circle.group,
        scaleX: 1,
        scaleY: 1,
        duration: 0.12,
        easing: Konva.Easings.EaseIn,
      }).play()
    },
  })
  tween.play()
}

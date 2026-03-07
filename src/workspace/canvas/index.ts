import Konva from 'konva'

export interface StageLayers {
  stage: Konva.Stage
  wheel: Konva.Layer
  chrome: Konva.Layer
}

export function initStage(
  containerId: string,
  onResize?: (w: number, h: number) => void
): StageLayers {
  const container = document.getElementById(containerId)!

  const stage = new Konva.Stage({
    container: containerId,
    width: container.clientWidth,
    height: container.clientHeight,
  })

  const wheel = new Konva.Layer()
  const chrome = new Konva.Layer()

  stage.add(wheel)
  stage.add(chrome)

  // Resize handler — caller can pass onResize to recalculate wheel layout
  window.addEventListener('resize', () => {
    stage.width(container.clientWidth)
    stage.height(container.clientHeight)
    stage.batchDraw()
    onResize?.(container.clientWidth, container.clientHeight)
  })

  return { stage, wheel, chrome }
}

export function stageCenter(stage: Konva.Stage): { x: number; y: number } {
  return { x: stage.width() / 2, y: stage.height() / 2 }
}

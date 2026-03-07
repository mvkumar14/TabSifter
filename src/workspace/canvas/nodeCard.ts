import Konva from 'konva'
import type { NodeEntity, URLEntity } from '../db/types'

export interface NodeCardConfig {
  cx: number
  cy: number
  width?: number
  height?: number
}

export interface NodeCard {
  group: Konva.Group
  updateContent(node: NodeEntity, url: URLEntity): void
  showOverlay(
    placeholder: string,
    onSubmit: (text: string) => void,
    onCancel?: () => void
  ): void
  hideOverlay(): void
}

export function createNodeCard(
  layer: Konva.Layer,
  config: NodeCardConfig
): NodeCard {
  const W = config.width ?? 280
  const H = config.height ?? 120
  const group = new Konva.Group({ x: config.cx - W / 2, y: config.cy - H / 2 })

  // Background rect
  const bg = new Konva.Rect({
    width: W, height: H,
    fill: '#1a1a1a', stroke: '#333', strokeWidth: 1,
    cornerRadius: 12, shadowColor: '#000',
    shadowBlur: 20, shadowOpacity: 0.6,
  })

  const domainText = new Konva.Text({
    x: 16, y: 16, width: W - 32,
    text: '', fontSize: 11, fill: '#888', fontFamily: 'monospace',
  })

  const titleText = new Konva.Text({
    x: 16, y: 36, width: W - 32,
    text: '', fontSize: 14, fill: '#ffffff',
    wrap: 'word', ellipsis: true, height: 56,
  })

  // Text overlay (hidden by default)
  const overlayBg = new Konva.Rect({
    width: W, height: H, fill: '#000000',
    opacity: 0.88, cornerRadius: 12, visible: false,
  })

  // We use a real DOM textarea for text input (Konva text editing is limited)
  let activeTextarea: HTMLTextAreaElement | null = null

  group.add(bg, domainText, titleText, overlayBg)
  layer.add(group)
  layer.batchDraw()

  return {
    group,

    updateContent(node: NodeEntity, url: URLEntity) {
      domainText.text(url.domain)
      titleText.text(node.title || url.href)
      layer.batchDraw()
    },

    showOverlay(placeholder: string, onSubmit: (text: string) => void, onCancel?: () => void) {
      overlayBg.visible(true)
      layer.batchDraw()

      // DOM textarea positioned over the card
      const stageContainer = layer.getStage().container()
      const absPos = group.getAbsolutePosition()
      const textarea = document.createElement('textarea')
      textarea.style.cssText = `
        position: absolute;
        top: ${absPos.y + 12}px; left: ${absPos.x + 12}px;
        width: ${W - 24}px; height: ${H - 24}px;
        background: transparent; border: none; outline: none;
        color: #ffffff; font-size: 14px; font-family: sans-serif;
        resize: none; z-index: 10;
      `
      textarea.placeholder = placeholder
      stageContainer.style.position = 'relative'
      stageContainer.appendChild(textarea)
      textarea.focus()
      activeTextarea = textarea

      textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          const text = textarea.value.trim()
          if (text) onSubmit(text)
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          onCancel?.()
        }
      })
    },

    hideOverlay() {
      overlayBg.visible(false)
      if (activeTextarea) {
        activeTextarea.remove()
        activeTextarea = null
      }
      layer.batchDraw()
    },
  }
}

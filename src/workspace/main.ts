import { initStage, stageCenter } from './canvas/index'
import { drawWheelRing, addCategoryCircle, pulseCategoryCircle,
         categoryPosition, WheelConfig, CategoryCircle } from './canvas/wheel'
import { createNodeCard } from './canvas/nodeCard'
import { createTimeline, TimelineDot } from './canvas/timeline'
import { flyToCategory } from './canvas/animations'
import { DevDashboard } from './canvas/devDashboard'
import { openDB } from './db/index'
import { saveURL, saveNode, saveSession, saveCategory,
         savePileAssignment, saveAnnotation, saveTask } from './db/writes'
import { createMachine } from './state/machine'
import { keyToAction, CATEGORY_SLOTS } from './state/keyboard'
import type { NodeEntity, URLEntity, CategoryEntity } from './db/types'

// ── Helpers ────────────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function normalizeUrl(href: string): { id: string; domain: string } {
  try {
    const url = new URL(href)
    const domain = url.hostname
    const id = btoa(href).replace(/[^a-z0-9]/gi, '').slice(0, 16)
    return { id, domain }
  } catch {
    return { id: uid(), domain: href }
  }
}

// ── Boot ──────────────────────────────────────────────────────────────────

async function boot() {
  const db = await openDB()
  const dashboard = new DevDashboard()
  dashboard.attach(db)
  dashboard.log('db opened')

  // Session
  const session = { id: uid(), startedAt: Date.now(), bakedAt: null }
  await saveSession(db, session)
  dashboard.log(`session_started ${session.id}`)

  // Load Firefox tabs
  const firefoxTabs = await browser.tabs.query({})
  dashboard.log(`tabs_loaded (${firefoxTabs.length})`)

  // Persist URLs + Nodes
  const nodes: Array<{ node: NodeEntity; url: URLEntity }> = []
  for (const tab of firefoxTabs) {
    const href = tab.url ?? 'about:blank'
    const { id: urlId, domain } = normalizeUrl(href)
    const url: URLEntity = { id: urlId, href, domain }
    const node: NodeEntity = {
      id: uid(), urlId, sessionId: session.id,
      windowId: tab.windowId ?? 0, tabId: tab.id ?? 0,
      title: tab.title ?? href, createdAt: Date.now(),
    }
    await saveURL(db, url)
    await saveNode(db, node)
    nodes.push({ node, url })
  }

  // ── Canvas setup ──────────────────────────────────────────────────────

  const { stage, wheel, chrome } = initStage('app', (w, h) => {
    // Recalculate layout on resize — future: redraw wheel positions
    dashboard.log(`resize ${w}x${h}`)
  })
  const { x: cx, y: cy } = stageCenter(stage)
  const R = Math.min(cx, cy) * 0.65
  const wheelConfig: WheelConfig = { cx, cy, wheelRadius: R }

  drawWheelRing(wheel, wheelConfig)
  const nodeCard = createNodeCard(wheel, { cx, cy })

  const timelineY = stage.height() - 60
  const timeline = createTimeline({
    stageWidth: stage.width(),
    y: timelineY,
    onDotClick: (index) => {
      if (machine.mode !== 'BASE') return
      navigateTo(index)
    },
  })
  stage.add(timeline.layer)

  // Pan the timeline with mouse wheel anywhere near the timeline strip
  stage.on('wheel', (e) => {
    const rect = stage.container().getBoundingClientRect()
    const stageY = e.evt.clientY - rect.top
    if (Math.abs(stageY - timelineY) < 60) {
      e.evt.preventDefault()
      const delta = e.evt.deltaX !== 0 ? e.evt.deltaX : e.evt.deltaY
      timeline.pan(-delta)
    }
  })

  // Shortcut bar
  const shortcutBar = document.createElement('div')
  shortcutBar.style.cssText = `
    position: fixed; bottom: 0; left: 0; right: 0; height: 36px;
    background: #111; border-top: 1px solid #222;
    display: flex; align-items: center; justify-content: center;
    gap: 24px; font-family: monospace; font-size: 12px; color: #666;
    z-index: 50;
  `
  document.body.appendChild(shortcutBar)

  function setShortcutBar(text: string) {
    shortcutBar.innerHTML = text
  }

  // Inline async text prompt — renders an input inside the shortcut bar,
  // returns the trimmed value on Enter or null on Escape/empty.
  function promptCategoryName(): Promise<string | null> {
    return new Promise((resolve) => {
      shortcutBar.innerHTML = `
        <span style="color:#888">Category name:</span>
        <input id="cat-input" type="text" autocomplete="off"
          style="background:#222;border:1px solid #444;color:#fff;
                 padding:2px 8px;font-family:monospace;font-size:12px;
                 outline:none;border-radius:3px;width:200px;margin:0 8px"
          placeholder="name..." />
        <span style="color:#444">[Enter: confirm] [Esc: cancel]</span>
      `
      const input = shortcutBar.querySelector('#cat-input') as HTMLInputElement
      input.focus()
      function handler(e: KeyboardEvent) {
        e.stopPropagation()
        if (e.key === 'Enter') {
          e.preventDefault()
          input.removeEventListener('keydown', handler)
          resolve(input.value.trim() || null)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          input.removeEventListener('keydown', handler)
          resolve(null)
        }
      }
      input.addEventListener('keydown', handler)
    })
  }

  // ── Sifter state ──────────────────────────────────────────────────────

  const machine = createMachine()
  const categoryCircles = new Map<string, CategoryCircle>()
  const slotToCategory = new Map<string, CategoryEntity>()  // slot key → category
  const undoStack: Array<() => void> = []

  let currentIndex = -1  // -1 so the first advanceToNext() starts at index 0
  let timelineDots: TimelineDot[] = nodes.map(() => ({ kind: 'future' as const }))
  let cancelFly: (() => void) | null = null

  // Builds the categorize-mode shortcut bar.
  // Assigned slots: colored with compass + name. Unassigned: dim with compass only.
  function buildCategorizeBar(): string {
    return Object.entries(CATEGORY_SLOTS)
      .map(([k, pos]) => {
        const cat = slotToCategory.get(k)
        return cat
          ? `<span style="color:${cat.color}">[${k.toLowerCase()}: ${pos} — ${cat.name}]</span>`
          : `<span style="color:#555">[${k.toLowerCase()}: ${pos}]</span>`
      })
      .join(' ')
  }

  function updateTimeline() {
    timeline.setDots(timelineDots, currentIndex)
  }

  function navigateTo(index: number) {
    if (index < 0 || index >= nodes.length) return
    // Reset old 'current' dot back to 'future' so advanceToNext won't skip it
    if (currentIndex >= 0 && timelineDots[currentIndex]?.kind === 'current') {
      timelineDots[currentIndex] = { kind: 'future' }
    }
    currentIndex = index
    updateTimeline()
    nodeCard.updateContent(nodes[index].node, nodes[index].url)
    const base = '[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]'
    setShortcutBar(`<span style="color:#4a9eff">→ ${index + 1}/${nodes.length}</span>  ${base}`)
  }

  // hint: optional colored confirmation shown before the BASE action hints
  function advanceToNext(hint?: string) {
    const next = nodes.findIndex((_, i) => i > currentIndex && timelineDots[i]?.kind === 'future')
    if (next === -1) {
      setShortcutBar('<span style="color:#4a9eff">Session complete — all tabs sifted</span>')
      return
    }
    currentIndex = next
    timelineDots[currentIndex] = { kind: 'current' }
    updateTimeline()
    const { node, url } = nodes[currentIndex]
    nodeCard.updateContent(node, url)
    const base = '[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]'
    setShortcutBar(hint ? `${hint}  ${base}` : base)
  }

  machine.onUndo(() => {
    const last = undoStack.pop()
    if (last) { last(); dashboard.log('undo') }
  })

  // ── Keyboard handler ──────────────────────────────────────────────────

  window.addEventListener('keydown', async (e) => {
    if (e.key === '`') { dashboard.toggle(); return }

    const action = keyToAction(e.key, machine.mode, { shift: e.shiftKey })
    if (!action) return
    e.preventDefault()

    // ── BASE actions ──────────────────────────────────────────────────

    if (action.type === 'navigateNext') {
      navigateTo(currentIndex + 1)
      return
    }

    if (action.type === 'navigatePrev') {
      navigateTo(currentIndex - 1)
      return
    }

    if (action.type === 'skip') {
      timelineDots[currentIndex] = { kind: 'past', color: '#333' }
      updateTimeline()
      advanceToNext()
      dashboard.log(`skip node ${nodes[currentIndex]?.node.id}`)
      return
    }

    if (action.type === 'undo') {
      machine.transition('undo')
      return
    }

    if (action.type === 'categorize') {
      machine.transition('categorize')
      setShortcutBar(buildCategorizeBar())
      return
    }

    if (action.type === 'annotate') {
      machine.transition('annotate')
      setShortcutBar('[Enter: save thought] [Esc: cancel]')
      const { node } = nodes[currentIndex]
      nodeCard.showOverlay(
        'Write a thought or note...',
        async (text) => {
          const ann = {
            id: uid(), nodeId: node.id, sessionId: session.id,
            type: 'thought' as const, content: text, createdAt: Date.now(),
          }
          await saveAnnotation(db, ann)
          dashboard.log(`annotation_created thought`)
          nodeCard.hideOverlay()
          machine.transition('confirm')
          setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
        },
        () => {
          nodeCard.hideOverlay()
          machine.transition('cancel')
          setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
        }
      )
      return
    }

    if (action.type === 'task') {
      machine.transition('task')
      setShortcutBar('[Enter: save task] [Esc: cancel]')
      const { node } = nodes[currentIndex]
      nodeCard.showOverlay(
        'Describe the task...',
        async (text) => {
          const task = {
            id: uid(), nodeId: node.id, sessionId: session.id,
            text, status: 'open' as const,
            estimatedMinutes: null, expiresAt: null,
            scheduledFor: null, createdAt: Date.now(),
          }
          await saveTask(db, task)
          dashboard.log(`task_created: ${text.slice(0, 30)}`)
          timelineDots[currentIndex] = { kind: 'past', color: '#f59e0b' }
          updateTimeline()
          nodeCard.hideOverlay()
          machine.transition('confirm')
          setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
        },
        () => {
          nodeCard.hideOverlay()
          machine.transition('cancel')
          setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
        }
      )
      return
    }

    // ── CATEGORIZE actions ────────────────────────────────────────────

    if (machine.mode === 'CATEGORIZE') {
      if (action.type === 'cancel') {
        machine.transition('cancel')
        setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
        return
      }

      if (action.type === 'selectSlot') {
        const slot = action.slot as string
        machine.transition({ type: 'selectSlot', slot })

        let category = slotToCategory.get(slot)
        const isNewCategory = !category

        if (!category) {
          const name = await promptCategoryName()
          if (!name) {
            machine.transition('cancel')
            setShortcutBar('[c: categorize] [n: note] [t: task] [z: undo] [tab: timeline] [space: skip]')
            return
          }
          const colors = ['#4a9eff','#a855f7','#10b981','#f59e0b','#ef4444','#ec4899','#14b8a6','#f97316']
          const color = colors[slotToCategory.size % colors.length]
          category = { id: uid(), name, color, createdAt: Date.now(), mergedIntoId: null }
          await saveCategory(db, category)
          slotToCategory.set(slot, category)
          const circle = addCategoryCircle(wheel, category, CATEGORY_SLOTS[slot], wheelConfig)
          categoryCircles.set(category.id, circle)
          dashboard.log(`category_created "${name}"`)
        }

        const catCircle = categoryCircles.get(category.id)!
        // Only pulse existing circles — new ones have their own entrance tween
        if (!isNewCategory) {
          pulseCategoryCircle(catCircle)
        }
        machine.transition('confirm')

        const { node } = nodes[currentIndex]
        const assignment = {
          id: uid(), nodeId: node.id, categoryId: category.id,
          sessionId: session.id, createdAt: Date.now(),
        }
        await savePileAssignment(db, assignment)

        const catPos = categoryPosition(CATEGORY_SLOTS[slot], wheelConfig)
        const prevIndex = currentIndex

        undoStack.push(() => {
          timelineDots[prevIndex] = { kind: 'future' }
          currentIndex = prevIndex
          updateTimeline()
          nodeCard.updateContent(nodes[prevIndex].node, nodes[prevIndex].url)
        })

        dashboard.log(`pile_assigned node→${category.name}`)
        const hint = `<span style="color:${category.color}">✓ ${category.name}</span>`
        advanceToNext(hint)
        // toTimelineX: after advanceToNext, prevIndex dot is (prevIndex - currentIndex) GAP
        // steps to the left of the new anchor (center). panOffset was reset to 0 by setDots.
        const toTimelineX = stage.width() / 2 + (prevIndex - currentIndex) * 28
        cancelFly?.()
        cancelFly = flyToCategory({
          fromX: cx, fromY: cy,
          toWheelX: catPos.x, toWheelY: catPos.y,
          toTimelineX, toTimelineY: timelineY,
          color: category.color, layer: wheel, duration: 0.4,
          onComplete: () => {
            cancelFly = null
            timelineDots[prevIndex] = { kind: 'past', color: category!.color }
            updateTimeline()
          },
        })
        return
      }
    }
  })

  // ── Start ─────────────────────────────────────────────────────────────
  advanceToNext()
}

boot().catch(console.error)

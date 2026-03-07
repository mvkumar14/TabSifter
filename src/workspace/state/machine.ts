export type SifterMode = 'BASE' | 'CATEGORIZE' | 'ANNOTATE' | 'TASK' | 'TIMELINE'

export type SifterAction =
  | 'categorize' | 'annotate' | 'task' | 'timeline' | 'undo'
  | 'confirm' | 'cancel' | 'skip'
  | { type: 'selectSlot'; slot: string }

type ActionObj = { type: string; [key: string]: unknown }

function normalize(action: SifterAction): ActionObj {
  if (typeof action === 'string') return { type: action }
  return action as ActionObj
}

export interface SifterMachine {
  mode: SifterMode
  pendingSlot: string | null
  transition(action: SifterAction): void
  onUndo(fn: () => void): void
}

export function createMachine(): SifterMachine {
  let mode: SifterMode = 'BASE'
  let pendingSlot: string | null = null
  let undoCallback: (() => void) | null = null

  const machine: SifterMachine = {
    get mode() { return mode },
    get pendingSlot() { return pendingSlot },

    transition(action: SifterAction) {
      const a = normalize(action)

      if (mode === 'BASE') {
        if (a.type === 'categorize') { mode = 'CATEGORIZE'; pendingSlot = null; return }
        if (a.type === 'annotate') { mode = 'ANNOTATE'; return }
        if (a.type === 'task') { mode = 'TASK'; return }
        if (a.type === 'timeline') { mode = 'TIMELINE'; return }
        if (a.type === 'undo') { undoCallback?.(); return }
        return
      }

      if (mode === 'CATEGORIZE') {
        if (a.type === 'selectSlot') { pendingSlot = a.slot as string; return }
        if (a.type === 'confirm') { mode = 'BASE'; pendingSlot = null; return }
        if (a.type === 'cancel') { mode = 'BASE'; pendingSlot = null; return }
        return
      }

      if (mode === 'ANNOTATE' || mode === 'TASK') {
        if (a.type === 'confirm' || a.type === 'cancel') { mode = 'BASE'; return }
        return
      }

      if (mode === 'TIMELINE') {
        if (a.type === 'confirm' || a.type === 'cancel') { mode = 'BASE'; return }
        return
      }
    },

    onUndo(fn: () => void) {
      undoCallback = fn
    },
  }

  return machine
}

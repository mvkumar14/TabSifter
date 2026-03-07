import type { SifterMode } from './machine'

// Maps keyboard key → compass position label
// Layout mirrors the 3x3 block around home row:
//   U  I  O   →  NW  N  NE
//   J [·] L   →   W [·]  E
//   M  ,  .   →  SW  S  SE
export const CATEGORY_SLOTS: Record<string, string> = {
  'U': 'NW', 'I': 'N',  'O': 'NE',
  'J': 'W',              'L': 'E',
  'M': 'SW', ',': 'S',  '.': 'SE',
}

export type ActionResult = { type: string; [key: string]: unknown } | null

// modifiers.shift is reserved for Post-v1 TIMELINE multi-select (shift+j/k)
export function keyToAction(
  key: string,
  mode: SifterMode,
  modifiers?: { shift?: boolean }
): ActionResult {
  if (mode === 'BASE') {
    if (key === 'c') return { type: 'categorize' }
    if (key === 'n') return { type: 'annotate' }
    if (key === 't') return { type: 'task' }
    if (key === 'z') return { type: 'undo' }
    if (key === 'Tab') return { type: 'timeline' }
    if (key === ' ') return { type: 'skip' }
    if (key === 'ArrowRight') return { type: 'navigateNext' }
    if (key === 'ArrowLeft') return { type: 'navigatePrev' }
    return null
  }

  if (mode === 'CATEGORIZE') {
    if (key === 'Escape') return { type: 'cancel' }
    if (key === 'Enter') return { type: 'confirm' }
    const upper = key.toUpperCase()
    if (CATEGORY_SLOTS[upper]) return { type: 'selectSlot', slot: upper }
    return null
  }

  if (mode === 'ANNOTATE' || mode === 'TASK') {
    if (key === 'Escape') return { type: 'cancel' }
    // Enter is handled by the text input itself — not intercepted here
    return null
  }

  if (mode === 'TIMELINE') {
    if (key === 'Escape') return { type: 'cancel' }
    if (key === 'Enter') return { type: 'confirm' }
    if (key === 'j' || key === 'ArrowRight') return { type: 'navigateNext' }
    if (key === 'k' || key === 'ArrowLeft') return { type: 'navigatePrev' }
    return null
  }

  return null
}

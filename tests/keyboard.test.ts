import { keyToAction, CATEGORY_SLOTS } from '../src/workspace/state/keyboard'

test('c maps to categorize', () => {
  expect(keyToAction('c', 'BASE')).toEqual({ type: 'categorize' })
})

test('n maps to annotate', () => {
  expect(keyToAction('n', 'BASE')).toEqual({ type: 'annotate' })
})

test('t maps to task', () => {
  expect(keyToAction('t', 'BASE')).toEqual({ type: 'task' })
})

test('z maps to undo', () => {
  expect(keyToAction('z', 'BASE')).toEqual({ type: 'undo' })
})

test('Tab maps to timeline', () => {
  expect(keyToAction('Tab', 'BASE')).toEqual({ type: 'timeline' })
})

test('space maps to skip in BASE', () => {
  expect(keyToAction(' ', 'BASE')).toEqual({ type: 'skip' })
})

test('Escape maps to cancel in CATEGORIZE', () => {
  expect(keyToAction('Escape', 'CATEGORIZE')).toEqual({ type: 'cancel' })
})

test('Enter maps to confirm in CATEGORIZE', () => {
  expect(keyToAction('Enter', 'CATEGORIZE')).toEqual({ type: 'confirm' })
})

test('slot key I maps to selectSlot in CATEGORIZE', () => {
  expect(keyToAction('i', 'CATEGORIZE')).toEqual({ type: 'selectSlot', slot: 'I' })
})

test('j maps to navigateNext in TIMELINE', () => {
  expect(keyToAction('j', 'TIMELINE')).toEqual({ type: 'navigateNext' })
})

test('k maps to navigatePrev in TIMELINE', () => {
  expect(keyToAction('k', 'TIMELINE')).toEqual({ type: 'navigatePrev' })
})

test('unknown key returns null', () => {
  expect(keyToAction('q', 'BASE')).toBeNull()
})

test('CATEGORY_SLOTS covers all 8 positions', () => {
  expect(Object.keys(CATEGORY_SLOTS)).toHaveLength(8)
})

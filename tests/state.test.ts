import { createMachine } from '../src/workspace/state/machine'

test('initial state is BASE', () => {
  const m = createMachine()
  expect(m.mode).toBe('BASE')
})

test('BASE → CATEGORIZE on "categorize" action', () => {
  const m = createMachine()
  m.transition('categorize')
  expect(m.mode).toBe('CATEGORIZE')
})

test('CATEGORIZE → BASE on "confirm" action', () => {
  const m = createMachine()
  m.transition('categorize')
  m.transition('confirm')
  expect(m.mode).toBe('BASE')
})

test('CATEGORIZE → BASE on "cancel" action', () => {
  const m = createMachine()
  m.transition('categorize')
  m.transition('cancel')
  expect(m.mode).toBe('BASE')
})

test('BASE → ANNOTATE on "annotate" action', () => {
  const m = createMachine()
  m.transition('annotate')
  expect(m.mode).toBe('ANNOTATE')
})

test('BASE → TASK on "task" action', () => {
  const m = createMachine()
  m.transition('task')
  expect(m.mode).toBe('TASK')
})

test('BASE → TIMELINE on "timeline" action', () => {
  const m = createMachine()
  m.transition('timeline')
  expect(m.mode).toBe('TIMELINE')
})

test('BASE: undo action fires undo callback', () => {
  const m = createMachine()
  const undoFn = jest.fn()
  m.onUndo(undoFn)
  m.transition('undo')
  expect(undoFn).toHaveBeenCalledTimes(1)
  expect(m.mode).toBe('BASE')
})

test('CATEGORIZE: selecting a key slot updates pendingSlot', () => {
  const m = createMachine()
  m.transition('categorize')
  m.transition({ type: 'selectSlot', slot: 'I' })
  expect(m.pendingSlot).toBe('I')
  expect(m.mode).toBe('CATEGORIZE')
})

test('ignores invalid transitions silently', () => {
  const m = createMachine()
  m.transition('confirm')  // no-op from BASE
  expect(m.mode).toBe('BASE')
})

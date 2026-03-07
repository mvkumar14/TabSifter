import type {
  AnnotationEntity, PileAssignmentEntity,
  TaskEntity, TabSetEntity, TimelineEntry
} from './types'

function getAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).getAll()
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

function getByIndex<T>(db: IDBDatabase, store: string, index: string, value: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).index(index).getAll(value)
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

export async function getAnnotationsForNode(
  db: IDBDatabase,
  nodeId: string,
  urlId: string,
  includeGroupAnnotations = true
): Promise<AnnotationEntity[]> {
  const allAnnotations = await getAll<AnnotationEntity>(db, 'annotations')
  const direct = allAnnotations.filter(a => a.nodeId === nodeId)

  if (!includeGroupAnnotations) return direct

  const allTabSets = await getAll<TabSetEntity>(db, 'tabSets')
  const groupIds = new Set(
    allTabSets.filter(ts => ts.urlIds.includes(urlId)).map(ts => ts.id)
  )
  const group = allAnnotations.filter(
    a => a.tabSetId != null && groupIds.has(a.tabSetId)
  )

  return [...direct, ...group]
}

export async function getSessionTimeline(
  db: IDBDatabase,
  sessionId: string
): Promise<TimelineEntry[]> {
  const [assignments, annotations, tasks] = await Promise.all([
    getByIndex<PileAssignmentEntity>(db, 'pileAssignments', 'by_sessionId', sessionId),
    getByIndex<AnnotationEntity>(db, 'annotations', 'by_sessionId', sessionId),
    getByIndex<TaskEntity>(db, 'tasks', 'by_sessionId', sessionId),
  ])

  const entries: TimelineEntry[] = [
    ...assignments.map(e => ({ kind: 'assignment' as const, entity: e })),
    ...annotations.map(e => ({ kind: 'annotation' as const, entity: e })),
    ...tasks.map(e => ({ kind: 'task' as const, entity: e })),
  ]

  return entries.sort((a, b) => a.entity.createdAt - b.entity.createdAt)
}

import type {
  URLEntity, NodeEntity, SessionEntity, CategoryEntity,
  PileAssignmentEntity, AnnotationEntity, TaskEntity,
  TabSetEntity, ChangelogEventEntity
} from './types'

function put<T>(db: IDBDatabase, store: string, entity: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const req = tx.objectStore(store).put(entity)
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export const saveURL = (db: IDBDatabase, e: URLEntity) => put(db, 'urls', e)
export const saveNode = (db: IDBDatabase, e: NodeEntity) => put(db, 'nodes', e)
export const saveSession = (db: IDBDatabase, e: SessionEntity) => put(db, 'sessions', e)
export const saveCategory = (db: IDBDatabase, e: CategoryEntity) => put(db, 'categories', e)
export const savePileAssignment = (db: IDBDatabase, e: PileAssignmentEntity) => put(db, 'pileAssignments', e)
export const saveAnnotation = (db: IDBDatabase, e: AnnotationEntity) => put(db, 'annotations', e)
export const saveTask = (db: IDBDatabase, e: TaskEntity) => put(db, 'tasks', e)
export const saveTabSet = (db: IDBDatabase, e: TabSetEntity) => put(db, 'tabSets', e)
export const saveChangelogEvent = (db: IDBDatabase, e: ChangelogEventEntity) => put(db, 'changelogEvents', e)

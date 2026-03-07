import 'fake-indexeddb/auto'
import { openDB, DB_STORES } from '../src/workspace/db/index'

test('openDB creates all required object stores', async () => {
  const db = await openDB()
  const storeNames = Array.from(db.objectStoreNames)
  for (const store of DB_STORES) {
    expect(storeNames).toContain(store)
  }
  db.close()
})

test('each store has keyPath set to id', async () => {
  const db = await openDB()
  const tx = db.transaction([...DB_STORES], 'readonly')
  for (const store of DB_STORES) {
    expect(tx.objectStore(store).keyPath).toBe('id')
  }
  db.close()
})

// ── Task 4: write operations ──────────────────────────────────────────────

import { saveURL, saveNode, saveSession, saveCategory,
         savePileAssignment, saveAnnotation, saveTask, saveTabSet } from '../src/workspace/db/writes'
import type { URLEntity, NodeEntity, SessionEntity } from '../src/workspace/db/types'

async function getById<T>(db: IDBDatabase, store: string, id: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly')
    const req = tx.objectStore(store).get(id)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

test('saveURL persists and retrieves a URL entity', async () => {
  const db = await openDB()
  const url: URLEntity = { id: 'url1', href: 'https://example.com', domain: 'example.com' }
  await saveURL(db, url)
  const result = await getById<URLEntity>(db, 'urls', 'url1')
  expect(result).toEqual(url)
  db.close()
})

test('saveSession creates a session with bakedAt null', async () => {
  const db = await openDB()
  const session: SessionEntity = { id: 'sess1', startedAt: Date.now(), bakedAt: null }
  await saveSession(db, session)
  const result = await getById<SessionEntity>(db, 'sessions', 'sess1')
  expect(result?.bakedAt).toBeNull()
  db.close()
})

// ── Task 5: query operations ──────────────────────────────────────────────

import { getAnnotationsForNode, getSessionTimeline } from '../src/workspace/db/queries'
import type { AnnotationEntity, TabSetEntity } from '../src/workspace/db/types'

test('getAnnotationsForNode returns direct and group annotations', async () => {
  const db = await openDB()

  const directAnnotation: AnnotationEntity = {
    id: 'ann1', nodeId: 'node-A', sessionId: 'sess1',
    type: 'thought', content: 'direct thought', createdAt: 1
  }
  await saveAnnotation(db, directAnnotation)

  const tabSet: TabSetEntity = {
    id: 'ts1', urlIds: ['url-A', 'url-B'],
    label: null, sessionId: 'sess1', createdAt: 2
  }
  await saveTabSet(db, tabSet)

  const groupAnnotation: AnnotationEntity = {
    id: 'ann2', tabSetId: 'ts1', sessionId: 'sess1',
    type: 'note', content: 'group note', createdAt: 3
  }
  await saveAnnotation(db, groupAnnotation)

  const results = await getAnnotationsForNode(db, 'node-A', 'url-A')
  expect(results).toHaveLength(2)
  expect(results.map(a => a.id)).toContain('ann1')
  expect(results.map(a => a.id)).toContain('ann2')
  db.close()
})

test('getAnnotationsForNode with includeGroupAnnotations=false returns only direct annotations', async () => {
  const db = await openDB()
  // Seed own data with distinct IDs
  await saveAnnotation(db, {
    id: 'ann-direct', nodeId: 'node-B', sessionId: 'sess3',
    type: 'thought', content: 'direct only', createdAt: 10
  })
  await saveTabSet(db, {
    id: 'ts2', urlIds: ['url-B'], label: null, sessionId: 'sess3', createdAt: 11
  })
  await saveAnnotation(db, {
    id: 'ann-group', tabSetId: 'ts2', sessionId: 'sess3',
    type: 'note', content: 'group note', createdAt: 12
  })
  const results = await getAnnotationsForNode(db, 'node-B', 'url-B', false)
  expect(results).toHaveLength(1)
  expect(results[0].id).toBe('ann-direct')
  db.close()
})

test('getSessionTimeline returns entries sorted by createdAt', async () => {
  const db = await openDB()
  await savePileAssignment(db, {
    id: 'pa1', nodeId: 'n1', categoryId: 'cat1',
    sessionId: 'sess2', createdAt: 100
  })
  await saveTask(db, {
    id: 'task1', nodeId: 'n1', sessionId: 'sess2',
    text: 'do thing', status: 'open',
    estimatedMinutes: null, expiresAt: null,
    scheduledFor: null, createdAt: 200
  })
  const timeline = await getSessionTimeline(db, 'sess2')
  expect(timeline).toHaveLength(2)
  expect(timeline[0].kind).toBe('assignment')
  expect(timeline[1].kind).toBe('task')
  db.close()
})

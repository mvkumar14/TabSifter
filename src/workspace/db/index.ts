export const DB_NAME = 'tab-sifter'
export const DB_VERSION = 2
export const DB_STORES = [
  'urls',
  'nodes',
  'sessions',
  'categories',
  'pileAssignments',
  'annotations',
  'tasks',
  'tabSets',
  'changelogEvents',
] as const

export type StoreName = typeof DB_STORES[number]

// Stores that get a by_sessionId index for efficient session-scoped queries
const SESSION_INDEXED_STORES = ['annotations', 'tasks', 'pileAssignments'] as const

export function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result
      const upgradeTx = (event.target as IDBOpenDBRequest).transaction!

      // Create any stores that don't exist yet (v1 schema)
      const created: Partial<Record<string, IDBObjectStore>> = {}
      for (const store of DB_STORES) {
        if (!db.objectStoreNames.contains(store)) {
          created[store] = db.createObjectStore(store, { keyPath: 'id' })
        }
      }

      // v2: add by_sessionId index to annotation/task/assignment stores.
      // For fresh creation use the just-created store object; for upgrades
      // from v1 use the store from the implicit upgrade transaction.
      for (const storeName of SESSION_INDEXED_STORES) {
        const store = created[storeName] ?? upgradeTx.objectStore(storeName)
        if (!store.indexNames.contains('by_sessionId')) {
          store.createIndex('by_sessionId', 'sessionId', { unique: false })
        }
      }
    }

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result)
    }

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error)
    }
  })
}

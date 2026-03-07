export interface URLEntity {
  id: string         // sha1-like hash of normalized href
  href: string
  domain: string
}

export interface NodeEntity {
  id: string
  urlId: string
  sessionId: string
  windowId: number
  tabId: number
  title: string
  createdAt: number
}

export interface SessionEntity {
  id: string
  startedAt: number
  bakedAt: number | null
}

export interface CategoryEntity {
  id: string
  name: string
  color: string
  createdAt: number
  mergedIntoId: string | null
}

export interface PileAssignmentEntity {
  id: string
  nodeId: string
  categoryId: string
  sessionId: string
  createdAt: number
}

export type AnnotationType = 'thought' | 'note'

export interface AnnotationEntity {
  id: string
  nodeId?: string      // mutually exclusive with tabSetId
  tabSetId?: string
  sessionId: string
  type: AnnotationType
  content: string
  createdAt: number
}

export interface TaskEntity {
  id: string
  nodeId: string
  sessionId: string
  text: string
  status: 'open' | 'done' | 'dropped'
  estimatedMinutes: number | null
  expiresAt: number | null
  scheduledFor: number | null
  createdAt: number
}

export interface TabSetEntity {
  id: string
  urlIds: string[]
  label: string | null
  sessionId: string
  createdAt: number
}

export interface ChangelogEventEntity {
  id: string
  type: 'category_merge'
  payload: { fromId: string; toId: string }
  createdAt: number
}

// Timeline entry — computed from joined DB tables, not stored
export type TimelineEntry =
  | { kind: 'assignment'; entity: PileAssignmentEntity }
  | { kind: 'annotation'; entity: AnnotationEntity }
  | { kind: 'task'; entity: TaskEntity }

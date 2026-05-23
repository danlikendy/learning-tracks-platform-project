export type Role = 'user' | 'expert' | 'moderator' | 'admin'

export interface User {
  id: string
  email: string
  name: string
  role: Role
  passwordHash?: string
  createdAt: string
  reputation: number
}

export interface SafeUser {
  id: string
  email: string
  name: string
  role: Role
  reputation: number
}

export interface Track {
  id: string
  slug: string
  title: string
  summary: string
  authorId: string
  createdAt: string
  updatedAt: string
  /** topic ids in recommended order */
  topicOrder: string[]
  tags: string[]
}

export interface Topic {
  id: string
  trackId: string
  slug: string
  title: string
  summary: string
  /** ids of topics that are prerequisites (edges: prerequisite -> this) */
  prerequisites: string[]
  /** estimated reading/learning time in minutes */
  estMinutes: number
  createdAt: string
  updatedAt: string
}

export interface TopicProgress {
  userId: string
  topicId: string
  status: 'not_started' | 'in_progress' | 'completed'
  updatedAt: string
}

export interface Note {
  id: string
  topicId: string
  /** current consolidated HTML rendered from the CRDT document for search/display */
  html: string
  /** binary Yjs snapshot encoded as base64 */
  ydoc: string
  version: number
  updatedAt: string
  updatedBy: string
}

export type QuestionStatus = 'pending' | 'approved' | 'rejected' | 'merged'

export interface Question {
  id: string
  topicId: string
  authorId: string
  title: string
  body: string
  tags: string[]
  status: QuestionStatus
  mergedIntoId?: string
  moderationNote?: string
  moderatedBy?: string
  moderatedAt?: string
  createdAt: string
  updatedAt: string
  score: number
  views: number
  acceptedAnswerId?: string
}

export type AnswerStatus = 'pending' | 'approved' | 'rejected'

export interface Answer {
  id: string
  questionId: string
  authorId: string
  body: string
  status: AnswerStatus
  expertVerified: boolean
  verifiedBy?: string
  verifiedAt?: string
  createdAt: string
  updatedAt: string
  score: number
}

export interface Vote {
  userId: string
  targetId: string
  targetType: 'question' | 'answer'
  value: 1 | -1
  createdAt: string
}

export interface ModerationLogEntry {
  id: string
  actorId: string
  targetType: 'question' | 'answer'
  targetId: string
  action: 'approve' | 'reject' | 'merge' | 'verify' | 'hide'
  note?: string
  createdAt: string
}

export interface DatabaseShape {
  users: User[]
  tracks: Track[]
  topics: Topic[]
  progress: TopicProgress[]
  notes: Note[]
  questions: Question[]
  answers: Answer[]
  votes: Vote[]
  moderationLog: ModerationLogEntry[]
}

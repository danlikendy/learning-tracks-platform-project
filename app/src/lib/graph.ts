import type { Topic, TopicProgress } from '@/types'

export interface TopicNodeState {
  topic: Topic
  locked: boolean
  ready: boolean
  completed: boolean
  missingPrereqs: string[]
}

/**
 * Computes DAG state relative to a user's completed topics.
 * Implements the definition ready(u) = {t in T : pred(t) subseteq T_u}
 * from the theoretical chapter.
 */
export function computeTopicStates(
  topics: Topic[],
  completedIds: Set<string>,
): Record<string, TopicNodeState> {
  // A missing catalog entry is not evidence that the prerequisite was completed.
  const result: Record<string, TopicNodeState> = Object.create(null)
  for (const t of topics) {
    const missing = t.prerequisites.filter((p) => !completedIds.has(p))
    const completed = completedIds.has(t.id)
    const ready = missing.length === 0 && !completed
    const locked = missing.length > 0 && !completed
    result[t.id] = { topic: t, locked, ready, completed, missingPrereqs: missing }
  }
  return result
}

export function completedIdsFor(userId: string, progress: TopicProgress[]): Set<string> {
  return new Set(progress.filter((p) => p.userId === userId && p.status === 'completed').map((p) => p.topicId))
}

/**
 * Detects cycles in a topic subgraph. Returns true if the graph is acyclic.
 */
export function isDag(topics: Topic[]): boolean {
  const ids = new Set(topics.map((t) => t.id))
  if (ids.size !== topics.length) return false
  const adj = new Map<string, string[]>()
  topics.forEach((t) => adj.set(t.id, t.prerequisites.filter((p) => ids.has(p))))
  const WHITE = 0
  const GRAY = 1
  const BLACK = 2
  const color = new Map<string, number>()
  topics.forEach((t) => color.set(t.id, WHITE))
  function dfs(n: string): boolean {
    color.set(n, GRAY)
    for (const m of adj.get(n) ?? []) {
      const c = color.get(m) ?? WHITE
      if (c === GRAY) return false
      if (c === WHITE && !dfs(m)) return false
    }
    color.set(n, BLACK)
    return true
  }
  for (const t of topics) {
    if (color.get(t.id) === WHITE && !dfs(t.id)) return false
  }
  return true
}

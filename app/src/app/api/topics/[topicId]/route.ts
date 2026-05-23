import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { loadDb } from '@/lib/db'
import { completedIdsFor, computeTopicStates } from '@/lib/graph'

export async function GET(req: NextRequest, { params }: { params: { topicId: string } }) {
  const db = loadDb()
  const topic = db.topics.find((t) => t.id === params.topicId)
  if (!topic) return NextResponse.json({ error: 'Тема не найдена' }, { status: 404 })
  const track = db.tracks.find((t) => t.id === topic.trackId)
  const user = getCurrentUserFromRequest(req)
  const completed = user ? completedIdsFor(user.id, db.progress) : new Set<string>()
  const topics = db.topics.filter((t) => t.trackId === topic.trackId)
  const state = computeTopicStates(topics, completed)[topic.id]
  const prereqTopics = topic.prerequisites
    .map((id) => topics.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => !!t)
    .map((t) => ({ id: t.id, title: t.title, completed: completed.has(t.id) }))

  const note = db.notes.find((n) => n.topicId === topic.id)
  const questions = db.questions
    .filter((q) => q.topicId === topic.id && q.status !== 'rejected' && q.status !== 'merged')
    .sort((a, b) => (b.score - a.score) || (b.createdAt < a.createdAt ? 1 : -1))
    .map((q) => ({
      ...q,
      author: db.users.find((u) => u.id === q.authorId)?.name ?? 'Anon',
      answersCount: db.answers.filter((a) => a.questionId === q.id && a.status === 'approved').length,
    }))

  const progress = user ? db.progress.find((p) => p.userId === user.id && p.topicId === topic.id) : null

  return NextResponse.json({
    track: track ? { id: track.id, title: track.title, slug: track.slug } : null,
    topic: { ...topic, ...state },
    prerequisites: prereqTopics,
    note: note ? { version: note.version, html: note.html, updatedAt: note.updatedAt } : null,
    questions,
    myProgress: progress?.status ?? 'not_started',
  })
}

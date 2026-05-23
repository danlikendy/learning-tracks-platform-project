import { NextRequest, NextResponse } from 'next/server'

import { loadDb, mutateDb } from '@/lib/db'

export async function GET(_req: NextRequest, { params }: { params: { questionId: string } }) {
  const db = loadDb()
  const q = db.questions.find((x) => x.id === params.questionId)
  if (!q) return NextResponse.json({ error: 'Вопрос не найден' }, { status: 404 })

  mutateDb((d) => {
    const target = d.questions.find((x) => x.id === params.questionId)
    if (target) target.views += 1
  })

  const fresh = loadDb()
  const updated = fresh.questions.find((x) => x.id === params.questionId)!

  const answers = fresh.answers
    .filter((a) => a.questionId === updated.id)
    .sort((a, b) => b.score - a.score || (a.createdAt < b.createdAt ? 1 : -1))
    .map((a) => ({
      ...a,
      author: fresh.users.find((u) => u.id === a.authorId)?.name ?? 'Anon',
      authorRole: fresh.users.find((u) => u.id === a.authorId)?.role ?? 'user',
    }))
  const topic = fresh.topics.find((t) => t.id === updated.topicId)
  const track = topic ? fresh.tracks.find((t) => t.id === topic.trackId) : null

  return NextResponse.json({
    question: {
      ...updated,
      author: fresh.users.find((u) => u.id === updated.authorId)?.name ?? 'Anon',
    },
    answers,
    topic: topic ? { id: topic.id, title: topic.title } : null,
    track: track ? { id: track.id, title: track.title } : null,
  })
}

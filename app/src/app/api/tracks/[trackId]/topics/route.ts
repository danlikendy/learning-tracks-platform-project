import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { mutateDb } from '@/lib/db'
import { isDag } from '@/lib/graph'
import { slugify, uid } from '@/lib/ids'
import type { Topic } from '@/types'

export async function POST(req: NextRequest, { params }: { params: { trackId: string } }) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { title, summary, prerequisites, estMinutes } = await req.json().catch(() => ({}))
  const titleClean = String(title ?? '').trim()
  if (!titleClean) return NextResponse.json({ error: 'Укажите название темы' }, { status: 400 })

  const result = mutateDb((db) => {
    const track = db.tracks.find((t) => t.id === params.trackId)
    if (!track) return { error: 'Трек не найден', status: 404 as const }
    const now = new Date().toISOString()
    const topic: Topic = {
      id: uid('tp'),
      trackId: track.id,
      slug: slugify(titleClean),
      title: titleClean,
      summary: String(summary ?? '').trim(),
      prerequisites: Array.isArray(prerequisites) ? prerequisites.map(String) : [],
      estMinutes: Number.isFinite(Number(estMinutes)) ? Number(estMinutes) : 15,
      createdAt: now,
      updatedAt: now,
    }
    const candidateTopics = [...db.topics.filter((t) => t.trackId === track.id), topic]
    if (!isDag(candidateTopics)) {
      return { error: 'Предусловия образуют цикл: граф должен быть ацикличным (DAG)', status: 400 as const }
    }
    db.topics.push(topic)
    track.topicOrder.push(topic.id)
    track.updatedAt = now
    return { topic }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ topic: result.topic })
}

import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { mutateDb } from '@/lib/db'
import type { TopicProgress } from '@/types'

export async function POST(req: NextRequest, { params }: { params: { topicId: string } }) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { status } = await req.json().catch(() => ({}))
  const allowed: TopicProgress['status'][] = ['not_started', 'in_progress', 'completed']
  if (!allowed.includes(status)) {
    return NextResponse.json({ error: 'Недопустимый статус' }, { status: 400 })
  }

  const result = mutateDb((db) => {
    const topic = db.topics.find((t) => t.id === params.topicId)
    if (!topic) return { error: 'Тема не найдена', status: 404 as const }
    const now = new Date().toISOString()
    const existing = db.progress.find((p) => p.userId === user.id && p.topicId === params.topicId)
    if (existing) {
      existing.status = status
      existing.updatedAt = now
    } else {
      db.progress.push({ userId: user.id, topicId: params.topicId, status, updatedAt: now })
    }
    return { ok: true }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}

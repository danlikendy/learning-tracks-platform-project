import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { mutateDb } from '@/lib/db'
import type { Vote } from '@/types'

export async function POST(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { targetId, targetType, value } = await req.json().catch(() => ({}))
  if (!['question', 'answer'].includes(targetType) || ![1, -1, 0].includes(value) || !targetId) {
    return NextResponse.json({ error: 'Некорректные параметры' }, { status: 400 })
  }

  const result = mutateDb((db) => {
    const target =
      targetType === 'question'
        ? db.questions.find((q) => q.id === targetId)
        : db.answers.find((a) => a.id === targetId)
    if (!target) return { error: 'Объект не найден', status: 404 as const }

    const now = new Date().toISOString()
    const idx = db.votes.findIndex(
      (v) => v.userId === user.id && v.targetId === targetId && v.targetType === targetType,
    )
    let delta = 0
    if (idx >= 0) {
      const old = db.votes[idx].value
      if (value === 0) {
        db.votes.splice(idx, 1)
        delta = -old
      } else {
        delta = (value as number) - old
        db.votes[idx].value = value as 1 | -1
        db.votes[idx].createdAt = now
      }
    } else if (value !== 0) {
      const vote: Vote = {
        userId: user.id,
        targetId,
        targetType,
        value: value as 1 | -1,
        createdAt: now,
      }
      db.votes.push(vote)
      delta = value as number
    }
    target.score += delta
    return { score: target.score }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ score: result.score })
}

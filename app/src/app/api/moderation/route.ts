import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest, requireRole } from '@/lib/auth'
import { loadDb, mutateDb } from '@/lib/db'
import { uid } from '@/lib/ids'

interface ModerationRequest {
  targetType: 'question' | 'answer'
  targetId: string
  action: 'approve' | 'reject' | 'merge' | 'verify' | 'hide'
  note?: string
  mergeIntoId?: string
}

export async function GET(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  if (!requireRole(user, ['moderator', 'admin', 'expert'])) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const db = loadDb()
  const pendingQuestions = db.questions
    .filter((q) => q.status === 'pending')
    .map((q) => ({
      ...q,
      author: db.users.find((u) => u.id === q.authorId)?.name ?? 'Anon',
      topicTitle: db.topics.find((t) => t.id === q.topicId)?.title ?? '',
    }))
  const pendingAnswers = db.answers
    .filter((a) => a.status === 'pending')
    .map((a) => ({
      ...a,
      author: db.users.find((u) => u.id === a.authorId)?.name ?? 'Anon',
      questionTitle: db.questions.find((q) => q.id === a.questionId)?.title ?? '',
    }))
  const log = db.moderationLog
    .slice(-50)
    .reverse()
    .map((e) => ({
      ...e,
      actor: db.users.find((u) => u.id === e.actorId)?.name ?? 'Система',
    }))
  return NextResponse.json({ pendingQuestions, pendingAnswers, log })
}

export async function POST(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  if (!requireRole(user, ['moderator', 'admin', 'expert'])) {
    return NextResponse.json({ error: 'Недостаточно прав' }, { status: 403 })
  }
  const me = user!
  const data = (await req.json().catch(() => ({}))) as ModerationRequest
  if (!data?.targetType || !data?.targetId || !data?.action) {
    return NextResponse.json({ error: 'Некорректные параметры' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const result = mutateDb((db) => {
    const target =
      data.targetType === 'question'
        ? db.questions.find((q) => q.id === data.targetId)
        : db.answers.find((a) => a.id === data.targetId)
    if (!target) return { error: 'Объект не найден', status: 404 as const }

    if (data.targetType === 'question') {
      const q = target as (typeof db.questions)[number]
      switch (data.action) {
        case 'approve':
          q.status = 'approved'
          break
        case 'reject':
          q.status = 'rejected'
          break
        case 'hide':
          q.status = 'rejected'
          break
        case 'merge': {
          if (!data.mergeIntoId) return { error: 'Укажите целевой вопрос для объединения', status: 400 as const }
          q.status = 'merged'
          q.mergedIntoId = data.mergeIntoId
          break
        }
        default:
          return { error: 'Недопустимое действие для вопроса', status: 400 as const }
      }
      q.moderationNote = data.note
      q.moderatedBy = me.id
      q.moderatedAt = now
      q.updatedAt = now
    } else {
      const a = target as (typeof db.answers)[number]
      switch (data.action) {
        case 'approve':
          a.status = 'approved'
          break
        case 'reject':
        case 'hide':
          a.status = 'rejected'
          break
        case 'verify':
          if (!requireRole(me, ['expert', 'moderator', 'admin'])) {
            return { error: 'Только эксперт или модератор может верифицировать ответ', status: 403 as const }
          }
          a.expertVerified = true
          a.verifiedBy = me.id
          a.verifiedAt = now
          if (a.status === 'pending') a.status = 'approved'
          break
        default:
          return { error: 'Недопустимое действие для ответа', status: 400 as const }
      }
      a.updatedAt = now
    }

    db.moderationLog.push({
      id: uid('ml'),
      actorId: me.id,
      targetType: data.targetType,
      targetId: data.targetId,
      action: data.action,
      note: data.note,
      createdAt: now,
    })
    return { ok: true }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}

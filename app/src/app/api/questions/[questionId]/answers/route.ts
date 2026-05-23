import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { mutateDb } from '@/lib/db'
import { uid } from '@/lib/ids'
import type { Answer } from '@/types'

export async function POST(req: NextRequest, { params }: { params: { questionId: string } }) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { body } = await req.json().catch(() => ({}))
  const bodyClean = String(body ?? '').trim()
  if (!bodyClean) return NextResponse.json({ error: 'Введите ответ' }, { status: 400 })

  const now = new Date().toISOString()
  const result = mutateDb((db) => {
    const q = db.questions.find((x) => x.id === params.questionId)
    if (!q) return { error: 'Вопрос не найден', status: 404 as const }
    const answer: Answer = {
      id: uid('a'),
      questionId: q.id,
      authorId: user.id,
      body: bodyClean,
      status: user.role === 'user' ? 'pending' : 'approved',
      expertVerified: false,
      createdAt: now,
      updatedAt: now,
      score: 0,
    }
    db.answers.push(answer)
    return { answer }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ answer: result.answer })
}

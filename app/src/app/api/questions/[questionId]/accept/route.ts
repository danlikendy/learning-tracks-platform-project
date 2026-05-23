import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { mutateDb } from '@/lib/db'

export async function POST(req: NextRequest, { params }: { params: { questionId: string } }) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { answerId } = await req.json().catch(() => ({}))
  if (!answerId) return NextResponse.json({ error: 'Не указан ответ' }, { status: 400 })

  const result = mutateDb((db) => {
    const q = db.questions.find((x) => x.id === params.questionId)
    if (!q) return { error: 'Вопрос не найден', status: 404 as const }
    if (q.authorId !== user.id && user.role !== 'moderator' && user.role !== 'admin' && user.role !== 'expert') {
      return { error: 'Только автор вопроса или эксперт может принимать ответ', status: 403 as const }
    }
    const ans = db.answers.find((a) => a.id === answerId && a.questionId === q.id)
    if (!ans) return { error: 'Ответ не найден', status: 404 as const }
    q.acceptedAnswerId = ans.id
    q.updatedAt = new Date().toISOString()
    return { ok: true }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}

import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { loadDb, mutateDb } from '@/lib/db'
import { uid } from '@/lib/ids'
import { suggestDuplicates } from '@/lib/search'
import type { Question } from '@/types'

export async function POST(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { topicId, title, body, tags } = await req.json().catch(() => ({}))
  const titleClean = String(title ?? '').trim()
  const bodyClean = String(body ?? '').trim()
  if (!topicId || !titleClean || !bodyClean) {
    return NextResponse.json({ error: 'Заполните тему, заголовок и текст' }, { status: 400 })
  }

  const now = new Date().toISOString()
  const result = mutateDb((db) => {
    const topic = db.topics.find((t) => t.id === topicId)
    if (!topic) return { error: 'Тема не найдена', status: 404 as const }
    const q: Question = {
      id: uid('q'),
      topicId,
      authorId: user.id,
      title: titleClean,
      body: bodyClean,
      tags: Array.isArray(tags) ? tags.map(String).slice(0, 6) : [],
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      score: 0,
      views: 0,
    }
    db.questions.push(q)
    return { q }
  })

  if ('error' in result) return NextResponse.json({ error: result.error }, { status: result.status })
  const duplicates = suggestDuplicates(loadDb(), result.q)
  return NextResponse.json({ question: result.q, duplicateCandidates: duplicates })
}

export async function GET(req: NextRequest) {
  const db = loadDb()
  const url = new URL(req.url)
  const status = url.searchParams.get('status') ?? undefined
  const topicId = url.searchParams.get('topicId') ?? undefined
  const questions = db.questions
    .filter((q) => (status ? q.status === status : true) && (topicId ? q.topicId === topicId : true))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map((q) => ({
      ...q,
      author: db.users.find((u) => u.id === q.authorId)?.name ?? 'Anon',
      topicTitle: db.topics.find((t) => t.id === q.topicId)?.title ?? '',
      answersCount: db.answers.filter((a) => a.questionId === q.id).length,
    }))
  return NextResponse.json({ questions })
}

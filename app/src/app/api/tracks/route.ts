import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { loadDb, mutateDb } from '@/lib/db'
import { slugify, uid } from '@/lib/ids'
import type { Track } from '@/types'

export async function GET() {
  const db = loadDb()
  const enriched = db.tracks.map((t) => ({
    ...t,
    topicCount: db.topics.filter((x) => x.trackId === t.id).length,
    author: db.users.find((u) => u.id === t.authorId)?.name ?? 'Unknown',
  }))
  return NextResponse.json({ tracks: enriched })
}

export async function POST(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { title, summary, tags } = await req.json().catch(() => ({}))
  const titleClean = String(title ?? '').trim()
  if (!titleClean) return NextResponse.json({ error: 'Укажите название' }, { status: 400 })

  const now = new Date().toISOString()
  const track: Track = mutateDb((db) => {
    const t: Track = {
      id: uid('tr'),
      slug: slugify(titleClean),
      title: titleClean,
      summary: String(summary ?? '').trim(),
      authorId: user.id,
      createdAt: now,
      updatedAt: now,
      topicOrder: [],
      tags: Array.isArray(tags) ? tags.map(String).slice(0, 10) : [],
    }
    db.tracks.push(t)
    return t
  })

  return NextResponse.json({ track })
}

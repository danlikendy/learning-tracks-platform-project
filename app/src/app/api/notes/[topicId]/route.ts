import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { loadDb, mutateDb } from '@/lib/db'
import { uid } from '@/lib/ids'
import type { Note } from '@/types'

export async function GET(_req: NextRequest, { params }: { params: { topicId: string } }) {
  const db = loadDb()
  const note = db.notes.find((n) => n.topicId === params.topicId)
  if (!note) return NextResponse.json({ note: null })
  return NextResponse.json({ note })
}

export async function PUT(req: NextRequest, { params }: { params: { topicId: string } }) {
  const user = getCurrentUserFromRequest(req)
  if (!user) return NextResponse.json({ error: 'Требуется авторизация' }, { status: 401 })

  const { ydoc, html } = await req.json().catch(() => ({}))
  if (typeof ydoc !== 'string' || typeof html !== 'string') {
    return NextResponse.json({ error: 'Некорректные данные' }, { status: 400 })
  }

  const note: Note = mutateDb((db) => {
    const now = new Date().toISOString()
    let n = db.notes.find((x) => x.topicId === params.topicId)
    if (!n) {
      n = {
        id: uid('nt'),
        topicId: params.topicId,
        html,
        ydoc,
        version: 1,
        updatedAt: now,
        updatedBy: user.id,
      }
      db.notes.push(n)
    } else {
      n.html = html
      n.ydoc = ydoc
      n.version += 1
      n.updatedAt = now
      n.updatedBy = user.id
    }
    return n
  })

  return NextResponse.json({ note: { version: note.version, updatedAt: note.updatedAt } })
}

import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'
import { loadDb } from '@/lib/db'
import { completedIdsFor, computeTopicStates } from '@/lib/graph'

export async function GET(req: NextRequest, { params }: { params: { trackId: string } }) {
  const db = loadDb()
  const track = db.tracks.find((t) => t.id === params.trackId)
  if (!track) return NextResponse.json({ error: 'Трек не найден' }, { status: 404 })
  const topics = db.topics.filter((t) => t.trackId === track.id)
  const user = getCurrentUserFromRequest(req)
  const completed = user ? completedIdsFor(user.id, db.progress) : new Set<string>()
  const states = computeTopicStates(topics, completed)

  const topicsOut = topics.map((t) => {
    const st = states[t.id]
    return {
      ...t,
      locked: st.locked,
      ready: st.ready,
      completed: st.completed,
      missingPrereqs: st.missingPrereqs,
    }
  })
  return NextResponse.json({
    track: { ...track, author: db.users.find((u) => u.id === track.authorId)?.name ?? 'Unknown' },
    topics: topicsOut,
  })
}

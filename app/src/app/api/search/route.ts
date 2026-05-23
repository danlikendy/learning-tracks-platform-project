import { NextRequest, NextResponse } from 'next/server'

import { loadDb } from '@/lib/db'
import { search } from '@/lib/search'

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const q = url.searchParams.get('q') ?? ''
  const trackId = url.searchParams.get('trackId') ?? undefined
  const kindRaw = url.searchParams.get('kind')
  const kind = kindRaw === 'topic' || kindRaw === 'question' ? kindRaw : undefined
  const hits = search(loadDb(), q, { trackId, kind })
  return NextResponse.json({ hits })
}

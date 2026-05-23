import { NextRequest, NextResponse } from 'next/server'

import { getCurrentUserFromRequest } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const user = getCurrentUserFromRequest(req)
  return NextResponse.json({ user })
}

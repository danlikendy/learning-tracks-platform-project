import { NextRequest, NextResponse } from 'next/server'

import { AUTH_COOKIE, comparePassword, signToken, toSafe } from '@/lib/auth'
import { loadDb } from '@/lib/db'

export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({ email: '', password: '' }))
  if (!email || !password) {
    return NextResponse.json({ error: 'Укажите email и пароль' }, { status: 400 })
  }
  const db = loadDb()
  const user = db.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase())
  if (!user || !user.passwordHash || !(await comparePassword(String(password), user.passwordHash))) {
    return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 })
  }
  const token = signToken(user)
  const res = NextResponse.json({ user: toSafe(user) })
  res.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return res
}

import { NextRequest, NextResponse } from 'next/server'

import { AUTH_COOKIE, hashPassword, signToken, toSafe } from '@/lib/auth'
import { mutateDb } from '@/lib/db'
import { uid } from '@/lib/ids'
import type { User } from '@/types'

export async function POST(req: NextRequest) {
  const { email, password, name } = await req.json().catch(() => ({}))
  const emailClean = String(email ?? '').trim().toLowerCase()
  const nameClean = String(name ?? '').trim()
  const passwordClean = String(password ?? '')

  if (!emailClean || !passwordClean || !nameClean) {
    return NextResponse.json({ error: 'Заполните все поля' }, { status: 400 })
  }
  if (passwordClean.length < 6) {
    return NextResponse.json({ error: 'Пароль должен содержать минимум 6 символов' }, { status: 400 })
  }

  const hash = await hashPassword(passwordClean)
  const existing = mutateDb((db) => db.users.find((u) => u.email.toLowerCase() === emailClean))
  if (existing) {
    return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 })
  }

  const user: User = mutateDb((db) => {
    const u: User = {
      id: uid('u'),
      email: emailClean,
      name: nameClean,
      role: 'user',
      passwordHash: hash,
      createdAt: new Date().toISOString(),
      reputation: 0,
    }
    db.users.push(u)
    return u
  })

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

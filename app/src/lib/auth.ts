import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { cookies } from 'next/headers'
import { NextRequest } from 'next/server'

import { loadDb } from '@/lib/db'
import type { Role, SafeUser, User } from '@/types'

const SECRET = process.env.AUTH_SECRET || 'tracks-dev-secret-change-me'
export const AUTH_COOKIE = 'tracks_auth'

export interface AuthPayload {
  sub: string
  email: string
  role: Role
}

export function signToken(user: User): string {
  const payload: AuthPayload = { sub: user.id, email: user.email, role: user.role }
  return jwt.sign(payload, SECRET, { expiresIn: '30d' })
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, SECRET) as AuthPayload
  } catch {
    return null
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function toSafe(user: User): SafeUser {
  const { passwordHash: _unused, ...rest } = user
  return rest
}

export function getCurrentUserFromCookie(): SafeUser | null {
  const token = cookies().get(AUTH_COOKIE)?.value
  if (!token) return null
  const payload = verifyToken(token)
  if (!payload) return null
  const db = loadDb()
  const u = db.users.find((x) => x.id === payload.sub)
  return u ? toSafe(u) : null
}

export function getCurrentUserFromRequest(req: NextRequest): SafeUser | null {
  const token = req.cookies.get(AUTH_COOKIE)?.value
  if (!token) return null
  const payload = verifyToken(token)
  if (!payload) return null
  const db = loadDb()
  const u = db.users.find((x) => x.id === payload.sub)
  return u ? toSafe(u) : null
}

export function requireRole(user: SafeUser | null, roles: Role[]): boolean {
  if (!user) return false
  return roles.includes(user.role)
}

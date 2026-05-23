'use client'

import { BookOpen, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'

import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import type { SafeUser } from '@/types'

export default function LoginPage() {
  const router = useRouter()
  const setUser = useAuthStore((s) => s.setUser)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { user } = await api<{ user: SafeUser }>('/api/auth/login', {
        method: 'POST',
        json: { email, password },
      })
      setUser(user)
      router.push('/tracks')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gray-900 text-white flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="leading-tight">
            <div className="text-lg font-semibold text-gray-900">Tracks</div>
            <div className="text-xs text-gray-500">платформа учебных треков</div>
          </div>
        </div>
        <div className="card-flat">
          <h1 className="text-xl font-semibold text-gray-900 mb-1">Вход</h1>
          <p className="text-sm text-gray-500 mb-5">Продолжайте прохождение трека с того места, где остановились.</p>
          <form onSubmit={onSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="student@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Пароль</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
              />
            </div>
            {error && (
              <div className="text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-md px-3 py-2">
                {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Войти
            </button>
          </form>
          <div className="text-center text-sm text-gray-600 mt-4">
            Нет аккаунта?{' '}
            <Link className="text-gray-900 underline" href="/register">
              Зарегистрироваться
            </Link>
          </div>
        </div>
        <div className="mt-5 text-xs text-gray-500 text-center space-y-1">
          <div>Демо-доступы для пилотного тестирования:</div>
          <div className="font-mono">student@demo.test · 123456</div>
          <div className="font-mono">expert@demo.test · 123456</div>
          <div className="font-mono">mod@demo.test · 123456</div>
        </div>
      </div>
    </div>
  )
}

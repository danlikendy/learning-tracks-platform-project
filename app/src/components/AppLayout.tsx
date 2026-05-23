'use client'

import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  GraduationCap,
  LogOut,
  MessageSquareText,
  Search,
  Shield,
  User as UserIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/store/authStore'
import type { SafeUser } from '@/types'

const navItems = [
  { href: '/tracks', label: 'Мои треки', icon: GraduationCap },
  { href: '/qa', label: 'Вопросы и ответы', icon: MessageSquareText },
  { href: '/search', label: 'Поиск', icon: Search },
]

const modNav = [{ href: '/moderation', label: 'Модерация', icon: Shield }]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, setUser } = useAuthStore()

  const { data } = useQuery({
    queryKey: ['me'],
    queryFn: () => api<{ user: SafeUser | null }>('/api/auth/me'),
    staleTime: 60_000,
  })

  useEffect(() => {
    if (data) setUser(data.user)
  }, [data, setUser])

  const showMod = user && ['moderator', 'admin', 'expert'].includes(user.role)

  async function handleLogout() {
    await api('/api/auth/logout', { method: 'POST' })
    setUser(null)
    router.push('/login')
  }

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="hidden md:flex w-60 shrink-0 border-r border-gray-200 bg-white flex-col">
        <div className="px-5 h-[64px] flex items-center gap-2 border-b border-gray-200">
          <div className="w-8 h-8 rounded-lg bg-gray-900 text-white flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-gray-900">Tracks</div>
            <div className="text-[11px] text-gray-500">учебные треки</div>
          </div>
        </div>
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
                  active
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900',
                )}
              >
                <item.icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            )
          })}
          {showMod && (
            <>
              <div className="mt-4 px-3 py-1 section-title">Для команды</div>
              {modNav.map((item) => {
                const active = pathname === item.href || pathname?.startsWith(item.href + '/')
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
                      active
                        ? 'bg-gray-900 text-white'
                        : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900',
                    )}
                  >
                    <item.icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </>
          )}
        </nav>
        <div className="border-t border-gray-200 p-3">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center text-xs font-semibold">
                {user.name?.[0]?.toUpperCase() ?? '?'}
              </div>
              <div className="flex-1 min-w-0 leading-tight">
                <div className="text-sm font-medium text-gray-900 truncate">{user.name}</div>
                <div className="text-[11px] text-gray-500 truncate">{roleLabel(user.role)}</div>
              </div>
              <button
                onClick={handleLogout}
                className="btn-ghost !p-2"
                title="Выйти"
                aria-label="Выйти"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-primary w-full justify-center">
              <UserIcon className="w-4 h-4" />
              Войти
            </Link>
          )}
        </div>
      </aside>
      <main className="flex-1 min-w-0 flex flex-col">
        <MobileTopbar user={user} onLogout={handleLogout} />
        <div className="flex-1 min-w-0 px-4 md:px-8 py-6 md:py-8 animate-fade-in">
          {children}
        </div>
      </main>
    </div>
  )
}

function MobileTopbar({ user, onLogout }: { user: SafeUser | null; onLogout: () => void }) {
  return (
    <div className="md:hidden h-14 border-b border-gray-200 bg-white px-4 flex items-center justify-between sticky top-0 z-40">
      <Link href="/tracks" className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-md bg-gray-900 text-white flex items-center justify-center">
          <BookOpen className="w-4 h-4" />
        </div>
        <span className="font-semibold text-gray-900 text-sm">Tracks</span>
      </Link>
      {user ? (
        <button onClick={onLogout} className="btn-ghost !p-2" aria-label="Выйти">
          <LogOut className="w-4 h-4" />
        </button>
      ) : (
        <Link href="/login" className="btn-primary !py-1.5 !px-3">
          Войти
        </Link>
      )}
    </div>
  )
}

function roleLabel(role: SafeUser['role']): string {
  switch (role) {
    case 'admin':
      return 'Администратор'
    case 'moderator':
      return 'Модератор'
    case 'expert':
      return 'Эксперт'
    default:
      return 'Пользователь'
  }
}

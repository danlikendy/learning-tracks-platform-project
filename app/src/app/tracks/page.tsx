'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, Clock, GitBranch, Plus, Users } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { Modal } from '@/components/Modal'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

interface TrackRow {
  id: string
  title: string
  summary: string
  slug: string
  topicCount: number
  tags: string[]
  author: string
  updatedAt: string
}

export default function TracksPage() {
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const { data, isLoading } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => api<{ tracks: TrackRow[] }>('/api/tracks'),
  })
  const [isOpen, setIsOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const mut = useMutation({
    mutationFn: () =>
      api<{ track: { id: string } }>('/api/tracks', {
        method: 'POST',
        json: { title, summary },
      }),
    onSuccess: () => {
      setIsOpen(false)
      setTitle('')
      setSummary('')
      qc.invalidateQueries({ queryKey: ['tracks'] })
    },
    onError: (e: Error) => setErr(e.message),
  })

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Учебные треки</h1>
            <p className="text-sm text-gray-500 mt-1">
              Подборка треков с коллаборативными конспектами, Q&A и навигацией по графу предусловий.
            </p>
          </div>
          {user && (
            <button className="btn-primary" onClick={() => setIsOpen(true)}>
              <Plus className="w-4 h-4" /> Новый трек
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-flat h-40 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : data?.tracks.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.tracks.map((t) => (
              <Link
                key={t.id}
                href={`/tracks/${t.id}`}
                className="card flex flex-col gap-3 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-gray-900 leading-snug">{t.title}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      автор: {t.author}
                    </div>
                  </div>
                </div>
                {t.summary && (
                  <p className="text-sm text-gray-700 line-clamp-3">{t.summary}</p>
                )}
                <div className="mt-auto flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                  <span className="flex items-center gap-1">
                    <GitBranch className="w-3.5 h-3.5" />
                    {t.topicCount} {plural(t.topicCount, 'тема', 'темы', 'тем')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    обновлён {timeAgo(t.updatedAt)}
                  </span>
                  {t.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="chip">
                      {tag}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState onCreate={() => setIsOpen(true)} canCreate={!!user} />
        )}
      </div>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Новый трек"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setIsOpen(false)}>
              Отмена
            </button>
            <button
              className="btn-primary"
              disabled={!title.trim() || mut.isPending}
              onClick={() => {
                setErr(null)
                mut.mutate()
              }}
            >
              Создать
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Название</label>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например, «Основы прикладной статистики»"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Краткое описание</label>
            <textarea
              className="input"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Для кого этот трек и какие задачи закрывает"
            />
          </div>
          {err && (
            <div className="text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-md px-3 py-2">
              {err}
            </div>
          )}
        </div>
      </Modal>
    </AppLayout>
  )
}

function EmptyState({ onCreate, canCreate }: { onCreate: () => void; canCreate: boolean }) {
  return (
    <div className="card-flat text-center py-14">
      <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 flex items-center justify-center mb-3">
        <Users className="w-5 h-5 text-gray-500" />
      </div>
      <div className="font-semibold text-gray-900">Пока нет ни одного трека</div>
      <div className="text-sm text-gray-500 mt-1">
        Создайте первый трек или дождитесь публикации от куратора.
      </div>
      {canCreate && (
        <button className="btn-primary mt-4 mx-auto" onClick={onCreate}>
          <Plus className="w-4 h-4" /> Создать трек
        </button>
      )}
    </div>
  )
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'только что'
  if (diff < 3600) return `${Math.round(diff / 60)} мин назад`
  if (diff < 86_400) return `${Math.round(diff / 3600)} ч назад`
  return `${Math.round(diff / 86_400)} дн назад`
}

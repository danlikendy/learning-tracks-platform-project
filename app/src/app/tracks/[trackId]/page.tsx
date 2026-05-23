'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Lock, Plus } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { Modal } from '@/components/Modal'
import { TopicGraph, type GraphTopic } from '@/components/TopicGraph'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/store/authStore'

interface TopicRow extends GraphTopic {
  slug: string
  trackId: string
  createdAt: string
  updatedAt: string
}

interface TrackResponse {
  track: {
    id: string
    title: string
    summary: string
    tags: string[]
    author: string
    updatedAt: string
  }
  topics: TopicRow[]
}

export default function TrackDetailPage() {
  const params = useParams<{ trackId: string }>()
  const trackId = params.trackId
  const qc = useQueryClient()
  const { user } = useAuthStore()

  const { data, isLoading } = useQuery({
    queryKey: ['track', trackId],
    queryFn: () => api<TrackResponse>(`/api/tracks/${trackId}`),
    enabled: !!trackId,
  })

  const topics = data?.topics ?? []
  const stats = useMemo(() => {
    const completed = topics.filter((t) => t.completed).length
    const ready = topics.filter((t) => t.ready).length
    return { total: topics.length, completed, ready }
  }, [topics])

  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [estMinutes, setEstMinutes] = useState(15)
  const [prereqs, setPrereqs] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () =>
      api<{ topic: { id: string } }>(`/api/tracks/${trackId}/topics`, {
        method: 'POST',
        json: { title, summary, estMinutes, prerequisites: prereqs },
      }),
    onSuccess: () => {
      setAddOpen(false)
      setTitle('')
      setSummary('')
      setEstMinutes(15)
      setPrereqs([])
      qc.invalidateQueries({ queryKey: ['track', trackId] })
    },
    onError: (e: Error) => setErr(e.message),
  })

  if (isLoading || !data) {
    return (
      <AppLayout>
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="h-6 w-40 bg-gray-100 rounded animate-pulse" />
          <div className="h-16 w-full bg-gray-100 rounded animate-pulse" />
          <div className="h-[540px] w-full bg-gray-100 rounded animate-pulse" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        <Link
          href="/tracks"
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" /> Все треки
        </Link>

        <div className="card-flat">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-semibold text-gray-900 leading-tight">{data.track.title}</h1>
              <div className="text-xs text-gray-500 mt-1">автор: {data.track.author}</div>
              {data.track.summary && (
                <p className="text-sm text-gray-700 mt-3 whitespace-pre-wrap">{data.track.summary}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2 items-center">
                {data.track.tags.map((tag) => (
                  <span key={tag} className="chip">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            {user && (
              <button className="btn-primary" onClick={() => setAddOpen(true)}>
                <Plus className="w-4 h-4" /> Тема
              </button>
            )}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Stat label="Всего тем" value={stats.total} />
            <Stat label="Доступно к прохождению" value={stats.ready} />
            <Stat label="Пройдено" value={stats.completed} />
          </div>
        </div>

        {topics.length > 0 ? (
          <>
            <SectionHeader
              title="Граф тем и предусловий"
              subtitle="Навигация по графу с подсветкой «доступно / заблокировано / пройдено»"
            />
            <TopicGraph topics={topics} trackId={trackId} />
            <SectionHeader
              title="Список тем"
              subtitle="Рекомендуемый порядок прохождения"
            />
            <TopicList topics={topics} />
          </>
        ) : (
          <div className="card-flat text-center py-12">
            <div className="font-semibold text-gray-900">В треке ещё нет тем</div>
            <div className="text-sm text-gray-500 mt-1">Добавьте первую тему — и она появится в графе.</div>
            {user && (
              <button className="btn-primary mt-4 mx-auto" onClick={() => setAddOpen(true)}>
                <Plus className="w-4 h-4" /> Добавить тему
              </button>
            )}
          </div>
        )}
      </div>

      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Новая тема"
        maxWidth="xl"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setAddOpen(false)}>
              Отмена
            </button>
            <button
              className="btn-primary"
              disabled={!title.trim() || create.isPending}
              onClick={() => {
                setErr(null)
                create.mutate()
              }}
            >
              Создать
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Название темы</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Краткое описание</label>
            <textarea
              className="input"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Что обучающийся должен узнать после прохождения темы"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Оценка времени, мин</label>
            <input
              type="number"
              min={1}
              max={240}
              className="input"
              value={estMinutes}
              onChange={(e) => setEstMinutes(Number(e.target.value) || 15)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Предусловия (что нужно пройти заранее)
            </label>
            {topics.length === 0 ? (
              <div className="text-xs text-gray-500">В треке ещё нет других тем.</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {topics.map((t) => {
                  const active = prereqs.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setPrereqs((cur) =>
                          cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id],
                        )
                      }
                      className={active ? 'chip-active' : 'chip'}
                    >
                      {t.title}
                    </button>
                  )
                })}
              </div>
            )}
            <div className="text-[11px] text-gray-500 mt-1">
              Циклы предусловий не допускаются — граф должен оставаться ацикличным (DAG).
            </div>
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

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/50 p-3">
      <div className="text-xl font-semibold text-gray-900">{value}</div>
      <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium mt-0.5">
        {label}
      </div>
    </div>
  )
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex items-baseline gap-2 mt-2">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      {subtitle && <span className="text-xs text-gray-500">{subtitle}</span>}
    </div>
  )
}

function TopicList({ topics }: { topics: TopicRow[] }) {
  return (
    <div className="card-flat p-0 divide-y divide-gray-100">
      {topics.map((t) => (
        <Link
          key={t.id}
          href={`/topics/${t.id}`}
          className={cn(
            'flex items-center gap-3 px-4 py-3 transition-colors',
            t.locked && 'bg-gray-50/50',
            !t.locked && 'hover:bg-gray-50',
          )}
        >
          <StateIcon completed={t.completed} ready={t.ready} locked={t.locked} />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-gray-900 truncate">{t.title}</div>
            {t.summary && <div className="text-xs text-gray-500 truncate">{t.summary}</div>}
          </div>
          <div className="text-[11px] text-gray-500 flex items-center gap-1 shrink-0">
            <Clock className="w-3.5 h-3.5" /> {t.estMinutes} мин
          </div>
        </Link>
      ))}
    </div>
  )
}

function StateIcon({
  completed,
  ready,
  locked,
}: {
  completed: boolean
  ready: boolean
  locked: boolean
}) {
  if (completed) return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
  if (locked) return <Lock className="w-4 h-4 text-gray-400 shrink-0" />
  if (ready) return <span className="w-2 h-2 rounded-full bg-primary-500 shrink-0" />
  return <span className="w-2 h-2 rounded-full bg-gray-300 shrink-0" />
}

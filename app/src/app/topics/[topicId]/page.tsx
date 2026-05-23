'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronUp,
  Clock,
  Lock,
  MessageCircle,
  MessageCircleQuestion,
  Plus,
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { Modal } from '@/components/Modal'
import { NoteEditor } from '@/components/NoteEditor'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/store/authStore'

interface TopicDetail {
  track: { id: string; title: string; slug: string } | null
  topic: {
    id: string
    title: string
    summary: string
    estMinutes: number
    locked: boolean
    ready: boolean
    completed: boolean
    missingPrereqs: string[]
  }
  prerequisites: { id: string; title: string; completed: boolean }[]
  note: { version: number; html: string; updatedAt: string } | null
  questions: {
    id: string
    title: string
    body: string
    author: string
    tags: string[]
    score: number
    answersCount: number
    status: string
    createdAt: string
    acceptedAnswerId?: string
  }[]
  myProgress: 'not_started' | 'in_progress' | 'completed'
}

export default function TopicPage() {
  const params = useParams<{ topicId: string }>()
  const topicId = params.topicId
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const [askOpen, setAskOpen] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['topic', topicId],
    queryFn: () => api<TopicDetail>(`/api/topics/${topicId}`),
    enabled: !!topicId,
  })

  const progressMut = useMutation({
    mutationFn: (status: 'in_progress' | 'completed') =>
      api(`/api/topics/${topicId}/progress`, { method: 'POST', json: { status } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['topic', topicId] })
      qc.invalidateQueries({ queryKey: ['track'] })
    },
  })

  if (isLoading || !data) {
    return (
      <AppLayout>
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="h-6 w-40 bg-gray-100 rounded animate-pulse" />
          <div className="h-32 w-full bg-gray-100 rounded animate-pulse" />
          <div className="h-64 w-full bg-gray-100 rounded animate-pulse" />
        </div>
      </AppLayout>
    )
  }

  const { topic, track, prerequisites, note, questions, myProgress } = data

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {track && (
          <Link
            href={`/tracks/${track.id}`}
            className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" /> {track.title}
          </Link>
        )}

        <div className="card-flat">
          <div className="flex items-start gap-3 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {topic.completed ? (
                  <span className="badge-success">
                    <CheckCircle2 className="w-3.5 h-3.5" /> пройдено
                  </span>
                ) : topic.ready ? (
                  <span className="badge-primary">доступно к прохождению</span>
                ) : topic.locked ? (
                  <span className="badge-warning">
                    <Lock className="w-3.5 h-3.5" /> заблокировано
                  </span>
                ) : null}
                <span className="text-xs text-gray-500 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {topic.estMinutes} мин
                </span>
              </div>
              <h1 className="text-2xl font-semibold text-gray-900 leading-tight">{topic.title}</h1>
              {topic.summary && <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap">{topic.summary}</p>}
            </div>
            {user && !topic.locked && (
              <div className="flex gap-2 shrink-0">
                {myProgress !== 'completed' ? (
                  <button
                    className="btn-primary"
                    onClick={() => progressMut.mutate('completed')}
                    disabled={progressMut.isPending}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Отметить пройденной
                  </button>
                ) : (
                  <button
                    className="btn-secondary"
                    onClick={() => progressMut.mutate('in_progress')}
                    disabled={progressMut.isPending}
                  >
                    Вернуть в работу
                  </button>
                )}
              </div>
            )}
          </div>

          {prerequisites.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-gray-500">Предусловия:</span>
              {prerequisites.map((p) => (
                <Link
                  key={p.id}
                  href={`/topics/${p.id}`}
                  className={cn(
                    'inline-flex items-center gap-1 px-2 py-1 rounded-md border transition-colors',
                    p.completed
                      ? 'bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100',
                  )}
                >
                  {p.completed && <CheckCircle2 className="w-3 h-3" />}
                  {p.title}
                </Link>
              ))}
            </div>
          )}
        </div>

        {topic.locked ? (
          <div className="card-flat text-sm text-gray-700">
            Чтобы приступить к теме, выполните предусловия выше. После прохождения зависимостей
            тема перейдёт в статус «доступно».
          </div>
        ) : (
          <>
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <h2 className="text-lg font-semibold text-gray-900">Конспект темы</h2>
                {note && (
                  <span className="text-xs text-gray-500">
                    версия {note.version}, обновлён {formatDate(note.updatedAt)}
                  </span>
                )}
              </div>
              <NoteEditor topicId={topic.id} initialHtml={note?.html ?? null} readOnly={!user} />
              <div className="text-[11px] text-gray-500 mt-2">
                Совместное редактирование на базе CRDT: изменения распространяются мгновенно, корректно
                сливаются при офлайн-работе и сохраняются автоматически.
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-2">
                <h2 className="text-lg font-semibold text-gray-900">Вопросы по теме</h2>
                {user && (
                  <button className="btn-secondary" onClick={() => setAskOpen(true)}>
                    <Plus className="w-4 h-4" /> Задать вопрос
                  </button>
                )}
              </div>
              {questions.length === 0 ? (
                <div className="card-flat text-sm text-gray-600 text-center py-8">
                  <MessageCircleQuestion className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                  Пока нет вопросов — задайте первый и получите ответ от эксперта или сокурсников.
                </div>
              ) : (
                <div className="card-flat p-0 divide-y divide-gray-100">
                  {questions.map((q) => (
                    <Link
                      key={q.id}
                      href={`/questions/${q.id}`}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                    >
                      <div className="w-10 text-center shrink-0">
                        <div className="flex flex-col items-center text-xs text-gray-500">
                          <ChevronUp className="w-3.5 h-3.5" />
                          <span className="font-semibold text-gray-900">{q.score}</span>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                          {q.title}
                          {q.acceptedAnswerId && (
                            <BadgeCheck className="w-4 h-4 text-emerald-600" />
                          )}
                        </div>
                        {q.status === 'pending' && (
                          <span className="badge-warning mt-1">на модерации</span>
                        )}
                        <div className="text-xs text-gray-500 mt-1 line-clamp-2">{q.body}</div>
                        <div className="text-[11px] text-gray-400 mt-1">
                          {q.author} · {formatDate(q.createdAt)}
                        </div>
                      </div>
                      <div className="text-xs text-gray-500 inline-flex items-center gap-1 shrink-0">
                        <MessageCircle className="w-3.5 h-3.5" />
                        {q.answersCount}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <AskQuestionModal
        isOpen={askOpen}
        onClose={() => setAskOpen(false)}
        topicId={topic.id}
        onCreated={() => {
          setAskOpen(false)
          qc.invalidateQueries({ queryKey: ['topic', topicId] })
        }}
      />
    </AppLayout>
  )
}

function AskQuestionModal({
  isOpen,
  onClose,
  topicId,
  onCreated,
}: {
  isOpen: boolean
  onClose: () => void
  topicId: string
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tags, setTags] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [duplicates, setDuplicates] = useState<{ id: string; title: string; url: string }[]>([])

  const mut = useMutation({
    mutationFn: () =>
      api<{ question: { id: string }; duplicateCandidates: { id: string; title: string; url: string }[] }>(
        '/api/questions',
        {
          method: 'POST',
          json: {
            topicId,
            title,
            body,
            tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
          },
        },
      ),
    onSuccess: (r) => {
      if (r.duplicateCandidates?.length) {
        setDuplicates(r.duplicateCandidates)
      }
      setTitle('')
      setBody('')
      setTags('')
      onCreated()
    },
    onError: (e: Error) => setErr(e.message),
  })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Новый вопрос"
      maxWidth="xl"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button
            className="btn-primary"
            disabled={!title.trim() || !body.trim() || mut.isPending}
            onClick={() => {
              setErr(null)
              mut.mutate()
            }}
          >
            Отправить
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Заголовок</label>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Коротко сформулируйте вопрос"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Текст вопроса</label>
          <textarea
            className="input"
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Контекст, что уже пробовали, фрагменты кода или формулы"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Теги</label>
          <input
            className="input"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="через запятую, например: git, rebase, мердж-конфликты"
          />
        </div>
        <div className="text-[11px] text-gray-500">
          Новые вопросы проходят модерацию: первичная проверка — до 4 часов в рабочее время.
        </div>
        {duplicates.length > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 text-amber-800 p-3 text-sm">
            <div className="font-semibold mb-1">Возможно, похожий вопрос уже существует:</div>
            <ul className="space-y-1">
              {duplicates.map((d) => (
                <li key={d.id} className="text-amber-900">
                  {d.title}
                </li>
              ))}
            </ul>
          </div>
        )}
        {err && (
          <div className="text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-md px-3 py-2">
            {err}
          </div>
        )}
      </div>
    </Modal>
  )
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

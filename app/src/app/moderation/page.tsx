'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck, Check, History, Shield, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { Modal } from '@/components/Modal'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

interface PendingQuestion {
  id: string
  title: string
  body: string
  author: string
  topicTitle: string
  createdAt: string
  tags: string[]
}

interface PendingAnswer {
  id: string
  body: string
  author: string
  questionTitle: string
  createdAt: string
  questionId: string
}

interface LogItem {
  id: string
  action: string
  actor: string
  targetType: string
  targetId: string
  createdAt: string
  note?: string
}

export default function ModerationPage() {
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['moderation'],
    queryFn: () =>
      api<{
        pendingQuestions: PendingQuestion[]
        pendingAnswers: PendingAnswer[]
        log: LogItem[]
      }>('/api/moderation'),
    enabled: !!user && ['moderator', 'admin', 'expert'].includes(user?.role ?? 'user'),
  })

  const decide = useMutation({
    mutationFn: (args: {
      targetId: string
      targetType: 'question' | 'answer'
      action: 'approve' | 'reject'
      note?: string
    }) => api('/api/moderation', { method: 'POST', json: args }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['moderation'] })
      qc.invalidateQueries({ queryKey: ['questions'] })
    },
  })

  const [rejectTarget, setRejectTarget] = useState<{
    id: string
    type: 'question' | 'answer'
  } | null>(null)
  const [note, setNote] = useState('')

  if (!user || !['moderator', 'admin', 'expert'].includes(user.role)) {
    return (
      <AppLayout>
        <div className="max-w-3xl mx-auto">
          <div className="card-flat text-center py-10">
            <Shield className="w-6 h-6 text-gray-400 mx-auto mb-2" />
            <div className="font-semibold text-gray-900">Раздел доступен модераторам, экспертам и администраторам</div>
            <div className="text-sm text-gray-500 mt-1">
              Войдите под соответствующей ролью — демо-аккаунт{' '}
              <span className="font-mono">mod@demo.test</span> / <span className="font-mono">123456</span>.
            </div>
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Очередь модерации</h1>
          <p className="text-sm text-gray-500 mt-1">
            Первичная проверка вопросов — до 4 часов, ответов — до 24 часов. Действия фиксируются в журнале.
          </p>
        </div>

        {isLoading || !data ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card-flat h-24 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : (
          <>
            <Section
              title="Новые вопросы"
              count={data.pendingQuestions.length}
              empty="Нет вопросов, ожидающих модерации"
            >
              {data.pendingQuestions.map((q) => (
                <div key={q.id} className="card-flat">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-gray-900">{q.title}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {q.author} · тема: {q.topicTitle} · {formatDate(q.createdAt)}
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{q.body}</p>
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <button
                      className="btn-primary"
                      onClick={() =>
                        decide.mutate({ targetId: q.id, targetType: 'question', action: 'approve' })
                      }
                    >
                      <Check className="w-4 h-4" /> Опубликовать
                    </button>
                    <button
                      className="btn-danger"
                      onClick={() => {
                        setRejectTarget({ id: q.id, type: 'question' })
                        setNote('')
                      }}
                    >
                      <X className="w-4 h-4" /> Отклонить
                    </button>
                  </div>
                </div>
              ))}
            </Section>

            <Section
              title="Новые ответы"
              count={data.pendingAnswers.length}
              empty="Нет ответов, ожидающих модерации"
            >
              {data.pendingAnswers.map((a) => (
                <div key={a.id} className="card-flat">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-500">
                        ответ к вопросу{' '}
                        <Link
                          href={`/questions/${a.questionId}`}
                          className="text-gray-900 font-medium underline"
                        >
                          {a.questionTitle}
                        </Link>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {a.author} · {formatDate(a.createdAt)}
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{a.body}</p>
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <button
                      className="btn-primary"
                      onClick={() =>
                        decide.mutate({ targetId: a.id, targetType: 'answer', action: 'approve' })
                      }
                    >
                      <Check className="w-4 h-4" /> Опубликовать
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        api('/api/moderation', {
                          method: 'POST',
                          json: {
                            targetId: a.id,
                            targetType: 'answer',
                            action: 'verify',
                          },
                        }).then(() => qc.invalidateQueries({ queryKey: ['moderation'] }))
                      }
                    >
                      <BadgeCheck className="w-4 h-4" /> Опубликовать + верифицировать
                    </button>
                    <button
                      className="btn-danger"
                      onClick={() => {
                        setRejectTarget({ id: a.id, type: 'answer' })
                        setNote('')
                      }}
                    >
                      <X className="w-4 h-4" /> Отклонить
                    </button>
                  </div>
                </div>
              ))}
            </Section>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <History className="w-4 h-4 text-gray-500" />
                <h2 className="text-lg font-semibold text-gray-900">Журнал действий</h2>
              </div>
              {data.log.length === 0 ? (
                <div className="text-sm text-gray-500">Журнал пока пуст.</div>
              ) : (
                <div className="card-flat p-0 divide-y divide-gray-100">
                  {data.log.map((l) => (
                    <div key={l.id} className="px-4 py-2 text-sm flex items-start gap-3">
                      <div className="text-[11px] text-gray-400 w-28 shrink-0">
                        {formatDate(l.createdAt)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="font-medium text-gray-900">{l.actor}</span>{' '}
                        <span className="text-gray-600">{actionLabel(l.action)}</span>{' '}
                        <span className="text-gray-500">
                          {l.targetType === 'question' ? 'вопрос' : 'ответ'}
                        </span>
                        {l.note && <div className="text-xs text-gray-500 mt-0.5">{l.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <Modal
        isOpen={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Отклонить с пояснением"
        maxWidth="md"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setRejectTarget(null)}>
              Отмена
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                if (!rejectTarget) return
                decide.mutate({
                  targetId: rejectTarget.id,
                  targetType: rejectTarget.type,
                  action: 'reject',
                  note,
                })
                setRejectTarget(null)
              }}
            >
              Отклонить
            </button>
          </>
        }
      >
        <p className="text-sm text-gray-600 mb-2">
          Краткое пояснение будет показано автору. Прозрачность повышает доверие к платформе и снижает
          поток повторных жалоб.
        </p>
        <textarea
          className="input"
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Например, «Дубликат вопроса по теме X»"
        />
      </Modal>
    </AppLayout>
  )
}

function Section({
  title,
  count,
  children,
  empty,
}: {
  title: string
  count: number
  children: React.ReactNode
  empty: string
}) {
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-2">
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        <span className="text-sm text-gray-500">· {count}</span>
      </div>
      {count === 0 ? (
        <div className="card-flat text-sm text-gray-500 text-center py-6">{empty}</div>
      ) : (
        <div className="space-y-3">{children}</div>
      )}
    </div>
  )
}

function actionLabel(action: string): string {
  switch (action) {
    case 'approve':
      return 'опубликовал(а)'
    case 'reject':
      return 'отклонил(а)'
    case 'merge':
      return 'объединил(а)'
    case 'verify':
      return 'верифицировал(а)'
    case 'hide':
      return 'скрыл(а)'
    default:
      return action
  }
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

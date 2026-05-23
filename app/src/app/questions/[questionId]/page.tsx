'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Shield,
} from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/store/authStore'
import type { Role } from '@/types'

interface QuestionDetail {
  question: {
    id: string
    title: string
    body: string
    status: string
    tags: string[]
    author: string
    authorId: string
    createdAt: string
    score: number
    views: number
    acceptedAnswerId?: string
  }
  answers: {
    id: string
    body: string
    status: string
    score: number
    author: string
    authorRole: Role
    expertVerified: boolean
    createdAt: string
  }[]
  topic: { id: string; title: string } | null
  track: { id: string; title: string } | null
}

export default function QuestionPage() {
  const params = useParams<{ questionId: string }>()
  const qid = params.questionId
  const qc = useQueryClient()
  const { user } = useAuthStore()

  const { data, isLoading } = useQuery({
    queryKey: ['question', qid],
    queryFn: () => api<QuestionDetail>(`/api/questions/${qid}`),
    enabled: !!qid,
  })

  const [body, setBody] = useState('')
  const answerMut = useMutation({
    mutationFn: () =>
      api(`/api/questions/${qid}/answers`, { method: 'POST', json: { body } }),
    onSuccess: () => {
      setBody('')
      qc.invalidateQueries({ queryKey: ['question', qid] })
    },
  })

  const vote = useMutation({
    mutationFn: (args: { targetId: string; targetType: 'question' | 'answer'; value: 1 | -1 }) =>
      api<{ score: number }>('/api/votes', { method: 'POST', json: args }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['question', qid] }),
  })

  const accept = useMutation({
    mutationFn: (answerId: string) =>
      api(`/api/questions/${qid}/accept`, { method: 'POST', json: { answerId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['question', qid] }),
  })

  const verify = useMutation({
    mutationFn: (answerId: string) =>
      api('/api/moderation', {
        method: 'POST',
        json: { targetId: answerId, targetType: 'answer', action: 'verify' },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['question', qid] }),
  })

  if (isLoading || !data) {
    return (
      <AppLayout>
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="h-6 w-40 bg-gray-100 rounded animate-pulse" />
          <div className="h-40 w-full bg-gray-100 rounded animate-pulse" />
        </div>
      </AppLayout>
    )
  }

  const { question, answers, topic } = data
  const canModerate = user && ['moderator', 'admin', 'expert'].includes(user.role)
  const canAccept = user && (user.id === question.authorId || canModerate)

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {topic && (
          <Link
            href={`/topics/${topic.id}`}
            className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" /> {topic.title}
          </Link>
        )}
        <div className="card-flat">
          <div className="flex items-start gap-3">
            <VoteControl
              score={question.score}
              onVote={(v) =>
                vote.mutate({ targetId: question.id, targetType: 'question', value: v })
              }
              disabled={!user}
            />
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-semibold text-gray-900 leading-tight">{question.title}</h1>
              <div className="text-xs text-gray-500 mt-1">
                {question.author} · {formatDate(question.createdAt)} · {question.views} просмотров
              </div>
              {question.status === 'pending' && (
                <span className="badge-warning mt-2">на модерации</span>
              )}
              <p className="text-[15px] text-gray-800 mt-3 whitespace-pre-wrap leading-relaxed">
                {question.body}
              </p>
              {question.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {question.tags.map((t) => (
                    <span key={t} className="chip">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-baseline gap-2">
          <h2 className="text-lg font-semibold text-gray-900">
            {answers.length} {plural(answers.length, 'ответ', 'ответа', 'ответов')}
          </h2>
        </div>

        <div className="space-y-3">
          {answers.map((a) => {
            const accepted = question.acceptedAnswerId === a.id
            return (
              <div
                key={a.id}
                className={cn(
                  'card-flat',
                  accepted && 'border-emerald-300 bg-emerald-50/40',
                  a.status === 'pending' && 'border-amber-200 bg-amber-50/40',
                )}
              >
                <div className="flex items-start gap-3">
                  <VoteControl
                    score={a.score}
                    onVote={(v) =>
                      vote.mutate({ targetId: a.id, targetType: 'answer', value: v })
                    }
                    disabled={!user}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      {accepted && (
                        <span className="badge-success">
                          <BadgeCheck className="w-3.5 h-3.5" /> принят автором
                        </span>
                      )}
                      {a.expertVerified && (
                        <span className="badge-primary">
                          <Shield className="w-3.5 h-3.5" /> проверен экспертом
                        </span>
                      )}
                      {a.status === 'pending' && <span className="badge-warning">на модерации</span>}
                    </div>
                    <p className="text-[15px] text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {a.body}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                      <span>
                        {a.author}
                        {a.authorRole !== 'user' && ` · ${roleLabel(a.authorRole)}`}
                      </span>
                      <span>·</span>
                      <span>{formatDate(a.createdAt)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {canAccept && !accepted && (
                        <button
                          className="btn-ghost"
                          onClick={() => accept.mutate(a.id)}
                          disabled={accept.isPending}
                        >
                          <CheckCircle2 className="w-4 h-4" /> Принять как решение
                        </button>
                      )}
                      {canModerate && !a.expertVerified && (
                        <button
                          className="btn-ghost"
                          onClick={() => verify.mutate(a.id)}
                          disabled={verify.isPending}
                        >
                          <BadgeCheck className="w-4 h-4" /> Верифицировать
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {user ? (
          <div className="card-flat">
            <h3 className="font-semibold text-gray-900 mb-2">Ваш ответ</h3>
            <textarea
              className="input"
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Опишите решение. Ответы пользователей проходят модерацию перед публикацией."
            />
            <div className="flex items-center justify-between mt-3">
              <div className="text-[11px] text-gray-500">
                SLA модерации ответов: до 24 часов. Эксперты и модераторы публикуются без очереди.
              </div>
              <button
                className="btn-primary"
                disabled={!body.trim() || answerMut.isPending}
                onClick={() => answerMut.mutate()}
              >
                {answerMut.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Отправить ответ
              </button>
            </div>
          </div>
        ) : (
          <div className="card-flat text-sm text-gray-700">
            <Link href="/login" className="underline font-medium">
              Войдите
            </Link>{' '}
            в аккаунт, чтобы ответить на вопрос.
          </div>
        )}
      </div>
    </AppLayout>
  )
}

function VoteControl({
  score,
  onVote,
  disabled,
}: {
  score: number
  onVote: (v: 1 | -1) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col items-center w-10 shrink-0 text-gray-500">
      <button
        className="hover:text-gray-900 disabled:opacity-40"
        onClick={() => onVote(1)}
        disabled={disabled}
        aria-label="Полезный"
      >
        <ChevronUp className="w-5 h-5" />
      </button>
      <div className="font-semibold text-gray-900 text-sm">{score}</div>
      <button
        className="hover:text-gray-900 disabled:opacity-40"
        onClick={() => onVote(-1)}
        disabled={disabled}
        aria-label="Неполезный"
      >
        <ChevronDown className="w-5 h-5" />
      </button>
    </div>
  )
}

function roleLabel(r: Role): string {
  switch (r) {
    case 'admin':
      return 'администратор'
    case 'moderator':
      return 'модератор'
    case 'expert':
      return 'эксперт'
    default:
      return 'пользователь'
  }
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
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

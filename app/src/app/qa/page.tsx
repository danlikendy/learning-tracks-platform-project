'use client'

import { useQuery } from '@tanstack/react-query'
import { BadgeCheck, Filter, MessageCircle, MessageCircleQuestion } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'

interface QListItem {
  id: string
  title: string
  body: string
  author: string
  topicTitle: string
  status: string
  score: number
  answersCount: number
  createdAt: string
  acceptedAnswerId?: string
}

type StatusFilter = 'all' | 'approved' | 'pending'

export default function QAListPage() {
  const [status, setStatus] = useState<StatusFilter>('approved')
  const { data, isLoading } = useQuery({
    queryKey: ['questions', status],
    queryFn: () =>
      api<{ questions: QListItem[] }>(
        status === 'all' ? '/api/questions' : `/api/questions?status=${status}`,
      ),
  })

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto">
        <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Вопросы и ответы</h1>
            <p className="text-sm text-gray-500 mt-1">
              Единая лента вопросов по всем темам. Новые вопросы проходят модерацию.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1">
            <Filter className="w-4 h-4 text-gray-400 ml-1" />
            {(
              [
                { id: 'approved', label: 'Опубликованные' },
                { id: 'pending', label: 'На модерации' },
                { id: 'all', label: 'Все' },
              ] as { id: StatusFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setStatus(f.id)}
                className={cn(
                  'px-3 py-1 rounded-md text-sm transition-colors',
                  status === f.id ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-flat h-16 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : data?.questions.length ? (
          <div className="card-flat p-0 divide-y divide-gray-100">
            {data.questions.map((q) => (
              <Link
                key={q.id}
                href={`/questions/${q.id}`}
                className="flex items-start gap-4 px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div className="w-10 text-center shrink-0">
                  <div className="text-xs text-gray-500">score</div>
                  <div className="font-semibold text-gray-900 text-sm">{q.score}</div>
                </div>
                <div className="w-10 text-center shrink-0">
                  <div className="text-xs text-gray-500">ответов</div>
                  <div className="font-semibold text-gray-900 text-sm">{q.answersCount}</div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                    {q.title}
                    {q.acceptedAnswerId && <BadgeCheck className="w-4 h-4 text-emerald-600" />}
                  </div>
                  {q.status === 'pending' && <span className="badge-warning mt-1">на модерации</span>}
                  <div className="text-xs text-gray-500 mt-1 line-clamp-2">{q.body}</div>
                  <div className="text-[11px] text-gray-400 mt-1 flex items-center gap-2">
                    <span>{q.author}</span>
                    <span>·</span>
                    <span>{formatDate(q.createdAt)}</span>
                    {q.topicTitle && (
                      <>
                        <span>·</span>
                        <span className="text-gray-600">{q.topicTitle}</span>
                      </>
                    )}
                  </div>
                </div>
                <MessageCircle className="w-4 h-4 text-gray-300 shrink-0 self-center" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="card-flat text-center py-14">
            <MessageCircleQuestion className="w-6 h-6 text-gray-400 mx-auto mb-2" />
            <div className="font-semibold text-gray-900">Вопросов пока нет</div>
            <div className="text-sm text-gray-500 mt-1">
              Задайте первый вопрос со страницы темы.
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  )
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

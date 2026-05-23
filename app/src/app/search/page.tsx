'use client'

import { useQuery } from '@tanstack/react-query'
import { BookOpen, MessageCircleQuestion, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { AppLayout } from '@/components/AppLayout'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { SearchHit } from '@/lib/search'

type KindFilter = 'all' | 'topic' | 'question'

export default function SearchPage() {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 250)
    return () => clearTimeout(id)
  }, [q])

  const { data, isFetching } = useQuery({
    queryKey: ['search', debounced, kind],
    queryFn: () =>
      api<{ hits: SearchHit[] }>(
        `/api/search?q=${encodeURIComponent(debounced)}${kind !== 'all' ? `&kind=${kind}` : ''}`,
      ),
    enabled: debounced.length >= 2,
  })

  const hits = data?.hits ?? []

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Семантический поиск</h1>
          <p className="text-sm text-gray-500 mt-1">
            Гибридное ранжирование по темам и вопросам: BM25-подобный лексический скор и семантическая
            близость по n-граммам.
          </p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="input !h-11 pl-9"
            placeholder="Найти тему, определение или вопрос…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1">
          {(
            [
              { id: 'all', label: 'Всё' },
              { id: 'topic', label: 'Темы' },
              { id: 'question', label: 'Вопросы' },
            ] as { id: KindFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setKind(f.id)}
              className={cn(
                'px-3 py-1 rounded-md text-sm transition-colors',
                kind === f.id ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {debounced.length < 2 ? (
          <div className="card-flat text-sm text-gray-600 text-center py-10">
            Введите запрос длиной от 2 символов.
          </div>
        ) : isFetching ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card-flat h-20 animate-pulse bg-gray-100" />
            ))}
          </div>
        ) : hits.length === 0 ? (
          <div className="card-flat text-sm text-gray-600 text-center py-10">
            Ничего не найдено по запросу «{debounced}».
          </div>
        ) : (
          <div className="space-y-2">
            {hits.map((h) => (
              <Link key={h.id} href={h.url} className="card-flat block hover:border-gray-300 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                    {h.kind === 'topic' ? (
                      <BookOpen className="w-4 h-4" />
                    ) : (
                      <MessageCircleQuestion className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-gray-900">{h.title}</div>
                    {h.snippet && (
                      <div className="text-xs text-gray-600 mt-1 line-clamp-3">{h.snippet}</div>
                    )}
                    <div className="text-[11px] text-gray-400 mt-1.5 flex gap-3">
                      <span>score {h.score}</span>
                      <span>лексический {h.lexicalScore}</span>
                      <span>семантический {h.semanticScore}</span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  )
}

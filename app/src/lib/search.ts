import type { DatabaseShape, Question, Topic } from '@/types'

/**
 * Hybrid search: combines lightweight BM25-like lexical ranking with a
 * character-n-gram cosine similarity as a "semantic" proxy. Intentionally
 * self-contained (no external embedding service) so the platform can be run
 * fully offline for the pilot.
 */

const STOP_WORDS = new Set([
  'и', 'в', 'не', 'на', 'я', 'быть', 'с', 'он', 'а', 'как', 'это', 'по', 'но',
  'они', 'к', 'у', 'ты', 'из', 'мы', 'за', 'вы', 'так', 'же', 'от', 'то',
  'the', 'a', 'an', 'of', 'and', 'or', 'to', 'in', 'is', 'are', 'be', 'for',
])

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (w) => w.length > 1 && !STOP_WORDS.has(w),
  )
}

function ngrams(text: string, n = 3): Map<string, number> {
  const s = ` ${text.toLowerCase().replace(/\s+/g, ' ')} `
  const counts = new Map<string, number>()
  for (let i = 0; i <= s.length - n; i++) {
    const g = s.slice(i, i + n)
    counts.set(g, (counts.get(g) ?? 0) + 1)
  }
  return counts
}

function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0
  let na = 0
  let nb = 0
  a.forEach((va, k) => {
    na += va * va
    const vb = b.get(k)
    if (vb) dot += va * vb
  })
  b.forEach((vb) => {
    nb += vb * vb
  })
  if (na === 0 || nb === 0) return 0
  return dot / Math.sqrt(na * nb)
}

interface DocIndex {
  id: string
  kind: 'topic' | 'question'
  title: string
  body: string
  url: string
  trackId?: string
  tokens: string[]
  grams: Map<string, number>
}

function buildIndex(db: DatabaseShape): DocIndex[] {
  const docs: DocIndex[] = []
  for (const t of db.topics) {
    const title = t.title
    const body = t.summary
    docs.push({
      id: `topic:${t.id}`,
      kind: 'topic',
      title,
      body,
      url: `/tracks/${t.trackId}/topics/${t.id}`,
      trackId: t.trackId,
      tokens: tokenize(`${title} ${body}`),
      grams: ngrams(`${title} ${body}`),
    })
  }
  for (const q of db.questions) {
    if (q.status === 'rejected' || q.status === 'merged') continue
    const title = q.title
    const body = q.body
    docs.push({
      id: `question:${q.id}`,
      kind: 'question',
      title,
      body,
      url: `/tracks/#q-${q.id}`,
      tokens: tokenize(`${title} ${body} ${q.tags.join(' ')}`),
      grams: ngrams(`${title} ${body}`),
    })
  }
  return docs
}

export interface SearchHit {
  id: string
  kind: 'topic' | 'question'
  title: string
  snippet: string
  url: string
  trackId?: string
  lexicalScore: number
  semanticScore: number
  score: number
}

function idfTable(docs: DocIndex[]): Map<string, number> {
  const df = new Map<string, number>()
  for (const d of docs) {
    const seen = new Set(d.tokens)
    for (const tok of seen) df.set(tok, (df.get(tok) ?? 0) + 1)
  }
  const idf = new Map<string, number>()
  df.forEach((v, k) => idf.set(k, Math.log(1 + docs.length / (1 + v))))
  return idf
}

function bm25Score(doc: DocIndex, query: string[], idf: Map<string, number>, avgDl: number): number {
  const k1 = 1.2
  const b = 0.75
  const dl = doc.tokens.length || 1
  const tf = new Map<string, number>()
  for (const tok of doc.tokens) tf.set(tok, (tf.get(tok) ?? 0) + 1)
  let score = 0
  for (const q of query) {
    const f = tf.get(q) ?? 0
    if (f === 0) continue
    const i = idf.get(q) ?? 0
    score += i * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (dl / avgDl))))
  }
  return score
}

function snippet(body: string, query: string[], max = 160): string {
  if (!body) return ''
  const lower = body.toLowerCase()
  for (const q of query) {
    const idx = lower.indexOf(q)
    if (idx >= 0) {
      const start = Math.max(0, idx - 40)
      const end = Math.min(body.length, idx + max - 40)
      return (start > 0 ? '…' : '') + body.slice(start, end) + (end < body.length ? '…' : '')
    }
  }
  return body.slice(0, max) + (body.length > max ? '…' : '')
}

export function search(
  db: DatabaseShape,
  query: string,
  filters?: { trackId?: string; kind?: 'topic' | 'question' },
): SearchHit[] {
  const q = query.trim()
  if (!q) return []
  const qTokens = tokenize(q)
  const qGrams = ngrams(q)
  const docs = buildIndex(db).filter((d) => {
    if (filters?.trackId && d.trackId !== filters.trackId) return false
    if (filters?.kind && d.kind !== filters.kind) return false
    return true
  })
  if (docs.length === 0) return []
  const idf = idfTable(docs)
  const avgDl = docs.reduce((s, d) => s + d.tokens.length, 0) / docs.length || 1

  const hits = docs
    .map<SearchHit>((d) => {
      const lex = bm25Score(d, qTokens, idf, avgDl)
      const sem = cosine(qGrams, d.grams)
      const score = 0.6 * lex + 0.4 * sem * 10
      return {
        id: d.id,
        kind: d.kind,
        title: d.title,
        snippet: snippet(d.body, qTokens),
        url: d.url,
        trackId: d.trackId,
        lexicalScore: Number(lex.toFixed(3)),
        semanticScore: Number(sem.toFixed(3)),
        score: Number(score.toFixed(3)),
      }
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30)

  return hits
}

export function suggestDuplicates(db: DatabaseShape, q: Question, limit = 5): SearchHit[] {
  const hits = search(db, `${q.title} ${q.body}`, { kind: 'question' })
  return hits.filter((h) => h.id !== `question:${q.id}`).slice(0, limit)
}

export function findTopicById(db: DatabaseShape, id: string): Topic | undefined {
  return db.topics.find((t) => t.id === id)
}

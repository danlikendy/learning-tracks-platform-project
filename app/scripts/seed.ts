/**
 * Seeds a pilot dataset: 3 users (student, expert, moderator), 2 tracks,
 * ~12 topics with prerequisites, sample notes and Q&A.
 * Idempotent: running multiple times upserts demo users and resets seed data.
 */
import bcrypt from 'bcryptjs'

import { loadDb, saveDb } from '../src/lib/db'
import { uid } from '../src/lib/ids'
import type { Answer, Question, Topic, Track, User } from '../src/types'

async function main() {
  const db = loadDb()

  const password = '123456'
  const hash = await bcrypt.hash(password, 10)
  const demoUsers: Array<Omit<User, 'id' | 'passwordHash' | 'createdAt' | 'reputation'> & { id?: string }> = [
    { email: 'student@demo.test', name: 'Иван Студентов', role: 'user' },
    { email: 'expert@demo.test', name: 'Екатерина Экспертова', role: 'expert' },
    { email: 'mod@demo.test', name: 'Павел Модератов', role: 'moderator' },
  ]

  const userMap: Record<string, User> = {}
  for (const u of demoUsers) {
    let existing = db.users.find((x) => x.email === u.email)
    if (!existing) {
      existing = {
        id: uid('u'),
        email: u.email,
        name: u.name,
        role: u.role,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
        reputation: 0,
      }
      db.users.push(existing)
    } else {
      existing.name = u.name
      existing.role = u.role
      existing.passwordHash = hash
    }
    userMap[u.email] = existing
  }

  const demoTrackSlugs = new Set(['crdt-realtime', 'semantic-search'])
  db.tracks = db.tracks.filter((t) => !demoTrackSlugs.has(t.slug))
  const demoTrackIds = new Set<string>()
  db.topics = db.topics.filter((t) => !demoTrackIds.has(t.trackId))

  const expert = userMap['expert@demo.test']
  const student = userMap['student@demo.test']
  const now = new Date().toISOString()

  const track1: Track = {
    id: uid('tr'),
    slug: 'crdt-realtime',
    title: 'Коллаборативные конспекты в реальном времени',
    summary:
      'Трек про CRDT-структуры данных и реалтайм-совместную работу: от модели согласованности до офлайн-режима и аудита операций.',
    authorId: expert.id,
    createdAt: now,
    updatedAt: now,
    topicOrder: [],
    tags: ['CRDT', 'realtime', 'PWA'],
  }
  const track2: Track = {
    id: uid('tr'),
    slug: 'semantic-search',
    title: 'Навигация по графу тем и семантический поиск',
    summary:
      'DAG предусловий как формальная основа навигации, гибридный поиск с учётом контекста пользователя и операциональные метрики качества.',
    authorId: expert.id,
    createdAt: now,
    updatedAt: now,
    topicOrder: [],
    tags: ['граф тем', 'поиск', 'UX-метрики'],
  }
  db.tracks.push(track1, track2)

  interface TopicSpec {
    title: string
    summary: string
    est: number
    prereqs?: string[]
    note?: string
    questions?: Array<{
      title: string
      body: string
      tags?: string[]
      approved?: boolean
      expertAnswer?: string
    }>
  }

  const track1Topics: TopicSpec[] = [
    {
      title: 'Согласованность в распределённых редакторах',
      summary:
        'Почему совместное редактирование — это задача согласованности. Базовые ограничения CAP и PACELC в прикладном смысле.',
      est: 20,
      note:
        '<h2>Зачем нужна согласованность</h2><p>Совместное редактирование сводится к задаче согласования нескольких реплик одного документа.</p><ul><li>Линейная согласованность дорогая и блокирующая.</li><li>Для реалтайм-редактора достаточно eventual consistency при условии конвергенции.</li></ul>',
    },
    {
      title: 'OT vs CRDT: критерии выбора',
      summary:
        'Сравнение операционной трансформации и бесконфликтных реплицируемых типов данных по критериям: офлайн-режим, стоимость реализации, зрелость библиотек.',
      est: 30,
      prereqs: ['Согласованность в распределённых редакторах'],
      note:
        '<h2>OT и CRDT</h2><p>Оба подхода обеспечивают согласованное состояние документа при параллельных правках, но с разными допущениями.</p><h3>OT</h3><p>Требует единый порядок операций; исторически применяется в Google Docs. Хорошо знаком командам, но сложен в офлайне.</p><h3>CRDT</h3><p>Операции идемпотентны и коммутативны, поэтому реплики сходятся без арбитра. Подходит под PWA-сценарий и нестабильную сеть.</p>',
      questions: [
        {
          title: 'Почему CRDT лучше ложится на PWA, чем OT?',
          body:
            'Мы делаем PWA-редактор на Next.js с Python-бэкендом. Есть ли реальные отличия между подходами при офлайн-редактировании?',
          tags: ['CRDT', 'PWA', 'офлайн'],
          approved: true,
          expertAnswer:
            'Ключевое отличие — наличие арбитра. OT исторически требует единого порядка операций, который обычно обеспечивает сервер. При офлайн-редактировании это означает, что до возвращения в сеть операции нельзя корректно транспонировать. CRDT с монотонным merge сливается без арбитра и детерминированно, поэтому «пустой» офлайн интервал просто применяется как набор делённых обновлений.',
        },
      ],
    },
    {
      title: 'Yjs: структуры данных и API',
      summary:
        'Y.Doc, типы Y.Text / Y.XmlFragment / Y.Map; кодирование обновлений и awareness-протокол.',
      est: 25,
      prereqs: ['OT vs CRDT: критерии выбора'],
      note:
        '<h2>Yjs: основные типы</h2><p>Y.Doc — корневой документ. Y.Text и Y.XmlFragment поддерживают форматированный текст и блочные узлы.</p><p>Awareness — отдельный канал для курсоров и онлайн-присутствия; хранится вне основного документа и не влияет на merge.</p>',
    },
    {
      title: 'WebSocket-транспорт и y-websocket',
      summary:
        'Как связать y-websocket, provider и Y.Doc; сценарии разрыва соединения, буферизация обновлений, стратегия реконнекта.',
      est: 20,
      prereqs: ['Yjs: структуры данных и API'],
      note:
        '<h2>y-websocket</h2><p>Провайдер устанавливает WebSocket-соединение и синхронизирует состояние между клиентами.</p><p>При обрыве клиенты продолжают редактировать локально; при восстановлении провайдер обменивается дельтами.</p>',
    },
    {
      title: 'Журнал операций и аудит',
      summary:
        'Серверный лог операций для контроля качества, разбора инцидентов и сбора метрик пилота.',
      est: 15,
      prereqs: ['WebSocket-транспорт и y-websocket'],
      note:
        '<h2>Журнал операций</h2><p>Каждая входящая CRDT-операция фиксируется на сервере с идентификатором автора и меткой времени.</p><p>Это компенсирует типичный недостаток CRDT — отсутствие централизованного аудита — и даёт материал для метрик UX.</p>',
      questions: [
        {
          title: 'Как не раздуть хранилище журналом операций?',
          body:
            'Если логировать каждое нажатие клавиши, на пилоте 500 активных пользователей размер журнала вырастет очень быстро. Есть ли хорошие практики?',
          tags: ['журнал', 'хранилище', 'оптимизация'],
          approved: true,
          expertAnswer:
            'Чаще всего применяется двухуровневое хранение: подробный журнал на короткий период (7–14 дней) плюс компактные снапшоты состояния каждые N секунд. Для пилота ВКР достаточно снапшотов раз в 30 секунд и ротации подробного журнала раз в неделю.',
        },
      ],
    },
  ]

  const track2Topics: TopicSpec[] = [
    {
      title: 'Модель навигации: от иерархии к DAG',
      summary:
        'Почему «курс – раздел – урок» недостаточно, чем отличается трек как подграф графа тем с направленными рёбрами предусловий.',
      est: 20,
      note:
        '<h2>Ограничения иерархии</h2><p>Классическая иерархия не передаёт семантических связей и предусловий между темами.</p><p>Граф G = (T, E) с направленными рёбрами «является предусловием для» точнее моделирует реальные зависимости материалов.</p>',
    },
    {
      title: 'DAG предусловий и функция ready(u)',
      summary:
        'Определение множества тем, доступных к прохождению: ready(u) = {t : pred(t) ⊆ T_u}. Инварианты целостности графа.',
      est: 15,
      prereqs: ['Модель навигации: от иерархии к DAG'],
      note:
        '<h2>Формальное определение</h2><p>Для пользователя u с множеством освоенных тем T_u рекомендуемая следующая тема выбирается из множества ready(u).</p><p>Граф должен быть ацикличным (DAG): это инвариант, который проверяется при модерации структуры трека.</p>',
    },
    {
      title: 'Гибридный поиск: BM25 + эмбеддинги',
      summary:
        'Комбинация полнотекстового и векторного поиска с фильтрами по графу; когда и почему гибрид обыгрывает чистые подходы.',
      est: 25,
      prereqs: ['DAG предусловий и функция ready(u)'],
      note:
        '<h2>Почему гибрид</h2><p>BM25 хорошо работает на точных совпадениях терминов, векторный поиск — на смысловых. Гибрид берёт лучшее от обоих и даёт устойчивость к перефразированию.</p>',
      questions: [
        {
          title: 'Как взвешивать лексический и семантический скор?',
          body:
            'На небольших корпусах BM25 часто уверенно лидирует, но теряет смысловые запросы. Какие пропорции разумно взять для пилота?',
          tags: ['BM25', 'эмбеддинги', 'ранжирование'],
          approved: true,
          expertAnswer:
            'Разумный старт — 0,6 · BM25 + 0,4 · cosine для текстов среднего размера и 0,4 · BM25 + 0,6 · cosine для коротких вопросов. Финальные веса подбираются по nDCG@10 на разметке 50–100 запросов пилота.',
        },
      ],
    },
    {
      title: 'Метрики UX: SUS, UMUX-Lite, nDCG, TSR',
      summary:
        'Операциональные определения метрик пилота: формулы SUS и UMUX-Lite, nDCG как качество ранжирования, Task Success Rate для сценариев.',
      est: 20,
      prereqs: ['Гибридный поиск: BM25 + эмбеддинги'],
      note:
        '<h2>SUS</h2><p>10 пунктов, приводится к шкале 0–100 по формуле Брука. Значение 68 соответствует средней индустрии.</p><h2>nDCG</h2><p>Нормированный дисконтированный кумулятивный выигрыш: сравнивает полученное ранжирование с идеальным.</p>',
    },
    {
      title: 'Трассировка «проблема – требование – метрика»',
      summary:
        'Сводная матрица, в которой каждая метрика замкнута на проблему и механизм; инструмент защиты и фильтр бэклога.',
      est: 15,
      prereqs: ['Метрики UX: SUS, UMUX-Lite, nDCG, TSR'],
      note:
        '<h2>Матрица трассировки</h2><p>Матрица «проблема – требование – механизм – метрика – цель» исключает «сиротские» метрики и требования без источника ценности.</p><p>Матрица применяется как фильтр бэклога: требование, не замыкающее цепь «проблема ↔ цель», отклоняется.</p>',
    },
  ]

  function addTopics(specs: TopicSpec[], track: Track) {
    const created: Topic[] = []
    for (const spec of specs) {
      const prereqs =
        spec.prereqs?.map((title) => created.find((t) => t.title === title)?.id).filter(Boolean) as string[] | undefined
      const topic: Topic = {
        id: uid('tp'),
        trackId: track.id,
        slug:
          spec.title
            .toLowerCase()
            .replace(/[^a-zа-я0-9]+/g, '-')
            .replace(/^-|-$/g, '') + '-' + uid().slice(0, 4),
        title: spec.title,
        summary: spec.summary,
        prerequisites: prereqs ?? [],
        estMinutes: spec.est,
        createdAt: now,
        updatedAt: now,
      }
      db.topics.push(topic)
      track.topicOrder.push(topic.id)
      created.push(topic)

      if (spec.note) {
        db.notes.push({
          id: uid('nt'),
          topicId: topic.id,
          html: spec.note,
          ydoc: '',
          version: 1,
          updatedAt: now,
          updatedBy: expert.id,
        })
      }
      if (spec.questions) {
        for (const q of spec.questions) {
          const question: Question = {
            id: uid('q'),
            topicId: topic.id,
            authorId: student.id,
            title: q.title,
            body: q.body,
            tags: q.tags ?? [],
            status: q.approved === false ? 'pending' : 'approved',
            createdAt: now,
            updatedAt: now,
            score: Math.floor(Math.random() * 5) + 1,
            views: Math.floor(Math.random() * 40) + 5,
            moderatedBy: userMap['mod@demo.test'].id,
            moderatedAt: now,
          }
          db.questions.push(question)
          if (q.expertAnswer) {
            const answer: Answer = {
              id: uid('a'),
              questionId: question.id,
              authorId: expert.id,
              body: q.expertAnswer,
              status: 'approved',
              expertVerified: true,
              verifiedBy: userMap['mod@demo.test'].id,
              verifiedAt: now,
              createdAt: now,
              updatedAt: now,
              score: Math.floor(Math.random() * 6) + 2,
            }
            db.answers.push(answer)
            question.acceptedAnswerId = answer.id
          }
        }
      }
    }
    demoTrackIds.add(track.id)
    return created
  }

  addTopics(track1Topics, track1)
  addTopics(track2Topics, track2)

  db.questions.push({
    id: uid('q'),
    topicId: db.topics.find((t) => t.title === 'OT vs CRDT: критерии выбора')!.id,
    authorId: student.id,
    title: 'Подскажите источники по замерам p95 доставки операций?',
    body:
      'Ищу академические и индустриальные источники про задержку доставки CRDT-операций в российских хостингах. Может, кто-то публиковал свои замеры?',
    tags: ['CRDT', 'метрики'],
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    score: 0,
    views: 1,
  })

  saveDb(db)

  console.log('✓ Seed complete')
  console.log('  Users:')
  for (const u of Object.values(userMap)) {
    console.log(`    - ${u.email} (${u.role}) — password: ${password}`)
  }
  console.log(`  Tracks: ${db.tracks.length}, topics: ${db.topics.length}, questions: ${db.questions.length}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
